import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo } from '../../core/index.ts';
import { fenderArch, fenderRust } from '../../shapes/tech-fender-rust.ts';

type Params = 'archSize' | 'reach' | 'creepTime' | 'patchAt' | 'patchSize' | 'ragged' | 'flakes' | 'dust';

// Arch band in local (quad) units: a wheel-arch lip centred on (0, CY), spanning A0..A1 over the top.
const A0 = -0.45;
const A1 = 3.59;
const CY = -0.3;
const R_IN = 0.82;
const R_OUT = 1.05;
const R_MID = (R_IN + R_OUT) * 0.5;
const DEPTH = 0.22;
const BEVEL = 0.055;
const SCALE0 = 1.5;
// The arch's outer radius is 1.05 local units, so shape quads are FIT times the mesh's half-size and read uv*FIT.
const FIT = 1.15;
const SEGS = 14;

// Timeline of the one-shot: the contact chip pops, the rust creeps from the patch, holds, recedes and is gone.
const DURATION = 3.4;
const CREEP_START = 0.12;
const HOLD_END = 2.55;
const EXIT_END = 3.1;
const PATCH_START = 2.95;
const PATCH_END = 3.28;
const ARCH_FADE_START = 2.92;
const ARCH_FADE_END = 3.35;
const MARGIN = 0.05;

// Flakes and dust: small, slow fall with drag so they stay inside the framed reach.
const FLAKE_G = 3.2;
const FLAKE_DRAG = 2.0;
const DUST_G = 0.7;
const DUST_DRAG = 2.0;
const FLAKE_TONES = ['primary', 'secondary', 'accent'] as const;

interface Flake {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; rot: number; drop: number; aspect: number; tone: number;
}
interface FlakeState { parts: Flake[]; acc: number; }

interface Mote {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; tone: number;
}
interface MoteState { parts: Mote[]; acc: number; }

/** The extrude outline of the arch lip: outer arc over the top, then the inner arc back. Simple closed band. */
function archOutline(): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= SEGS; i++) {
    const a = A0 + ((A1 - A0) * i) / SEGS;
    pts.push([Math.cos(a) * R_OUT, CY + Math.sin(a) * R_OUT]);
  }
  for (let i = SEGS; i >= 0; i--) {
    const a = A0 + ((A1 - A0) * i) / SEGS;
    pts.push([Math.cos(a) * R_IN, CY + Math.sin(a) * R_IN]);
  }
  return pts;
}

function make(fx: Fx<Params>): void {
  const { archSize, reach, creepTime, patchAt, patchSize, ragged, flakes, dust } = fx.p;
  const k = Math.sqrt(fx.intensity);
  // The solid mesh, the rust decal and the particle emitters share this one scale S (world units per local unit).
  const S = SCALE0 * archSize * k;
  const depthFront = DEPTH * 0.5 * S;
  const flat = fx.look.solid > 0;

  const patch = A0 + (A1 - A0) * patchAt;
  const patchHalf = patchSize / (R_MID * S);
  const endA = patch + reach * (A1 - MARGIN - patch);
  const endB = patch - reach * (patch - (A0 + MARGIN));

  const creepAt = (t: number): number => ease.inOut(clamp01((t - CREEP_START) / creepTime));
  const recedeAt = (t: number): number => 1 - ease.inOut(clamp01((t - HOLD_END) / (EXIT_END - HOLD_END)));
  const patchKAt = (t: number): number => 1 - ease.in(clamp01((t - PATCH_START) / (PATCH_END - PATCH_START)));
  const archKAt = (t: number): number => 1 - ease.inCubic(clamp01((t - ARCH_FADE_START) / (ARCH_FADE_END - ARCH_FADE_START)));
  /** The two creeping front angles (counter-clockwise, clockwise) at seconds t. */
  const fronts = (t: number): [number, number] => {
    const prog = creepAt(t) * recedeAt(t);
    const ph = patchHalf * patchKAt(t);
    return [
      patch + ph + (endA - patch - patchHalf) * prog,
      patch - ph + (endB - patch + patchHalf) * prog,
    ];
  };
  const frontA = (u: number): number => fronts(u * DURATION)[0];
  const frontB = (u: number): number => fronts(u * DURATION)[1];
  const patchHalfK = (u: number): number => patchHalf * patchKAt(u * DURATION);
  const jagK = (u: number): number => ragged * patchKAt(u * DURATION);
  const archK = (u: number): number => archKAt(u * DURATION);

  // ---- 1. The fender lip: a solid extruded arch standing upright in space (right, up, toward the viewer).
  // Its flat-host fallback draws the same arch outline as a shape, so the rust decal stays registered in 2D.
  fx.mesh({
    name: 'fender',
    geometry: { kind: 'extrude', outline: archOutline(), depth: DEPTH, bevel: BEVEL },
    size: (u) => S * archK(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.7, emissive: 0.2,
    fallback: {
      shape: fenderArch,
      spec: {
        name: 'fender',
        size: (u) => S * FIT * archK(u),
        pos: [0, 0, 0] as [number, number, number],
        facing: 'upright',
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: 0.12,
        p: { cy: CY, rIn: R_IN, rOut: R_OUT, a0: A0, a1: A1 },
      },
    },
  });

  // ---- 2. The rust film: a decal on the front face of the lip, spreading from the contact patch along the arch.
  fx.shape(fenderRust, {
    name: 'rust',
    size: (u) => S * FIT * archK(u),
    pos: (u): [number, number, number] => [0, 0, (depthFront + 0.012) * archK(u)],
    facing: 'upright',
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: 0.18,
    p: {
      cy: CY, rIn: R_IN, rOut: R_OUT, a0: A0, a1: A1,
      patch, patchHalf: patchHalfK,
      frontA, frontB,
      jag: jagK, lump: 0.55, detail: 1,
    },
  });

  // ---- 3. Rust flakes peeling off the creeping fronts and dropping in 3D (stepped sim, real gravity and wind).
  const flakeRate = flakes * fx.intensity;
  const flakeSize = keys([0, 0.35], [0.12, 1], [0.72, 0.9], [1, 0]);
  const flakeFade = keys([0, 0], [0.1, 1], [0.72, 0.9], [1, 0]);
  const flakeEnd = CREEP_START + creepTime + 0.3;
  fx.sim<FlakeState>({
    name: 'flakes',
    facing: 'upright',
    init: (): FlakeState => ({ parts: [], acc: 0 }),
    step(st: FlakeState, dt: number, t: number, rng: RngLike, io: SimIo): void {
      const g = FLAKE_G * io.gravity;
      const damp = Math.exp(-FLAKE_DRAG * dt);
      for (let i = st.parts.length - 1; i >= 0; i--) {
        const f = st.parts[i]!;
        f.age += dt;
        if (f.age >= f.life) {
          st.parts[i] = st.parts[st.parts.length - 1]!;
          st.parts.pop();
        } else {
          f.vy -= g * dt;
          f.vx += io.wind * dt;
          f.vx *= damp; f.vy *= damp; f.vz *= damp;
          f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
          f.rot += f.drop * dt;
          if (io.floor && f.y < io.floor.y) {
            f.y = io.floor.y;
            f.vy = -f.vy * io.floor.bounce;
            f.vx *= 1 - io.floor.friction;
            f.vz *= 1 - io.floor.friction;
          }
        }
      }
      if (io.stopped || t < CREEP_START || t > flakeEnd) return;
      st.acc += flakeRate * io.density * dt;
      while (st.acc >= 1) {
        st.acc -= 1;
        const [fa, fb] = fronts(t);
        // Most flakes break off the long counter-clockwise front, the rest from the short one.
        const ang = rng.next() < 0.72 ? fa - rng.range(0.02, 0.34) : fb + rng.range(0.02, 0.3);
        const ruv = rng.range(R_IN + 0.06, R_OUT - 0.05);
        const sp = rng.range(0.2, 0.65);
        st.parts.push({
          x: Math.cos(ang) * ruv * S,
          y: (CY + Math.sin(ang) * ruv) * S,
          z: (depthFront + 0.012) * archKAt(t) + rng.range(-0.03, 0.03),
          vx: Math.cos(ang) * sp + rng.range(-0.12, 0.12),
          vy: Math.sin(ang) * sp * 0.75 + rng.range(-0.04, 0.14),
          vz: rng.range(0.06, 0.45),
          age: 0, life: rng.range(0.5, 0.82), size: rng.range(0.065, 0.125),
          rot: rng.range(0, 6.283), drop: rng.range(-5, 5), aspect: rng.range(1.1, 2), tone: rng.int(3),
        });
      }
    },
    draw(st: FlakeState, pen: Pen): void {
      for (const f of st.parts) {
        const u = f.age / f.life;
        const size = f.size * flakeSize(u);
        if (size >= 0.004) {
          pen.mark({
            x: f.x, y: f.y, z: f.z, size, sprite: 'shard', color: FLAKE_TONES[f.tone]!,
            rot: f.rot, aspect: f.aspect, alpha: flat ? 1 : flakeFade(u), glow: 0.15,
          });
        }
      }
    },
  });

  // ---- 4. Fine rust dust shed from the rusted band, sinking slowly in 3D.
  const dustRate = dust * fx.intensity;
  const dustSize = keys([0, 0.5], [0.18, 1], [0.76, 0.85], [1, 0]);
  const dustFade = keys([0, 0], [0.18, 1], [0.68, 0.78], [1, 0]);
  const dustEnd = CREEP_START + creepTime + 0.35;
  fx.sim<MoteState>({
    name: 'dust',
    facing: 'upright',
    init: (): MoteState => ({ parts: [], acc: 0 }),
    step(st: MoteState, dt: number, t: number, rng: RngLike, io: SimIo): void {
      const g = DUST_G * io.gravity;
      const damp = Math.exp(-DUST_DRAG * dt);
      for (let i = st.parts.length - 1; i >= 0; i--) {
        const m = st.parts[i]!;
        m.age += dt;
        if (m.age >= m.life) {
          st.parts[i] = st.parts[st.parts.length - 1]!;
          st.parts.pop();
        } else {
          m.vy -= g * dt;
          m.vx += io.wind * dt;
          m.vx *= damp; m.vy *= damp; m.vz *= damp;
          m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
          if (io.floor && m.y < io.floor.y) {
            m.y = io.floor.y;
            m.vy = -m.vy * io.floor.bounce;
            m.vx *= 1 - io.floor.friction;
            m.vz *= 1 - io.floor.friction;
          }
        }
      }
      if (io.stopped || t < CREEP_START || t > dustEnd) return;
      st.acc += dustRate * io.density * dt;
      while (st.acc >= 1) {
        st.acc -= 1;
        const [fa, fb] = fronts(t);
        const span = fa - fb;
        const ang = fb + rng.next() * Math.max(span, 0.0001);
        if (span >= 0.02) {
          const ruv = rng.range(R_IN + 0.07, R_OUT - 0.06);
          const sp = rng.range(0.04, 0.18);
          st.parts.push({
            x: Math.cos(ang) * ruv * S,
            y: (CY + Math.sin(ang) * ruv) * S,
            z: (depthFront + 0.012) * archKAt(t) + rng.range(-0.04, 0.04),
            vx: Math.cos(ang) * sp + rng.range(-0.06, 0.06),
            vy: Math.sin(ang) * sp * 0.4 - rng.range(0, 0.06),
            vz: rng.range(0.02, 0.2),
            age: 0, life: rng.range(0.45, 0.72), size: rng.range(0.04, 0.07), tone: rng.int(3),
          });
        }
      }
    },
    draw(st: MoteState, pen: Pen): void {
      for (const m of st.parts) {
        const u = m.age / m.life;
        const size = m.size * dustSize(u);
        if (size >= 0.004) {
          pen.mark({
            x: m.x, y: m.y, z: m.z, size, sprite: 'mote', color: FLAKE_TONES[m.tone]!,
            alpha: flat ? 1 : dustFade(u), glow: 0.1,
          });
        }
      }
    },
  });

  // ---- Sound: the chip on the lip, then the slow oxide hiss as the rust creeps along the arch.
  fx.sound('tick', { at: 0, pitch: 1.35, volume: 0.3 });
  fx.sound('hiss', { at: CREEP_START, pitch: 0.9, volume: 0.28 });
}

export default defineEffect({
  id: 'vehicle.fender-edge-rust',
  title: 'Fender edge rust',
  category: 'vehicle',
  kind: 'creep',
  objects: ['fender'],
  use: 'A stone chip on a wheel-arch lip starts rust creeping along the curved fender edge; play it on the car body at the arch.',
  find: {
    en: ['rust creeping around fender edge', 'wheel arch rust', 'fender corrosion', 'rust spreading along car lip', 'oxidised wheel arch', 'bodywork rust'],
    zh: ['挡泥板边缘锈蚀蔓延', '轮拱生锈', '车身边缘锈斑', '铁锈沿弧线蔓延', '汽车钣金腐蚀'],
  },
  events: ['hit.light', 'bullet.impact'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 2.35,
  params: {
    archSize: { default: 1, min: 0.8, max: 1.18, about: 'Overall size of the fender arch and the rust creeping round it.' },
    reach: { default: 0.86, min: 0.45, max: 1, about: 'How far around the lip the rust creeps from the contact patch: 0.45 a short band, 1 the whole arch.' },
    creepTime: { default: 1.5, min: 0.8, max: 2.2, about: 'Seconds the rust takes to creep from the contact patch to its furthest point.' },
    patchAt: { default: 0.24, min: 0.14, max: 0.55, about: 'Where the chipped contact patch sits along the arch: 0.14 low on the right, 0.55 over the top.' },
    patchSize: { default: 0.2, min: 0.09, max: 0.4, about: 'Size of the chipped contact patch the rust starts from, in units.' },
    ragged: { default: 0.75, min: 0.25, max: 1.35, about: 'How ragged and broken the creeping fronts and the lip edges of the rust are.' },
    flakes: { default: 14, min: 0, max: 36, about: 'Rust flakes that peel off the creeping front and drop away per second; 0 for none.' },
    dust: { default: 10, min: 0, max: 28, about: 'Fine rust dust motes shed from the rusted band per second; 0 for none.' },
  },
  variants: {
    rust: {
      about: 'Classic orange-brown rust creeping over steel-blue painted bodywork with a steady fall of flakes.',
      colors: ['#c96a22', '#59250f', '#ffb347', '#ffe3b8'],
      parts: { fender: { colors: ['#456a8c', '#1e3449', '#9fc3e0', '#e8f2ff'] } },
      params: { flakes: 18, ragged: 0.85 },
    },
    oxide: {
      about: 'Slow dark brown corrosion that creeps only part way, on dull grey primer, with just a few flakes.',
      colors: ['#8a5a33', '#2a1710', '#c89050', '#ecd0a6'],
      parts: { fender: { colors: ['#5d6166', '#2b2e33', '#a8afb8', '#e2e6ea'] } },
      params: { reach: 0.62, creepTime: 2.1, ragged: 0.5, flakes: 5, dust: 7 },
    },
    saltAir: {
      about: 'Fast pale rust racing right round a red arch, shedding a thick shower of bright flakes.',
      colors: ['#e0a14b', '#8c4a22', '#ffd98a', '#fff3d6'],
      parts: { fender: { colors: ['#9d2f2a', '#4a1512', '#e07a5f', '#ffd9cc'] } },
      params: { reach: 1, creepTime: 0.8, ragged: 1.15, flakes: 34, dust: 24, patchSize: 0.3 },
    },
    mini: {
      about: 'A small compact arch with a tight scab low on the lip that creeps only a short way.',
      params: { archSize: 0.8, reach: 0.5, patchSize: 0.12, creepTime: 0.9, flakes: 9, dust: 6 },
    },
  },
  build(fx) {
    make(fx);
  },
});
