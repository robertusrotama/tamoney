"use client";

import { useEffect, useRef } from "react";

const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

/*
 * Fluted ("block") glass over a soft blue→green gradient. Each vertical flute shows the light behind it
 * mirrored and squeezed (that's what reeded glass does), with a bright rim on its left edge and a shade on
 * its right. A colour pool follows the pointer while hovered; otherwise the gradient just drifts.
 */
const FRAG = `
precision mediump float;
uniform vec2 res;
uniform float time;
uniform vec2 mouse;   // 0–1, y up
uniform float hover;  // 0–1, eased
uniform float flutes;

vec3 scene(vec2 uv) {
  float t = time * 0.12;
  vec3 blue = vec3(0.12, 0.38, 0.95);
  vec3 teal = vec3(0.05, 0.68, 0.78);
  vec3 green = vec3(0.16, 0.78, 0.47);
  vec3 deep = vec3(0.05, 0.13, 0.42);
  // slow drifting blobs
  float a = 0.5 + 0.5 * sin(uv.x * 2.6 + t * 1.7 + sin(uv.y * 2.0 + t));
  float b = 0.5 + 0.5 * sin(uv.y * 3.1 - t * 1.3 + uv.x * 1.4);
  vec3 col = mix(blue, teal, a);
  col = mix(col, green, smoothstep(0.35, 1.0, b * uv.x));
  col = mix(deep, col, 0.55 + 0.45 * uv.x); // darker on the left, where the text sits
  // pointer pool: brighter, greener light under the cursor
  vec2 d = (uv - mouse) * vec2(res.x / res.y, 1.0);
  float pool = exp(-dot(d, d) * 9.0) * hover;
  col = mix(col, vec3(0.45, 0.95, 0.85), pool * 0.75);
  return col;
}

void main() {
  vec2 uv = gl_FragCoord.xy / res;
  float n = flutes;
  float f = fract(uv.x * n);             // 0–1 across one flute
  float center = (floor(uv.x * n) + 0.5) / n;
  // mirrored + squeezed view through the curved flute
  float sx = center - (f - 0.5) * 2.2 / n;
  vec3 col = scene(vec2(sx, uv.y + (f - 0.5) * 0.02));
  // frosted body + lighting across the flute
  col = mix(col, vec3(0.92, 0.95, 1.0), 0.10);
  col += 0.22 * smoothstep(0.10, 0.0, f);          // bright rim, left edge
  col += 0.08 * sin(f * 3.14159);                  // rounded body
  col -= 0.16 * smoothstep(0.78, 1.0, f);          // shade, right edge
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

/**
 * Animated WebGL backdrop for a card: fills its positioned parent, listens to the parent's pointer.
 * Static frame (no drift) with reduced motion; pauses off-screen; renders nothing without WebGL
 * (the parent's own background shows instead).
 */
export function FlutedGlass({ fluteWidth = 44 }: { fluteWidth?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const gl = canvas?.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!canvas || !host || !gl || gl.isContextLost()) return;
    // A lost context (GPU reset, too many contexts) paints white: hide it and let the card's gradient show.
    const lost = () => (canvas.style.display = "none");
    canvas.addEventListener("webglcontextlost", lost);

    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const buf = gl.createBuffer();
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(prog, name);
    const [uRes, uTime, uMouse, uHover, uFlutes] = ["res", "time", "mouse", "hover", "flutes"].map(u);

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio, 2);
      w = host.clientWidth;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(host.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    // pointer, eased toward its target each frame
    const target = { x: 0.7, y: 0.5, on: 0 };
    const cur = { x: 0.7, y: 0.5, on: 0 };
    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      target.x = (e.clientX - r.left) / r.width;
      target.y = 1 - (e.clientY - r.top) / r.height;
      target.on = 1;
    };
    const leave = () => (target.on = 0);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerdown", move);
    host.addEventListener("pointerleave", leave);
    host.addEventListener("pointercancel", leave);

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);

    let raf = 0;
    const start = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      for (const k of ["x", "y", "on"] as const) cur[k] += (target[k] - cur[k]) * 0.08;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, reduce ? 0 : (now - start) / 1000);
      gl.uniform2f(uMouse, cur.x, cur.y);
      gl.uniform1f(uHover, cur.on);
      gl.uniform1f(uFlutes, Math.max(4, w / fluteWidth));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerdown", move);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("pointercancel", leave);
      canvas.removeEventListener("webglcontextlost", lost);
      // Free GL objects but keep the context: the same canvas gets it back on a remount (Strict Mode runs effects twice).
      gl.deleteProgram(prog);
      gl.deleteBuffer(buf);
    };
  }, [fluteWidth]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}
