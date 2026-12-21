import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, Role } from '../../core/index.ts';
import { archGlow, archPier, archPool, archStone } from '../../shapes/bridge-arch-pulse.ts';

type Params = 'span' | 'rise' | 'pier' | 'pulses' | 'sweeps' | 'trail' | 'stone' | 'glow' | 'pool' | 'motes';

/** One loop: 2 s is a whole number of drawings in toon (30) and pixel (24), so it loops with no stutter. */
const PERIOD = 2;
/** Seconds the bridge arch powers down after stop(). */
const RELEASE = 0.55;
/** Voussoir stones in the arch ring. */
const STONES = 6;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Built 3D-first around a real stone bridge arch standing on the floor.
 *
 * - `bridge`: the physical arch, built in world space from solid column meshes: two stone piers at the
 *   feet and six cut voussoir stones tilted along an elliptical arch curve. They stand upright on the
 *   floor in three.js and are drawn in the elevated flat projection everywhere else.
 * - `pulse`: the green light running along the arch: a slightly larger green-emissive stone laid over
 *   each voussoir whose alpha rises as the pulse reaches it, so the light follows the real 3D arch at
 *   every camera angle, with a pulsing point light at the crown.
 * - `pool`: the green light spilled on the floor beneath the arch (ground space), brighter under each
 *   pulse's foot as it passes.
 * - `motes`: green motes shed off the arch through a 3D box volume (from3d), rising with buoyancy.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const R = p.span;
  const rise = p.rise;
  const P = p.pier;
  const pulses = Math.max(1, Math.min(3, Math.round(p.pulses)));
  const sweeps = Math.max(1, Math.round(p.sweeps));
  const trail = p.trail;
  const stoneScale = p.stone;
  const glow = p.glow;
  const poolW = p.pool;
  const moteRate = Math.max(0, p.motes);

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const n = fx.intensity;

  // Green light is painted on `good` (green in every named theme), so the effect reads green by
  // default and still recolours from one colour, a list or colour stops.
  const light: Role = 'good';
  const phase0 = fx.rand.next();
  const stoneJitter = Array.from({ length: STONES }, () => fx.rand.range(-0.045, 0.045));
  const stoneTilt = Array.from({ length: STONES }, () => fx.rand.range(-0.012, 0.012));

  // ---- arch curve in the vertical plane (right, height): an ellipse springing from the pier tops.
  const archX = (phi: number): number => -R * Math.cos(phi);
  const archY = (phi: number): number => P + rise * R * Math.sin(phi);
  const crownH = P + rise * R;

  interface Stone {
    pos: [number, number, number];
    tilt: number;
    L: number;
    midX: number;
    midY: number;
    midRot: number;
    s: number;
    /** Alternating stone courses: lit and shaded roles swap every other block. */
    lit: Role;
    shade: Role;
  }
  const stones: Stone[] = [];
  for (let i = 0; i < STONES; i += 1) {
    const phi0 = (i / STONES) * Math.PI;
    const phi1 = ((i + 1) / STONES) * Math.PI;
    const x0 = archX(phi0), y0 = archY(phi0);
    const x1 = archX(phi1), y1 = archY(phi1);
    const chord = Math.hypot(x1 - x0, y1 - y0);
    const tx = (x1 - x0) / chord;
    const ty = (y1 - y0) / chord;
    // Slight overlap closes the ring into masonry; the stone width parameter thickens every block.
    const L = chord * (1.1 + (stoneJitter[i] ?? 0)) * stoneScale;
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    stones.push({
      pos: [mx - tx * L * 0.5, 0, my - ty * L * 0.5],
      tilt: Math.atan2(tx, ty) + (stoneTilt[i] ?? 0),
      L, midX: mx, midY: my, midRot: Math.atan2(ty, tx), s: (i + 0.5) / STONES,
      lit: i % 2 === 0 ? 'secondary' : 'accent',
      shade: i % 2 === 0 ? 'accent' : 'secondary',
    });
  }

  // ---- pulse travel along the arch: position s in 0..1 from the left foot over the crown to the right.
  const pulseS = (j: number, u: number): number => {
    if (calm) return (j + 0.5) / pulses + 0.05 * Math.sin(TAU * u + j * 2.1);
    const off = (phase0 + j / pulses) % 1;
    return (((u * sweeps + off) % 1) + 1) % 1;
  };
  // Glow of the pulse on an arch point at s: a narrower leading edge and a longer trailing afterglow.
  const envAt = (s: number, u: number): number => {
    let g = 0;
    for (let j = 0; j < pulses; j += 1) {
      const d = pulseS(j, u) - s;
      const w = d >= 0 ? trail * 0.62 : trail * 0.34;
      g += Math.exp(-(d / w) * (d / w));
    }
    return clamp01(g);
  };

  // ---- closing curves: a shrink in flat themes (no ghosts) and a clean fade in soft ones.
  const softClose = { alpha: keys([0, 1], [0.12, 1], [0.78, 0], [1, 0]) };
  const flatShrink = (start: number, end: number): { size: Curve } => ({ size: keys([0, 1], [start, 1], [end, 0], [1, 0]) });
  const stoneClose = flat ? flatShrink(0.28, 0.84) : softClose;
  const pulseClose = flat ? flatShrink(0.24, 0.8) : { alpha: keys([0, 1], [0.1, 1], [0.7, 0], [1, 0]) };
  const poolClose = flat ? flatShrink(0.28, 0.84) : softClose;

  // ---- 1. The pool of green light on the floor beneath the arch (drawn first, behind the stone).
  const poolD = poolW * 0.18;
  const leadAt = (j: number) => (u: number): number =>
    j < pulses ? (-R * Math.cos(Math.PI * pulseS(j, u))) / poolW : 0;
  fx.shape(archPool, {
    name: 'pool', space: 'ground', pos: [0, 0.04], dur: PERIOD, loop: true,
    size: [poolW, poolD],
    color: light, color2: light, color3: 'core',
    glow: soft ? 0.62 : 0.05, alpha: flat ? 1 : 0.96,
    p: {
      lead0: leadAt(0), lead1: leadAt(1), lead2: leadAt(2),
      count: pulses, gain: glow * (calm ? 0.72 : 1), flat: flat ? 1 : 0,
    },
    close: poolClose,
  });

  // ---- 2. The stone piers standing on the floor at each foot of the arch.
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'bridge', geometry: 'column', count: 1, dur: PERIOD, loop: true,
      pos: [side * R, 0, 0], size: P, variation: 0, rot: 0, tilt: 0,
      speed: 0, lift: 0, gravity: 0, spin: 0,
      color: 'secondary', color2: 'accent', color3: light,
      rim: 0.78, emissive: 0.12, close: stoneClose,
      fallback: {
        shape: archPier,
        spec: {
          dur: PERIOD, loop: true, pos: [side * R, P * 0.5], size: [P * 0.27, P * 0.5],
          color: 'secondary', color2: 'accent', color3: light, glow: 0,
          p: { side, lit: 0.9, taper: 0.05 }, close: stoneClose,
        },
      },
    });
  }

  // ---- 3. The cut voussoir stones of the arch ring, tilted along the arch tangent in world space.
  for (const st of stones) {
    fx.mesh({
      name: 'bridge', geometry: 'column', count: 1, dur: PERIOD, loop: true,
      pos: st.pos, size: st.L, variation: 0, rot: 0, tilt: st.tilt,
      speed: 0, lift: 0, gravity: 0, spin: 0,
      color: st.lit, color2: st.shade, color3: light,
      rim: 0.78, emissive: 0.12, close: stoneClose,
      fallback: {
        shape: archStone,
        spec: {
          dur: PERIOD, loop: true, pos: [st.midX, st.midY], rot: st.midRot,
          size: [st.L * 0.5, st.L * 0.24],
          color: st.lit, color2: st.shade, color3: light, glow: 0,
          p: { lit: 0.9, bias: 0.3 + 0.4 * (st.midY / crownH) }, close: stoneClose,
        },
      },
    });
  }

  // ---- 4. The green pulse light living on the arch stones: each voussoir glows as a pulse reaches it.
  for (const st of stones) {
    const env: Curve = (u) => {
      const g = envAt(st.s, u) * (0.55 + 0.45 * glow);
      return flat ? (g > 0.32 ? 1 : 0) : clamp01(g);
    };
    fx.mesh({
      name: 'pulse', geometry: 'column', count: 1, dur: PERIOD, loop: true,
      pos: st.pos, size: st.L * 1.06, variation: 0, rot: 0, tilt: st.tilt,
      speed: 0, lift: 0, gravity: 0, spin: 0,
      color: light, color2: light, color3: 'core',
      rim: 0.3, emissive: 0.86, alpha: env, close: pulseClose,
      fallback: {
        shape: archGlow,
        spec: {
          dur: PERIOD, loop: true, pos: [st.midX, st.midY], rot: st.midRot,
          size: [st.L * 0.53, st.L * 0.27],
          color: light, color2: light, color3: 'core', glow: 0.9, alpha: env,
          p: { flat: flat ? 1 : 0, power: 1.6 }, close: pulseClose,
        },
      },
    });
  }

  // ---- 5. Green light thrown at the crown as each pulse crosses the top of the arch.
  const crownGlow = (u: number): number => clamp01(envAt(0.5, u) * 1.1);
  fx.light({
    name: 'pulse', color: light, pos: [0, crownH * 0.66],
    radius: (1.35 + 0.55 * glow) * R,
    intensity: (u) => (calm ? 0.42 : 0.2 + 0.85 * crownGlow(u)) * glow * n,
    close: softClose,
  });

  // ---- 6. Green motes shed off the arch through a 3D volume, drifting up on real buoyancy.
  if (moteRate > 0) {
    const midH = P + rise * R * 0.55;
    const lifeUp = 1;
    fx.field({
      name: 'motes', sprite: 'mote', dur: PERIOD, loop: true,
      rate: moteRate * n, life: [lifeUp * 0.5, lifeUp],
      from: { shape: 'box', at: [0, 0.866 * midH], w: 1.8 * R, h: 0.86 * rise * R },
      from3d: { shape: 'box', at: [0, midH, 0], w: 1.8 * R, h: 1.0 * rise * R, d: 0.42 },
      dir: Math.PI / 2, spread: calm ? 0.8 : 1.45,
      speed: [0.07, 0.32 * (calm ? 0.5 : 1)],
      gravity: -0.32 * (calm ? 0.45 : 1), drag: 1.15,
      gravityZ: 0.05, dragZ: 1.35,
      flow: { strength: calm ? 0.05 : 0.18, scale: 0.55, scroll: 0.9, z: 0.1 },
      size: [0.048, 0.095],
      sizeOver: keys([0, 0], [0.18, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.8], [1, 0]),
      color: ['core', light, 'accent'],
      glow: soft ? 0.95 : 0.34,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  fx.sound('hum', { loop: true, volume: 0.24 * (calm ? 0.8 : 1), pitch: 0.74 });
  if (!calm) fx.feel({ shake: 0.012 });
}

export default defineEffect({
  id: 'light.bridge-arch-pulse',
  title: 'Bridge arch pulse',
  category: 'light',
  use: 'Place on a stone bridge arch so a green signal light pulses along the real curve of the arch and spills across the floor beneath it.',
  find: {
    en: ['green light pulsing along a bridge arch', 'bridge arch pulses green light', 'pulsing green stone arch', 'green signal light running over an arch', 'bridge archway green pulse'],
    zh: ['桥拱绿光脉动', '石桥拱门绿色光脉冲', '拱桥流光', '桥拱绿光流动', '桥梁拱门绿光'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.45,
  extentMax: 1.8,
  center: [0, 0.48],
  kind: 'pathpulse',
  objects: ['bridge'],
  params: {
    span: { default: 1.2, min: 0.95, max: 1.45, about: 'Half-width of the bridge arch between its two feet in effect units.' },
    rise: { default: 0.88, min: 0.6, max: 1.05, about: 'Rise of the arch crown above the spring line, as a fraction of the span.' },
    pier: { default: 0.55, min: 0.32, max: 0.78, about: 'Height of the stone piers carrying the arch feet.' },
    pulses: { default: 1, min: 1, max: 3, about: 'Green pulses running along the arch at once, rounded to a whole number.' },
    sweeps: { default: 2, min: 1, max: 3, about: 'Trips a pulse makes along the arch during one two second cycle.' },
    trail: { default: 0.3, min: 0.14, max: 0.5, about: 'Length of the green afterglow each pulse leaves along the arch.' },
    stone: { default: 1, min: 0.78, max: 1.3, about: 'Thickness of the cut arch stones and piers; higher stones overlap more.' },
    glow: { default: 1, min: 0.45, max: 1.5, about: 'Brightness of the green pulse light, the floor pool and the light at the crown.' },
    pool: { default: 1.35, min: 0.95, max: 1.7, about: 'Half-width of the pool of green light spilled on the floor beneath the arch.' },
    motes: { default: 14, min: 0, max: 30, about: 'Green motes shed off the arch per second; 0 for none.' },
  },
  variants: {
    signalGreen: {
      about: 'Vivid signal green pulses racing faster over weathered dark stone with a wide floor spill.',
      colors: ['#2bff7a', '#0c5a34', '#083a22', '#f2fff4'],
      params: { sweeps: 3, trail: 0.34, glow: 1.15, pool: 1.55 },
    },
    amberVigil: {
      about: 'A slow warm amber lamp sweeping once across the arch for a quiet night bridge.',
      colors: ['#ffb347', '#7a3a12', '#3f1d08', '#fff3d0'],
      params: { sweeps: 1, trail: 0.4, glow: 1.05, rise: 0.8 },
    },
    twinRow: {
      about: 'Two emerald pulses chasing each other over a taller, broader arch of thick stones.',
      colors: ['#35ffc4', '#0b5c4e', '#07332c', '#ffffff'],
      params: { pulses: 2, sweeps: 2, trail: 0.32, span: 1.35, rise: 0.98, stone: 1.12 },
    },
    lowSpan: {
      about: 'A low flat arch of chunky stones with one wide slow magenta surge and no motes.',
      colors: ['#ff5c9c', '#4a1240', '#2a0924', '#fff3f8'],
      speed: 0.8,
      params: { span: 1.42, rise: 0.64, pier: 0.36, stone: 1.26, sweeps: 1, trail: 0.46, motes: 0, pool: 1.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
