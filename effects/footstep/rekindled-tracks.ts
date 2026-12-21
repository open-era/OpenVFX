import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { wakingSole } from '../../shapes/waking-sole.ts';

type Controls = 'steps' | 'size' | 'stride' | 'stance' | 'dim' | 'pause' | 'halo' | 'flecks';

export default defineEffect({
  id: 'footstep.rekindled-tracks',
  title: 'Glowing footprints dim and relight',
  category: 'footstep',
  kind: 'glow',
  objects: [],
  use: 'Play at the middle of a hidden trail when its glowing footprints fade low and light up again in walking order.',
  find: {
    en: ['glowing footprints dimming then relighting', 'fading footprints light up again', 'rekindle ghost tracks', 'barefoot trail pulses back to life'],
    zh: ['发光脚印变暗后重新亮起', '逐个复明的足迹', '幽灵脚印再次发光', '赤脚足迹明暗变化'],
  },
  events: ['footstep'],
  elemental: true,
  timing: 'once',
  duration: 3,
  extent: 2.35,
  extentMax: 3.55,
  params: {
    steps: { default: 3, min: 2, max: 4, about: 'Number of alternating left and right impressions.' },
    size: { default: 1, min: 0.78, max: 1.17, about: 'Scale of the bare soles, toes and accompanying sparks.' },
    stride: { default: 1.21, min: 1.06, max: 1.54, about: 'Forward distance between prints along the path.' },
    stance: { default: 0.53, min: 0.42, max: 0.71, about: 'Distance of each foot from the centre line.' },
    dim: { default: 0.19, min: 0.07, max: 0.43, about: 'Light retained in the prints while the trail lies dormant.' },
    pause: { default: 0.32, min: 0.12, max: 0.54, about: 'Seconds at minimum light before the first heel rekindles.' },
    halo: { default: 0.16, min: 0.09, max: 0.21, about: 'Reach of the luminous rim around each impression relative to foot size.' },
    flecks: { default: 5, min: 2, max: 9, about: 'Spark count per print as the returning light reaches the toes.' },
  },
  variants: {
    moonlitPair: {
      about: 'Two large silver-blue prints wake slowly to mark a quiet crossing.',
      colors: ['#68bdff', '#354e9e', '#bcfaff'], speed: 0.8,
      params: { steps: 2, size: 1.16, pause: 0.52, flecks: 2, stance: 0.6 },
    },
    emberPath: {
      about: 'Four quick amber tracks scatter hot flecks along a narrow path.',
      colors: ['#ff952d', '#a43220', '#fff098'], speed: 1.25,
      params: { steps: 4, size: 0.82, stance: 0.43, pause: 0.13, flecks: 9 },
    },
    marshLights: {
      about: 'Widely spaced green prints keep a ghostly rim in the dark without sparks.',
      colors: ['#58fcac', '#187872', '#ccff76'], parts: { sparks: { off: true } },
      params: { stride: 1.5, stance: 0.69, halo: 0.21, dim: 0.39 },
    },
  },
  build(fx) {
    const { steps, size, stride, stance, dim, pause, halo, flecks } = fx.p as Record<Controls, number>;
    const count = Math.round(steps);
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const heading = fx.rand.range(0.64, 0.82);
    const c = Math.cos(heading), s = Math.sin(heading);
    const scale = Math.sqrt(fx.intensity);
    const wake = 0.39 + pause / fx.duration;
    const travel = calm ? 0 : 0.154;
    const sweep = calm ? 0.15 : 0.087;
    const heat = keys([0, 0.86], [0.2, 0.94], [0.39, dim], [1, dim]);

    for (let i = 0; i < count; i++) {
      const along = i / (count - 1);
      const side = i % 2 === 0 ? 1 : -1;
      const x = (i - (count - 1) / 2) * stride;
      const y = side * stance + fx.rand.range(-0.035, 0.035);
      const pos = [(c * x - s * y) * scale, (s * x + c * y) * scale] as const;
      const rot = heading + side * fx.rand.range(0.07, 0.19);
      const start = wake + along * travel;
      const finish = start + sweep;
      const fadeAt = 0.79 + along * 0.047;
      const lit = (u: number) => heat(u) + (1 - heat(u)) * ease.smooth(clamp01((u - start) / sweep));
      const front = (u: number) => 2.18 * clamp01((u - start) / sweep) - 1.09;
      const reveal = calm ? 0 : along * 0.074;
      const life = (u: number) => ease.outCubic(clamp01((u - reveal) / 0.074))
        * (1 - ease.smooth(clamp01((u - fadeAt) / (0.975 - fadeAt))));
      const foot = (u: number) => size * scale * (flat ? life(u) * (0.65 + 0.35 * lit(u)) : 0.92 + 0.08 * life(u));
      const placement = { pos, rot, space: 'ground' as const, dur: fx.duration, size: foot };

      fx.shape(wakingSole, {
        ...placement, name: 'radiance', color: 'secondary', color2: 'accent', glow: 1,
        alpha: flat ? 1 : u => life(u) * lit(u) ** 2 * 0.86,
        p: { side, heat, front, aura: 1, spread: u => halo * (flat ? lit(u) : 1) },
      });
      fx.shape(wakingSole, {
        ...placement, name: 'prints', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.58,
        alpha: flat ? 1 : u => life(u) * (0.06 + 0.94 * lit(u)),
        p: { side, heat, front },
      });
      const toe = 0.61 * size * scale;
      fx.sprites({
        name: 'sparks', sprite: 'flare', space: 'ground', at: (finish - 0.024) * fx.duration,
        count: flecks * fx.intensity, emit: 0.085, life: [0.19, 0.38],
        from: { shape: 'ring', at: [pos[0] + toe * Math.cos(rot), pos[1] + toe * Math.sin(rot)], r: 0.37 * size * scale },
        speed: calm ? 0 : [0.72 * size, 1.76 * size], drag: 2.2, rot: [0, 1.57],
        size: [0.07 * size, 0.14 * size], sizeOver: keys([0, 0], [0.2, 1], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 1,
      });
    }
    fx.sound('pop', { volume: 0.21, pitch: 0.85 });
    fx.sound('sparkle', { at: wake * fx.duration, volume: 0.42, pitch: 1.23 });
  },
});
