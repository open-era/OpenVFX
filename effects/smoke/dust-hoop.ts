import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hoopDust } from '../../shapes/hoop-dust.ts';

type Params = 'radius' | 'width' | 'travel' | 'puffSize' | 'count' | 'grains' | 'scatter' | 'life';

function make(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const travel = p.travel * k * (calm ? 0.55 : 1);
  const n = Math.round(p.count);
  const dur = p.life;
  const flat = fx.look.solid > 0;
  const rim = (side: number) => {
    const radius = p.radius * k;
    const open = keys([0, 0.86], [0.14, 1], [0.42, 1], [0.49, calm ? 1 : 1.08], [0.66, 1], [1, 0.8]);
    fx.ribbon({
      name: 'hoop', dur: dur * 0.93, segments: 34,
      path(s, u) {
        const a = (s - 0.5) * Math.PI;
        const r = radius * open(u);
        return [side * 0.43 * r * Math.cos(a), r * Math.sin(a)];
      },
      head: 1, tail: 0, taper: () => 1,
      width: keys([0, 0], [0.07, k * p.width], [0.78, k * p.width], [1, 0]),
      color: side > 0 ? ['secondary', 'accent', 'secondary'] : ['secondary', 'accent', 'core', 'accent', 'secondary'],
      glow: 0.12,
    });
  };
  rim(1);
  for (let i = 0; i < n; i++) {
    const at = i * 0.034;
    const x = (i - (n - 1) / 2) * 1.08 * k;
    const size = p.puffSize * k * fx.rand.range(0.93, 1.06) / (1 + 0.18 * (n - 1));
    const swell = keys([0, 0], [0.16, 0.76], [0.38, 0.95], [0.57, 1.24], [0.83, 1.42], [1, 1.18]);
    const center = (u: number) => x + travel * (2.35 * ease.out(u) - 1.32);
    fx.shape(hoopDust, {
      name: 'puffs', at, dur, pos: u => [center(u), 0],
      size: [u => size * swell(u) * 1.18, u => size * swell(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: flat ? 1 : fade(0.14, 0.48), glow: 0,
      p: { phase: fx.rand.range(0, 6.28), scatter: keys([0, 0], [0.53, 0], [0.82, 0.56], [1, 1.2]) },
    });
    const speed = (calm ? 0.55 : 1) * p.scatter * k;
    fx.sprites({
      name: 'wisps', at: at + dur * 0.38, emit: dur * 0.14,
      count: 7 * fx.intensity, from: { shape: 'disc', r: size * 0.32, at: [x, 0] },
      sprite: 'puff', life: [dur * 0.25, dur * 0.52],
      dir: 0, spread: 3.9, speed: [speed, 3.4 * speed], drag: 2, gravity: -1.8 * speed,
      size: [size * 0.09, size * 0.2], sizeOver: keys([0, 0.2], [0.39, 1], [1, 0]),
      color: ['secondary', 'primary', 'accent'], alphaOver: fade(0.13, 0.6), glow: 0,
    });
    fx.sprites({
      name: 'grains', at: at + dur * 0.36, emit: dur * 0.13,
      count: p.grains * fx.intensity, from: { shape: 'disc', r: size * 0.24, at: [x, 0] },
      sprite: 'mote', life: [dur * 0.26, dur * 0.53],
      dir: 0, spread: 3.6, speed: [2.7 * speed, 5.8 * speed], drag: 3, gravity: 5 * speed,
      size: [0.047 * k, 0.093 * k], sizeOver: ramp(1, 0.25), alphaOver: fall(0.55),
      color: ['accent', 'primary', 'secondary'], glow: 0.1,
    });
  }
  rim(-1);
  fx.sound('whoosh', { volume: 0.45, pitch: 1.22 });
}

export default defineEffect({
  id: 'smoke.dust-hoop',
  title: 'Dust puff through a hoop',
  category: 'smoke',
  use: 'Place at the centre of a hoop as a dash blows a puff of powder through it to the right.',
  find: {
    en: ['dust puff through hoop', 'dash through ring', 'dust cloud through checkpoint'],
    zh: ['穿过圆环的尘雾', '冲刺扬尘', '穿圈烟尘'],
  },
  events: ['dash'],
  timing: 'once', duration: 1.04,
  extent: 1.88, extentMax: 4.2,
  kind: 'vapour', objects: ['hoop'],
  params: {
    radius: { default: 1.04, min: 0.77, max: 1.48, about: 'Height of the hoop above its centre.' },
    width: { default: 0.18, min: 0.1, max: 0.26, about: 'Thickness of the hoop rim.' },
    travel: { default: 1.04, min: 0, max: 1.48, about: 'Half the distance the puff travels, with 0 for a stationary puff.' },
    puffSize: { default: 0.69, min: 0.45, max: 0.9, about: 'Size of the rolling cloud.' },
    count: { default: 1, min: 1, max: 5, about: 'Number of puffs lined up across the path.' },
    grains: { default: 21, min: 7, max: 39, about: 'Grains escaping each puff.' },
    scatter: { default: 1, min: 0.48, max: 1.38, about: 'Speed of the dust blowing out of the cloud.' },
    life: { default: 0.77, min: 0.54, max: 0.82, about: 'Seconds for one puff to roll through and disperse.' },
  },
  variants: {
    row: {
      about: 'Five ochre puffs rise in sequence along a dusty path.',
      colors: ['#dca868', '#905639', '#ffe4af'],
      scale: 0.68,
      params: { count: 5, travel: 0, scatter: 0.52, grains: 8, puffSize: 0.87 },
      parts: { hoop: { off: true } },
    },
    footstep: {
      about: 'A single small puff of dry earth for a light footfall.',
      colors: ['#c99362', '#784b36', '#ffe1a4'],
      scale: 0.74, speed: 1.55, volume: 0.26,
      params: { travel: 0, scatter: 0.55, grains: 10, puffSize: 0.78 },
      parts: { hoop: { off: true } },
    },
    blizzard: {
      about: 'A wide icy ring sheds a flurry of snow at a ski checkpoint.',
      colors: ['#8fd8ff', '#416bad', '#edfbff'],
      params: { radius: 1.39, grains: 39, width: 0.19, scatter: 1.36, puffSize: 0.86 },
    },
    starBurst: {
      about: 'An orange hoop bursts out a spray of bright golden stars for a scored basket.',
      colors: ['#ffd23f', '#ff8a1c', '#fffbe0'],
      glow: 2, scale: 0.95,
      params: { count: 1, travel: 0, grains: 30, scatter: 0.85, puffSize: 0.6, life: 0.82 },
      parts: {
        puffs: { off: true },
        wisps: { sprite: 'star', size: 1.8, glow: 2 },
        grains: { sprite: 'star', size: 3.8, glow: 3 },
      },
      sounds: { whoosh: 'sparkle' },
    },
    chalkRim: {
      about: 'A pale chalk cloud puffs outward off a basketball rim in every direction.',
      colors: ['#f6f6f2', '#c7c7c0', '#ffffff'],
      scale: 0.92,
      params: { travel: 0, radius: 1.1, width: 0.22, puffSize: 0.8, grains: 39, scatter: 1.38, life: 0.8 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
