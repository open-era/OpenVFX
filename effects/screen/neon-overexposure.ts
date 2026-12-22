import { defineEffect, ease } from '../../core/index.ts';
import { neonSpill } from '../../shapes/neon-overexposure.ts';

type Param = 'exposure' | 'spread' | 'tilt' | 'streak' | 'drift' | 'hold';

export default defineEffect({
  id: 'screen.neon-overexposure',
  title: 'Blown out neon colors',
  category: 'screen',
  kind: 'wash',
  objects: [],
  use: 'Flood the view with saturated neon light and clipped highlights as a power surge hits.',
  find: {
    en: ['blown out neon colors', 'overexposed neon lights', 'oversaturated colour wash', 'neon glare', 'clipped highlights', 'neon bloom'],
    zh: ['霓虹色过曝', '高饱和霓虹光', '高光溢出', '霓虹眩光', '霓虹泛光'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.25, extent: 4, elemental: true,
  params: {
    exposure: { default: 1.12, min: 0.65, max: 1.65, about: 'Brightness at which colored light clips into the hot core.' },
    spread: { default: 0.64, min: 0.32, max: 0.96, about: 'Width of the colored spill in screen half-widths.' },
    tilt: { default: 0.38, min: -0.78, max: 0.86, about: 'Sideways lean of the luminous strips across the view.' },
    streak: { default: 1.15, min: 0.35, max: 2.4, about: 'Length of the fine horizontal lens streaks.' },
    drift: { default: 0.34, min: 0.05, max: 0.65, about: 'Distance the light travels as the exposure recovers.' },
    hold: { default: 0.34, min: 0.18, max: 0.56, about: 'Fraction of the play before the colors start to recede.' },
  },
  variants: {
    arcade: {
      about: 'Tight pink, violet and turquoise lights cut briskly across the view.',
      colors: ['#ff168a', '#7423ff', '#04ffdc'], speed: 1.3,
      params: { tilt: -0.65, spread: 0.42, drift: 0.6, streak: 2.1 },
    },
    solar: {
      about: 'Wide bands of apricot and hot gold linger like sunset glare.',
      colors: ['#ff680d', '#e31965', '#ffdf23'], speed: 0.83,
      params: { spread: 0.92, tilt: 0.08, hold: 0.53, exposure: 1.4 },
    },
    ultraviolet: {
      about: 'A slow indigo and violet haze catches a narrow electric blue reflection.',
      colors: ['#6740ff', '#3912cf', '#14baff'], speed: 0.68,
      params: { drift: 0.1, streak: 0.48, exposure: 0.86, tilt: 0.78 },
    },
    fluorescent: {
      about: 'Cold white-cyan tubes stutter in a series of flat flashes that bleach the whole view.',
      colors: ['#dff8ff', '#7fe4ff', '#f7feff', '#ffffff'],
      params: { tilt: 0.06, spread: 0.9, streak: 1.6, exposure: 1.65, drift: 0.05, hold: 0.18 },
      parts: {
        sideLight: { delay: 0, speed: 2 },
        rimLight: { delay: 0.3, speed: 2 },
        farLight: { delay: 0.6, speed: 2.1 },
      },
    },
  },
  build(fx) {
    const { exposure, spread, tilt, streak, drift, hold } = fx.p as Record<Param, number>;
    const calm = !!fx.reduced;
    const strength = Math.min(1, 0.9 * Math.sqrt(fx.intensity)) * (calm ? 0.38 : 1);
    const rise = calm ? 0.38 : 0.16;
    const peak = Math.max(hold, rise);
    const lanes = [
      ['sideLight', 'primary', 'secondary', -0.68, -0.24, 1.18],
      ['rimLight', 'accent', 'primary', 0.69, -0.12, 2.2],
      ['farLight', 'secondary', 'accent', 0.02, 0.35, 3.8],
    ] as const;
    for (const [i, [name, role, reflection, lane, height, focus]] of lanes.entries()) {
      const local = fx.recoloured(name, true);
      const center = height + (fx.rand.next() - 0.5) * 0.4;
      const lean = tilt + (fx.rand.next() - 0.5) * 0.16;
      const offset = (fx.rand.next() - 0.5) * 0.15;
      const at = calm ? 0 : i * 0.036;
      fx.post(neonSpill, {
        name, at, dur: fx.duration - at, flash: !calm, color: local ? 'primary' : role,
        color2: local ? 'primary' : reflection, color3: 'core',
        alpha: u => strength * ease.smooth(Math.min(1, u / rise))
          * ease.smooth(Math.max(0, Math.min(1, (0.95 - u) / (0.95 - peak)))),
        p: {
          lane: lane + offset, center, angle: lean, burn: exposure, streak,
          focus: focus * (0.9 + 0.2 * fx.rand.next()),
          spread: u => spread * (calm ? 1 : 0.78 + 0.35 * ease.outCubic(u)),
          travel: u => calm ? 0 : drift * (ease.outCubic(u) - 0.65),
          heat: u => calm ? 0.35 : 1.18 - ease.smooth(u),
        },
      });
    }
    fx.sound('sweep', { pitch: 1.18, volume: 0.48 });
  },
});
