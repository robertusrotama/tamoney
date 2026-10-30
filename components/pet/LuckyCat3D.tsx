"use client";

import { ContactShadows, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/** What the host asks the cat to do; bump the numbers to fire one-shots. */
export type CatSignals = { poke: number; tantrum: number; still: boolean };

// Materials: polished gold figurine (reference 1) with soft clay-render light (reference 3).
const gold = () =>
  new THREE.MeshPhysicalMaterial({ color: "#e9a51c", metalness: 0.92, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.15 });
const red = () => new THREE.MeshPhysicalMaterial({ color: "#d3121c", metalness: 0.1, roughness: 0.38, clearcoat: 0.6 });
// ink-black eyes: a dim environment so they never mirror the studio
const black = () => new THREE.MeshPhysicalMaterial({ color: "#050506", metalness: 0, roughness: 0.22, clearcoat: 0.35, envMapIntensity: 0.12 });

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

/** "招財" in gold on red, drawn with the system's CJK font (no font download). */
function usePlaqueTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 384;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 256, 384);
    grad.addColorStop(0, "#e2202a");
    grad.addColorStop(1, "#a50d14");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 384);
    g.fillStyle = "#ffd75e";
    g.font = "900 140px 'PingFang SC','Hiragino Sans GB','Noto Sans CJK SC','Microsoft YaHei',serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("招", 128, 112);
    g.fillText("財", 128, 270);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

type Coin = { mesh: THREE.Mesh; v: THREE.Vector3; spin: number; age: number };

function Cat({ signals }: { signals: React.RefObject<CatSignals> }) {
  const mats = useMemo(() => ({ gold: gold(), red: red(), black: black() }), []);
  const plaque = usePlaqueTexture();
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const forearm = useRef<THREE.Group>(null);
  const bicep = useRef<THREE.Mesh>(null);
  const coins = useRef<THREE.Group>(null);

  // springs and one-shot timers, all advanced in useFrame
  const s = useRef({ squash: 0, squashV: 0, pump: 0, tantrum: 0, seenPoke: 0, seenTantrum: 0, yaw: 0, yawV: 0, list: [] as Coin[] });
  const coinGeo = useMemo(() => new THREE.CylinderGeometry(0.16, 0.16, 0.04, 28), []);

  const burst = () => {
    for (let i = 0; i < 9; i++) {
      const mesh = new THREE.Mesh(coinGeo, mats.gold);
      mesh.position.set(0.2 + (Math.random() - 0.5) * 0.6, 2.4, 0.4);
      coins.current!.add(mesh);
      s.current.list.push({
        mesh,
        v: new THREE.Vector3((Math.random() - 0.5) * 3.2, 3 + Math.random() * 2.2, 0.6 + Math.random() * 1.2),
        spin: (Math.random() - 0.5) * 18,
        age: 0,
      });
    }
  };

  useFrame((state, dt) => {
    const st = s.current;
    const sig = signals.current;
    const t = state.clock.elapsedTime;
    dt = Math.min(dt, 1 / 30);

    if (sig.poke !== st.seenPoke) {
      st.seenPoke = sig.poke;
      st.squashV -= 7; // squash down, spring back with a little stretch
      st.pump = 1;
      burst();
    }
    if (sig.tantrum !== st.seenTantrum) {
      st.seenTantrum = sig.tantrum;
      st.tantrum = 1;
    }

    // squash & stretch spring
    st.squashV += (-st.squash * 170 - st.squashV * 11) * dt;
    st.squash += st.squashV * dt;
    st.pump = Math.max(0, st.pump - dt * 1.4);
    st.tantrum = Math.max(0, st.tantrum - dt * 0.9);

    const idle = sig.still ? 0 : 1;
    const breathe = Math.sin(t * 2) * 0.012 * idle;
    body.current!.scale.set(1 - st.squash * 0.35, 1 + st.squash + breathe, 1 - st.squash * 0.35);

    // maneki-neko beckon: the forearm swings toward you and back; faster while pumped
    const beckon = Math.sin(t * (2.2 + st.pump * 9)) * (0.28 + st.pump * 0.25) * Math.max(idle, st.pump > 0 ? 1 : 0);
    forearm.current!.rotation.x = -0.15 + beckon;
    bicep.current!.scale.setScalar(1 + st.pump * 0.22 * Math.abs(Math.sin(t * 14)));

    // head follows the pointer, shakes in a tantrum
    const shake = st.tantrum > 0 ? Math.sin(t * 60) * 0.12 * st.tantrum : 0;
    head.current!.rotation.y += (state.pointer.x * 0.45 + shake - head.current!.rotation.y) * Math.min(1, dt * 8);
    head.current!.rotation.x += (-state.pointer.y * 0.25 - head.current!.rotation.x) * Math.min(1, dt * 8);
    root.current!.position.y = Math.sin(t * 1.6) * 0.04 * idle;
    root.current!.rotation.z = shake * 0.4;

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

  const G = mats.gold;
  return (
    <group ref={root} position={[-0.35, 0, 0]}>
      <group ref={body}>
        {/* body, belly, feet */}
        <mesh material={G} position={[0, 0.95, 0]} scale={[1.05, 0.95, 0.9]}>
          <sphereGeometry args={[1, 48, 48]} />
        </mesh>
        <mesh material={G} position={[0, 0.75, 0.42]} scale={[0.85, 0.75, 0.6]}>
          <sphereGeometry args={[0.8, 40, 40]} />
        </mesh>
        {[-0.48, 0.48].map((x) => (
          <mesh key={x} material={G} position={[x, 0.16, 0.62]} scale={[1, 0.65, 1.25]}>
            <sphereGeometry args={[0.28, 32, 32]} />
          </mesh>
        ))}
        {/* tail curling up the left side */}
        <mesh material={G} position={[-0.95, 0.55, -0.35]} rotation={[0.3, 0.6, 1.1]}>
          <torusGeometry args={[0.38, 0.1, 20, 40, Math.PI * 1.1]} />
        </mesh>

        {/* collar + bell */}
        <mesh material={mats.red} position={[0, 1.6, 0]} rotation={[Math.PI / 2 - 0.12, 0, 0]} scale={[1, 0.92, 1]}>
          <torusGeometry args={[0.76, 0.09, 20, 64]} />
        </mesh>
        <mesh material={G} position={[0, 1.42, 0.78]}>
          <sphereGeometry args={[0.16, 32, 32]} />
        </mesh>

        {/* head */}
        <group ref={head} position={[0, 2.28, 0.05]}>
          <mesh material={G} scale={[1.12, 0.94, 0.95]}>
            <sphereGeometry args={[0.95, 56, 56]} />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.6, 0.72, -0.05]} rotation={[0, 0, -side * 0.38]}>
              <mesh material={G}>
                <coneGeometry args={[0.32, 0.55, 40]} />
              </mesh>
              <mesh material={mats.red} position={[0, -0.02, 0.1]} scale={[0.62, 0.7, 0.4]}>
                <coneGeometry args={[0.32, 0.55, 40]} />
              </mesh>
            </group>
          ))}
          {/* happy closed eyes ^ ^, like the sticker */}
          {[-0.36, 0.36].map((x) => (
            <mesh key={x} material={mats.black} position={[x, 0.1, 0.86]} rotation={[-0.15, 0, 0]}>
              <torusGeometry args={[0.13, 0.03, 14, 32, Math.PI]} />
            </mesh>
          ))}
          {/* nose, smile, whiskers */}
          <mesh material={mats.red} position={[0, -0.2, 0.9]} scale={[1.3, 1, 1]}>
            <sphereGeometry args={[0.07, 20, 20]} />
          </mesh>
          <mesh material={mats.red} position={[0, -0.3, 0.86]} rotation={[0.25, 0, Math.PI]}>
            <torusGeometry args={[0.13, 0.022, 12, 32, Math.PI]} />
          </mesh>
          {[-1, 1].flatMap((side) =>
            [-0.08, 0.02, 0.12].map((dy) => (
              <mesh
                key={`${side}${dy}`}
                material={mats.red}
                position={[side * 0.62, -0.22 + dy, 0.72]}
                rotation={[0, side * 0.6, Math.PI / 2 + side * dy * 1.5]}
              >
                <cylinderGeometry args={[0.012, 0.012, 0.34, 8]} />
              </mesh>
            )),
          )}
        </group>

        {/* the big flexing arm: shoulder → bicep (pumps) → elbow → forearm (beckons) → fist */}
        <group position={[0.82, 1.3, 0.1]}>
          <mesh material={G} position={[0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.36, 0.7, 12, 32]} />
          </mesh>
          <mesh ref={bicep} material={G} position={[0.5, 0.22, 0.06]} scale={[1.25, 0.9, 0.9]}>
            <sphereGeometry args={[0.45, 40, 40]} />
          </mesh>
          <group ref={forearm} position={[1.05, 0.05, 0]}>
            {/* elbow joins the upper arm, the forearm swells toward the fist */}
            <mesh material={G}>
              <sphereGeometry args={[0.37, 36, 36]} />
            </mesh>
            <mesh material={G} position={[0, 0.62, 0]}>
              <capsuleGeometry args={[0.3, 0.85, 12, 32]} />
            </mesh>
            <mesh material={G} position={[0.05, 0.85, 0.04]} scale={[1, 1.4, 1]}>
              <sphereGeometry args={[0.33, 32, 32]} />
            </mesh>
            <group position={[0, 1.38, 0.02]}>
              <mesh material={G} scale={[1.1, 0.85, 0.95]}>
                <sphereGeometry args={[0.4, 40, 40]} />
              </mesh>
              {[-0.24, -0.08, 0.08, 0.24].map((x) => (
                <mesh key={x} material={G} position={[x, 0.18, 0.28]}>
                  <sphereGeometry args={[0.11, 20, 20]} />
                </mesh>
              ))}
              <mesh material={mats.red} position={[0, -0.28, 0.12]} scale={[1.1, 0.35, 0.9]}>
                <sphereGeometry args={[0.24, 24, 24]} />
              </mesh>
            </group>
          </group>
        </group>

        {/* the other paw holding the 招財 plaque */}
        <group position={[-0.3, 0.72, 0.9]} rotation={[-0.08, 0.12, 0.1]}>
          <RoundedBox args={[0.82, 1.18, 0.12]} radius={0.06} smoothness={4} material={G} />
          <mesh position={[0, 0, 0.065]}>
            <planeGeometry args={[0.66, 1.0]} />
            <meshPhysicalMaterial map={plaque} roughness={0.35} clearcoat={0.6} />
          </mesh>
          <mesh material={G} position={[-0.3, 0.5, 0.12]}>
            <sphereGeometry args={[0.24, 32, 32]} />
          </mesh>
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
      camera={{ position: [0.2, 2.1, 8.6], fov: 30 }}
      gl={{ antialias: true, alpha: true }}
      onCreated={({ camera }) => camera.lookAt(0.2, 1.65, 0)}
    >
      <Studio />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 6, 5]} intensity={1.6} />
      <directionalLight position={[-4, 2, 3]} intensity={0.5} color="#ffd9a0" />
      <Cat signals={signals} />
      <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={6} blur={2.6} far={3} resolution={256} />
    </Canvas>
  );
}
