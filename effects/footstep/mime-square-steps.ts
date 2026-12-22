import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { footprintMark } from '../../shapes/footprint.ts';
import { cornerFrame, cornerPools, cornerRipples } from '../../shapes/mime-square.ts';

const DUR = 3.0;
const T0 = 0.06;
const SWEEP = 0.2;
const CLOSE = 0.26;

// A slim turned light post with a flared foot, a slender shaft, a small collar and a pointed tip (height 1).
const PILLAR: readonly (readonly [number, number])[] = [
  [0.045, 0], [0.062, 0.05], [0.036, 0.52], [0.02, 0.86], [0.052, 0.92], [0.01, 1.0],
];

export default defineEffect({
  id: 'footstep.mime-square-steps',
  title: 'Mime square steps',
  category: 'footstep',
  kind: 'lamprow',
  objects: [],
  needs: ['light'],
  use: 'Play on the floor under a mime or silent walker stepping around the four corners of a square: every step prints a foot, lights its corner and raises a slim light pillar, then the frame sweeps round to close the square.',
  find: {
    en: ['mime footsteps illuminate square corners', 'footsteps light square corners', 'mime walk around a square', 'four steps light four corners', 'invisible box corners light up', 'chalk footprints square frame'],
    zh: ['默剧脚步点亮方形四角', '脚印点亮方框四角', '哑剧脚步方形', '四步点亮正方形', '隐形盒子四角发光'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DUR,
  extent: 1.7,
  extentMax: 2.85,
  center: [0, 0],
  params: {
    side: { default: 0.9, min: 0.6, max: 1.3, about: 'Half-width of the square on the floor in units, from the centre to each corner.' },
    stepTime: { default: 0.42, min: 0.28, max: 0.45, about: 'Seconds between two footfalls around the corners.' },
    hold: { default: 1.0, min: 0.4, max: 1.1, about: 'Seconds the lit square holds after its frame closes before it folds away.' },
    foot: { default: 0.4, min: 0.28, max: 0.46, about: 'Size of each footprint mark on the floor.' },
    glowSize: { default: 0.46, min: 0.3, max: 0.65, about: 'Radius of the pool of light on the floor at each corner.' },
    ripple: { default: 1.0, min: 0.6, max: 1.5, about: 'How far each step\'s ripple ring spreads beyond its corner; 1 is the usual reach.' },
    pillar: { default: 1.1, min: 0.5, max: 1.8, about: 'Height of the light pillar rising from each lit corner in units.' },
    motes: { default: 10, min: 2, max: 18, about: 'Chalk-dust motes shaken loose by each footstep.' },
    bracket: { default: 1.0, min: 0.55, max: 1.5, about: 'Length of the L-shaped corner bracket arms, as a multiple of the usual length.' },
    toes: { default: 4, min: 0, max: 5, about: 'Toe pads on each footprint mark; 0 draws a sleek toe-less sole.' },
  },
  variants: {
    grandBox: {
      about: 'A wide, slow square with tall slender pillars and a long hold after the last step.',
      params: { side: 1.15, stepTime: 0.45, hold: 1.1, pillar: 1.6, bracket: 1.2, motes: 12 },
    },
    quickHop: {
      about: 'A fast, compact patter around a small square with short prints and a brief hold.',
      params: { side: 0.65, stepTime: 0.28, hold: 0.4, foot: 0.3, pillar: 0.8, ripple: 0.8, motes: 12 },
    },
    chalkMoon: {
      about: 'Cool silver-blue moonlight on a small square with delicate prints and a long quiet hold.',
      colors: ['#8fc8ff', '#31488f', '#d8f0ff', '#f6fdff'],
      params: { side: 0.75, foot: 0.3, glowSize: 0.42, pillar: 1.35, hold: 1.1, motes: 4 },
    },
    softShoe: {
      about: 'Warm rose-gold light over sleek slipper prints without toes and longer corner brackets.',
      colors: ['#ffb27a', '#8f3a55', '#ffe0b0', '#fff8ef'],
      params: { toes: 0, foot: 0.34, glowSize: 0.58, bracket: 1.35, hold: 0.8 },
    },
  },
  build(fx) {
    const { side, stepTime, hold, foot, glowSize, ripple, pillar, motes, bracket, toes } = fx.p;
    const k = Math.pow(fx.intensity, 0.3);
    const solid = fx.look.solid;
    const sideW = side * k;
    const HW = 2.4 * sideW;
    const footW = foot * k;
    const glowW = glowSize * k;
    const pillarH = pillar * k;
    const lastStep = T0 + 3 * stepTime;
    const foldAt = lastStep + SWEEP + hold;
    const steps = [
      { x: -sideW, y: -sideW, rot: 0 },
      { x: sideW, y: -sideW, rot: Math.PI / 2 },
      { x: sideW, y: sideW, rot: Math.PI },
      { x: -sideW, y: sideW, rot: -Math.PI / 2 },
    ] as const;
    const ringLife = 0.34 + 0.2 * ripple;
    const uStart = T0 / DUR;
    const uStep = stepTime / DUR;
    const uRing = ringLife / DUR;
    const uFade = foldAt / DUR;
    const uClose = CLOSE / DUR;
    const timeOf = (at: number, dur: number) => (u: number): number => at + u * dur;
    const foldClose = (t: number): number => 1 - ease.smooth(clamp01((t - foldAt) / CLOSE));

    // 1. Floor light pools at the four corners: an accent core inside a secondary disc (soft glow in soft themes,
    //    two-tone crisp discs in flat ones).
    fx.shape(cornerPools, {
      name: 'glow', space: 'ground', pos: [0, 0], dur: DUR, size: (u) => HW * foldClose(u * DUR),
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.7,
      p: { uStart, uStep, pool: glowW / HW, uFade, uClose, solid },
    });

    // 2. Expanding ripple rings released at each corner by its footstep.
    fx.shape(cornerRipples, {
      name: 'ripples', space: 'ground', pos: [0, 0], dur: DUR, size: (u) => HW * foldClose(u * DUR),
      color: 'secondary', color2: 'core', color3: 'primary', glow: 0.8,
      p: { uStart, uStep, uRing, r0: 0.055, r1: 0.3 * ripple, w: 0.022, uFade, uClose, solid },
    });

    // 3. A footprint stamp at each corner, pointing the way the mime walks the square.
    for (let i = 0; i < 4; i++) {
      const s = steps[i]!;
      const at = T0 + i * stepTime;
      const dur = DUR - at;
      const tAt = timeOf(at, dur);
      fx.shape(footprintMark, {
        name: 'prints', space: 'ground', pos: [s.x, s.y], rot: s.rot, at, dur, size: (u) => footW * foldClose(tAt(u)),
        color: 'core', color2: 'primary', color3: 'secondary', glow: 0.6,
        p: {
          toes: Math.round(toes), rune: 0, halo: 0.9, solid,
          heat: (u) => 0.6 + 0.4 * Math.exp(-(tAt(u) - at) / 0.35),
          life: (u) => {
            const t = tAt(u);
            return ease.smooth(clamp01((t - at) / 0.05)) * (1 - ease.smooth(clamp01((t - foldAt) / CLOSE)));
          },
        },
      });
    }

    // 4. Corner brackets lighting in step order and the square frame sweeping round to close the box.
    fx.shape(cornerFrame, {
      name: 'frame', space: 'ground', pos: [0, 0], dur: DUR, size: (u) => HW * foldClose(u * DUR),
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.85,
      p: { uStart, uStep, uSweep: SWEEP / DUR, arm: 0.12 * bracket, w: 0.016, uFade, uClose, solid },
    });

    // 5. A slim light pillar standing up from each corner once that corner is lit.
    for (let i = 0; i < 4; i++) {
      const s = steps[i]!;
      const at = T0 + i * stepTime;
      const dur = DUR - at;
      const tAt = timeOf(at, dur);
      fx.mesh({
        name: 'pillars', geometry: { kind: 'lathe', profile: PILLAR, segments: 10 },
        at, dur, pos: [s.x, s.y, 0],
        size: (u) => {
          const t = tAt(u);
          const rise = ease.outCubic(clamp01((t - at) / 0.26));
          const collapse = 1 - ease.inCubic(clamp01((t - foldAt) / CLOSE));
          return pillarH * rise * collapse;
        },
        color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.7,
        fallback: 'none',
      });
    }

    // 6. Chalk-dust motes shaken off the floor by each footstep, spreading in depth with flight.from3d.
    for (let i = 0; i < 4; i++) {
      const s = steps[i]!;
      const at = T0 + i * stepTime;
      fx.sprites({
        name: 'motes', at, sprite: 'mote',
        count: Math.max(1, Math.round(motes * fx.intensity)), emit: 0.18,
        life: [0.42, 0.92],
        from: { shape: 'ring', at: [s.x, s.y], r: footW * 0.62 },
        flight: { from3d: { shape: 'sphere', at: [s.x, 0.06, s.y], r: footW * 0.62 }, tilt: 0.55, dragZ: 0.55, flowZ: 0.12 },
        speed: [0.35 * k, 1.0 * k], drag: 1.25, gravity: -0.55 * k,
        size: [0.052 * k, 0.098 * k],
        sizeOver: keys([0, 0], [0.14, 1], [0.66, 0.72], [1, 0]),
        alphaOver: fade(0.1, 0.4),
        color: ['core', 'accent', 'primary'], glow: 0.9,
      });
    }

    // 7. A small ground light that warms each corner as it lights.
    for (let i = 0; i < 4; i++) {
      const s = steps[i]!;
      const at = T0 + i * stepTime;
      const dur = DUR - at;
      const tAt = timeOf(at, dur);
      fx.light({
        name: 'glow', space: 'ground', at, dur, color: 'primary',
        pos: [s.x, s.y, 0.34 * k],
        radius: sideW * 1.9 + glowW,
        intensity: (u) => {
          const t = tAt(u);
          const rise = ease.outCubic(clamp01((t - at) / 0.16));
          const collapse = 1 - ease.smooth(clamp01((t - foldAt) / CLOSE));
          return rise * collapse * (0.85 + 0.5 * Math.exp(-(t - at) / 0.16));
        },
      });
    }

    for (let i = 0; i < 4; i++) {
      fx.sound('step', { at: T0 + i * stepTime, volume: 0.3, pitch: 0.86 + 0.06 * i });
    }
    fx.sound('sparkle', { at: lastStep + SWEEP * 0.9, volume: 0.42, pitch: 1.12 });
    fx.feel({ at: lastStep, shake: 0.07 });
  },
});
