import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { metalDeposit, tideSwash } from '../../shapes/metal-flake-tideline.ts';

type Knob = 'span' | 'reach' | 'curve' | 'flakes' | 'flakeSize' | 'foam' | 'twinkle' | 'shine';

/** Whole play in seconds: the wave climbs to the strandline, pulls back and leaves its glowing deposit. */
const D = 3;
/** Share of the play at which the swash reaches its high-water line. */
const PEAK = 0.34;
/** Share of the play at which the surf has fully slipped back to sea. */
const LOW = 0.72;
/** Ground quad: fixed half-height and centre so the front and the deposit share one uv frame. */
const HALF_H = 1.85;
const QUAD_Y = 0.08;
/** Seaward start of the swash edge in uv (below the quad, so the sheet enters and leaves through the bottom). */
const Y_SEA_UV = -1.08;
/** The same line in effect units on the ground plane. */
const Y_SEA = QUAD_Y + Y_SEA_UV * HALF_H;
/** Thickness of the wet metallic flood mark left behind the wave, in units. */
const BAND = 0.42;

const toUvY = (y: number): number => (y - QUAD_Y) / HALF_H;

interface Flake {
  birth: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  hopH: number;
  hopT: number;
  size: number;
  aspect: number;
  rot: number;
  spin: number;
  phase: number;
  tone: number;
  settle: number;
}

function make(fx: Fx<Knob>, calm: boolean): void {
  const { span, reach, curve, flakes, flakeSize, foam, twinkle, shine } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const bow = curve;
  // Height of the strandline at the centre of the arc, in units on the ground plane.
  const highC = reach - 1.55;
  const highUv = toUvY(highC);
  const bowUv = bow / HALF_H;
  const phase = fx.rand.next() * TAU;
  // 0 at the sea, 1 on the strandline, back to 0 after the wave withdraws.
  const run = (u: number): number =>
    ease.outCubic(clamp01(u / PEAK)) * (1 - ease.inOut(clamp01((u - PEAK) / (LOW - PEAK))));
  const yHigh = (xn: number): number => highC - bow * xn * xn;
  const yFront = (xn: number, u: number): number => Y_SEA + (yHigh(xn) - Y_SEA) * run(u);
  const frontUv = (u: number): number => toUvY(Y_SEA + (highC - Y_SEA) * run(u));
  const arcUv = (u: number): number => bowUv * run(u);
  const reveal = keys([0, 0], [PEAK, 0], [PEAK + 0.08, 1], [1, 1]);

  // 1. The swash sheet and its foam lip lying on the shore plane.
  fx.shape(tideSwash, {
    name: 'swash', space: 'ground', dur: D, pos: [0, QUAD_Y], size: [span * 1.05, HALF_H],
    color: 'secondary', color2: 'core', color3: 'accent', glow: 0.1 * shine,
    alpha: keys([0, 1], [LOW - 0.02, 1], [LOW + 0.05, 0]),
    p: { front: frontUv, arc: arcUv, foam: 0.035 + 0.028 * foam, ripple: 0.55 + 0.45 * foam },
  });

  // 2. The fast foam crest riding the leading edge, lifted just off the ground for depth.
  fx.ribbon({
    name: 'foam', space: 'ground', dur: D, segments: 24,
    path: (s, u) => {
      const xn = (s * 2 - 1) * 0.94;
      const r = run(u);
      return [
        xn * span,
        yFront(xn, u) + 0.018 * Math.sin(s * 15 + phase) * r,
        0.03 + 0.035 * r * (0.5 + 0.5 * Math.sin(s * 9 + phase + u * 4)),
      ];
    },
    width: (u) => 0.11 * k * Math.sqrt(foam) * run(u),
    taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.55) * (0.72 + 0.28 * Math.sin(s * 21 + phase)),
    alpha: keys([0, 0], [0.08, 1], [LOW - 0.02, 1], [LOW + 0.03, 0]),
    color: ['primary', 'core', 'primary'], glow: 0.32 * shine,
  });

  // 3. The wet metallic flood mark that the withdrawing water reveals along the strandline.
  fx.shape(metalDeposit, {
    name: 'wetLine', space: 'ground', dur: D, pos: [0, QUAD_Y], size: [span * 1.05, HALF_H],
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.55 * shine,
    alpha: keys([0, 1], [0.84, 1], [0.985, 0]),
    p: { high: highUv, bow: bowUv, cur: frontUv, arc: arcUv, band: BAND / HALF_H, reveal, twinkle, hot: shine },
  });

  // 4. Foam bubbles sliding back seaward off the sheet, spread through a real volume of the swash band.
  const drops = Math.round(60 * foam * fx.intensity * (calm ? 0.4 : 1));
  fx.field({
    name: 'foam', space: 'ground', sprite: 'mote', count: drops, at: 0.34, emit: 0.72, life: [0.5, 0.95],
    from3d: {
      shape: 'box', w: span * 1.8, h: 0.34 + 0.3 * bow, d: 0.07,
      at: [0, highC - bow * 0.42 - 0.14, 0.055],
    },
    dir: -Math.PI / 2, spread: 0.5, speed: [0.9, 2.2], drag: 1.4,
    flow: { strength: 0.18, scale: 0.5, scroll: 1.6, z: 0.16 },
    size: [0.028 * k, 0.062 * k], aspect: [1, 1.35],
    sizeOver: (u) => 0.72 + 0.28 * Math.sin(Math.PI * u),
    alphaOver: keys([0, 0], [0.1, 1], [0.65, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.42 * shine,
  });

  // 5. Tiny glowing metal flecks twinkling in and just above the deposited band, with real depth.
  const dust = Math.round(120 * fx.intensity * (calm ? 0.7 : 1));
  const tw = 0.55 + 0.45 * twinkle;
  fx.field({
    name: 'sparkles', space: 'ground', sprite: 'flare', count: dust, at: 0.9, emit: 0.62, life: [1.0, 1.38],
    from3d: {
      shape: 'box', w: span * 1.86, h: 0.3 + 0.55 * bow, d: 0.07,
      at: [0, highC - bow * 0.42 - 0.24, 0.048],
    },
    speed: [0.02, 0.22], drag: 2.6, dragZ: 1.8,
    flow: { strength: 0.12, scale: 0.42, scroll: 1.4, z: 0.12 },
    size: [0.022 * k * (0.7 + 0.3 * shine), 0.058 * k * (0.7 + 0.3 * shine)],
    sizeOver: (u) => 0.38 + 0.62 * Math.pow(Math.abs(Math.sin(u * 6.9 * tw + 0.35)), 1.5),
    alphaOver: keys([0, 0], [0.1, 1], [0.72, 1], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.9 * shine,
  });

  // 6. Solid glowing metal flakes tumbling in the swash, settling along the curved strandline and twinkling.
  const flakeN = Math.max(1, Math.round(flakes * fx.intensity * (calm ? 0.75 : 1)));
  const tPeak = PEAK * D;
  const grain = calm ? 0.45 : 1;
  const endT = D - 0.08;
  fx.sim<Flake[]>({
    name: 'flakes', space: 'ground',
    init(rng) {
      const list: Flake[] = [];
      for (let i = 0; i < flakeN; i++) {
        const xn = clamp01((i + 0.5 + rng.range(-0.35, 0.35)) / flakeN) * 2 - 1;
        const xnc = Math.max(-0.96, Math.min(0.96, xn));
        const birth = tPeak - 0.2 + rng.next() * 0.62;
        list.push({
          birth,
          x: xnc * span * 0.9 + rng.range(-0.05, 0.05),
          y: yHigh(xnc) - rng.range(0.03, 0.3) - 0.06 * bow,
          z: 0.014,
          vx: rng.range(-0.22, 0.22),
          vy: rng.range(-0.52, 0.02),
          hopH: rng.range(0.025, 0.15) * grain,
          hopT: rng.range(0.26, 0.52),
          size: flakeSize * k * rng.range(0.62, 1.32),
          aspect: rng.range(1.05, 1.9),
          rot: rng.angle(),
          spin: rng.range(-5.2, 5.2) * grain,
          phase: rng.next(),
          tone: i % 3,
          settle: -1,
        });
      }
      return list;
    },
    step(list, dt, t, _rng, io) {
      const drag = 3.2;
      const lift = Math.max(0, io.gravity);
      const bounce = io.floor ? io.floor.bounce : 0;
      const rest = io.floor ? io.floor.y : 0;
      for (const f of list) {
        if (t >= f.birth && f.settle < 0) {
          const age = t - f.birth;
          const landed = f.hopT * (1 + 0.55 * Math.max(0, bounce));
          const decay = age < f.hopT ? drag : drag * 2.5;
          f.vx += ((age < f.hopT ? io.wind : 0) - decay * f.vx) * dt;
          f.vy -= decay * f.vy * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.spin *= Math.max(0, 1 - (age < f.hopT ? 2.2 : 9) * dt);
          f.rot += f.spin * dt;
          const p1 = clamp01(age / f.hopT);
          const p2 = clamp01((age - f.hopT) / Math.max(1e-4, f.hopT * 0.55));
          const arc = Math.max(0, Math.sin(Math.PI * p1)) + (bounce > 0 && age > f.hopT ? Math.sin(Math.PI * p2) * 0.4 * bounce : 0);
          f.z = rest + f.hopH * lift * arc;
          if (age >= landed) {
            f.z = rest;
            f.vx = 0;
            f.vy = 0;
            f.spin = 0;
            f.settle = t;
          }
        }
      }
    },
    draw(list, pen, t) {
      for (const f of list) {
        if (t >= f.birth) {
          const age = t - f.birth;
          const env = clamp01(age / 0.08) * Math.min(1, clamp01((endT - t) / 0.34) * 1.4);
          if (env > 0.01) {
            const life = clamp01(age / Math.max(1e-3, endT - f.birth));
            const pulse = 0.5 + 0.5 * Math.sin(f.phase * TAU + t * (3.2 + 3.8 * twinkle) * (0.6 + 0.4 * f.phase));
            const glint = Math.pow(Math.max(0, pulse), 3.5);
            const size = f.size * env * (0.86 + 0.2 * glint * (0.5 + 0.5 * shine));
            const z = f.z + 0.012 + 0.012 * glint;
            const body = life < 0.2 && f.tone === 0 ? 'core' : life < 0.42 ? 'accent' : life < 0.75 ? 'primary' : 'secondary';
            pen.mark({ x: f.x, y: f.y, z, size, aspect: f.aspect, rot: f.rot, sprite: 'shard', color: body, glow: 0.9 * shine });
            const star = f.size * env * (0.7 + 1.2 * glint) * (0.75 + 0.25 * shine);
            if (star > 0.015) {
              pen.mark({ x: f.x, y: f.y, z: z + 0.01, size: star, aspect: 1, rot: f.rot * 0.5, sprite: 'flare', color: 'core', glow: 1 });
            }
          }
        }
      }
    },
  });

  // 7. Soft glow rising off the strandline as the metal flecks catch the light.
  fx.light({
    name: 'wetLine', at: 0.5, dur: D - 0.55, pos: [0, highC - 0.28 * bow - 0.14],
    color: 'accent', radius: span * 1.05 * (0.85 + 0.15 * shine),
    intensity: keys([0, 0], [0.26, 0.85 * shine], [0.62, 0.5 * shine], [1, 0]),
  });

  fx.sound('water', { volume: 0.46 });
  fx.sound('bubble', { at: 0.62, volume: 0.16 * foam, pitch: 1.2 });
  fx.sound('sparkle', { at: 0.95, volume: 0.34 * (0.6 + 0.4 * shine), pitch: 1.24 });
  fx.sound('shimmer', { at: 1.5, volume: 0.14 * shine, pitch: 1.1 });
}

export default defineEffect({
  id: 'water.metal-flake-tideline',
  title: 'Glowing metal flakes on the tide line',
  category: 'water',
  use: 'Place at the high-water line of a shore with the sea toward negative Y, where a wave climbs, pulls back and leaves a curved line of luminous metal flecks glowing on the wet sand.',
  find: {
    en: ['waves deposit glowing metal flakes', 'glowing metal flakes on the tide line', 'luminous metal flecks left by a receding wave', 'shoreline wave leaves glowing flakes', 'shimmering metal dust on wet sand'],
    zh: ['海浪留下发光金属碎屑', '退潮留下金属亮片', '潮线发光金属碎片', '海浪沉积发光金属屑', '湿润沙滩上的金属闪光'],
  },
  events: ['water.splash'],
  timing: 'once', duration: D, extent: 2.4, extentMax: 3.15, center: [0, -0.45],
  kind: 'glints', objects: [], elemental: true,
  params: {
    span: { default: 2.2, min: 1.5, max: 2.9, about: 'Half the width of the shore line in units.' },
    reach: { default: 2.15, min: 1.55, max: 2.7, about: 'How far up the shore the swash climbs from its seaward start, in units.' },
    curve: { default: 0.42, min: 0, max: 0.7, about: 'How far the strandline arcs seaward at its ends in units; 0 for a straight wave.' },
    flakes: { default: 28, min: 14, max: 44, about: 'Number of glowing solid metal flakes deposited along the tide line.' },
    flakeSize: { default: 0.12, min: 0.075, max: 0.18, about: 'Radius of a medium metal flake before it settles.' },
    foam: { default: 1, min: 0.45, max: 1.6, about: 'Amount of foam on the lip and bubbles racing back in the swash.' },
    twinkle: { default: 1, min: 0.3, max: 1.8, about: 'Rate and strength of the glints twinkling on the metal flecks.' },
    shine: { default: 1, min: 0.5, max: 1.5, about: 'Brightness of the glowing deposit, glints and light on the wet sand.' },
  },
  variants: {
    goldRush: {
      about: 'Warm gold flakes crowd a high, broad tide line under heavy foam.',
      colors: ['#ffb52e', '#8a4a12', '#ffe07a', '#fffbe6'],
      params: { flakes: 42, flakeSize: 0.15, foam: 1.35, reach: 2.45, curve: 0.55, shine: 1.25 },
    },
    coldSteel: {
      about: 'Cold blue-white steel flecks glint on a low, slow wave with thin foam.',
      colors: ['#8fc7e8', '#2f4f78', '#d8f1ff', '#ffffff'],
      params: { flakes: 32, flakeSize: 0.105, foam: 0.55, reach: 1.85, curve: 0.28, twinkle: 1.5 },
      speed: 0.72,
    },
    emberTide: {
      about: 'A fast hot wave throws red-orange embers and leaves a burning strandline.',
      colors: ['#ff5a1f', '#7a1c0c', '#ffb347', '#fff0c2'],
      params: { flakes: 36, flakeSize: 0.145, foam: 0.7, twinkle: 1.3, shine: 1.3 },
      speed: 1.25,
    },
    calm: {
      about: 'A gentle thin wash leaves a neat sparse line of small flecks.',
      params: { foam: 0.5, flakes: 16, flakeSize: 0.085, reach: 1.8, curve: 0.22, twinkle: 0.6 },
      speed: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
