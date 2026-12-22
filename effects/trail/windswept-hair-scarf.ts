import { defineEffect, keys, TAU } from '../../core/index.ts';
import { windCollar, windLock, windProfile, windScarf } from '../../shapes/windswept-hair-scarf.ts';

export default defineEffect({
  id: 'trail.windswept-hair-scarf',
  category: 'trail',
  title: 'Hair and scarf blowing back',
  use: 'Anchor at the neck of a right-facing runner or rider and disable the profile to use your own character art.',
  find: {
    en: ['hair and scarf blowing back', 'windswept hair', 'loose locks streaming behind a runner', 'fluttering scarf tails', 'hair blowing in the wind'],
    zh: ['头发和围巾向后飘动', '长发随风飘扬', '跑动时飘起的围巾', '风吹发丝'],
  },
  events: ['buff.speed'],
  timing: 'sustained', duration: 2, attack: 0, release: 0.52,
  center: [-1.46, 0.26], extent: 2.32, extentMax: 3.12,
  kind: 'trail', objects: ['profile'],
  params: {
    locks: { default: 6, min: 3, max: 8, about: 'Number of loose locks swept away from the crown.' },
    hairLength: { default: 2.65, min: 1.6, max: 3.5, about: 'Reach of the longest locks behind the head.' },
    fan: { default: 0.38, min: 0.19, max: 0.5, about: 'Spread of the loose ends above and below the main wave.' },
    length: { default: 3.45, min: 2.25, max: 4.15, about: 'Length of the scarf from knot to fringe.' },
    width: { default: 0.19, min: 0.125, max: 0.25, about: 'Half width of the broad cloth tail.' },
    drop: { default: 0.33, min: 0.12, max: 0.49, about: 'How far the ends of the scarf hang below the knot.' },
    gust: { default: 0.26, min: 0.08, max: 0.38, about: 'Height of the wind waves running through the hair and cloth.' },
    speed: { default: 3, min: 1, max: 5, about: 'Whole waves passing the collar every two seconds.' },
  },
  variants: {
    winterRun: { about: 'A thick crimson scarf trails behind short dark hair in a stiff breeze.', colors: ['#813b33', '#351e39', '#ed3147', '#ffe2bb'], params: { hairLength: 1.72, width: 0.245, length: 3.85, speed: 4 } },
    silk: { about: 'Long copper locks wave above a narrow silk neckerchief.', colors: ['#ee873b', '#83285a', '#30c9b9', '#fff0b2'], params: { locks: 8, hairLength: 3.45, fan: 0.46, length: 2.3, width: 0.13, speed: 2 } },
    headwind: { about: 'A sharp headwind pulls both tails almost straight behind a sprinter.', params: { length: 4.1, hairLength: 3.2, fan: 0.22, drop: 0.13, gust: 0.1, speed: 5 }, hue: 65 },
  },
  build(fx) {
    const { locks, hairLength, fan, length, width, drop, gust, speed } = fx.p as
      Record<'locks' | 'hairLength' | 'fan' | 'length' | 'width' | 'drop' | 'gust' | 'speed', number>;
    const phase = fx.rand.angle();
    const k = Math.pow(fx.intensity, 0.2);
    const lift = gust * k * (fx.reduced ? 0.28 : 1);
    const turn = (u: number) => fx.reduced ? 0.18 * Math.sin(TAU * u) : TAU * u;
    const wave = (u: number) => phase + Math.round(speed) * turn(u);
    const tuck = keys([0, 1], [0.24, 0.94], [0.76, 0], [1, 0]);
    const close = { p: { reach: tuck, width: tuck },
      alpha: keys([0, 1], [0.64, 1], [0.76, 0], [1, 0]) };

    // The far tail hangs lower and takes the crest a beat later, separated in Z across the collar depth.
    for (const far of [true, false]) {
      const span = (0.26 + length * (far ? 0.71 : 1)) / 2;
      fx.shape(windScarf, {
        name: far ? 'shortTail' : 'scarf', facing: 'upright', pos: [-span, 0, far ? -0.18 : 0.18], size: [span * 1.14, 1.42],
        color: far ? 'primary' : 'accent', color2: far ? 'secondary' : 'primary', color3: 'core',
        p: { offset: 0.26 / span, phase: far ? 2.5 : 1.1, wave, twist: turn, gust: lift * (far ? 0.69 : 0.91),
          width: width * (far ? 0.68 : 1), drop: drop + (far ? 0.16 : 0), reach: 1 }, close,
      });
    }

    const count = Math.round(locks);
    for (let i = 0; i < count; i++) {
      const lane = 2 * i / (count - 1) - 1;
      const twist = fx.rand.angle();
      const span = (0.13 + hairLength * (0.93 + 0.09 * Math.cos(twist) - 0.11 * lane * lane)) / 1.94;
      const z = lane * 0.28 + Math.sin(twist) * 0.14;
      fx.shape(windLock, {
        name: 'hair', facing: 'upright', pos: [-span, 0.63, z], size: [span, 1.06],
        color: 'primary', color2: 'secondary', color3: 'core',
        p: { offset: 0.13 / span, phase: twist, wave, turn, fan, lane, reach: 1, bend: 0.105,
          width: (0.16 - 0.048 * Math.abs(lane)) * k, gust: lift * 0.72 }, close,
      });
    }
    fx.shape(windProfile, { name: 'profile', facing: 'upright', pos: [0, 0.48, 0], size: 0.82,
      color: 'core', color2: 'secondary', color3: 'accent', p: { fold: 1 },
      close: { p: { fold: tuck }, alpha: close.alpha } });
    for (const [z, glow] of [[-0.16, 0], [-0.08, 0], [0, 0], [0.08, 0], [0.16, 0.5]] as const) {
      fx.shape(windCollar, { name: 'collar', facing: 'upright', pos: [0, 0, z], size: [0.57, 0.21 + 0.46 * width],
        color: 'accent', color2: 'primary', color3: 'core', glow,
        close: { size: tuck } });
    }
    fx.sound('whoosh', { volume: 0.34, pitch: 1.25 });
    fx.sound('sweep', { when: 'stop', volume: 0.19, pitch: 1.6 });
  },
});
