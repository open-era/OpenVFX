import { defineEffect, fade } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'wind.post-ripple',
  title: 'Air ripple bending around a post',
  category: 'wind',
  use: 'Place at the centre of a post seen from above as a gust splits around it and rejoins downstream.',
  find: {
    en: ['air ripple bending around post', 'wind splitting around a pillar', 'gust curling past an obstacle', 'pressure wave around a pole'],
    zh: ['气流绕过柱子', '空气波纹绕柱弯曲', '风遇到障碍物分流', '柱后尾流'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.45, extent: 2.48, extentMax: 3.1,
  kind: 'sweep', objects: ['post'], elemental: true,
  params: {
    radius: { default: 0.36, min: 0.22, max: 0.55, about: 'Radius of the post cap in scene units.' },
    reach: { default: 2.16, min: 1.75, max: 2.8, about: 'Distance the gust travels on each side of the post.' },
    span: { default: 1.34, min: 0.9, max: 1.85, about: 'Half the breadth of the incoming air front.' },
    bend: { default: 0.24, min: 0.12, max: 0.42, about: 'Clearance between the post and the innermost streamline.' },
    width: { default: 0.105, min: 0.07, max: 0.16, about: 'Thickness of the first pressure crest.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of wave crests in the passing gust.' },
    delay: { default: 0.115, min: 0.075, max: 0.15, about: 'Time in seconds between successive crests.' },
  },
  variants: {
    whisper: { about: 'A narrow pair of fine ripples slips past a small stake.', params: { radius: 0.23, count: 2, span: 0.95, width: 0.07 }, speed: 0.85 },
    squall: { about: 'Four broad whitecaps race past in a sudden gust.', params: { count: 4, span: 1.75, width: 0.145, delay: 0.08 }, speed: 1.3 },
    wideBerth: { about: 'The wind takes a long detour around a heavy piling.', params: { radius: 0.54, bend: 0.4, reach: 2.65, delay: 0.15 }, hue: 48 },
    finSmoke: {
      about: 'A thick pale smoke stream parts around a long narrow fin and trails away in soft grey bands.',
      colors: ['#dfe3e6', '#aeb6bd', '#6b747c'],
      saturation: 0.2,
      speed: 0.72,
      glow: 0.7,
      intensity: 1.05,
      params: { radius: 0.42, reach: 2.75, span: 1.1, bend: 0.22, width: 0.16, count: 3, delay: 0.14 },
      parts: {
        post: { stretch: [2.4, 0.5], colors: ['#78838d', '#59636c', '#a7b0b7'], brightness: 0.9 },
        slipstream: { size: 5, opacity: 0.6 },
        wisps: { size: 3.6, opacity: 0.45 },
        front: { size: 2.8, opacity: 0.5 },
        echo: { size: 1.8, opacity: 0.4 },
      },
    },
    leaperWake: {
      about: 'A pale narrow wake of air ripples tears along behind a leaper with no obstacle drawn at its centre.',
      colors: ['#d8f2ff', '#8fcdea', '#3f86ad'],
      saturation: 0.75,
      glow: 0.9,
      speed: 1.15,
      params: { radius: 0.22, reach: 2.8, span: 1, bend: 0.12, width: 0.11, count: 3, delay: 0.095 },
      parts: {
        post: { off: true },
        slipstream: { size: 0.95, opacity: 0.85 },
        wisps: { size: 0.9, opacity: 0.75 },
        front: { size: 1.2 },
        echo: { size: 0.9, opacity: 0.75 },
      },
    },
  },
  build(fx) {
    const { radius, reach, span, bend, width, count, delay } = fx.p as Record<
      'radius' | 'reach' | 'span' | 'bend' | 'width' | 'count' | 'delay', number>;
    const calm = fx.reduced;
    const weight = width * Math.sqrt(fx.intensity) * (fx.look.solid ? 1.16 : 1);
    const clearance = radius * 1.12 + bend;
    const n = Math.round(count);
    const life = 1.3 - (n - 1) * delay;
    const skew = fx.rand.range(-0.12, 0.12);
    const pulse = fade(0.15, 0.24);
    const show = fade(0.12, 0.22);
    // A moving cross-section and the threads swept along it use the same deflection field.
    // The centre of the wave lags the wings as the inner streamlines take the longer route.
    const lane = (x: number, y: number, side: number): [number, number] => {
      const t = x / (clearance * 1.28);
      const lift = clearance * Math.exp(-t * t);
      return [x, side * Math.hypot(y, lift)];
    };
    for (const side of [-1, 1]) {
      const breadth = span * (1 + side * skew);
      for (let j = 0; j < 3; j++) {
        const offset = j === 0 ? 0 : breadth * (j * 0.32 + fx.rand.range(-0.04, 0.04));
        const drift = j === 0 ? 0.04 : fx.rand.range(0.04, 0.23);
        const length = j === 0 ? 0.5 : fx.rand.range(0.12, 0.26);
        const mid = fx.rand.range(0.29, 0.71);
        fx.ribbon({
          name: j === 0 ? 'slipstream' : 'wisps', at: drift, dur: j === 0 ? 1.28 : 1.1, segments: j === 0 ? 36 : 14,
          path: (s, u) => {
            const centre = calm ? (j === 0 ? 0.5 : mid) : u;
            const t = centre + (s - 0.5) * length;
            const x = reach * Math.tanh(2.6 * (t - 0.5));
            return lane(x, offset * (1 + 0.14 * Math.sin(6 * t + j)), side);
          },
          width: u => weight * (j === 0 ? 1.15 * pulse(u) : 0.82 * Math.sin(Math.PI * u) ** 4),
          taper: s => Math.sin(Math.PI * s) ** 0.75,
          color: j === 0 ? ['secondary', 'accent', 'primary'] : ['secondary', 'primary', 'accent'],
          glow: 0.36,
        });
      }
      for (let i = 0; i < n; i++) {
        const strength = 1 - i * 0.17;
        fx.ribbon({
          name: i === 0 ? 'front' : 'echo', at: i * delay, dur: life, segments: 30,
          path: (s, u) => {
            const phase = calm ? (0.5 - i * 0.09 + (u - 0.5) * 0.13) : u;
            const x = (phase * 2 - 1) * reach;
            const lag = clearance * Math.exp(-((x / (1.6 * clearance)) ** 2));
            const bow = 0.32 * s * s * Math.sin(Math.PI * phase) + lag * (1 - s) ** 2 * 1.12;
            return lane(x - bow + side * skew * s, s * breadth, side);
          },
          width: u => weight * strength * pulse(u),
          taper: s => (1 - s ** 3) * (1 + 0.25 * Math.sin(s * Math.PI)),
          color: i === 0 ? ['core', 'primary', 'accent'] : ['accent', 'secondary', 'primary'],
          glow: i === 0 ? 0.65 : 0.25,
        });
      }
    }
    // A short barrel and raised cap keep the obstacle distinct from the air passing it.
    const cap = (u: number) => radius * show(u);
    fx.shape(disc, { name: 'post', dur: 1.38, size: [u => cap(u) * 1.18, cap], pos: u => [0, -0.32 * cap(u)],
      color: 'secondary', color2: 'secondary', p: { radius: 0.83, hole: -0.1, bloom: 0 } });
    fx.ribbon({ name: 'post', dur: 1.38, path: (s, u) => [(s - 0.5) * 1.94 * cap(u), -0.05 * cap(u)],
      width: u => 0.63 * cap(u), taper: () => 1, color: ['secondary', 'primary', 'secondary', 'secondary'], segments: 8 });
    fx.shape(disc, { name: 'post', dur: 1.38, size: [u => cap(u) * 1.18, u => cap(u) * 0.94], pos: u => [0, 0.26 * cap(u)],
      color: 'primary', color2: 'secondary', p: { radius: 0.83, hole: -0.1, bloom: 0 } });
    fx.shape(disc, { name: 'post', dur: 1.38, size: [u => cap(u) * 0.78, u => cap(u) * 0.59], pos: u => [-0.05 * cap(u), 0.32 * cap(u)],
      color: 'secondary', color2: 'primary', p: { radius: 0.84, hole: -0.1, bloom: 0 } });
    fx.sound('whoosh', { at: 0.1, volume: 0.38 });
  },
});
