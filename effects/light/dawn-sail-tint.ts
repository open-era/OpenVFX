import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Knob = 'span' | 'hoist' | 'panels' | 'sweep' | 'billow' | 'band' | 'shafts' | 'motes';

const DURATION = 4;
const FOOT_Y = 0.2;
/** How far the lit tint floats in front of the shaded canvas. */
const TINT_Z = 0.045;
const SWEEP_START = 0.075;
const EXIT_START = 0.76;
const EXIT_END = 0.93;
/** Head fraction over which the furling cloth narrows shut. */
const ROLL = 0.18;
const OVERLAP = 1.07;
const FOOT_TAPER = 0.07;

/** Square-section wooden yard: outline in right/up, thick along away, so it reads upright in every view. */
const YARD_SOLID = {
  kind: 'extrude' as const,
  outline: [[-1, -0.032], [1, -0.032], [1.045, 0], [1, 0.032], [-1, 0.032], [-1.045, 0]] as const,
  depth: 0.07,
  bevel: 0.01,
};

/** Shared by the normal and reduced builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const { span, hoist, panels, sweep, billow, band, shafts, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const W = span * k;
  const H = hoist * k;
  const count = Math.max(3, Math.round(panels));
  const n = Math.max(1, Math.round(motes * fx.intensity * (calm ? 0.55 : 1)));
  const motion = calm ? 0.32 : 1;
  const phase = fx.rand.range(0, TAU);
  const lean = fx.rand.range(-0.06, 0.06);
  const shimmer = fx.rand.range(0, TAU);
  const yTop = FOOT_Y + H;
  const camber = 0.42 * billow;
  const sweepStart = calm ? 0.12 : SWEEP_START;
  const sweepTime = calm ? 0.56 : sweep;
  const sunX = W * (0.72 + lean);
  const sunY = yTop + 0.34;
  const sunZ = -0.5;
  const sunR = 0.72 * k;
  const goreW = 2 * W * OVERLAP / (count - 1 + OVERLAP);
  const spacing = (2 * W - goreW) / (count - 1);
  const centres: number[] = [];
  for (let i = 0; i < count; i += 1) centres.push((-W + goreW / 2 + i * spacing) / W);

  const sway = (s: number, u: number): number =>
    0.045 * W * motion * Math.sin(TAU * 0.55 * u + phase + lean * 6) * s;
  const ripple = (c: number, s: number, u: number): number =>
    0.012 * W * motion * Math.sin(TAU * (0.8 * s - 0.9 * u) + phase + 1.7 * c) * (1 - c * c) * Math.sin(Math.PI * clamp01(s));
  const roach = (c: number, s: number): number => billow * 0.18 * (1 - c * c) * s * s;
  const flutter = (c: number, s: number, u: number): number =>
    0.03 * billow * motion * Math.sin(TAU * (1.15 * s - 1.5 * u) + phase + 2.1 * c) * (1 - c * c) * Math.sin(Math.PI * clamp01(s));
  const belly = (s: number): number => 0.12 + 0.88 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.9);
  /** Point on the cloth at across-sail coordinate c (-1..1) and down-sail coordinate s (0 top .. 1 foot). */
  const cloth = (c: number, s: number, u: number, dz: number): [number, number, number] => {
    const x = c * W * (1 - FOOT_TAPER * s) + sway(s, u) + ripple(c, s, u);
    const y = yTop - H * s - roach(c, s) + flutter(c, s, u);
    const z = camber * (1 - c * c) * belly(s)
      + camber * 0.28 * motion * Math.sin(TAU * (0.9 * s - 1.15 * u) + phase + 1.4 * c) * (1 - c * c) * Math.sin(Math.PI * clamp01(s))
      + dz;
    return [x, y, z];
  };

  const sweepHead = (u: number): number => ease.smooth(clamp01((u - sweepStart) / sweepTime));
  const unfurl = (u: number): number => ease.outCubic(clamp01(u / 0.10));
  const furlHead = (u: number): number => 1 - ease.smooth(clamp01((u - EXIT_START) / (EXIT_END - EXIT_START)));
  const baseHead = (u: number): number => Math.min(calm ? 1 : unfurl(u), furlHead(u));
  const dawnHead = (u: number): number => Math.min(sweepHead(u), furlHead(u));
  const roll = (h: number): number => ease.smooth(clamp01(h / ROLL));
  const exit = (u: number): number => 1 - ease.smooth(clamp01((u - EXIT_START) / (EXIT_END - EXIT_START)));
  const frontEnv = (u: number): number => {
    const h = sweepHead(u);
    return ease.smooth(clamp01(h / 0.09)) * (1 - ease.smooth(clamp01((h - 0.86) / 0.14)));
  };
  const sunSweet = (u: number): number =>
    ease.smooth(clamp01(u / 0.14)) * exit(u) * (0.92 + 0.08 * Math.sin(TAU * (u * 1.7 + shimmer)));
  const rayEnv = (u: number): number =>
    ease.smooth(clamp01(u / 0.16)) * (1 - ease.smooth(clamp01((u - EXIT_START) / (0.8 * (EXIT_END - EXIT_START)))))
    * (0.9 + 0.1 * Math.sin(TAU * (u * 2.2 + shimmer)));
  const poolRise = (u: number): number => ease.smooth(clamp01((u - (sweepStart + sweepTime * 0.72)) / 0.16));
  const poolAlpha = (u: number): number => 0.9 * poolRise(u) * exit(u);
  const sparOpen = (u: number): number => ease.smooth(clamp01(u / 0.07));
  const sparAlpha = (u: number): number =>
    sparOpen(u) * (1 - ease.smooth(clamp01((u - (EXIT_END - 0.03)) / 0.045)));
  const chimeAt = (sweepStart + sweepTime) * DURATION;

  // 1. Warm reflection on the deck under the foot: only brightens once the tint reaches the foot.
  const poolW = W * 1.08;
  const poolH = 0.48 * Math.min(1.3, H / 2.75);
  fx.shape(glow, {
    name: 'pool', space: 'ground', pos: [0, 0.06],
    size: [u => poolW * (0.62 + 0.38 * poolRise(u)), u => poolH * (0.62 + 0.38 * poolRise(u))],
    color: 'primary', color2: 'gold', alpha: poolAlpha, glow: 0.55,
    p: { radius: 0.96, power: 2.1 },
  });

  // 2. Two dawn shafts fanning out of the low sun behind the sail, at two depths.
  const ends: [number, number, number][] = [
    [-W * 1.08, yTop + 0.2 + 0.05 * billow, -0.22],
    [W * 1.34, FOOT_Y + 0.55, -0.26],
  ];
  for (let i = 0; i < 2; i += 1) {
    const end = ends[i]!;
    const bow = (i === 0 ? 1 : 0.6) * W * 0.13 * motion;
    fx.ribbon({
      name: 'rays', segments: 16,
      path: (s, u) => {
        const arc = Math.sin(Math.PI * s);
        const swayR = 0.04 * W * motion * Math.sin(TAU * (u * 0.8 + 0.3 * i) + shimmer);
        return [
          sunX + (end[0] - sunX) * s + bow * arc + swayR * s * (1 - s),
          sunY + (end[1] - sunY) * s + bow * 0.45 * arc,
          sunZ + (end[2] - sunZ) * s + 0.1 * arc,
        ];
      },
      width: u => (i ? 0.34 : 0.42) * shafts * rayEnv(u),
      alpha: u => (rayEnv(u) > 0.002 ? 1 : 0),
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.55),
      color: ['gold', 'accent'],
      glow: 0.7,
    });
  }

  // 3. Low sun peeking behind the upper corner of the sail, lifting the dawn behind the cloth.
  fx.shape(disc, {
    name: 'sun', pos: [sunX, sunY, sunZ],
    size: u => sunR * (0.72 + 0.28 * ease.smooth(clamp01(u / 0.45))),
    color: 'accent', color2: 'gold', alpha: u => 0.9 * sunSweet(u), glow: 0.85,
    p: { radius: 0.85, hole: -0.15, bloom: 1 },
  });

  // 4. Shaded canvas: curved cloth gores bowed toward the viewer, hanging from the yard to the foot.
  for (let i = 0; i < count; i += 1) {
    const c = centres[i]!;
    fx.ribbon({
      name: 'sail', segments: 16, tail: 0, head: baseHead,
      path: (s, u) => cloth(c, s, u, 0),
      width: u => goreW * (u >= EXIT_START ? roll(baseHead(u)) : 1),
      taper: s => 1 - FOOT_TAPER * s,
      color: ['primary', 'secondary'],
      glow: 0.06,
    });
  }

  // 5. The sunrise tint itself: the same cloth in warm dawn colours, unfurling down as the head descends.
  for (let i = 0; i < count; i += 1) {
    const c = centres[i]!;
    fx.ribbon({
      name: 'tint', segments: 16, tail: 0, head: dawnHead,
      path: (s, u) => cloth(c, s, u, TINT_Z),
      width: u => goreW * (u >= EXIT_START ? roll(dawnHead(u)) : 1),
      taper: s => 1 - FOOT_TAPER * s,
      color: ['core', 'gold', 'accent'],
      glow: 0.28,
    });
  }

  // 6. The bright leading edge of the tint, riding the curved cloth across the sail.
  fx.ribbon({
    name: 'front', segments: 22, tail: 0, head: 1,
    path: (s, u) => {
      const c = 2 * s - 1;
      const h = Math.min(1, sweepHead(u));
      const [x, y, z] = cloth(c, h, u, TINT_Z + 0.045);
      return [x, y + 0.01, z];
    },
    width: u => Math.max(0, band * frontEnv(u)),
    alpha: u => (frontEnv(u) > 0.001 ? 1 : 0),
    taper: s => Math.pow(Math.sin(Math.PI * s), 0.6),
    color: ['accent', 'core', 'accent'],
    glow: 0.45,
  });

  // 7. Dust and salt motes in a real depth box in front of the sail, lifted by the warm air.
  fx.field({
    name: 'motes', sprite: 'mote', at: sweepStart * DURATION, emit: sweepTime * DURATION * 0.74,
    count: n, life: [0.6, 1.35],
    from3d: { shape: 'box', at: [0, FOOT_Y + H * 0.52, 0.3], w: W * 2.1, h: H * 0.95, d: 1.5 },
    dir: Math.PI / 2, spread: 1, speed: [0.06 * k, 0.34 * k], drag: 1.1, dragZ: 1.1, gravity: calm ? -0.16 : -0.38,
    flow: { strength: calm ? 0.05 : 0.12, scale: 0.65, scroll: 0.9, z: calm ? 0.05 : 0.14 },
    size: [0.04 * k, 0.095 * k],
    sizeOver: keys([0, 0], [0.14, 1], [0.68, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  // 8. The wooden yard the sail hangs from: a solid spar that reads its thickness as the camera turns.
  const yardHalf = W * 1.15 + 0.12;
  fx.mesh({
    name: 'spar', space: 'view', geometry: YARD_SOLID,
    size: u => (yardHalf / 1.045) * (0.45 + 0.55 * sparOpen(u)),
    pos: [0, yTop + 0.075, 0.01],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.18,
    alpha: sparAlpha, fallback: 'none',
  });

  // Warm lights for hosts that have lighting: the low sun and the glow of the descending band.
  fx.light({
    name: 'sun', color: 'accent', pos: [sunX, sunY, sunZ + 0.1], radius: W * 3.6,
    intensity: u => 1.15 * sunSweet(u),
  });
  fx.light({
    name: 'front', color: 'core', pos: [0, yTop - H * 0.5, 0.45], radius: W * 2.1,
    intensity: u => 0.8 * Math.sin(Math.PI * clamp01(sweepHead(u))) * exit(u),
  });

  fx.sound('wind', { at: 0.04, volume: 0.22, pitch: 0.82 });
  fx.sound('chime', { at: chimeAt, volume: 0.3, pitch: 1.12 });
}

export default defineEffect({
  id: 'light.dawn-sail-tint',
  title: 'Dawn tint down a sail',
  category: 'light',
  use: 'Centre on a hanging sail at dawn for rose and gold sunlight spilling from the yard down the cloth to the deck.',
  find: {
    en: ['sunrise tint spreading down sail', 'dawn colour rolling down a sail', 'sunlight sweeping down canvas', 'morning light on the mainsail', 'sunrise on sail cloth'],
    zh: ['晨光染红船帆', '日出色彩沿帆布蔓延', '阳光铺满船帆', '黎明帆面变色', '晨曦顺帆而下'],
  },
  events: ['level.start'],
  timing: 'once', duration: DURATION,
  center: [0, 1.7], extent: 2.3, extentMax: 2.85,
  kind: 'sweep', objects: ['sail', 'spar'], elemental: true,
  params: {
    span: { default: 1.4, min: 1, max: 1.75, about: 'Half-width of the sail at its head, in scene units.' },
    hoist: { default: 2.75, min: 2.1, max: 3.3, about: 'Height of the sail from its foot to the yard.' },
    panels: { default: 6, min: 4, max: 8, about: 'Number of cloth gores stitched across the sail.' },
    sweep: { default: 0.52, min: 0.3, max: 0.66, about: 'Share of the play the tint takes to spread down the sail.' },
    billow: { default: 0.6, min: 0.25, max: 1, about: 'Depth of the sail belly and curve of its foot.' },
    band: { default: 0.32, min: 0.16, max: 0.5, about: 'Thickness of the bright leading band of light.' },
    shafts: { default: 1, min: 0.5, max: 1.7, about: 'Width of the two dawn light shafts.' },
    motes: { default: 64, min: 16, max: 120, about: 'Number of dust motes drifting in the sunrise light.' },
  },
  variants: {
    roseDawn: {
      about: 'A slow rose and gold dawn washes down a wide, tall sail.',
      colors: ['#ffb37a', '#6a2a5c', '#ff6f9c', '#fff4d6'],
      params: { span: 1.62, hoist: 3.05, sweep: 0.64, shafts: 1.35, band: 0.4 },
      speed: 0.88,
    },
    amberGust: {
      about: 'A brisk amber sunrise sweeps across a deep-bellied sail in thick shafts.',
      colors: ['#ffd268', '#7a3a18', '#ff9a3d', '#fff9cf'],
      params: { sweep: 0.32, billow: 1, hoist: 3.1, band: 0.46, motes: 110, shafts: 1.5 },
      speed: 1.15,
    },
    firstMist: {
      about: 'A small pale-blue hint of dawn creeps down a narrow sail with few motes.',
      colors: ['#cfe6ff', '#3c4a74', '#9fbaff', '#f5fbff'],
      params: { span: 1.05, hoist: 2.2, panels: 4, shafts: 0.55, band: 0.18, motes: 20, billow: 0.3 },
      parts: { front: { off: true } },
      scale: 0.92,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
