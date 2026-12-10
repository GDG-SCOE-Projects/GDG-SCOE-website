"use client";

import { Environment, Float, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { MathUtils } from "three";

type Vec3 = [number, number, number];
type Capsule = { color: string; pos: Vec3; rot: Vec3; drift: [number, number] };

/** One capsule per domain, in its Google colour. Positions are hand-placed for balance, not random. */
const CAPSULES: Capsule[] = [
  { color: "#4285f4", pos: [1.9, 1.05, 0.2], rot: [0.2, 0.3, 0.8], drift: [1.2, 0.9] },
  { color: "#ea4335", pos: [3.6, -0.35, -0.9], rot: [-0.3, 0.1, -0.7], drift: [1.6, -0.6] },
  { color: "#fbbc04", pos: [1.35, -1.55, 0.6], rot: [0.5, -0.2, 0.55], drift: [0.9, -1.4] },
  { color: "#34a853", pos: [3.05, 1.75, -1.6], rot: [-0.1, 0.4, -0.35], drift: [1.4, 1.5] },
];

function Capsules({ scrollRef }: { scrollRef: React.RefObject<number> }) {
  const group = useRef<Group>(null);
  const items = useRef<(Group | null)[]>([]);
  const { pointer, viewport } = useThree();
  const narrow = viewport.aspect < 1; // portrait: move the cluster up and out of the headline

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    // Follow the cursor a little: the scene leans toward it.
    g.rotation.y = MathUtils.damp(g.rotation.y, pointer.x * 0.22, 3, delta);
    g.rotation.x = MathUtils.damp(g.rotation.x, -pointer.y * 0.14, 3, delta);
    // Scrolling away from the hero pushes the capsules apart and up.
    const s = scrollRef.current ?? 0;
    items.current.forEach((item, i) => {
      if (!item) return;
      const c = CAPSULES[i]!;
      item.position.x = MathUtils.damp(item.position.x, c.pos[0] + c.drift[0] * s * 2.2, 4, delta);
      item.position.y = MathUtils.damp(item.position.y, c.pos[1] + c.drift[1] * s * 2.2 + s * 1.2, 4, delta);
    });
  });

  return (
    <group ref={group} position={[narrow ? -1.6 : 0, narrow ? 1.2 : 0, 0]} scale={narrow ? 0.7 : 1}>
      {CAPSULES.map((c, i) => (
        <Float key={c.color} speed={1.1 + i * 0.15} rotationIntensity={0.5} floatIntensity={0.7}>
          <group
            ref={(el) => {
              items.current[i] = el;
            }}
            position={c.pos}
            rotation={c.rot}
          >
            <mesh>
              <capsuleGeometry args={[0.42, 1.35, 16, 48]} />
              <meshPhysicalMaterial color={c.color} roughness={0.18} metalness={0.05} clearcoat={1} clearcoatRoughness={0.08} />
            </mesh>
          </group>
        </Float>
      ))}
    </group>
  );
}

export default function HeroScene({ scrollRef }: { scrollRef: React.RefObject<number> }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 8], fov: 35 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden
    >
      <ambientLight intensity={0.15} />
      <Capsules scrollRef={scrollRef} />
      {/* Studio lighting built from shapes — no HDR download needed. */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 5, -2]} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[-5, 0, 3]} scale={[2, 8, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="ring" intensity={2} position={[4, 1, 6]} scale={3} />
        <Lightformer form="rect" intensity={0.6} position={[0, -4, 4]} scale={[10, 1, 1]} />
      </Environment>
    </Canvas>
  );
}
