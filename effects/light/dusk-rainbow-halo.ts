import { defineEffect, ease, clamp01, TAU } from '../../core/index.ts';
import { duskBow, duskCirrus, duskSun } from '../../shapes/dusk-rainbow-halo.ts';

type Controls = 'radius' | 'width' | 'sunSize' | 'descent' | 'fade' | 'clouds' | 'drift' | 'gap';

export default defineEffect({
  id: 'light.dusk-rainbow-halo', title: 'Fading rainbow halo at dusk', category: 'light',
  use: 'Place in the evening sky at the start of sunset to let a double rainbow halo fade as the sun slips behind the clouds.',
  find: {
    en: ['fading rainbow halo dusk', 'sunset solar halo', 'prismatic twilight corona', 'evening sun through cirrus', 'double rainbow fading into night'],
    zh: ['黄昏渐隐彩虹光环', '落日日晕', '暮色中的双重彩虹', '晚霞薄云', '夕阳光圈消散'],
  },
  events: ['level.complete'], timing: 'once', duration: 4, kind: 'sky', objects: [],
  extent: 2.18, extentMax: 3.04, elemental: true,
  params: {
    radius: { default: 1.55, min: 1.12, max: 2.15, about: 'Radius of the outer bow in units.' },
    width: { default: 0.23, min: 0.13, max: 0.33, about: 'Width of the spectrum as a fraction of its radius.' },
    sunSize: { default: 0.29, min: 0.17, max: 0.41, about: 'Solar disc radius relative to the bow.' },
    descent: { default: 0.35, min: 0.14, max: 0.54, about: 'Distance the sun and halo sink in bow radii.' },
    fade: { default: 0.29, min: 0.12, max: 0.55, about: 'Fraction of the sunset before the lower colours start to fade.' },
    clouds: { default: 5, min: 3, max: 8, about: 'Number of sunlit cloud streaks across the horizon.' },
    drift: { default: 0.32, min: 0.06, max: 0.56, about: 'Horizontal cloud travel in bow radii.' },
    gap: { default: 0.105, min: 0.045, max: 0.19, about: 'Clear space between the halo and its inner reflection in radii.' },
  },
  variants: {
    lastLight: { about: 'A wide amber sun with a slender rose halo sinks quickly into dense low clouds.',
      colors: ['#ffb84f', '#bc4283', '#ff7450', '#fff6bf'], params: { sunSize: 0.4, width: 0.135, clouds: 8, descent: 0.53 }, speed: 1.25 },
    moonbow: { about: 'A small silver moon hangs nearly still inside broad cool bands for a moonlit sky.',
      colors: ['#96eaff', '#7561cd', '#f1b7ff', '#ebffff'], params: { width: 0.32, sunSize: 0.18, descent: 0.15, drift: 0.09, fade: 0.5 }, speed: 0.68 },
    clearSky: { about: 'A single large, uninterrupted rainbow lingers in a cloudless sky.',
      params: { radius: 1.98, width: 0.29, fade: 0.49 }, parts: { clouds: { off: true }, reflection: { off: true } } },
    pastelClouds: { about: 'A peach sun sets behind drifting bands of pastel rainbow clouds.',
      colors: ['#ffbf80', '#ab9af9', '#ff907c', '#fff4c5'], speed: 0.78,
      params: { clouds: 8, sunSize: 0.34, descent: 0.45, drift: 0.21 },
      parts: { halo: { off: true }, reflection: { off: true },
        clouds: { colors: ['#ff91c3', '#60cfff', '#ffe18b'], size: 1.25, stretch: [1, 1.42] } } },
  },
  build(fx) {
    const { radius, width, sunSize, descent, fade, clouds, drift, gap } = fx.p as Record<Controls, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const flat = fx.look.solid > 0;
    const motion = fx.reduced ? 0.18 : 1;
    const height = (u: number) => r * (0.13 - descent * motion * ease.smooth(u));
    const enter = (u: number) => ease.outCubic(clamp01(u / 0.16));
    const fading = (u: number) => ease.smooth(clamp01((u - fade) / (0.94 - fade)));
    for (const echo of [0, 1]) {
      const name = echo ? 'reflection' : 'halo';
      const distance = 1 - echo * (gap + width * 0.67);
      const strength = (u: number) => enter(u) * (1 - fading(u + echo * 0.08));
      fx.shape(duskBow, {
        name, dur: fx.duration, size: 1.38 * r, pos: u => [0, height(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.28,
        alpha: u => flat ? (strength(u) > 0.01 ? 1 : 0) : Math.sqrt(strength(u)),
        p: { radius: distance / 1.38, breadth: width * (echo ? 0.34 : 1) / 1.38, phase, echo,
          strength, low: u => -1.35 + 2.65 * fading(u + echo * 0.08), tint: fx.recoloured(name) ? 0 : 1 },
      });
    }

    const sunset = (u: number) => ease.smooth(clamp01((u - 0.42) / 0.51));
    fx.shape(duskSun, {
      name: 'sun', dur: fx.duration, pos: u => [0, height(u)], color: 'primary', color2: 'accent', color3: 'core',
      size: u => r * sunSize / 0.59 * enter(u) * (1 - sunset(u)**4), glow: 0.44,
      p: { tint: fx.recoloured('sun') ? 0 : 1, horizon: u => -0.82 + 1.45 * sunset(u) },
    });

    const count = Math.round(clouds);
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? -1 : 1;
      const bank = i === 0;
      const x = bank ? 0 : side * fx.rand.range(0.32, 0.68);
      const y = bank ? 0.13 - descent * motion - 0.025 : -0.06 - 0.62 * i / count + fx.rand.range(-0.035, 0.035);
      const length = bank ? 0.79 : fx.rand.range(0.43, 0.65);
      const depth = bank ? 0.18 : fx.rand.range(0.15, 0.25);
      const start = fx.rand.range(0, 0.08);
      const end = bank ? 0.97 : fx.rand.range(0.8, 0.955);
      const envelope = (u: number) => enter(u - start) * ease.smooth(clamp01((end - u) / 0.39));
      fx.shape(duskCirrus, {
        name: 'clouds', dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent',
        size: [u => r * length * envelope(u), u => r * depth * envelope(u)],
        pos: u => [r * (x + motion * drift * (u - 0.5)), r * y],
        alpha: flat ? 1 : u => 0.91 * envelope(u),
        p: { phase: fx.rand.range(0, TAU), tint: fx.recoloured('clouds') ? 0 : 1 },
      });
    }
    fx.sound('chime', { pitch: 0.72, volume: 0.18 });
  },
});
