import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { whiteMound, whitePeak, whiteSwirl } from '../../shapes/egg-white-peaks.ts';

type Params = 'peaks' | 'height' | 'spread' | 'lean' | 'raise' | 'swirl' | 'bubbles' | 'droplets' | 'glints';

/** Total length of the play: the foam pools, the whisk pulls stiff peaks up, then the whites settle away. */
const DURATION = 2.2;
/** Relative heights of the peaks around the ring, from the tallest to the shortest. */
const OUTER = [1.0, 0.72, 0.88, 0.62, 0.80, 0.56] as const;

interface Peak {
  ang: number;
  x: number;
  away: number;
  base: number;
  height: number;
  start: number;
  curl: number;
}

function make(fx: Fx<Params>): void {
  const { peaks, height, spread, lean, raise, swirl, bubbles, droplets, glints } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const flat = fx.look.solid > 0;
  const ringPhase = fx.rand.range(0, TAU);
  const swirlPhase = fx.rand.range(0, 1);
  const heroTilt = fx.rand.range(-0.12, 0.12);
  const n = Math.max(2, Math.round(peaks));
  const swirlR = swirl * k;
  const spreadR = spread * k;
  const moundR = k * Math.max(0.50 + 0.08 * (swirl / 0.88), spreadR * 1.24);
  const tOf = (u: number) => u * DURATION;
  const exitStart = 1.66;
  const exitEnd = 2.06;
  const leave = (u: number) => ease.inCubic(clamp01((tOf(u) - exitStart) / (exitEnd - exitStart)));
  const enter = (u: number, lag: number, span: number) => ease.outCubic(clamp01((tOf(u) - lag) / span));
  const mScale = (u: number) => (0.26 + 0.74 * enter(u, 0.02, 0.40)) * (1 - leave(u));

  // Swirled foam pool on the ground where the whites sit, with spiral whisk ridges winding inward.
  fx.shape(whiteSwirl, {
    name: 'swirl', dur: DURATION, space: 'ground',
    size: (u: number) => swirlR * (0.22 + 0.78 * enter(u, 0, 0.44)) * (1 - leave(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { phase: swirlPhase, turn: (u: number) => 0.42 * tOf(u), ridges: 2.3 },
  });

  // Rounded mound of whipped whites (a real hemisphere on the floor; a drawn dome on hosts without meshes).
  fx.mesh({
    name: 'foam', geometry: 'dome', dur: DURATION, count: 1, variation: 0, pos: [0, 0, 0],
    size: (u: number) => moundR * mScale(u),
    color: 'core', color2: 'secondary', color3: 'accent',
    emissive: flat ? 0.04 : 0.07, rim: 0.6,
    erode: (u: number) => clamp01((leave(u) - 0.35) / 0.65),
    fallback: {
      shape: whiteMound,
      spec: {
        name: 'foam', dur: DURATION,
        pos: (u: number) => [0, 0.46 * moundR * mScale(u)],
        size: [(u: number) => 1.064 * moundR * mScale(u), (u: number) => 0.575 * moundR * mScale(u)],
        color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
        p: { turn: (u: number) => 0.36 * tOf(u), shine: 0.65 },
      },
    },
  });

  // Peaks: a tallest central peak and a ring of stiffer, shorter peaks around it leaning outward as they pull up.
  const ring: Peak[] = [];
  const ringSurf = Math.sqrt(Math.max(0, moundR * moundR - spreadR * spreadR));
  const outerBase = Math.max(0.08 * k, ringSurf * 0.42);
  const heroBase = 0.50 * moundR;
  for (let i = 0; i < n; i++) {
    const ang = ringPhase + TAU * i / n + fx.rand.range(-0.14, 0.14);
    ring.push({
      ang, x: Math.cos(ang) * spreadR, away: Math.sin(ang) * spreadR, base: outerBase,
      height: height * k * 0.86 * (OUTER[i % OUTER.length] ?? 1) * (1 + fx.rand.range(-0.06, 0.06)),
      start: 0.32 + 0.055 * i, curl: fx.rand.range(0.06, 0.26),
    });
  }
  ring.push({
    ang: ringPhase + fx.rand.range(-0.5, 0.5), x: 0, away: 0, base: heroBase,
    height: height * k, start: 0.26, curl: fx.rand.range(0.08, 0.30),
  });
  for (let idx = 0; idx < ring.length; idx++) {
    const p = ring[idx] as Peak;
    const hero = idx === ring.length - 1;
    const grow = (u: number): number => {
      const g = clamp01((tOf(u) - p.start) / raise);
      if (g <= 0) return 0;
      const settle = 1 + (calm ? 0.05 : 0.13) * Math.sin(Math.PI * g) * (1 - 0.6 * g);
      return ease.outCubic(g) * settle;
    };
    const sizeAt = (u: number): number => p.height * grow(u) * (1 - leave(u));
    fx.mesh({
      name: 'peaks', geometry: 'spikes', dur: DURATION, count: 1, variation: 0.05,
      pos: [p.x, p.away, p.base],
      rot: p.ang,
      tilt: (u: number) => (hero ? heroTilt : lean) * Math.min(1, grow(u) * 1.1),
      size: sizeAt,
      color: 'core', color2: 'secondary', color3: 'accent',
      emissive: flat ? 0.03 : 0.06, rim: 0.7,
      erode: (u: number) => clamp01((leave(u) - 0.55) / 0.45),
      fallback: {
        shape: whitePeak,
        spec: {
          name: 'peaks', dur: DURATION,
          pos: (u: number): [number, number] => {
            const H = sizeAt(u);
            const foot = p.base + p.away * 0.42;
            return [p.x, foot + H * 0.505];
          },
          size: [(u: number) => 0.58 * sizeAt(u), (u: number) => 0.505 * sizeAt(u)],
          color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
          p: {
            lean: hero ? heroTilt * 3.0 : Math.cos(p.ang) * 3.2 * Math.sin(lean),
            curl: p.curl, width: 0.46, ridges: 2.6, twist: 0.5,
          },
        },
      },
    });
  }

  // Tiny foam bubbles rise off the whites and pop.
  const bubbleCount = Math.max(2, Math.round(bubbles * fx.intensity));
  fx.field({
    name: 'bubbles', sprite: 'mote', at: 0.06, dur: DURATION, count: bubbleCount, emit: 1.16,
    life: [0.36, 0.72],
    from3d: { shape: 'sphere', at: [0, 0.52 * k, 0], r: 0.74 * k },
    from: { shape: 'disc', at: [0, 0.38 * k], r: 0.62 * k },
    speed: [0.14 * k, 0.44 * k], gravity: -0.40, drag: 1.15,
    size: [0.03 * k, 0.075 * k],
    sizeOver: keys([0, 0.15], [0.18, 1], [0.7, 1.05], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.78, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.28,
  });

  // Tiny egg-white droplets flick off the rising tips and fall back under the game's gravity and wind.
  const dropCount = Math.max(2, Math.round(droplets * fx.intensity));
  fx.field({
    name: 'droplets', sprite: 'mote', at: 0.24, dur: DURATION, count: dropCount, emit: 0.46,
    life: [0.42, 0.76],
    from3d: { shape: 'sphere', at: [0, 0.74 * k, 0], r: 0.38 * k },
    from: { shape: 'disc', at: [0, 0.62 * k], r: 0.34 * k },
    dir: Math.PI / 2, spread: 1.2, tilt: 0.2,
    speed: [0.95 * k, 2.1 * k], gravity: 3.6, gravityZ: 0.3, drag: 0.9, dragZ: 0.9,
    size: [0.03 * k, 0.062 * k], aspect: [1.2, 1.9], rot: 'velocity',
    sizeOver: keys([0, 0.6], [0.12, 1], [0.78, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.75, 0.85], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.18,
  });

  // Glossy wet highlights twinkle over the peaks as they stiffen.
  const glintCount = Math.max(2, Math.round(glints * fx.intensity));
  fx.field({
    name: 'glints', sprite: 'flare', at: 0.34, dur: DURATION, count: glintCount, emit: 0.86,
    life: [0.24, 0.52],
    from3d: { shape: 'sphere', at: [0, 0.86 * k, 0], r: 0.56 * k },
    from: { shape: 'ring', at: [0, 0.84 * k], r: 0.44 * k },
    speed: [0.05 * k, 0.28 * k], gravity: -0.10, drag: 1.35,
    size: [0.032 * k, 0.08 * k],
    sizeOver: keys([0, 0], [0.25, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.78, 0.9], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: 0.72,
  });

  fx.sound('whoosh', { at: 0.05, pitch: 1.35, volume: 0.34 });
  fx.sound('rise', { at: 0.26, pitch: 1.22, volume: 0.36 });
  fx.sound('sparkle', { at: 0.84, pitch: 1.15, volume: 0.36 });
  if (!calm) fx.feel({ at: 0.30, shake: 0.07, zoom: 0.09 });
}

export default defineEffect({
  id: 'ambient.egg-white-peaks',
  title: 'Whipped egg white peaks',
  category: 'ambient',
  use: 'Play over a bowl or counter when a whisk lifts whipped egg whites and stiff glossy peaks pull up from the foam.',
  find: {
    en: ['whipped egg whites forming stiff peaks', 'meringue peaks pulling up', 'whisk lifting stiff white peaks', 'egg white foam peaks rising', 'soft to stiff peak meringue'],
    zh: ['打发的蛋白形成尖峰', '蛋白霜起尖', '打蛋器拉起蛋白尖角', '蛋白霜硬性发泡尖峰', '蛋清泡沫挺立起峰'],
  },
  events: ['spawn', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.25,
  extentMax: 1.55,
  center: [0, 0.6],
  kind: 'deform',
  objects: [],
  params: {
    peaks: { default: 5, min: 3, max: 6, about: 'Number of stiff peaks pulled up around the tallest one.' },
    height: { default: 1.12, min: 0.78, max: 1.46, about: 'Height of the tallest peak in effect units.' },
    spread: { default: 0.42, min: 0.24, max: 0.62, about: 'How far the ring of peaks stands from the centre.' },
    lean: { default: 0.24, min: 0.04, max: 0.46, about: 'Radians the outer peaks lean outward as they pull up.' },
    raise: { default: 0.55, min: 0.32, max: 0.82, about: 'Seconds the peaks take to pull up from the foam.' },
    swirl: { default: 0.88, min: 0.62, max: 1.15, about: 'Radius of the swirled foam pool on the ground.' },
    bubbles: { default: 26, min: 8, max: 48, about: 'Number of foam bubbles rising off the whites.' },
    droplets: { default: 18, min: 6, max: 36, about: 'Number of tiny egg-white droplets flicked up as the whisk lifts.' },
    glints: { default: 10, min: 4, max: 20, about: 'Number of glossy highlights twinkling over the peaks.' },
  },
  variants: {
    stiff: {
      about: 'Firm, tall, dry peaks with only a few bubbles and droplets, for a fully whipped meringue.',
      colors: ['#fffdf5', '#c9c2b4', '#e8a23f', '#fff6da'],
      params: { peaks: 6, height: 1.38, spread: 0.44, lean: 0.12, raise: 0.68, bubbles: 12, droplets: 8, glints: 12, swirl: 0.86 },
    },
    soft: {
      about: 'Short, broad, glossy peaks with a heavy crowd of bubbles and droplets, for soft peaks just starting to hold.',
      colors: ['#fff4e2', '#e0bfa6', '#ffd27a', '#fffaf0'],
      speed: 1.1,
      params: { peaks: 4, height: 0.86, spread: 0.56, lean: 0.34, raise: 0.44, bubbles: 44, droplets: 30, glints: 8, swirl: 1.05 },
    },
    lemonMeringue: {
      about: 'A golden lemon meringue: warm yellow ridges and a wide swirled pool with many sparkling glints.',
      colors: ['#fff3c4', '#e6b94e', '#ffe14d', '#fffdf0'],
      params: { peaks: 5, height: 1.1, spread: 0.46, lean: 0.2, raise: 0.55, bubbles: 22, droplets: 24, glints: 20, swirl: 1.12 },
    },
    mini: {
      about: 'A small, quick whipping in cool icy whites for a little dish or a tiny counter.',
      scale: 0.72,
      colors: ['#eef8ff', '#9db8cf', '#7fd0ff', '#ffffff'],
      params: { peaks: 4, height: 0.92, spread: 0.34, lean: 0.18, raise: 0.4, bubbles: 16, droplets: 12, glints: 6, swirl: 0.72 },
    },
    beatenCream: {
      about: 'Smooth pale-gold beaten egg mix in a broad glossy cream dome, with no stiff peaks or sparkling tips.',
      colors: ['#fff5dc', '#f1d6a1', '#ffd27a', '#fffdf2'],
      params: { spread: 0.62, swirl: 1.15, bubbles: 28, droplets: 6 },
      parts: { peaks: { off: true }, glints: { off: true } },
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
