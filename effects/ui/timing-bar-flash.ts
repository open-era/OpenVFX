import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import { timingGlint, timingNeedle, timingRail, timingZone } from '../../shapes/timing-bar-flash.ts';

export default defineEffect({
  id: 'ui.timing-bar-flash',
  title: 'Timing bar white flash',
  category: 'ui',
  use: 'Place at the centre of a timing prompt to flash the bar white as the pointer locks on the beat.',
  find: {
    en: ['timing bar flashing white', 'skill check meter', 'perfect timing gauge', 'beat window', 'quick time event pointer'],
    zh: ['时机条闪白', '判定条', '节奏判定', '完美时机', '指针命中区间'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.2,
  extent: 2.15, extentMax: 2.85,
  kind: 'hud', objects: ['rail', 'window', 'pointer'],
  params: {
    length: { default: 4, min: 2.8, max: 5.4, about: 'Full width of the timing ruler.' },
    thickness: { default: 0.44, min: 0.32, max: 0.6, about: 'Height of the bar and its bevel.' },
    divisions: { default: 16, min: 8, max: 24, about: 'Number of intervals on the scale.' },
    target: { default: 0.64, min: 0.32, max: 0.75, about: 'Centre of the timing window as a fraction from the left.' },
    window: { default: 0.2, min: 0.13, max: 0.29, about: 'Share of the ruler occupied by the hit zone.' },
    beat: { default: 0.56, min: 0.34, max: 0.72, about: 'Seconds until the pointer locks and the bar lights up.' },
    flashTime: { default: 0.21, min: 0.13, max: 0.26, about: 'Seconds for the reflection to flare and recede.' },
    pointerSize: { default: 1, min: 0.8, max: 1.35, about: 'Size of the two pointer tabs relative to the scale.' },
  },
  variants: {
    precision: { about: 'A long fine ruler with a narrow late target for a difficult check.',
      params: { length: 5.3, thickness: 0.34, window: 0.13, divisions: 24, target: 0.75, beat: 0.7 } },
    practice: { about: 'A broad early window and a slow sweep for learning the beat.',
      speed: 0.78, params: { target: 0.38, window: 0.29, thickness: 0.6, divisions: 8, flashTime: 0.26 } },
    quickTap: { about: 'A compact prompt with an oversized pointer and a quick snap.',
      params: { length: 2.85, beat: 0.34, pointerSize: 1.32, divisions: 10, flashTime: 0.14 } },
  },
  build(fx) {
    const { length, thickness, divisions, target, window: zoneWidth, beat, flashTime, pointerSize } = fx.p as
      Record<'length' | 'thickness' | 'divisions' | 'target' | 'window' | 'beat' | 'flashTime' | 'pointerSize', number>;
    const w = length / 2, h = thickness / 2;
    const x = length * (target - 0.5);
    const start = -w * fx.rand.range(0.76, 0.92);
    const pin = h * pointerSize * fx.rand.range(0.94, 1.06);
    const close = (u: number) => ease.inOut(clamp01((0.91 - u) / 0.17));
    const open = (u: number) => ease.outCubic(clamp01(u / 0.11));
    const reach = (u: number) => close(u) * (0.72 + 0.28 * open(u));
    const height = (u: number) => close(u) * open(u);
    const sweep = (u: number) => fx.reduced ? 1 : clamp01(u * fx.duration / beat);
    const snap = (u: number) => fx.reduced ? 0 : Math.sin(Math.PI * clamp01((u * fx.duration - beat) / flashTime));
    const kick = Math.sqrt(fx.intensity);

    fx.shape(timingRail, {
      name: 'rail', color: 'secondary', color2: 'primary', color3: 'core',
      size: [u => 1.05 * w * reach(u), u => 1.25 * h * height(u)],
      p: { ratio: h / w, divisions: Math.round(divisions) },
    });
    fx.shape(timingZone, {
      name: 'window', color: 'accent', color2: 'primary', color3: 'core',
      pos: u => [x * reach(u), 0], size: [u => zoneWidth * w * 1.25 * reach(u), u => h * 2.1 * height(u)],
      p: { ratio: zoneWidth * w * 1.25 / (2.1 * h) },
    });
    // Confine the reflection to the ruler; a game palette replaces the paper-white glint.
    fx.shape(timingGlint, {
      name: 'flash', at: beat, dur: flashTime,
      color: fx.recoloured('flash') ? 'primary' : 'light',
      size: [u => w * reach((beat + u * flashTime) / fx.duration), u => h * height((beat + u * flashTime) / fx.duration)],
      p: { ratio: h / w, exposure: fx.recoloured('flash') ? 0 : 1,
        coverage: fx.reduced ? u => 0.28 * Math.sin(Math.PI * u) : keys([0, 0.5], [0.1, 1], [0.57, 1], [1, 0]) },
      glow: fx.reduced ? 0 : 0.16 * kick,
    });
    fx.shape(timingNeedle, {
      name: 'pointer', color: 'ink', color2: 'core',
      pos: u => [lerp(start, x, sweep(u)) * reach(u), 0],
      size: [u => pin * 0.66 * height(u), u => (h + 1.3 * pin + pin * 0.48 * kick * snap(u)) * height(u)],
    });
    fx.signal('beat', beat);
    fx.sound('hit', { at: beat, volume: 0.26, pitch: 1.55 });
  },
});
