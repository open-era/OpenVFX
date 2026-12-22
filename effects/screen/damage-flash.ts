import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { hurtExposure, hurtTeeth } from '../../shapes/damage-flash.ts';

export default defineEffect({
  id: 'screen.damage-flash',
  title: 'Damage flash',
  category: 'screen',
  use: 'Play over the camera when the player takes damage for a single pale flash that clears to torn warning streaks at the screen edges.',
  find: {
    en: ['damage flash', 'player hurt flash', 'screen hit feedback', 'taking damage', 'health loss flash', 'hurt screen overlay'],
    zh: ['受伤闪屏', '受击闪光', '受到伤害', '掉血提示', '屏幕受击反馈'],
  },
  events: ['player.hurt'],
  timing: 'once',
  duration: 0.4,
  extent: 4,
  kind: 'wash',
  objects: [],
  params: {
    exposure: { default: 0.21, min: 0.08, max: 0.3, about: 'Peak strength of the single pale flash.' },
    clearTime: { default: 0.135, min: 0.09, max: 0.19, about: 'Seconds for the centre to clear out to the frame.' },
    count: { default: 32, min: 14, max: 58, about: 'Number of torn cuts around the screen.' },
    reach: { default: 0.44, min: 0.24, max: 0.58, about: 'Longest cut as a share of the distance to the centre.' },
    width: { default: 0.68, min: 0.34, max: 0.94, about: 'How much of each gap the cut fills at its base.' },
    recovery: { default: 0.32, min: 0.22, max: 0.39, about: 'Seconds for the trailing cuts to disappear.' },
  },
  variants: {
    graze: {
      about: 'A glancing hit with a quick faint blink and sparse short cuts.',
      params: { exposure: 0.1, count: 16, reach: 0.28, recovery: 0.23 }, shake: 0.3, pitch: 1.2,
    },
    critical: {
      about: 'Broad crimson tears with gold bevels hang on after a crushing blow.',
      colors: ['#be193d', '#f34d31', '#ffd087', '#fff5d9'],
      params: { count: 22, reach: 0.58, width: 0.9, recovery: 0.39 }, pitch: 0.74, shake: 1.5,
    },
    shieldHit: {
      about: 'A dense blue fringe of narrow splinters signals damage absorbed by a shield.',
      colors: ['#267be6', '#4243bc', '#6aeeff', '#e3fffe'],
      params: { count: 54, width: 0.42, clearTime: 0.17 }, hitstop: 0, pitch: 1.4,
    },
    ping: {
      about: 'One clean aqua ring of broad edge cuts with no centre flash marks a discovery ping.',
      colors: ['#2ec7ff', '#55e8d8', '#b8fff3', '#ffffff'],
      params: { count: 20, width: 0.88, reach: 0.32, recovery: 0.28 },
      parts: { flash: { off: true }, splinters: { off: true } },
      pitch: 1.5, shake: 0.05, hitstop: 0,
    },
  },
  build(fx) {
    const { exposure, clearTime, count, reach, width, recovery } = fx.p;
    const cuts = Math.round(count);
    const weight = Math.min(1.25, Math.sqrt(fx.intensity));
    const depth = reach * weight;
    fx.post(hurtExposure, {
      name: 'flash', flash: true, dur: clearTime, color: 'core', color2: 'bad',
      alpha: keys([0, exposure * weight], [0.28, exposure * weight], [1, 0]),
      p: { clear: ramp(0, 1.65, ease.inOut) },
    });
    // The two staggered ranks stay at the perimeter even with the flash suppressed.
    fx.post(hurtTeeth, {
      name: 'splinters', dur: recovery, color: 'secondary', color2: 'accent', color3: 'core',
      alpha: keys([0, 0.35], [0.18, 0.77], [0.6, 0.42], [1, 0]),
      p: { count: cuts, width: width * 0.65, reach: ramp(depth * 1.1, 0, ease.in), bevel: 0.4, shift: 0.5 },
    });
    fx.post(hurtTeeth, {
      name: 'cuts', dur: recovery * 0.87, color: 'bad',
      color2: fx.recoloured('cuts') ? 'accent' : 'bad', color3: 'core',
      alpha: keys([0, 0.82], [0.2, 1], [0.65, 0.72], [1, 0]),
      p: { count: cuts, width, reach: ramp(depth, 0, ease.inOut), bevel: 0.32, shift: 0 },
    });
    fx.feel({ shake: 0.11, hitstop: 26 });
    fx.sound('hit', { pitch: 0.88 });
  },
});
