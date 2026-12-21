import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import { drillPowder } from '../../shapes/drill-powder.ts';

export default defineEffect({
  id: 'impact.drilling-wall-dust-ring',
  title: 'Drilling wall dust ring',
  category: 'impact',
  use: 'Place at the drill bit on a vertical wall as it bites into masonry and kicks a collar of dust out around the hole.',
  find: {
    en: ['drilling wall dust ring', 'drill bit concrete dust', 'masonry bore powder', 'plaster chips falling', 'rotary hammer drilling'],
    zh: ['墙面钻孔粉尘环', '电钻打孔扬尘', '混凝土钻孔碎屑', '墙灰掉落'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1,
  extent: 1.55,
  extentMax: 2.2,
  kind: 'rings',
  objects: [],
  params: {
    radius: { default: 0.74, min: 0.48, max: 1.04, about: 'Radius of the powder bank around the bore.' },
    width: { default: 0.29, min: 0.16, max: 0.41, about: 'Thickness of the bank relative to its radius.' },
    spin: { default: 1.15, min: 0.35, max: 1.9, about: 'Turns the two cutting edges make before lifting.' },
    count: { default: 38, min: 18, max: 65, about: 'Amount of loose grit and airborne powder.' },
    size: { default: 0.135, min: 0.085, max: 0.185, about: 'Half width of the larger dust clumps.' },
    speed: { default: 1, min: 0.7, max: 1.28, about: 'How fast the loose material shoots out from the bit.' },
    weight: { default: 1, min: 0.35, max: 1.45, about: 'How strongly the chips and dust fall down the wall.' },
  },
  variants: {
    plaster: {
      about: 'Soft white plaster leaves a wide powdery collar and very little hard debris.',
      colors: ['#ebdcc6', '#988472', '#fff8e2'], params: { width: 0.4, size: 0.18, weight: 0.45 }, parts: { chips: { off: true } },
    },
    brick: {
      about: 'A hammer drill spits a heavy shower of red brick fragments.',
      colors: ['#d56b41', '#8a3928', '#ffbd77'], params: { count: 60, weight: 1.38, speed: 1.19, spin: 0.56 },
    },
    pilotHole: {
      about: 'A quick narrow bite for a small pilot hole in hard stone.',
      colors: ['#97afbe', '#566476', '#deebee'], speed: 1.4, params: { radius: 0.49, width: 0.18, size: 0.09, count: 23, spin: 1.7, speed: 0.74 },
    },
    brickBreakthrough: {
      about: 'A heavy hammer blow bursts pale plaster off the wall and throws red brick chunks out of the hole.',
      colors: ['#ece0c9', '#b3a48d', '#faf3e3'],
      params: { radius: 0.8, width: 0.36, count: 64, size: 0.16, speed: 1.24, weight: 1.45, spin: 0.78 },
      parts: {
        chips: { colors: { core: '#cf4a24', accent: '#eda070', secondary: '#8a2e19' }, size: 2.05, density: 1.7 },
        cut: { colors: { secondary: '#c94e27', primary: '#9c3a1e', core: '#f2b98d' }, size: 1.55 },
        powderRing: { colors: { primary: '#efe5d2', secondary: '#b5482a', accent: '#fff6e8' } },
        dust: { colors: { secondary: '#c58763', primary: '#f1e8d5', accent: '#fff8ea' }, opacity: 0.62, density: 0.8 },
        sift: { opacity: 0.5, density: 0.65 },
      },
    },
  },
  build(fx) {
    const { radius, width, spin, count, size, speed, weight } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const n = count * fx.intensity;
    const turn = 2 * Math.PI * spin;
    const throwSpeed = speed * k;
    const flat = fx.look.solid > 0;
    const softSize = size * k * (flat ? 1 : 1.55);
    const thickness = keys([0, 0.24], [0.21, 0.73], [0.45, 0.63], [0.92, 0], [1, 0]);
    fx.shape(drillPowder, {
      name: 'powderRing', dur: 0.76, size: 1.54 * r,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: flat ? 1 : fall(0.34),
      p: {
        radius: ramp(0.16, 0.65, ease.outCubic),
        width: u => width * thickness(u),
        turn: ramp(0, turn * 0.18, ease.outCubic), breakup: ramp(0.35, 1.75),
      },
    });
    fx.sprites({
      name: 'dust', sprite: 'puff', count: n, emit: 0.29, life: [0.38, 0.65],
      speed: [3.4 * throwSpeed, 5.8 * throwSpeed], drag: 5, gravity: 1.9 * weight,
      size: [softSize * 0.55, softSize], sizeOver: keys([0, 0.24], [0.42, 1.12], [0.7, 0.93], [1, 0]),
      color: ['secondary', 'primary', 'accent'], alpha: flat ? 0.72 : 0.87, alphaOver: fade(0.1, 0.48), glow: 0,
    });
    fx.sprites({
      name: 'sift', sprite: 'mote', count: n * 0.78, at: 0.11, emit: 0.31, life: [0.36, 0.55],
      speed: [0.18 * throwSpeed, 0.64 * throwSpeed], gravity: 8.5 * weight,
      size: [softSize * 0.28, softSize * 0.63], sizeOver: keys([0, 0.23], [0.35, 1], [0.78, 0.8], [1, 0]),
      color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.15, 0.65), glow: 0,
    });
    // Two opposing flutes scrape the same circle, leaving a gap at each cutting tip.
    for (let i = 0; i < 2; i++) {
      fx.ribbon({
        name: 'cut', dur: 0.49, color: ['secondary', 'primary', 'core'], glow: 0,
        path: (s, u) => {
          const a = Math.PI * i + 2.34 * s - turn * u;
          const d = r * (0.21 + 0.12 * s + 0.07 * ease.outCubic(u));
          return [d * Math.cos(a), d * Math.sin(a)];
        },
        width: keys([0, r * 0.06], [0.25, r * 0.15], [0.74, r * 0.12], [1, 0]),
        taper: s => 0.08 + 0.92 * Math.sin(2.5 * s),
      });
    }
    fx.sprites({
      name: 'chips', sprite: 'shard', count: n * 0.52, emit: 0.32, life: [0.29, 0.57],
      speed: [2.1 * throwSpeed, 5 * throwSpeed], drag: 3.6, gravity: 5.8 * weight,
      size: [0.04 * k, 0.084 * k], aspect: [1.1, 1.65], sizeOver: fall(0.54),
      color: ['core', 'accent', 'secondary'], glow: 0,
    });
    fx.sound('hit');
  },
});
