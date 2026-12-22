import { defineEffect, keys, TAU, type Fx, type Role } from '../../core/index.ts';
import { dressShade, hangingDress } from '../../shapes/hanging-shirts.ts';

type Knobs = 'count' | 'spacing' | 'length' | 'flare' | 'sway' | 'gusts' | 'flutter';

const DURATION = 5;
const LINE_Y = 2.04;
const SAG = 0.09;
const DEPTH = 0.26;
const ASPECT = 0.8;
const DRESS_SPAN = 1.8;
const LAG_STEP = 1.05;

const CLOTH: readonly [Role, Role, Role][] = [
  ['primary', 'secondary', 'core'],
  ['core', 'secondary', 'accent'],
  ['accent', 'primary', 'core'],
  ['secondary', 'accent', 'primary'],
  ['primary', 'accent', 'core'],
];

/** Turned wooden laundry pole: a flared foot, slim shaft and a rounded knob below which the line is tied. */
function postSolid(): { kind: 'lathe'; profile: [number, number][]; segments: number } {
  return {
    kind: 'lathe',
    segments: 14,
    profile: [
      [0.13, 0], [0.115, 0.05], [0.085, 0.14], [0.065, 1.1], [0.058, 1.98],
      [0.075, 2.07], [0.1, 2.11], [0.1, 2.17], [0.065, 2.24], [0.035, 2.3], [0.018, 2.36],
    ],
  };
}
const POST = postSolid();

type DressSpot = {
  x: number;
  z: number;
  halfH: number;
  halfW: number;
  centerY: number;
  lag: number;
  yaw: number;
  cloth: readonly [Role, Role, Role];
};

function display(calm: boolean) {
  return function build(fx: Fx<Knobs>) {
    const { count, spacing, length, flare, sway, gusts, flutter } = fx.p as Record<Knobs, number>;
    const n = Math.max(2, Math.round(count));
    const waves = Math.max(1, Math.round(gusts));
    const motion = calm ? 0.26 : 1;
    const force = motion * Math.min(1.08, Math.sqrt(fx.intensity));
    const pSway = (0.04 + sway * 0.155) * force;
    const pFlutter = Math.min(1.05, flutter * force);
    const startPhase = fx.rand.angle();
    const endSize = keys([0, 1], [0.45, 1], [0.86, 0]);
    const flatBoost = 1 + 0.45 * (fx.look.solid > 0 ? 1 : 0) + 0.3 * (fx.look.theme.pixel > 0 ? 1 : 0);
    const flat = fx.look.solid > 0;
    const halfH0 = length / DRESS_SPAN;
    const halfW0 = ASPECT * halfH0;
    const span = (n - 1) * spacing;
    const S = span / 2 + halfW0 + 0.16;
    const lineW = 0.075 * flatBoost;
    const breezeW = 0.085 * flatBoost;

    const spots: DressSpot[] = [];
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * spacing;
      const t = x / S;
      const z = DEPTH * Math.sin(Math.PI * t);
      const lineY = LINE_Y - SAG * (1 - t * t);
      const jitter = 0.96 + 0.08 * fx.rand.next();
      const halfH = halfH0 * jitter;
      const halfW = ASPECT * halfH;
      const centerY = lineY - 0.9 * halfH;
      const lag = startPhase + i * LAG_STEP + fx.rand.range(-0.15, 0.15);
      const yaw = (i % 2 ? 1 : -1) * 0.1 + fx.rand.range(-0.1, 0.1);
      spots.push({ x, z, halfH, halfW, centerY, lag, yaw, cloth: CLOTH[i % CLOTH.length]! });
    }
    const hemShift = (d: DressSpot, u: number): number =>
      pSway * Math.sin(TAU * waves * u - d.lag) * d.halfH;

    // 1. Soft contact shadows pooled on the ground under each dress, sliding a little as it swings.
    for (const d of spots) {
      fx.shape(dressShade, {
        name: 'dresses', dur: DURATION, space: 'ground',
        pos: (u: number) => [d.x + hemShift(d, u) * 0.55, -d.z, 0.015],
        size: [d.halfW * 0.92, d.halfW * 0.34],
        color: flat ? 'dark' : 'secondary', color2: flat ? 'dark' : 'primary', alpha: 0.34, glow: 0,
        p: { soft: 0.85 }, close: { size: endSize },
      });
    }

    // 2. Two turned wooden posts planted at the ends of the line.
    fx.mesh({
      name: 'posts', dur: DURATION, geometry: POST, size: 1, count: 2,
      radius: S, rot: 0, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.2,
      close: { size: endSize }, fallback: 'none',
    });

    // 3. The clothesline itself, sagging between the posts and bowing in depth through the row.
    fx.ribbon({
      name: 'line', dur: DURATION, segments: 28, head: 1, tail: 0, color: ['accent', 'core', 'primary'],
      width: lineW, taper: () => 1, glow: 0.18, alpha: 1, close: { size: endSize, alpha: endSize },
      path: (s, u) => {
        const t = 2 * s - 1;
        const wave = calm ? 0 : 0.012 * sway * Math.sin(TAU * waves * u - t * 3) * (1 - t * t);
        return [t * S, LINE_Y - SAG * (1 - t * t) + wave, DEPTH * Math.sin(Math.PI * t)];
      },
    });

    // 4. Two slender breeze streamlines rolling along the line, one above it and one past the hems.
    for (let j = 0; j < 2; j++) {
      fx.ribbon({
        name: 'breeze', dur: DURATION, segments: 26, head: 1, tail: 0,
        color: j === 0 ? ['secondary', 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
        width: u => breezeW * (0.65 + 0.35 * Math.sin(TAU * waves * u + j * 1.9)),
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.8),
        glow: 0.16, alpha: 1, close: { size: endSize, alpha: endSize },
        path: (s, u) => {
          const t = 2 * s - 1;
          const amp = (j === 0 ? 0.18 : 0.24) * (0.4 + 0.6 * force);
          const y = (j === 0 ? LINE_Y + 0.27 : 1.02) +
            amp * Math.sin(TAU * 2 * s - TAU * waves * u + j * 1.7) * Math.sin(Math.PI * s);
          const z = DEPTH * Math.sin(Math.PI * t) * 0.85 + (j === 0 ? 0.16 : -0.2);
          return [t * S * 0.95, y, z];
        },
      });
    }

    // 5. The hanging dresses, standing upright in space at their places along the line, each one
    //    catching the passing gust a little later than the one before it.
    for (const d of spots) {
      const [c0, c1, c2] = d.cloth;
      fx.shape(hangingDress, {
        name: 'dresses', dur: DURATION,
        pos: [d.x, d.centerY, d.z],
        facing: [Math.sin(d.yaw), 0, Math.cos(d.yaw)],
        size: [d.halfW, d.halfH],
        color: c0, color2: c1, color3: c2, glow: 0,
        close: { size: endSize },
        p: { sway: pSway, lag: d.lag, waves, flutter: pFlutter, flare, lift: pFlutter },
      });
    }

    fx.sound('wind', { loop: true, volume: calm ? 0.1 : 0.15 });
  };
}

export default defineEffect({
  id: 'wind.hanging-shirts',
  category: 'wind',
  title: 'Hanging shirts swaying in sequence',
  use: 'Place along a clothesline between two posts when a breeze rolls down a row of hanging dresses, swaying them one after another.',
  find: {
    en: ['hanging shirts swaying in sequence', 'clothesline swaying in a breeze', 'dresses blowing in a row', 'laundry line wind', 'hanging dresses gently swaying'],
    zh: ['挂着的衬衫随风摇摆', '晾衣绳上的衣服依次飘动', '一排裙子在风中摆动', '随风飘动的连衣裙', '晾衣线上的衣服摇动'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: DURATION, attack: 0.24, release: 0.5,
  center: [0, 1.22], extent: 2.86, extentMax: 4.72,
  kind: 'strips', objects: ['dresses', 'line', 'posts'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of dresses hanging on the line.' },
    spacing: { default: 1.1, min: 0.92, max: 1.7, about: 'Distance between neighbouring dresses along the line.' },
    length: { default: 1.78, min: 1.35, max: 2.05, about: 'Drop of each dress from the line down to its hem.' },
    flare: { default: 0.88, min: 0.45, max: 1, about: 'Spread of each dress skirt at the hem.' },
    sway: { default: 0.55, min: 0.15, max: 0.95, about: 'How far each dress swings sideways when the gust reaches it.' },
    gusts: { default: 1, min: 1, max: 3, about: 'Breeze waves that roll along the line during each loop.' },
    flutter: { default: 0.55, min: 0.1, max: 1, about: 'Lift and ripple of the hems as the breeze passes.' },
  },
  variants: {
    silk: {
      about: 'Long sun-dresses billow strongly in a warm, quick breeze.',
      params: { count: 4, spacing: 1.24, length: 1.98, flare: 0.98, sway: 0.86, gusts: 2, flutter: 0.85 },
      colors: ['#e8557a', '#8a3f6d', '#ffd9a0'],
      speed: 1.12,
    },
    calm: {
      about: 'Three short dresses barely stir on a sheltered line.',
      params: { count: 3, spacing: 1.55, length: 1.42, flare: 0.62, sway: 0.2, gusts: 1, flutter: 0.2 },
      colors: ['#7fb7c9', '#31556b', '#e8f4f2'],
    },
    gusty: {
      about: 'Five dresses on a long line snap through three fast gusts.',
      params: { count: 5, spacing: 1.28, length: 1.86, flare: 0.9, sway: 0.95, gusts: 3, flutter: 0.95 },
      colors: ['#f08a24', '#a83c1c', '#ffe08a'],
      speed: 1.16,
    },
    laundry: {
      about: 'A close everyday row of dresses sways gently in a steady breeze.',
      params: { count: 5, spacing: 1.05, length: 1.66, flare: 0.78, sway: 0.46, gusts: 1, flutter: 0.5 },
      colors: ['#f3f0e6', '#4c6a92', '#d9a441'],
    },
  },
  build: display(false),
  reduced: display(true),
});
