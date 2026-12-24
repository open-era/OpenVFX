import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cloudSunbeams, sunlitBank } from '../../shapes/sunlit-clouds.ts';

type Controls = 'banks' | 'width' | 'billow' | 'gap' | 'flow' | 'shafts' | 'spread' | 'lean';

function sky(fx: Fx<Controls>, calm: boolean) {
  const { banks, width, billow, gap, flow, shafts, spread, lean } = fx.p;
  const scale = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.32, 0.84], [0.78, 0], [1, 0]) };
  const phase = (u: number) => calm ? 0.025 * Math.sin(2 * Math.PI * u) : u;
  const band = (near: boolean) => {
    const n = Math.round(banks) + (near ? 0 : 1);
    const direction = near ? Math.round(flow) : 1;
    for (let i = 0; i < n; i++) {
      const seed = fx.rand.next();
      const start = (i + (near ? 0.42 : 0.79) + fx.rand.range(-0.09, 0.09)) / n;
      const track = (u: number) => {
        const t = start + direction * phase(u);
        return t - Math.floor(t);
      };
      const y = (near ? -gap : gap) + fx.rand.range(-0.22, 0.22);
      const radius = width * (near ? 1 : 0.78) * fx.rand.range(0.84, 1.09) * scale;
      // Banks condense on one side and thin out on the other before the track wraps.
      const size = (u: number) => {
        const t = track(u);
        const w = clamp01(Math.min(t, 1 - t) / 0.23);
        return radius * w * w * (3 - 2 * w);
      };
      fx.shape(sunlitBank, {
        name: near ? 'lowClouds' : 'highClouds', dur: fx.duration,
        pos: u => [(track(u) - 0.5) * 5.8 * scale, y * scale],
        size: [size, u => size(u) * (near ? 0.53 + 0.19 * seed : 0.43 + 0.15 * seed)], close,
        color: near ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        glow: 0, p: { seed, billow, phase: u => phase(u) + seed },
      });
    }
  };
  band(false);
  fx.shape(cloudSunbeams, {
    name: 'sunbeams', dur: fx.duration, size: [3.36 * scale, 2.85 * scale], close,
    color: 'core', color2: 'accent', glow: 0.36,
    p: { count: Math.round(shafts), lean, spread, phase, reach: (0.82 + gap / 2.85) / 1.7 },
  });
  band(true);
  fx.sound('whoosh', { loop: true, volume: 0.09, pitch: 0.58 });
}

export default defineEffect({
  id: 'weather.sunlit-clouds',
  title: 'Soft clouds drifting in sunbeams',
  category: 'weather',
  use: 'Place over an open stretch of sky to send two banks of clouds through a fan of sunlight.',
  find: {
    en: ['soft clouds drifting in sunbeams', 'sun shafts through clouds', 'floating cumulus clouds', 'sunlit cloud banks', 'cloud parallax'],
    zh: ['阳光下飘动的云朵', '云隙光', '飘移的积云', '穿过云层的阳光', '云层视差'],
  },
  events: ['weather.fog'],
  kind: 'fog', objects: [],
  timing: 'loop', duration: 9, release: 0.65,
  extent: 3.45, extentMax: 3.95,
  params: {
    banks: { default: 3, min: 2, max: 5, about: 'Number of clouds crossing the lower track, with one more above.' },
    width: { default: 1.54, min: 1.1, max: 2.05, about: 'Half-width of a full bank of cloud in units.' },
    billow: { default: 0.66, min: 0.1, max: 1, about: 'Height of the rounded crowns above the shelf of vapour.' },
    gap: { default: 0.8, min: 0.48, max: 1.24, about: 'Distance from the centre to each cloud band.' },
    flow: { default: 1, min: -1, max: 1, about: 'Lower cloud travel rounded to whole crossings per loop: -1 left, 0 still, 1 right.' },
    shafts: { default: 5, min: 3, max: 8, about: 'Number of distinct sunbeams in the fan.' },
    spread: { default: 0.52, min: 0.27, max: 0.66, about: 'Width of the fan where the rays reach the lower clouds.' },
    lean: { default: 0.46, min: -0.58, max: 0.62, about: 'Slant of the sunlight from left to right across the sky.' },
  },
  variants: {
    opposingBands: {
      about: 'Two long cloud bands drift in opposite directions on a windy day.',
      params: { flow: -1, width: 1.85, banks: 4, billow: 0.22, gap: 0.69 },
      parts: { sunbeams: { off: true } }, colors: ['#c0e7ff', '#6289bf', '#98b7d9', '#fffbed'],
    },
    dawn: {
      about: 'Low peach light cuts through tall purple clouds at sunrise.',
      colors: ['#ffa076', '#775688', '#fcd594', '#fff3c2'], params: { lean: -0.57, shafts: 3, gap: 1.05, billow: 1 },
    },
    silverBreak: {
      about: 'Narrow silver shafts break through a few isolated banks after a storm.',
      colors: ['#7898b6', '#394771', '#b9cbe8', '#f6fcff'], speed: 0.68,
      params: { spread: 0.31, width: 1.29, shafts: 7, banks: 2, lean: 0.06 },
    },
    upperGlare: {
      about: 'Distinct narrow sunbeams fan across the upper sky in the gap between two bright cloud banks.',
      colors: ['#b9d6f7', '#4f79ad', '#8db4df', '#ffeaa0'],
      params: { shafts: 8, spread: 0.44, gap: 1.18, banks: 3, width: 1.44, billow: 0.36, lean: 0.44 },
    },
    stormGaps: {
      about: 'Heavy dark storm clouds sweep quickly past few narrow cold shafts, opening brief repeated gaps of pale light.',
      colors: ['#343d4a', '#0d1219', '#525d6d', '#e6f0fb'],
      speed: 1.35, glow: 0.65,
      params: { banks: 2, width: 1.3, billow: 1, gap: 0.86, flow: 1, shafts: 3, spread: 0.31, lean: 0.18 },
      parts: {
        highClouds: { size: 1.35, colors: { core: '#6c7a8c' } },
        sunbeams: { colors: { accent: '#9fb0c4' } },
        lowClouds: { speed: 2, colors: { core: '#5c6779' } },
      },
    },
    sunriseBreak: {
      about: 'A warm sun rises into the clearing between dark storm clouds, its glowing shafts parting the overcast.',
      colors: ['#2c2c46', '#0d0c18', '#403d60', '#fff0b8'],
      speed: 0.58, glow: 1.35,
      params: { banks: 3, width: 1.22, billow: 1, gap: 1.24, flow: 1, shafts: 7, spread: 0.5, lean: 0 },
      parts: {
        highClouds: { colors: { core: '#7a4741' }, offset: [0, 0.12] },
        lowClouds: { colors: { core: '#87504a' }, offset: [0, -0.12] },
        sunbeams: { size: 1.17, offset: [0, -1.7], glow: 2.2, colors: { accent: '#ff8838' } },
      },
    },
    sunsetMagenta: {
      about: 'Slow sunset clouds drift past warm golden sunbeams while their banks deepen from orange-pink into magenta.',
      colors: [
        { at: 0, color: '#ffb95e' }, { at: 0.25, color: '#ff8a52' }, { at: 0.5, color: '#ff4f8a' },
        { at: 0.75, color: '#db2fb8' }, { at: 1, color: '#a81fd6' },
      ],
      speed: 0.8, glow: 1.1,
      params: { banks: 4, width: 1.66, billow: 0.78, gap: 0.92, shafts: 6, spread: 0.47, lean: 0.28 },
      parts: {
        sunbeams: { glow: 1.7, colors: [{ at: 0, color: '#ffdc8c' }, { at: 1, color: '#ff9444' }] },
      },
    },
  },
  build(fx) { sky(fx, false); },
  reduced(fx) { sky(fx, true); },
});
