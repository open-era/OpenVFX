import { defineEffect, ease, keys } from '../../core/index.ts';
import { resonantCup } from '../../shapes/resonant-cup.ts';

export default defineEffect({
  id: 'impact.cup-sound-arc',
  title: 'Expanding sound arc around a cup',
  category: 'impact',
  use: 'Place at the centre of a cup when its lip is tapped to send one open sound wave out over the rim.',
  find: {
    en: ['expanding sound arc around cup', 'ceramic cup clink', 'mug rim ping', 'outward acoustic crescent', 'ringing teacup'],
    zh: ['杯子周围扩散的声波弧', '茶杯轻碰', '敲击杯沿', '弧形声波', '瓷杯叮响'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 0.94,
  extent: 2.12, extentMax: 2.84, center: [0, 0.46],
  kind: 'rings', objects: ['cup'],
  params: {
    cupSize: { default: 0.98, min: 0.68, max: 1.19, about: 'Size of the cup and the radius where the sound starts.' },
    radius: { default: 1.98, min: 1.52, max: 2.6, about: 'Final radius of the outward sound arc.' },
    spread: { default: 3.52, min: 1.95, max: 4.55, about: 'Angle in radians covered by the open front.' },
    width: { default: 0.154, min: 0.085, max: 0.23, about: 'Thickness of the crest and its inner harmonic.' },
    count: { default: 9, min: 4, max: 15, about: 'Number of short pressure marks along the arc.' },
    travel: { default: 0.73, min: 0.48, max: 0.82, about: 'Seconds for the sound to move out and dissipate.' },
    tilt: { default: 0.13, min: -0.58, max: 0.58, about: 'Direction of the wave in radians to the left of vertical.' },
  },
  variants: {
    porcelain: { about: 'A quick, fine blue ping above a small porcelain teacup.',
      colors: ['#67b8ff', '#274a9d', '#fff2bd'], params: { cupSize: 0.77, radius: 1.62, width: 0.092, count: 5, spread: 2.24, travel: 0.5 } },
    deepClang: { about: 'A heavy copper clang spreads low and wide around a large mug.',
      colors: ['#ff9752', '#9f4262', '#ffe067'], params: { cupSize: 1.16, radius: 2.48, spread: 4.46, width: 0.224, count: 13, travel: 0.81 } },
    sideTap: { about: 'A tap on the right sends a tight fan of ticks off to one side.',
      params: { tilt: -0.57, spread: 2.19, count: 7, width: 0.19 }, parts: { harmonic: { off: true } } },
    rimPulse: { about: 'A warm band of light hugs the rim of the cup and pulses briefly outward when it is touched.',
      params: { cupSize: 1.19, radius: 1.52, spread: 4.55, width: 0.18, count: 4, tilt: 0 },
      parts: {
        crest: { colors: ['#ffcc4d', '#ff7a1f', '#fff1a8'], glow: 1.45, size: 1.55, speed: 1.8, stretch: [0.78, 0.21], offset: [-0.137, 0.505] },
        harmonic: { off: true }, vibrations: { off: true } } },
  },
  build(fx) {
    const { cupSize, radius, spread, width, count, travel, tilt } = fx.p as Record<
      'cupSize' | 'radius' | 'spread' | 'width' | 'count' | 'travel' | 'tilt', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const angle = Math.PI / 2 + tilt + 0.014 * (fx.rand.angle() - Math.PI);
    const start = 0.94 * cupSize;
    const reach = (u: number) => k * (start + (radius - start) * (calm ? 0.46 + 0.13 * u : ease.out(u)));
    const weight = keys([0, 0.28], [0.13, 1], [0.39, 0.96], [0.72, 0.68], [0.94, 0], [1, 0]);
    const trim = keys([0, 1], [0.56, 1], [0.8, 0.77], [0.94, 0.06], [1, 0.06]);
    const arc = (s: number, u: number) => angle + (s - 0.5) * spread * (calm ? 0.92 : (0.68 + 0.32 * ease.outCubic(u)) * trim(u));
    const band = k * width * (1 + 0.17 * fx.look.solid);

    // Only the leading edge travels to the full radius. The shorter overtone follows it out.
    fx.ribbon({
      name: 'crest', at: 0.025, dur: travel, segments: 56, head: 1, tail: 0,
      path: (s, u) => {
        const a = arc(s, u), r = reach(u);
        return [r * Math.cos(a), r * Math.sin(a)];
      },
      taper: s => Math.sin(Math.PI * s) ** 0.6, width: u => band * weight(u),
      color: ['secondary', 'primary', 'core', 'primary', 'secondary'], glow: 0.54,
    });
    fx.ribbon({
      name: 'harmonic', at: 0.105, dur: travel * 0.91, segments: 36, head: 1, tail: 0,
      path: (s, u) => {
        const a = arc(0.19 + 0.62 * s, u), r = reach(u) * (0.79 + 0.058 * u);
        return [r * Math.cos(a), r * Math.sin(a)];
      },
      taper: s => Math.sin(Math.PI * s) ** 0.58, width: u => (band * 0.54 + 0.035 * k) * weight(u),
      color: ['primary', 'accent', 'accent', 'primary'], glow: 0.3,
    });

    // Radial dashes form a short, irregular waveform on the outside of the crest.
    const n = Math.max(3, Math.round(count * k));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const length = (0.12 + 0.14 * Math.sin(t * Math.PI) + 0.052 * Math.cos(i * Math.PI)) * k;
      const jitter = 0.043 * Math.sin(fx.rand.angle()) / n;
      fx.ribbon({
        name: 'vibrations', at: 0.025, dur: travel * 0.72, head: 1, tail: 0, segments: 4,
        path: (s, u) => {
          const a = arc(t + jitter, u * 0.72);
          const r = reach(u * 0.72) + band * 0.83 + s * length * weight(u);
          return [r * Math.cos(a), r * Math.sin(a)];
        },
        taper: s => 1 - 0.47 * s, width: u => band * 0.68 * weight(u),
        color: i % 2 ? 'primary' : 'accent', glow: 0.34,
      });
    }
    const size = keys([0, 0.82], [0.09, 1], [0.66, 1], [0.8, 0.84], [0.94, 0], [1, 0]);
    fx.shape(resonantCup, {
      name: 'cup', dur: travel + 0.09, size: u => k * cupSize * size(u),
      rot: u => calm ? 0 : 0.075 * Math.sin(24 * u) * (1 - u) ** 5,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { shine: u => (1 - u) ** 2 },
    });
    fx.sound('hit', { volume: 0.18, pitch: 1.6 });
    fx.sound('chime', { at: 0.025, volume: 0.62, pitch: 1.07 / cupSize });
  },
});
