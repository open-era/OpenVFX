import { defineEffect } from '../../core/index.ts';

type Paint = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function paint(fx: Paint, calm: boolean) {
  const { count, length, spread, curl, thickness, band, pace, lag } = fx.p as Record<
    'count' | 'length' | 'spread' | 'curl' | 'thickness' | 'band' | 'pace' | 'lag', number
  >;
  const n = Math.round(count);
  const floor = curl === 0;
  const space = floor ? 'ground' : undefined;
  const block = fx.look.theme.pixel > 0;
  const weight = thickness * Math.sqrt(fx.intensity) * (block ? 1.72 : 1 + 0.16 * fx.look.solid);
  const envelope = (u: number) => Math.min(1, u * 10, Math.max(0, (0.96 - u) * 11));
  const retreat = (u: number) => calm ? 0 : Math.min(1, Math.max(0, (u - 0.82) / 0.14) ** 1.5);
  const strands = Array.from({ length: n }, (_, i) => {
    const lane = 2 * i / (n - 1) - 1;
    const grain = fx.rand.range(0, 1);
    const lock = Math.sin(lane * 5.4);
    const reach = floor ? 1 : 1 - 0.12 * grain - 0.055 * lane * lane;
    const width = weight * (floor ? 1 : 0.72 + 0.53 * grain);
    const path = (s: number, u: number): [number, number, number] => {
      const t = s * reach;
      const x = length * (t - 0.46);
      if (floor) return [x, lane * spread, 0.04];
      // The roots share a comb line. Each lock opens, folds over its neighbour and curls free at the tip.
      const drift = calm ? 0 : 0.12 * s * Math.sin(6.28 * (u - s) + lane);
      const fold = Math.sin(6.28 * t - 0.35 + lane * 0.4);
      const fan = lane * spread * (0.38 + 0.57 * s + 0.28 * Math.sin(3.14 * s));
      const flyaway = s * (0.16 * lock + 0.25 * (grain - 0.5)) * Math.sin(8 * s + lane);
      const zRoot = lane * spread * 0.48 + (grain - 0.5) * 0.32;
      const zWave = curl * s * (0.64 * Math.sin(4.7 * t + lane * 1.1) + 0.32 * lock + 0.2 * (grain - 0.5)) + drift * 0.8;
      return [x, fan + curl * (0.63 - 1.21 * t + 0.38 * fold + flyaway + drift), zRoot * (0.45 + 0.55 * s) + zWave];
    };
    const front = (u: number) => {
      const phase = (u * 2) % 1;
      const curve = lag * (lane * lane + (floor ? 0 : 0.36 * lock + 0.14 * grain));
      return (calm ? 0.67 + 0.035 * Math.sin(6.28 * u) : -0.09 + (1.15 + band + lag * 1.5) * Math.pow(phase, pace)) - curve;
    };
    return { path, front, width, grain };
  });

  for (const { path, width, grain } of strands) {
    fx.ribbon({
      name: 'strands', space, dur: 2.2, path, segments: floor ? 6 : 14, head: 1, tail: retreat,
      width: u => width * envelope(u),
      taper: s => floor ? Math.min(1, 8 * s, 8 * (1 - s)) : (1 - s ** 6) * (0.82 + 0.27 * Math.sin(Math.PI * s)),
      color: grain > 0.7 && !floor ? ['secondary', 'primary', 'secondary'] : 'secondary', glow: 0.12,
    });
  }
  // Clip both ends of each moving band to the same curve, including the short flyaway hairs.
  const clip = (s: number) => Math.min(1, Math.max(0, s));
  for (const { path, front, width } of strands) {
    const swell = (u: number) => width * envelope(u) * (1 - (calm ? 0.29 : 0.18) * Math.cos(12.57 * u));
    fx.ribbon({
      name: 'wake', space, dur: 2.2, path, segments: floor ? 2 : 7,
      tail: u => clip(front(u) - band), head: u => clip(front(u)),
      width: u => 1.52 * swell(u), taper: s => 0.42 + 0.58 * s,
      color: ['accent', 'primary', 'accent'], glow: 0.65,
    });
    fx.ribbon({
      name: 'crest', space, dur: 2.2, path, segments: 4,
      tail: u => clip(front(u) - band * 0.24), head: u => clip(front(u)),
      width: u => 1.87 * swell(u), taper: s => 0.68 + 0.32 * Math.sin(Math.PI * s),
      color: ['accent', 'core', 'accent'], glow: 0.95,
    });
  }
  fx.sound('chime' as Parameters<typeof fx.sound>[0]);
}

export default defineEffect({
  id: 'light.hair-pulse',
  title: 'Pulsing wave along hairs',
  category: 'light',
  use: 'Centre on a flowing lock of hair to send two bands of light from the roots to the tips.',
  find: {
    en: ['pulsing wave along hairs', 'light running through hair', 'glowing strands', 'shimmering mane', 'hair highlight pulse'],
    zh: ['沿发丝脉动的光波', '头发流光', '发丝高光', '鬃毛闪光'],
  },
  events: [],
  timing: 'once', duration: 2.2, extent: 1.95, extentMax: 2.55,
  kind: 'pathpulse', objects: ['strands'], elemental: true,
  params: {
    count: { default: 13, min: 7, max: 18, about: 'Number of individual hairs carrying the light.' },
    length: { default: 3.55, min: 2.4, max: 4.35, about: 'Length of the longest strand before it bends.' },
    spread: { default: 0.85, min: 0.54, max: 1.12, about: 'Half the width of the fan of loose tips.' },
    curl: { default: 1, min: 0, max: 1.24, about: 'Depth of the bend; 0 lays straight light tracks on the floor.' },
    thickness: { default: 0.062, min: 0.04, max: 0.084, about: 'Width of a hair underneath the moving highlight.' },
    band: { default: 0.27, min: 0.15, max: 0.42, about: 'Fraction of each strand lit behind the leading edge.' },
    pace: { default: 0.94, min: 0.68, max: 1.45, about: 'How much the wave accelerates towards the tips rather than the roots.' },
    lag: { default: 0.09, min: 0.015, max: 0.19, about: 'How far the outside strands trail the central ones.' },
  },
  variants: {
    floorWave: {
      about: 'A broad pulse of light runs over straight parallel tracks on the floor.',
      params: { curl: 0, count: 17, spread: 1.05, thickness: 0.072, lag: 0.15, band: 0.22 },
      colors: ['#10dfd7', '#184475', '#58afff', '#efffff'],
    },
    ironFilings: {
      about: 'Fine steel-grey rows of filings on the ground carry a narrow silver band of light along them.',
      params: { curl: 0, count: 18, spread: 0.62, thickness: 0.05, band: 0.15, pace: 1.1, lag: 0.024 },
      speed: 0.95, colors: ['#7f8d9e', '#2c343f', '#c2d6ea', '#ffffff'],
    },
    silken: {
      about: 'A close, fine lock catches a slow sweep of warm golden light.',
      params: { spread: 0.59, thickness: 0.044, count: 16, curl: 0.66, band: 0.38 },
      speed: 0.68, colors: ['#ec9944', '#743456', '#ffcd73', '#fff6d0'],
    },
    wildMane: {
      about: 'A few thick, unruly locks ripple in quick succession for a charged mane.',
      params: { count: 8, spread: 1.1, thickness: 0.074, curl: 1.19, lag: 0.18, band: 0.19 },
      speed: 1.28, colors: ['#ed4d9d', '#693fb8', '#ff8759', '#fff2bc'],
    },
    amberRoot: {
      about: 'A narrow bare root tapers to a point while one amber band travels all the way to its tip.',
      params: { count: 7, spread: 0.54, thickness: 0.07, curl: 0.8, band: 0.2, pace: 0.8, lag: 0.015 },
      speed: 0.95, colors: ['#ffbf00', '#8a4b08', '#ffcf5c', '#fff0bd'],
    },
    feelerWave: {
      about: 'Pale, slender curved feelers carry two clear glassy ripples of light out to their tips.',
      params: { count: 7, length: 4.25, spread: 0.55, curl: 0.42, thickness: 0.04, band: 0.42, pace: 0.9, lag: 0.015 },
      speed: 0.82, glow: 1.2, colors: ['#ff8a66', '#ffc2a0', '#5ce8d8', '#c8fff6'],
      parts: { strands: { opacity: 0.62, size: 0.82, glow: 1.2 }, wake: { opacity: 1, size: 1.5, glow: 1.25 }, crest: { size: 1.1, opacity: 0.9 } },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
