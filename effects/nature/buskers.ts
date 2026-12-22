import { bump, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { instrumentCase } from '../../shapes/nature-buskers.ts';

type Params =
  | 'coins' | 'caseAngle' | 'clinkDelay' | 'throwSpeed' | 'fan' | 'coinSize' | 'caseSize' | 'rollers' | 'glints' | 'weight';

/** Where the pavement is, in units at caseSize 1: aligned with the case bottom so coins land and roll on the same stones. */
const GROUND = -0.24;

/** Both versions share one builder; `calm` is the reduced-motion one: a gentle lid, a low toss and no sparkle shower. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { coins, caseAngle, clinkDelay, throwSpeed, fan, coinSize, caseSize, rollers, glints, weight } = fx.p;
  const S = caseSize;
  const flat = fx.look.solid > 0;
  const angle = (caseAngle * Math.PI) / 180;
  const lean = Math.min(0.65, Math.max(0.06, 0.28 + (1.71 - angle) * 0.35));
  const speed = calm ? 0.65 : 1;
  const air = 1 / Math.sqrt(weight);
  const ground = GROUND * S;
  const open = calm ? keys([0, 0], [0.35, 1]) : (u: number): number => ease.outBack(Math.min(1, u / 0.16));

  // ---- The case: the lid swings open on its hinge and stays up while the coins fly, then shrinks/fades cleanly away.
  fx.shape(instrumentCase, {
    name: 'case',
    pos: [-0.17 * S, 0.4 * S],
    size: flat
      ? (u: number): number => 1.55 * S * (u < 0.72 ? 1 : Math.max(0, 1 - ease.in(Math.min(1, (u - 0.72) / 0.21))))
      : 1.55 * S,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 1], [0.66, 1], [0.93, 0], [1, 0]),
    glow: 0.45,
    p: { open: (u) => angle * Math.min(1.06, open(u)), lid: 0.8 },
  });

  // ---- The coins: flung out of the open mouth, arcing high above the lid before dropping onto the pavement.
  const mouth = { shape: 'box', w: 1.1 * S, h: 0.08 * S, at: [0.02 * S, 0.2 * S] } as const;
  fx.sprites({
    name: 'coins', at: 0.09, sprite: 'mote', count: coins * fx.intensity, emit: 0.18, life: [0.66 * air, 0.9 * air], from: mouth,
    dir: Math.PI / 2 - lean, spread: fan, speed: [4.5 * throwSpeed * speed, 6.7 * throwSpeed * speed], gravity: 11.5 * weight, drag: 0.06,
    size: [0.11 * coinSize, 0.16 * coinSize], aspect: [0.85, 1.25], rot: calm ? 0 : [0, 6.28], spin: calm ? 0 : [-14, 14],
    sizeOver: keys([0, 0.65], [0.1, 1], [0.8, 1], [1, 0]), color: ['gold', 'gold', 'core'], glow: 0.8,
  });

  // ---- The clatter: when the first coins hit the stones they ring with crisp sparks bouncing off the pavement.
  const land = (n: number, gap: number, color: readonly ['core', 'accent'] | readonly ['accent', 'core']): void => {
    fx.sprites({
      name: 'clink', at: clinkDelay + gap, loop: false, sprite: 'spark', count: n * fx.intensity, emit: 0.2,
      life: [0.16, 0.26], from: { shape: 'line', from: [-0.4 * S, ground], to: [2.1 * S, ground] }, dir: Math.PI / 2, spread: 1.1,
      speed: [1.1, 2.5], gravity: 9 * weight, drag: 1.8, size: [0.06, 0.095], aspect: [1.8, 2.8], sizeOver: fall(0.25), color, glow: 1,
    });
  };
  if (!calm) {
    land(coins * 0.65, 0, ['core', 'accent']);
    land(coins * 0.4, 0.11, ['accent', 'core']);
  } else {
    land(coins * 0.45, 0, ['core', 'accent']);
  }

  // ---- The rollers: coins that skim off along the pavement and settle beside the case.
  fx.sprites({
    name: 'rollers', at: clinkDelay + 0.04, loop: false, sprite: 'mote', count: rollers * fx.intensity, emit: 0.18, life: [0.36, 0.5],
    from: { shape: 'line', from: [-0.2 * S, ground], to: [1.6 * S, ground] }, dir: 0, spread: 0.12, speed: calm ? [0.5, 1.1] : [1.1, 2.5], drag: 2.2,
    size: [0.09 * coinSize, 0.13 * coinSize], aspect: [1.35, 1.85], rot: 0, sizeOver: keys([0, 1], [0.68, 1], [1, 0]), color: ['gold', 'gold', 'core'], glow: 0.7,
  });

  // ---- The glints: star sparkles winking off the velvet lining and coin fountain.
  if (!calm) {
    fx.sprites({
      name: 'glints', at: 0.12, loop: false, sprite: 'flare', count: glints * fx.intensity, emit: 0.52, life: [0.22, 0.42],
      from: { shape: 'box', w: 1.6 * S, h: 1.3 * S, at: [0.45 * S, 1.05 * S] }, speed: [0, 0.35], size: [0.14, 0.24], sizeOver: bump(0.4),
      color: ['core', 'accent'], glow: 1, spin: [-3, 3],
    });
  }

  fx.sound('coin', { at: 0.08, volume: 0.7 });
  fx.sound('coin', { at: clinkDelay, pitch: 1.1 });
  fx.sound('sparkle', { at: clinkDelay + 0.11, volume: 0.5, pitch: 1.4 });
}

export default defineEffect({
  id: 'nature.buskers',
  title: 'Coin shower from a case',
  category: 'nature',
  kind: 'spray',
  objects: ['case'],
  use: 'A street performer\'s case flips open and a spray of coins arcs out, clatters on the stones and rolls away. Play it at the case, on the pavement.',
  find: {
    en: ['coin shower', 'busker', 'guitar case', 'street performer', 'coins spray', 'tips', 'open case', 'money fountain'],
    zh: ['硬币喷洒', '街头艺人', '吉他箱', '打赏', '撒钱', '硬币'],
  },
  events: ['pickup.coin', 'reward.big'],
  timing: 'once',
  duration: 1.5,
  extent: 2.3,
  center: [0.45, 0.7],
  extentMax: 3.8,
  params: {
    coins: { default: 18, min: 6, max: 40, about: 'Coins flung out of the case.' },
    caseAngle: { default: 98, min: 50, max: 125, about: 'Degrees the lid swings open, which also aims the spray: low throws coins out sideways under a half-shut lid, high flings them up in a tall fountain.' },
    clinkDelay: { default: 0.48, min: 0.25, max: 0.68, about: 'Seconds from the toss to the first coins ringing on the stones and the first clink sound.' },
    throwSpeed: { default: 1, min: 0.65, max: 1.25, about: 'How hard the coins are thrown: low lobs them, high flings them up and out.' },
    fan: { default: 0.85, min: 0.2, max: 1.2, about: 'How wide the spray fans out, in radians: 0.2 is a tight stream, 1.2 a wide fountain.' },
    coinSize: { default: 1, min: 0.65, max: 1.6, about: 'Size of each coin.' },
    caseSize: { default: 1, min: 0.65, max: 1.3, about: 'Size of the case and the spray with it.' },
    rollers: { default: 7, min: 0, max: 16, about: 'Coins that roll away along the stones after the clatter; 0 for none.' },
    glints: { default: 6, min: 0, max: 14, about: 'Star glints that wink off the open case; 0 for none.' },
    weight: { default: 1, min: 0.75, max: 1.6, about: 'How heavy the coins are: low floats them for a slow shower, high drops them fast. The game\'s gravity still applies.' },
  },
  variants: {
    jackpot: {
      about: 'A big payout: twice the coins thrown wide and high, with a bold rain of glints.',
      params: { coins: 38, fan: 1.2, throwSpeed: 1.2, glints: 14, caseSize: 1.2 }, shake: 1.2,
    },
    pennies: {
      about: 'A few small coppery pennies lobbed gently out of a small case, for a quiet street corner.',
      colors: ['#c8702e', '#7a3b12', '#ffd2a0'], params: { coins: 9, coinSize: 0.7, throwSpeed: 0.7, caseSize: 0.8, glints: 2 }, volume: 0.6,
    },
    silver: {
      about: 'Cold silver coins and a steel-blue case, as a night street performer collects them.',
      colors: ['#c9d6e8', '#4a5f80', '#f4f9ff'], params: { rollers: 12, clinkDelay: 0.38 },
    },
    cursed: {
      about: 'A haunted case spitting dim violet coins that float down slowly, with no glints.',
      colors: ['#a855f7', '#3b1470', '#f0d8ff'], params: { weight: 0.75, throwSpeed: 0.8, clinkDelay: 0.66 }, parts: { glints: { off: true } }, pitch: 0.8,
    },
    tickets: {
      about: 'Paper raffle tickets in red and cream tumbling slowly out of a small open jar, with no coin glitter, rolling or clink.',
      colors: [{ at: 0, color: '#f3d9a4' }, { at: 0.5, color: '#d94b3d' }, { at: 1, color: '#a32820' }],
      glow: 0.6,
      params: { coins: 24, caseSize: 0.65, coinSize: 1.15, weight: 0.75, fan: 0.65, clinkDelay: 0.62, rollers: 0, glints: 0 },
      parts: { coins: { sprite: 'square' }, case: { colors: ['#a9d4dd', '#4f7f8c', '#effbfd'] }, clink: { off: true }, glints: { off: true } },
      sounds: { coin: false, sparkle: false },
    },
  },
  source: 'buskers/coin-shower-case',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
