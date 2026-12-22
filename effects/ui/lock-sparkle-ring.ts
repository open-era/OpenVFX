import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { ring } from '../../shapes/basic.ts';
import { lockGlint, openingPadlock } from '../../shapes/lock-sparkle-ring.ts';

function sequence(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, count, sparkleSize, lockSize, sweep, band } = fx.p as Record<
      'radius' | 'count' | 'sparkleSize' | 'lockSize' | 'sweep' | 'band', number>;
    const k = Math.sqrt(fx.intensity);
    const reach = radius * k * (calm ? 0.82 : 1);
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(-0.24, 0.24);
    const n = Math.round(count);
    const delay = calm ? 0.04 : sweep;
    const expand = (u: number) => calm ? 0.91 + 0.09 * u : 0.24 + 0.76 * ease.outCubic(u);

    fx.shape(ring, {
      name: 'ring', at: 0.11, dur: 0.53, facing: 'upright', pos: [0, 0, -0.06 * reach],
      size: reach * 1.09, color: 'secondary', color2: 'accent',
      glow: 0.52, alpha: flat ? 1 : keys([0, 0.2], [0.18, 0.95], [0.62, 0.78], [1, 0]),
      p: { radius: u => 0.89 * expand(u), width: u => band * (1 - u * u), bloom: flat ? 0 : 1 },
    });
    fx.sprites({
      name: 'dust', at: 0.13, emit: 0.13, count: Math.round(1.5 * count * fx.intensity),
      sprite: 'mote', from: { shape: 'ring', r: 0.32 * reach }, life: [0.31, 0.59],
      speed: calm ? 0.5 : [2.2 * reach, 3.5 * reach], drag: 3.6,
      size: [0.11 * sparkleSize * k, 0.2 * sparkleSize * k], sizeOver: keys([0, 0.3], [0.22, 1], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.72,
      depthOffset: (p) => (p.r[3] - 0.5) * (0.45 * reach + 0.9 * ease.out(p.u)),
    });

    // Two travelling fronts meet beneath the lock. The last stars linger after the circle thins away.
    for (let i = 0; i < n; i++) {
      const angle = 2 * Math.PI * i / n;
      const travel = Math.min(i, n - i) * 2 / n;
      const start = 0.095 + travel * delay;
      const r = reach * fx.rand.range(0.94, 1.055);
      const size = 1.42 * sparkleSize * k * fx.rand.range(0.91, 1.11) * (i % 2 ? 0.8 : 1.16) * (flat ? 1.2 : 1);
      const tilt = fx.rand.range(-0.26, 0.26);
      const life = fx.rand.range(0.53, 0.65);
      const zSign = i % 2 ? 1 : -1;
      fx.shape(lockGlint, {
        name: 'sparkles', at: start, dur: life, facing: 'upright',
        color: i % 2 ? 'primary' : 'accent', color2: 'core',
        color3: 'secondary', glow: 0.75, rot: calm ? tilt : ramp(tilt - 0.52, tilt, ease.outCubic),
        pos: u => {
          const a = angle + phase + (calm ? 0 : 0.33 * (1 - u) ** 2);
          const dist = r * expand(u);
          return [Math.sin(a) * dist, Math.cos(a) * dist, zSign * 0.14 * dist * (0.5 + 0.5 * Math.cos(a))];
        },
        size: keys([0, 0], [0.27, size], [0.47, 0.73 * size], [0.61, 0.9 * size], [1, 0]),
      });
    }
    const body = lockSize * k;
    const lockSizeCurve = keys([0, body * 0.77], [0.13, body], [0.26, body * (calm ? 1 : 1.09)], [0.39, body], [0.69, body], [1, 0]);
    for (const zStep of [-0.08, 0.04]) {
      fx.shape(openingPadlock, {
        name: 'lock', dur: 0.8, facing: 'upright',
        pos: u => [0, 0, zStep * lockSizeCurve(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        size: lockSizeCurve,
        p: { open: keys([0, 0], [0.13, 0], [0.29, 1], [1, 1]) },
      });
    }
    fx.sound('hit', { at: 0.1, volume: 0.26, pitch: 1.6 });
    fx.sound('sparkle', { at: 0.14, volume: 0.68, pitch: 1.14 });
  };
}

export default defineEffect({
  id: 'ui.lock-sparkle-ring',
  title: 'Lock sparkle ring',
  category: 'ui',
  use: 'Play at the centre of a newly unlocked item as its padlock springs open and stars fan out in a circle.',
  find: {
    en: ['sparkle ring fanning from lock', 'unlock sparkle burst', 'padlock opening', 'unlock reward', 'keyhole star ring'],
    zh: ['解锁星光环', '挂锁弹开', '解锁奖励', '锁头向外散发星光', '开锁闪光'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once', duration: 1.04, extent: 1.98, extentMax: 2.65,
  kind: 'rings', objects: ['lock'],
  params: {
    radius: { default: 1.52, min: 1.18, max: 2.05, about: 'How far the ring of stars spreads from the keyhole.' },
    count: { default: 10, min: 6, max: 12, about: 'Number of star points around the circle.' },
    sparkleSize: { default: 0.34, min: 0.22, max: 0.4, about: 'Length of the points on each star.' },
    lockSize: { default: 0.89, min: 0.62, max: 1.05, about: 'Size of the padlock inside the ring.' },
    sweep: { default: 0.19, min: 0.04, max: 0.265, about: 'Seconds between the top and bottom stars leaving the lock.' },
    band: { default: 0.075, min: 0.035, max: 0.14, about: 'Thickness of the expanding circle behind the sparkles.' },
  },
  variants: {
    treasure: { about: 'A wide gold and amber shower for a rare chest.', colors: ['#ffbc29', '#ad4e13', '#fff18e'], params: { radius: 1.86, count: 12, sparkleSize: 0.37 } },
    quick: { about: 'A compact blue blink for unlocking successive menu items.', speed: 1.38, scale: 0.76, colors: ['#399dff', '#364ac4', '#72ffee'], params: { count: 8, sweep: 0.05, radius: 1.26 } },
    starlight: { about: 'Large violet stars appear in pairs without the dust for a quiet reveal.', colors: ['#c68aff', '#603cd4', '#ff98d9'], parts: { dust: { off: true } }, params: { count: 10, sparkleSize: 0.39, sweep: 0.26, band: 0.04 }, speed: 0.85 },
  },
  build: sequence(false), reduced: sequence(true),
});
