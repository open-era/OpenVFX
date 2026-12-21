import { defineEffect } from '../../core/index.ts';
import { dimmingEye } from '../../shapes/dimming-eye.ts';

const duration = 3.2;
function settle(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'shadow.dimming-eye-close',
  title: 'Dim eye slowly closing',
  category: 'shadow',
  use: 'Place over a watcher as it falls asleep or dies, letting the upper lid cover the last light in one eye.',
  find: {
    en: ['dull glowing eye slowly closing', 'single tired eye shuts', 'dying eye light', 'sleepy eyelid droops', 'watcher falls asleep'],
    zh: ['微光独眼缓缓闭合', '眼中光芒熄灭', '困倦垂眼', '慢慢闭眼'],
  },
  events: ['death.enemy', 'death.boss'],
  kind: 'figure', objects: ['iris', 'lids'],
  timing: 'once', duration, extent: 1.65, extentMax: 2.25,
  params: {
    radius: { default: 1.65, min: 1, max: 2.25, about: 'Half span of the eye including its faint spill.' },
    height: { default: 0.34, min: 0.22, max: 0.48, about: 'Initial arch of the upper lid.' },
    iris: { default: 0.29, min: 0.2, max: 0.39, about: 'Radius of the iris relative to the eye.' },
    pupil: { default: 0.48, min: 0.28, max: 0.7, about: 'Fraction of the iris occupied by the pupil.' },
    power: { default: 0.93, min: 0.54, max: 1.4, about: 'Strength of the light behind the lids.' },
    weight: { default: 0.033, min: 0.02, max: 0.058, about: 'Thickness of the darkening lid rims.' },
    shut: { default: 0.77, min: 0.56, max: 0.85, about: 'Fraction of the play when the eyelids finally meet.' },
  },
  variants: {
    drowsy: { about: 'A narrow violet eye with a heavy lid sinks slowly into sleep.', speed: 0.76,
      colors: ['#b9a8ee', '#433373', '#9581e1'], params: { height: 0.23, weight: 0.05, pupil: 0.63, shut: 0.84 } },
    lastEmber: { about: 'The broad amber iris of a dying guardian goes dark early.',
      colors: ['#efad60', '#873739', '#f4702c'], params: { iris: 0.38, pupil: 0.32, power: 1.25, shut: 0.6 } },
    distant: { about: 'A small pale eye in the distance closes without a surrounding glow.',
      parts: { spill: { off: true } }, params: { radius: 1.05, height: 0.45, iris: 0.24, weight: 0.023 }, saturation: 0.42 },
  },
  build(fx) {
    const { radius, height, iris, pupil, power, weight, shut } = fx.p as Record<
      'radius' | 'height' | 'iris' | 'pupil' | 'power' | 'weight' | 'shut', number>;
    const glance = (fx.rand.next() - 0.5) * 0.19;
    const opening = (u: number) => {
      const t = Math.max(0, Math.min(1, (u - 0.055) / (shut - 0.055)));
      return 1 - 0.55 * settle(t) - 0.45 * t * t;
    };
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * (1 - settle((u - 0.865) / 0.12));
    const p = { opening, height: height * (fx.reduced ? 0.72 : 1), iris, pupil, weight, power,
      gaze: (u: number) => glance * (fx.reduced ? 1 : 1 - 0.66 * settle(u / shut)) };
    const common = { dur: duration, size };
    // Stand the three passes of the eye upright in space as a recessed stack: the light spill
    // recedes behind the eye turned away from the side, the iris sits recessed at the centre
    // and the lids hang in front and swing forward as they close. Each plane faces a different
    // way, so the 45 degree view sees the eye turn and its layers slide past one another. The
    // 2D view ignores z and facing, so its projection reads exactly as before.
    fx.shape(dimmingEye, { ...common, name: 'spill', color: 'secondary', color2: 'accent',
      pos: (u) => [0, 0, -0.5 - 0.12 * settle(u)], facing: [-0.44, 0.08, 0.895],
      glow: 0.6, p: { ...p, layer: 0 } });
    fx.shape(dimmingEye, { ...common, name: 'iris', color: 'primary', color2: 'secondary', color3: 'accent',
      pos: [0, 0, -0.02], facing: [-0.24, 0.02, 0.97],
      glow: 0.04, p: { ...p, layer: 1 } });
    fx.shape(dimmingEye, { ...common, name: 'lids', color: 'primary', color2: 'secondary', color3: 'accent',
      pos: (u) => [0, 0, 0.2 + 0.12 * settle(u / shut)], facing: [0.12, -0.05, 0.99],
      glow: 0.08, p: { ...p, layer: 2 } });
    fx.signal('closed', duration * shut);
    fx.sound('hit', { at: duration * shut, pitch: 0.58, volume: 0.09 });
  },
});
