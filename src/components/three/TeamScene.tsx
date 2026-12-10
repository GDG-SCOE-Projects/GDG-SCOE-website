"use client";

import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  MathUtils,
  ShaderMaterial,
  type CanvasTexture,
  type Group,
  type Mesh,
  type Points,
} from "three";
import { wheel } from "@/components/team/data";
import { TILE_H, TILE_W, makeGroupTexture, makeTileTexture } from "@/components/team/tileTexture";

/**
 * The team wheel. Every group title and person sits on a helix around a black core.
 * Scrolling turns the helix so each tile in turn comes to the front, flat and readable.
 * As tiles swing round the sides they curve and twist; going round the back they fall
 * inward toward the core and vanish behind it — a black hole drawing them in.
 */
const PER_TURN = 8;
const STEP = (Math.PI * 2) / PER_TURN;
const RADIUS = 3.7;
const RISE = 0.95;
const TILE_WIDTH = 1.55;
const TILE_HEIGHT = TILE_WIDTH * (TILE_H / TILE_W);
const CORE_RADIUS = 1.05;
/** The wheel sits right of the heading; with a panel open it slides left to make room. */
const OFFSET_X = { idle: 1.9, selected: -0.9 };

const DOMAIN_HEXES = ["#4285f4", "#ea4335", "#fbbc04", "#34a853"];

// ─── Tile material: bends and swirls with its position on the wheel ──────────

const tileVertex = /* glsl */ `
  uniform float uBend;   // 0 at the front, up to 1 at the back
  uniform float uSwirl;  // signed: which way the tile is being pulled
  varying vec2 vUv;
  varying float vShade;
  void main() {
    vUv = uv;
    vec3 p = position;
    // Swirl: rotate each point about the tile centre, more the further it is from the centre.
    float r = length(p.xy);
    float a = uSwirl * r * r * 0.55;
    p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
    // Bend: curve the tile away from the viewer, like paper wrapping round the hole.
    p.z -= uBend * p.x * p.x * 0.6;
    vShade = 1.0 - uBend * 0.45 * smoothstep(0.0, 0.9, abs(p.x));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const tileFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vShade;
  void main() {
    vec4 c = uHasMap > 0.5 ? texture2D(uMap, vUv) : vec4(0.063, 0.063, 0.063, 1.0);
    float alpha = c.a * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(c.rgb * vShade, alpha);
    #include <colorspace_fragment>
  }
`;

function makeTileMaterial() {
  return new ShaderMaterial({
    uniforms: { uMap: { value: null }, uHasMap: { value: 0 }, uOpacity: { value: 0 }, uBend: { value: 0 }, uSwirl: { value: 0 } },
    vertexShader: tileVertex,
    fragmentShader: tileFragment,
    transparent: true,
    depthWrite: false,
  });
}

// ─── The core: a black sphere, a photon ring, and an accretion disk ──────────

/** Small seeded PRNG so the disk is identical on every load (and render stays pure). */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Core() {
  const disk = useRef<Points>(null);
  const ring = useRef<Mesh>(null);

  const { geometry, material } = useMemo(() => {
    const count = 3200;
    const random = seeded(20262027);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const c = new Color();
    for (let i = 0; i < count; i++) {
      // Denser near the inner edge; inner particles orbit faster (like a real disk).
      const r = CORE_RADIUS * 1.25 + Math.pow(random(), 1.8) * 2.4;
      const a = random() * Math.PI * 2;
      pos.set([Math.cos(a) * r, (random() - 0.5) * 0.06 * r, Math.sin(a) * r], i * 3);
      c.set(DOMAIN_HEXES[i % 4]!).lerp(new Color("#ffffff"), Math.max(0, 1 - (r - CORE_RADIUS) / 1.2) * 0.7);
      col.set([c.r, c.g, c.b], i * 3);
      speed[i] = 0.9 / Math.pow(r, 1.5);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos, 3));
    g.setAttribute("color", new BufferAttribute(col, 3));
    g.setAttribute("speed", new BufferAttribute(speed, 1));
    const m = new ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float speed;
        attribute vec3 color;
        uniform float uTime;
        varying vec3 vColor;
        varying float vFade;
        void main() {
          vColor = color;
          float a = uTime * speed;
          vec3 p = vec3(position.x * cos(a) - position.z * sin(a), position.y, position.x * sin(a) + position.z * cos(a));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vFade = smoothstep(${(CORE_RADIUS * 1.2).toFixed(2)}, ${(CORE_RADIUS * 1.6).toFixed(2)}, length(position.xz));
          gl_PointSize = 3.4 * (8.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vFade;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(vColor * 1.25, (1.0 - d * 2.0) * vFade);
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    return { geometry: g, material: m };
  }, []);

  const ringMaterial = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv - 0.5;
            float r = length(p) * 2.0;
            float glow = exp(-pow((r - 0.62) * 9.0, 2.0)) + 0.35 * exp(-pow((r - 0.62) * 3.0, 2.0));
            float ang = atan(p.y, p.x);
            vec3 c1 = vec3(0.26,0.52,0.96), c2 = vec3(0.92,0.26,0.21), c3 = vec3(0.98,0.74,0.02), c4 = vec3(0.20,0.66,0.33);
            float t = fract((ang / 6.2831) + uTime * 0.03) * 4.0;
            vec3 c = t < 1.0 ? mix(c1,c2,t) : t < 2.0 ? mix(c2,c3,t-1.0) : t < 3.0 ? mix(c3,c4,t-2.0) : mix(c4,c1,t-3.0);
            c = mix(vec3(1.0), c, 0.55);
            gl_FragColor = vec4(c * glow, glow * 0.9);
          }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [],
  );

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
    ringMaterial.dispose();
  }, [geometry, material, ringMaterial]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (disk.current) (disk.current.material as ShaderMaterial).uniforms.uTime!.value = t;
    if (ring.current) {
      (ring.current.material as ShaderMaterial).uniforms.uTime!.value = t;
      ring.current.quaternion.copy(state.camera.quaternion); // the halo always faces the viewer
    }
  });

  return (
    <group position={[0, 0, -0.6]}>
      <points ref={disk} geometry={geometry} material={material} rotation={[1.25, 0, 0.18]} renderOrder={1} />
      <mesh ref={ring} material={ringMaterial} renderOrder={2}>
        <planeGeometry args={[CORE_RADIUS * 3.4, CORE_RADIUS * 3.4]} />
      </mesh>
      {/* The event horizon: pure black, writes depth, so anything passing behind it disappears. */}
      <mesh renderOrder={0}>
        <sphereGeometry args={[CORE_RADIUS, 48, 48]} />
        <meshBasicMaterial color="#000000" />
      </mesh>
    </group>
  );
}

// ─── The helix of tiles ──────────────────────────────────────────────────────

type Props = {
  progress: MotionValue<number>;
  /** Wheel index of the open person, if any. */
  selected: number | null;
  onSelect: (wheelIndex: number) => void;
  onHover: (wheelIndex: number | null) => void;
};

function Helix({ progress, selected, onSelect, onHover }: Props) {
  const anchor = useRef<Group>(null);
  const helix = useRef<Group>(null);
  const tiles = useRef<(Mesh | null)[]>([]);
  const front = useRef(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const materials = useMemo(() => wheel.map(() => makeTileMaterial()), []);

  useEffect(() => {
    let cancelled = false;
    const made: CanvasTexture[] = [];
    wheel.forEach((item, i) => {
      const make = item.kind === "group" ? makeGroupTexture(item.group) : makeTileTexture(item.member);
      make.then((t) => {
        made.push(t);
        if (cancelled) return;
        materials[i]!.uniforms.uMap!.value = t;
        materials[i]!.uniforms.uHasMap!.value = 1;
      });
    });
    return () => {
      cancelled = true;
      made.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    };
  }, [materials]);

  const last = wheel.length - 1;

  useFrame((state, delta) => {
    const a = anchor.current;
    const g = helix.current;
    if (!a || !g) return;
    front.current = MathUtils.damp(front.current, progress.get() * last, 5, delta);
    const f = front.current;
    g.rotation.y = -f * STEP;
    g.position.y = f * RISE;
    a.position.x = MathUtils.damp(a.position.x, selected === null ? OFFSET_X.idle : OFFSET_X.selected, 4, delta);
    const t = state.clock.elapsedTime;

    tiles.current.forEach((mesh, i) => {
      if (!mesh) return;
      const rel = (i - f) * STEP;
      const facing = Math.cos(rel); // 1 front, -1 back
      const back = (1 - facing) / 2; // 0 front, 1 back
      // Fall toward the core going round the back.
      const r = RADIUS * (1 - 0.5 * Math.pow(back, 1.3));
      const theta = i * STEP;
      mesh.position.set(Math.sin(theta) * r, -i * RISE + Math.sin(t * 0.8 + i) * 0.04 * back, Math.cos(theta) * r);
      mesh.rotation.set(0, f * STEP, Math.sin(rel) * back * 0.5); // face the viewer; tilt as it's pulled round

      const u = (mesh.material as ShaderMaterial).uniforms;
      u.uBend!.value = Math.min(1, back * 1.4);
      u.uSwirl!.value = Math.sin(rel) * back * 1.6;

      const near = Math.abs(i - f) < PER_TURN / 2 ? 1 : 0.35;
      let opacity = Math.pow(MathUtils.mapLinear(facing, -1, 1, 0, 1), 1.4) * near;
      if (selected !== null && selected !== i) opacity *= 0.28;
      u.uOpacity!.value = MathUtils.damp(u.uOpacity!.value, opacity, 8, delta);

      const grow = (hovered === i && facing > 0.6 ? 1.06 : 1) * (selected === i ? 1.12 : 1) * (1 - 0.35 * back);
      mesh.scale.setScalar(MathUtils.damp(mesh.scale.x, grow, 10, delta));
    });
  });

  const handlers = (i: number) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (Math.cos((i - front.current) * STEP) < 0.6) return;
      setHovered(i);
      onHover(i);
      document.body.style.cursor = "pointer";
    },
    onPointerOut: () => {
      setHovered((h) => (h === i ? null : h));
      onHover(null);
      document.body.style.cursor = "";
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (Math.cos((i - front.current) * STEP) < 0.6) return; // ignore tiles on the far side
      onSelect(i);
    },
  });

  return (
    <group ref={anchor}>
      <Core />
      <group ref={helix}>
        {wheel.map((item, i) => (
          <mesh
            key={item.kind === "group" ? `group-${item.group.id}` : item.member.slug}
            ref={(el) => {
              tiles.current[i] = el;
            }}
            material={materials[i]}
            renderOrder={3}
            {...handlers(i)}
          >
            <planeGeometry args={[TILE_WIDTH, TILE_HEIGHT, 24, 24]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export default function TeamScene(props: Props & { active: boolean }) {
  const { active, ...rest } = props;
  useEffect(() => () => void (document.body.style.cursor = ""), []);
  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0.2, RADIUS + 9.5], fov: 32 }}
      gl={{ antialias: true, alpha: true }}
      aria-hidden
      onPointerMissed={() => props.onHover(null)}
    >
      <Helix {...rest} />
    </Canvas>
  );
}
