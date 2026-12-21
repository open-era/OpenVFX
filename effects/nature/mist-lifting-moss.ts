import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mistBank, mistCurl, mistedMoss } from '../../shapes/mist-lifting-moss.ts';

const tau = Math.PI * 2;
const period = 6;
const up = Math.PI / 2;

type Params = 'strands' | 'length' | 'girth' | 'rise' | 'billow' | 'puffs' | 'puffSize' | 'drift' | 'dew';

/** Shared builder for the normal and reduced-motion plays; `calm` slows the sway and the climb. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { strands, length, girth, rise, billow, puffs, puffSize, drift, dew } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.52 : 1;
  const gust = fx.rand.range(0, tau);
  const seed = fx.rand.range(0, tau);
  const spanX = 1.24;
  const driftNow = drift * (0.5 + 0.5 * motion);
  const billowNow = billow * (0.55 + 0.45 * motion);
  // Periodic surge of the rising mist: it swells once in every period and lifts the lower moss with it.
  const surge = (u: number): number => Math.pow(0.5 - 0.5 * Math.cos(tau * (u + gust)), 1.35);
  const close = {
    size: keys([0, 1], [0.16, 0.86], [0.5, 0], [1, 0]),
    alpha: keys([0, 1], [0.2, 1], [0.5, 0], [1, 0]),
  };
  const boughY = (x: number, u: number): number => 0.98 - 0.055 * x * x + 0.024 * Math.sin(2.9 * x + seed)
    + 0.017 * motion * Math.sin(tau * u + x * 0.8 + gust) * (0.4 + 0.6 * surge(u));
  const curlCount = 3;
  const drawWisp = (i: number): void => {
    const phase = fx.rand.range(0, 1);
    const lane = ((i + 0.5) / curlCount - 0.5) * 1.68;
    const height = rise * (0.72 + 0.2 * fx.rand.range(0, 1));
    const half = height * 0.3;
    const age = (u: number): number => (u + phase) % 1;
    const swell = (u: number): number => Math.sin(Math.PI * age(u));
    const accent = i % 2 === 0;
    fx.shape(mistCurl, {
      name: 'wisps', dur: period,
      pos: u => [lane + driftNow * 0.32 * (age(u) - 0.35), -0.95 + age(u) * height * 0.78],
      size: [u => 0.40 * swell(u), u => half * (0.35 + 0.65 * swell(u))],
      alpha: soft ? u => Math.sqrt(Math.max(0, swell(u))) : 1,
      color: accent ? 'accent' : 'primary',
      color2: 'core',
      color3: accent ? 'primary' : 'accent',
      glow: soft ? 0.14 : 0,
      p: {
        phase,
        curl: 0.55 + 0.5 * billowNow,
        drift: driftNow * 0.7,
        thick: 0.72 + 0.34 * (0.35 + 0.65 * motion),
      },
      close,
    });
  };

  // 1. Low mist bank: an upright ray-marched box of rising vapour, with the same bank drawn as a falling-back shape.
  fx.volume({
    name: 'mist', material: 'steam', fallback: mistBank, dur: period,
    pos: u => [0, -0.02 + 0.055 * motion * Math.sin(tau * (u + gust))],
    size: [1.45 * k, 1.05 * k],
    thickness: 0.85,
    density: u => 1.15 + 0.5 * surge(u),
    turbulence: u => 0.55 + 0.45 * surge(u) * (0.6 + 0.4 * billowNow / 1.5),
    flow: 0.34 + 0.12 * rise * 0.5,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.08 : 0,
    p: {
      phase: fx.rand.next(),
      thick: 0.85 + 0.15 * (rise / 2.35),
      drift: driftNow,
      lift: u => clamp01(0.25 + 0.75 * surge(u) * (0.55 + 0.45 * motion)),
    },
    close,
  });

  // Rising curls behind the moss, drawn between the bank and the bough.
  for (let i = 0; i < curlCount; i += 2) drawWisp(i);

  // 2. Bough: the mossy branch the tassels hang from, breathing a little as the mist pushes past.
  fx.ribbon({
    name: 'bough', dur: period, color: 'secondary',
    width: 0.26, taper: s => 0.26 + 0.74 * Math.pow(Math.sin(Math.PI * s), 0.6),
    path: (s, u) => { const x = (2 * s - 1) * spanX; return [x, boughY(x, u)]; },
    head: 1, tail: 0, close,
  });

  // 3. Hanging moss tassels: back row first, then the fuller front row, roots riding the bough.
  const n = Math.max(2, Math.round(strands));
  const order: number[] = [];
  for (let j = 0; j < n; j++) if (j % 3 === 1) order.push(j);
  for (let j = 0; j < n; j++) if (j % 3 !== 1) order.push(j);
  for (const j of order) {
      const back = j % 3 === 1;
      const t = (j + 0.5) / n;
      const x = (t - 0.5) * 2.04 + fx.rand.range(-0.05, 0.05);
      const drop = length * (0.52 + 0.26 * Math.sin(Math.PI * t) + 0.30 * fx.rand.range(0, 1));
      const half = drop / 1.84;
      const phase = fx.rand.range(0, 1);
      const wobble = phase * tau;
      const row = back ? 0.88 : 1;
      fx.shape(mistedMoss, {
        name: 'moss', dur: period,
        size: [0.38, half * row],
        pos: u => [x, boughY(x, u) - 0.92 * half * row],
        color: back ? 'secondary' : 'primary',
        color2: back ? 'primary' : 'accent',
        color3: back ? 'accent' : 'core',
        glow: 0,
        p: {
          bend: u => driftNow * 0.18 * (0.35 + 0.65 * surge(u))
            + (0.35 + 0.65 * billowNow) * 0.05 * Math.sin(tau * u + wobble),
          lift: u => clamp01(0.08 + (0.72 * surge(u) + 0.14 * Math.sin(tau * 2 * u + wobble)) * billowNow),
          girth,
          phase,
          flutter: u => 0.35 + 0.65 * surge(u) * (0.5 + 0.5 * billowNow / 1.5),
          reach: 1,
        },
        close,
      });
  }

  // 4. Rising curls of vapour: twisting wisps that climb in front of the strands on every surge.
  for (let i = 1; i < curlCount; i += 2) drawWisp(i);

  // 5. Mist puffs: soft vapour born at ground level, carried up and around the tassels in three dimensions.
  fx.field({
    name: 'mist', sprite: 'puff',
    rate: puffs * fx.intensity * (soft ? 1 : 0.32) * (calm ? 0.72 : 1),
    life: [2, 3],
    from3d: { shape: 'box', w: 1.9 * k, h: 0.28, d: 0.75, at: [0, -0.95, 0] },
    dir: up - 0.5 * driftNow, spread: 0.32,
    speed: [0.09 * rise * motion, 0.23 * rise * motion],
    gravity: -(0.06 + 0.07 * rise) * motion, drag: 0.55,
    tilt: 0.13,
    size: soft ? [0.14 * puffSize, 0.27 * puffSize] : [0.075 * puffSize, 0.14 * puffSize],
    sizeOver: keys([0, 0.16], [0.36, 0.9], [0.72, 1], [1, 0.22]),
    alpha: soft ? 0.30 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.7, 0.82], [1, 0]),
    flow: { strength: 0.09 * driftNow, scale: 0.55, scroll: 0.65, z: 0.1 },
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.16 : 0,
    close,
  });

  // 6. Dew motes: fine beads shaken off the fronds and lifted in the vapour.
  fx.field({
    name: 'dew', sprite: 'mote',
    rate: dew * fx.intensity * (soft ? 1 : 0.6) * (calm ? 0.65 : 1),
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: 2.05 * k, h: 0.5, d: 0.55, at: [0, -0.45, 0] },
    dir: up - 0.4 * driftNow, spread: 0.55,
    speed: [0.2 * motion, 0.62 * motion],
    gravity: -0.24 * motion, drag: 0.75,
    tilt: 0.2,
    size: [0.032, 0.07],
    sizeOver: keys([0, 0.2], [0.5, 1], [1, 0.25]),
    alpha: soft ? 0.92 : 1,
    alphaOver: keys([0, 0], [0.22, 1], [0.72, 0.85], [1, 0]),
    flow: { strength: 0.1 * driftNow, scale: 0.4, scroll: 0.8, z: 0.06 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0.25,
    close,
  });

  fx.sound('wind', { loop: true, volume: 0.14 });
}

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

export default defineEffect({
  id: 'nature.mist-lifting-moss',
  title: 'Mist lifting hanging moss strands',
  category: 'nature',
  use: 'Place under a forest bough or cliff overhang where rising mist should lift and roll through trailing moss strands.',
  find: {
    en: ['mist lifting hanging moss strands', 'rising mist through hanging moss', 'vapour lifting forest moss', 'fog lifting moss tassels'],
    zh: ['雾气托起悬垂苔藓', '薄雾升起穿过垂苔', '蒸汽托起垂挂的苔藓枝条', '山雾与垂苔'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: period,
  release: 1,
  extent: 1.72,
  center: [0, -0.1],
  extentMax: 1.72,
  kind: 'fog',
  objects: ['bough', 'moss'],
  params: {
    strands: { default: 6, min: 4, max: 8, about: 'How many tassels of moss hang from the bough.' },
    length: { default: 1.42, min: 1, max: 1.95, about: 'Length of the longest moss tassels in units.' },
    girth: { default: 1, min: 0.62, max: 1.35, about: 'Width of each moss tassel and its leafy fronds.' },
    rise: { default: 1.55, min: 0.95, max: 2.35, about: 'Height the rising mist climbs through the strands.' },
    billow: { default: 1, min: 0.3, max: 1.5, about: 'How strongly the mist swells and lifts the moss tips.' },
    puffs: { default: 11, min: 4, max: 24, about: 'Mist puffs released each second around the strands.' },
    puffSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the drifting mist puffs.' },
    drift: { default: 0.75, min: -1.25, max: 1.25, about: 'Sideways drift of the rising mist, negative blowing left.' },
    dew: { default: 14, min: 4, max: 28, about: 'Dew motes lifted off the moss each second.' },
  },
  variants: {
    dawnBog: {
      about: 'Pale cold mist hugs the ground while long moss barely stirs at daybreak.',
      colors: ['#8fc7b2', '#2f5560', '#d8f4e6', '#f6fffa'],
      speed: 0.72,
      params: { rise: 1.05, billow: 0.55, drift: -0.6, length: 1.85, puffSize: 1.3, puffs: 15, dew: 8 },
    },
    galeLift: {
      about: 'A brisk gust streams thick vapour sideways and flips the moss tips high.',
      colors: ['#7fe0c8', '#1d4f66', '#d9fff2', '#fff6d0'],
      speed: 1.32,
      params: { billow: 1.45, drift: 1.2, rise: 2.2, girth: 0.82, puffs: 20, puffSize: 0.9, dew: 24 },
    },
    firstSun: {
      about: 'Thin golden vapour glows through short delicate moss at sunrise.',
      colors: ['#f0c46a', '#6b4a2c', '#ffe8a4', '#fffbe8'],
      speed: 0.9,
      params: { strands: 5, length: 1.02, girth: 0.72, rise: 1.8, puffs: 6, puffSize: 0.74, dew: 8 },
    },
    thickHollow: {
      about: 'A sheltered woodland hollow packs dense broad moss into slow close fog.',
      colors: ['#63b47c', '#1f3a33', '#a6e2b8', '#eafff1'],
      speed: 0.8,
      params: { strands: 8, girth: 1.3, length: 1.7, rise: 1.35, billow: 0.8, puffs: 17, puffSize: 1.25 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
