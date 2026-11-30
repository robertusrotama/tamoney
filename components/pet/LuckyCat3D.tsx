"use client";

import { ContactShadows } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";

/** What the host asks the cat to do; bump the numbers to fire one-shots. */
/** `look`: where the cursor is, relative to the cat, each axis -1..1 (tracked on the whole window, not just the canvas). */
export type CatSignals = { poke: number; tantrum: number; still: boolean; look: { x: number; y: number } };

// Polished gold figurine (reference 1) under soft clay-render light (reference 3).
const gold = () =>
  new THREE.MeshPhysicalMaterial({ color: "#e3a21c", metalness: 0.9, roughness: 0.3, clearcoat: 0.45, clearcoatRoughness: 0.25, envMapIntensity: 1.15 });
// red lacquer accents, as on the logo: inner ears, collar, nose, mouth, whiskers, wrist band, coin face
const lacquer = () => new THREE.MeshPhysicalMaterial({ color: "#c8101a", metalness: 0.15, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15 });
const ink = () => new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.5, envMapIntensity: 0.1 });
const blush = () => new THREE.MeshStandardMaterial({ color: "#ff3b30", roughness: 0.6, transparent: true, opacity: 0, envMapIntensity: 0.2 });

type Ball = [x: number, y: number, z: number, r: number];

/**
 * A sculpted, seamless shape from overlapping spheres (metaballs → marching cubes): muscles, haunches and cheeks
 * melt into each other like a cast figurine instead of reading as separate balls. Built once; animated by transforms.
 * Ball coordinates are relative to the returned object's origin.
 */
function sculpt(balls: Ball[], material: THREE.Material, resolution = 56) {
  const pad = 1.35;
  const lo = [0, 1, 2].map((a) => Math.min(...balls.map((b) => b[a] - b[3] * pad)));
  const hi = [0, 1, 2].map((a) => Math.max(...balls.map((b) => b[a] + b[3] * pad)));
  const center = lo.map((l, a) => (l + hi[a]) / 2);
  const size = Math.max(...hi.map((h, a) => h - lo[a])) * 1.1;
  const mc = new MarchingCubes(resolution, material, false, false, 120000);
  mc.isolation = 80;
  mc.reset();
  for (const [x, y, z, r] of balls) {
    const rn = (r * 0.82) / size; // fields add up where balls overlap; shrink a little so the sum lands near r
    mc.addBall((x - center[0]) / size + 0.5, (y - center[1]) / size + 0.5, (z - center[2]) / size + 0.5, 92 * rn * rn, 12);
  }
  mc.update();
  mc.position.set(center[0], center[1], center[2]);
  mc.scale.setScalar(size / 2);
  return mc;
}

/** Soft studio reflections without downloading an HDR: three's procedural room. */
function Studio() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** The koban coin's face: "招財" in ink on gold, drawn with the system's CJK font (no font download). */
function useCoinTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 360;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 256, 360);
    grad.addColorStop(0, "#e3202b");
    grad.addColorStop(1, "#9e0b12");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 360);
    g.fillStyle = "#ffd25a";
    g.font = "900 120px 'PingFang SC','Hiragino Sans GB','Noto Sans CJK SC','Microsoft YaHei',serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("招", 128, 105);
    g.fillText("財", 128, 250);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

// --- the figure, in world units (ground at y = 0, facing +z, the flexing arm on the viewer's right) ---

const BODY: Ball[] = [
  [0, 1.0, 0, 0.78], // torso
  [0, 1.45, 0.05, 0.62], // chest
  [0, 0.82, 0.38, 0.55], // belly
  [-0.55, 0.55, 0.12, 0.5], // haunches
  [0.55, 0.55, 0.12, 0.5],
  [-0.62, 0.3, 0.35, 0.3],
  [0.62, 0.3, 0.35, 0.3],
  [-0.4, 0.13, 0.62, 0.22], // feet
  [-0.22, 0.12, 0.68, 0.18],
  [0.4, 0.13, 0.62, 0.22],
  [0.22, 0.12, 0.68, 0.18],
  [0, 1.85, 0.05, 0.45], // neck
  [-0.62, 1.5, 0.2, 0.32], // the paw holding the coin: shoulder → upper arm → paw on the coin's rim
  [-0.86, 1.32, 0.55, 0.26],
  [-0.82, 1.42, 0.92, 0.22],
  [-0.64, 1.5, 1.06, 0.19],
  [0.72, 1.62, 0.05, 0.5], // deltoid of the big arm, part of the torso
  [-0.62, 0.95, -0.55, 0.16], // tail curling up the back
  [-0.8, 1.2, -0.45, 0.14],
  [-0.85, 1.45, -0.25, 0.12],
];

const HEAD: Ball[] = [
  [0, 0, 0, 0.86], // cranium
  [-0.46, -0.22, 0.32, 0.42], // cheeks
  [0.46, -0.22, 0.32, 0.42],
  [0, -0.24, 0.6, 0.27], // muzzle
  [0, -0.44, 0.44, 0.24], // chin
  ...[-1, 1].flatMap((side): Ball[] => [
    [side * 0.48, 0.52, -0.02, 0.3], // ears grow out of the head, no seam
    [side * 0.6, 0.78, -0.04, 0.21],
    [side * 0.7, 0.98, -0.05, 0.13],
    [side * 0.75, 1.1, -0.05, 0.07],
  ]),
];

// the big arm from the shoulder (its group origin) up to the elbow: bicep, triceps, brachialis
const UPPER_ARM: Ball[] = [
  [0, 0, 0, 0.42],
  [0.3, 0.32, 0.18, 0.52], // bicep peak
  [0.42, 0.18, -0.2, 0.44], // triceps
  [0.55, 0.5, 0, 0.42],
  [0.72, 0.68, 0.02, 0.36],
];
const ELBOW: [number, number, number] = [0.78, 0.74, 0.02];

// forearm (from the elbow, its group origin) up to the fist, flexors swelling near the elbow
const FOREARM: Ball[] = [
  [0, 0, 0, 0.36],
  [0.06, 0.32, 0.12, 0.4],
  [-0.1, 0.42, 0, 0.36],
  [0, 0.75, 0.02, 0.32],
  [0, 1.0, 0.02, 0.28],
];
const FIST: Ball[] = [
  [0, 0, 0, 0.42],
  [0, 0.08, 0.18, 0.34],
  [-0.24, 0.22, 0.26, 0.14], // knuckles
  [-0.08, 0.26, 0.3, 0.14],
  [0.08, 0.26, 0.3, 0.14],
  [0.24, 0.22, 0.26, 0.14],
  [-0.3, -0.05, 0.25, 0.16], // thumb wrapped over
];

type Coin = { mesh: THREE.Mesh; v: THREE.Vector3; spin: number; age: number };
type Mood = "happy" | "surprised" | "angry";

function Cat({ signals }: { signals: React.RefObject<CatSignals> }) {
  const mats = useMemo(() => ({ gold: gold(), red: lacquer(), ink: ink(), blush: blush() }), []);
  const coinFace = useCoinTexture();
  const shapes = useMemo(
    () => ({
      body: sculpt(BODY, mats.gold, 64),
      head: sculpt(HEAD, mats.gold, 48),
      upper: sculpt(UPPER_ARM, mats.gold, 44),
      forearm: sculpt(FOREARM, mats.gold, 40),
      fist: sculpt(FIST, mats.gold, 40),
    }),
    [mats],
  );

  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  const forearm = useRef<THREE.Group>(null);
  const fist = useRef<THREE.Group>(null);
  const coins = useRef<THREE.Group>(null);
  const faces = useRef<Record<Mood, THREE.Group | null>>({ happy: null, surprised: null, angry: null });

  // springs (value + velocity) and timers, advanced in useFrame
  const s = useRef({
    squash: 0,
    squashV: 0,
    pump: 0,
    tantrum: 0,
    surprise: 0,
    yaw: 0,
    yawV: 0,
    pitch: 0,
    pitchV: 0,
    wrist: 0,
    wristV: 0,
    seenPoke: 0,
    seenTantrum: 0,
    face: { happy: 1, surprised: 0, angry: 0 } as Record<Mood, number>,
    list: [] as Coin[],
  });
  const coinGeo = useMemo(() => new THREE.CylinderGeometry(0.16, 0.16, 0.04, 28), []);

  const burst = () => {
    for (let i = 0; i < 9; i++) {
      const mesh = new THREE.Mesh(coinGeo, mats.gold);
      mesh.position.set(0.3 + (Math.random() - 0.5) * 0.6, 2.6, 0.4);
      coins.current!.add(mesh);
      s.current.list.push({
        mesh,
        v: new THREE.Vector3((Math.random() - 0.5) * 3.2, 3 + Math.random() * 2.2, 0.6 + Math.random() * 1.2),
        spin: (Math.random() - 0.5) * 18,
        age: 0,
      });
    }
  };

  // damped spring step: critically-ish damped, with a little overshoot for life
  const spring = (x: number, v: number, target: number, k: number, d: number, dt: number) => {
    v += ((target - x) * k - v * d) * dt;
    return [x + v * dt, v];
  };

  useFrame((state, dt) => {
    const st = s.current;
    const sig = signals.current;
    const t = state.clock.elapsedTime;
    dt = Math.min(dt, 1 / 30);
    const idle = sig.still ? 0 : 1;

    if (sig.poke !== st.seenPoke) {
      st.seenPoke = sig.poke;
      st.squashV -= 7;
      st.pump = 1;
      st.surprise = 1;
      st.wristV += 14; // the fist lags behind and swings through
      burst();
    }
    if (sig.tantrum !== st.seenTantrum) {
      st.seenTantrum = sig.tantrum;
      st.tantrum = 1;
    }

    [st.squash, st.squashV] = spring(st.squash, st.squashV, 0, 170, 10, dt);
    st.pump = Math.max(0, st.pump - dt * 1.3);
    st.surprise = Math.max(0, st.surprise - dt * 1.6);
    st.tantrum = Math.max(0, st.tantrum - dt * 0.4);

    // body: jelly squash, breathing, a lazy sway
    const breathe = Math.sin(t * 2) * 0.012 * idle;
    body.current!.scale.set(1 - st.squash * 0.32, 1 + st.squash + breathe, 1 - st.squash * 0.32);
    body.current!.rotation.z = Math.sin(t * 0.9) * 0.025 * idle;

    // beckoning arm: an eased pendulum (lingers at the ends like the real figurine), faster when pumped
    const phase = t * (1.9 + st.pump * 7);
    const swing = Math.sin(phase) * Math.abs(Math.sin(phase)) ** 0.35; // softened sine: slower turns, quicker middle
    const beckonAmp = (0.22 + st.pump * 0.2) * Math.max(idle, st.pump > 0 ? 1 : 0);
    forearm.current!.rotation.x = -0.12 + swing * beckonAmp;
    // the fist follows through on a spring
    [st.wrist, st.wristV] = spring(st.wrist, st.wristV, swing * beckonAmp * 0.6, 90, 9, dt);
    fist.current!.rotation.x = st.wrist;
    // flex: the whole arm lifts and swells a bit when pumped
    const flex = st.pump * Math.abs(Math.sin(t * 12));
    arm.current!.rotation.z = flex * 0.12;
    arm.current!.scale.setScalar(1 + flex * 0.08);

    // head: springs toward the pointer (with overshoot), idle tilt, angry shake
    const shake = st.tantrum > 0.05 ? Math.sin(t * 55) * 0.1 * Math.min(1, st.tantrum * 2) : 0;
    [st.yaw, st.yawV] = spring(st.yaw, st.yawV, sig.look.x * 0.5, 60, 7, dt);
    [st.pitch, st.pitchV] = spring(st.pitch, st.pitchV, -sig.look.y * 0.28, 60, 7, dt);
    head.current!.rotation.set(st.pitch, st.yaw + shake, Math.sin(t * 0.7) * 0.06 * idle - st.squash * 0.2);

    // expression: angry while in a tantrum, surprised right after a poke, happy otherwise
    const mood: Mood = st.tantrum > 0.05 ? "angry" : st.surprise > 0.3 ? "surprised" : "happy";
    (Object.keys(st.face) as Mood[]).forEach((m) => {
      st.face[m] += ((m === mood ? 1 : 0) - st.face[m]) * Math.min(1, dt * 14);
      const g = faces.current[m];
      if (g) {
        g.visible = st.face[m] > 0.02;
        g.scale.set(1, Math.max(0.01, st.face[m]), 1); // a blink-like swap
        g.position.set(sig.look.x * 0.09, sig.look.y * 0.05, 0); // eyes slide toward the cursor on the face
      }
    });
    mats.blush.opacity = st.face.angry * 0.55;

    root.current!.position.y = Math.sin(t * 1.6) * 0.04 * idle;
    root.current!.rotation.z = shake * 0.35;

    // coins: fly out, fall, shrink away
    st.list = st.list.filter((c) => {
      c.age += dt;
      c.v.y -= 9.8 * dt;
      c.mesh.position.addScaledVector(c.v, dt);
      c.mesh.rotation.x += c.spin * dt;
      c.mesh.rotation.z += c.spin * 0.5 * dt;
      const left = 1.3 - c.age;
      c.mesh.scale.setScalar(Math.max(0, Math.min(1, left * 2)));
      if (left > 0) return true;
      coins.current!.remove(c.mesh);
      return false;
    });
  });

  const I = mats.ink;
  return (
    <group ref={root} position={[-0.5, 0, 0]}>
      <group ref={body}>
        <primitive object={shapes.body} />

        {/* red collar + gold bell */}
        <mesh material={mats.red} position={[0, 1.6, 0.14]} rotation={[Math.PI / 2 - 0.5, 0, 0]} scale={[1, 1, 0.95]}>
          <torusGeometry args={[0.7, 0.1, 18, 64]} />
        </mesh>
        <mesh material={mats.gold} position={[0, 1.38, 0.86]}>
          <sphereGeometry args={[0.17, 32, 32]} />
        </mesh>

        {/* koban coin held up by the left paw */}
        <group position={[-0.38, 0.86, 1.14]} rotation={[-0.08, 0.16, 0.1]}>
          <mesh material={mats.gold} rotation={[Math.PI / 2, 0, 0]} scale={[0.72, 1, 1]}>
            <cylinderGeometry args={[0.6, 0.6, 0.12, 64]} />
          </mesh>
          <mesh position={[0, 0, 0.065]} scale={[0.72, 1, 1]}>
            <circleGeometry args={[0.52, 64]} />
            <meshPhysicalMaterial map={coinFace} roughness={0.45} clearcoat={0.5} envMapIntensity={0.25} />
          </mesh>
        </group>

        {/* head */}
        <group ref={head} position={[0, 2.38, 0.1]}>
          <primitive object={shapes.head} />
          {[-1, 1].map((side) => (
            <mesh key={side} material={mats.red} position={[side * 0.6, 0.8, 0.17]} rotation={[0.2, 0, -side * 0.38]} scale={[0.6, 1, 0.25]}>
              <sphereGeometry args={[0.24, 24, 24]} />
            </mesh>
          ))}

          {/* happy: closed ^ ^ eyes, smile */}
          <group ref={(g) => void (faces.current.happy = g)}>
            {[-0.33, 0.33].map((x) => (
              <mesh key={x} material={I} position={[x, 0.1, 0.8]} rotation={[-0.2, 0, 0]}>
                <torusGeometry args={[0.12, 0.028, 12, 28, Math.PI]} />
              </mesh>
            ))}
            <mesh material={mats.red} position={[0, -0.36, 0.82]} rotation={[0.3, 0, Math.PI]}>
              <torusGeometry args={[0.12, 0.022, 10, 28, Math.PI]} />
            </mesh>
          </group>

          {/* surprised: round eyes, little "o" mouth */}
          <group ref={(g) => void (faces.current.surprised = g)} visible={false}>
            {[-0.33, 0.33].map((x) => (
              <mesh key={x} material={I} position={[x, 0.1, 0.8]} scale={[1, 1.2, 0.5]}>
                <sphereGeometry args={[0.1, 20, 20]} />
              </mesh>
            ))}
            <mesh material={I} position={[0, -0.38, 0.82]} rotation={[0.3, 0, 0]}>
              <torusGeometry args={[0.07, 0.022, 10, 24]} />
            </mesh>
          </group>

          {/* angry: slanted brows over squinting eyes, a frown, red cheeks */}
          <group ref={(g) => void (faces.current.angry = g)} visible={false}>
            {[-1, 1].map((side) => (
              <group key={side}>
                <mesh material={I} position={[side * 0.33, 0.26, 0.8]} rotation={[0, 0, side * 0.45]}>
                  <boxGeometry args={[0.3, 0.05, 0.05]} />
                </mesh>
                <mesh material={I} position={[side * 0.33, 0.08, 0.81]} rotation={[0, 0, side * 0.12]}>
                  <boxGeometry args={[0.2, 0.045, 0.04]} />
                </mesh>
                <mesh material={mats.blush} position={[side * 0.5, -0.12, 0.66]} scale={[1, 0.6, 0.3]}>
                  <sphereGeometry args={[0.13, 20, 20]} />
                </mesh>
              </group>
            ))}
            <mesh material={I} position={[0, -0.46, 0.8]} rotation={[0.3, 0, 0]}>
              <torusGeometry args={[0.12, 0.022, 10, 28, Math.PI]} />
            </mesh>
          </group>

          {/* nose + whiskers */}
          <mesh material={mats.red} position={[0, -0.18, 0.93]} scale={[1.3, 0.9, 0.8]}>
            <sphereGeometry args={[0.065, 20, 20]} />
          </mesh>
          {[-1, 1].flatMap((side) =>
            [-0.07, 0.03, 0.13].map((dy) => (
              <mesh
                key={`${side}${dy}`}
                material={mats.red}
                position={[side * 0.62, -0.24 + dy, 0.74]}
                rotation={[0, side * 0.6, Math.PI / 2 + side * dy * 1.5]}
              >
                <cylinderGeometry args={[0.01, 0.01, 0.34, 8]} />
              </mesh>
            )),
          )}
        </group>

        {/* the big flexing arm: shoulder → (upper arm) → elbow pivot → forearm → fist */}
        <group ref={arm} position={[0.78, 1.72, 0.05]}>
          <primitive object={shapes.upper} />
          <group ref={forearm} position={ELBOW}>
            <primitive object={shapes.forearm} />
            <group ref={fist} position={[0, 1.28, 0.02]}>
              <primitive object={shapes.fist} />
              <mesh material={mats.red} position={[0, -0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.27, 0.07, 14, 40]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
      <group ref={coins} />
    </group>
  );
}

/** The lucky-cat mascot in 3D: idle beckoning, looks at the pointer, squash + coin burst on `signals.poke`. */
export default function LuckyCat3D({ signals, running }: { signals: React.RefObject<CatSignals>; running: boolean }) {
  return (
    <Canvas
      frameloop={running ? "always" : "never"}
      dpr={[1, 2]}
      camera={{ position: [0.35, 2.2, 10.2], fov: 30 }}
      gl={{ antialias: true, alpha: true }}
      onCreated={({ camera }) => camera.lookAt(0.35, 2.0, 0)}
    >
      <Studio />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 6, 5]} intensity={1.6} />
      <directionalLight position={[-4, 2, 3]} intensity={0.5} color="#ffd9a0" />
      <Cat signals={signals} />
      <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={7} blur={2.6} far={3} resolution={256} />
    </Canvas>
  );
}
