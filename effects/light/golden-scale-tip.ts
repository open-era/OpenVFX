import { defineEffect, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { balanceArm, balanceCoin, balancePan, balancePost, weighingRay } from '../../shapes/golden-scale-tip.ts';

type Controls = 'span' | 'tilt' | 'drop' | 'pan' | 'shaft' | 'coins' | 'sparkles';

function weigh(fx: Fx<Controls>, calm: boolean) {
  const { span, tilt, drop, pan, shaft, coins, sparkles } = fx.p;
  const dur = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const open = keys([0, 0], [0.07, 0.84], [0.16, 1], [0.77, 1], [0.86, 0.86], [0.97, 0]);
  const size = (u: number) => k * open(u);
  const length = (v: number) => (u: number) => v * size(u);
  const pivot = 0.44;
  const turn = keys([0, 0.24], [0.19, 0.24], [0.33, 0.07], [0.54, -1.15], [0.65, -0.89], [0.76, -1], [1, -1]);
  const angle = (u: number) => tilt * (calm ? -0.74 : turn(u));
  const x = (u: number) => span * Math.cos(angle(u));
  const y = (u: number) => pivot + span * Math.sin(angle(u));
  const metal = (name: string) => ({
    name, dur, color: fx.recoloured(name) ? 'primary' as const : 'gold' as const,
    color2: 'secondary' as const, color3: 'core' as const, glow: 0,
  });
  const beam = keys([0, 0], [0.12, 0], [0.27, 0.65], [0.52, 1], [0.67, 0.74], [0.83, 0]);
  const rim = (u: number) => y(u) - 1.28 * drop;
  fx.shape(weighingRay, {
    name: 'beam', dur, color: fx.recoloured('beam') ? 'primary' : 'gold', color2: 'accent', color3: 'core',
    size: [u => shaft * k * beam(u), u => (1.97 - rim(u)) * size(u) / 2],
    pos: u => [x(u) * size(u), (1.97 + rim(u)) * size(u) / 2], glow: 0.38,
  });
  fx.shape(balancePost, {
    ...metal('stand'), pos: u => [0, -0.22 * size(u)], size: [length(0.72), length(1.48)],
  });
  for (const side of [-1, 1]) {
    fx.shape(balancePan, {
      ...metal('pans'), color2: 'accent', size: [length(pan), length(drop)],
      pos: u => [side * x(u) * size(u), (pivot + side * (y(u) - pivot) - 0.8 * drop) * size(u)],
    });
  }
  const count = Math.round(coins);
  for (let i = 0; i < count; i++) {
    const offset = i - 0.5 * (count - 1);
    const bloom = keys([0, 0], [0.16 + 0.038 * i, 0], [0.29 + 0.038 * i, 1]);
    const front = i % 2 === 1;
    fx.shape(balanceCoin, {
      ...metal('coins'), color2: 'accent', size: u => (count === 1 ? 0.39 : 0.26) * pan * size(u) * bloom(u),
      pos: u => [(x(u) + offset * pan * 0.31) * size(u), (rim(u) + pan * (count === 1 ? 0.32 : front ? 0.16 : 0.28)) * size(u)],
    });
  }
  fx.shape(balanceArm, {
    ...metal('crossbar'), size: [length(span / 0.86), length(0.36)],
    pos: u => [0, pivot * size(u)], rot: angle, p: { ratio: span / (0.86 * 0.36) },
  });
  const strike = 0.54;
  fx.sprites({
    name: 'glints', at: dur * strike, emit: 0.12, sprite: 'flare', count: sparkles * fx.intensity,
    from: { shape: 'disc', r: 0.22 * k, at: [x(strike) * k, (rim(strike) + 0.28) * k] },
    life: [0.22, 0.46], speed: calm ? [0.1, 0.32] : [0.65, 1.65], gravity: -1.4, drag: 2.4,
    size: [0.055 * k, 0.13 * k], sizeOver: fall(0.16), color: ['core', 'accent', 'primary'], glow: 0.76,
  });
  fx.signal('weighed', dur * strike);
  fx.sound('coin', { at: dur * 0.29, pitch: 0.87, volume: 0.52 });
  fx.sound('sparkle', { at: dur * strike, volume: 0.65 });
}

export default defineEffect({
  id: 'light.golden-scale-tip', title: 'Golden Scale Tip', category: 'light',
  use: 'Place at the centre of a reward panel when a coin tips a golden balance and a shaft of light marks the heavier pan.',
  find: {
    en: ['golden scale tipping light beam', 'tipping coin scale beam', 'scales of justice', 'weigh gold', 'balance pans tilt', 'divine judgment'],
    zh: ['金色天平倾斜光束', '金币称重', '审判天平', '金光照亮秤盘'],
  },
  events: ['reward.big', 'pickup.coin'], timing: 'once', duration: 1.8, extent: 2.12, extentMax: 2.5,
  kind: 'lightcast', objects: ['stand', 'pans', 'coins', 'crossbar'],
  params: {
    span: { default: 1.32, min: 1.08, max: 1.6, about: 'Distance from the pivot to each suspension eye.' },
    tilt: { default: 0.32, min: 0.14, max: 0.45, about: 'Settled angle of the loaded arm in radians.' },
    drop: { default: 0.86, min: 0.68, max: 1, about: 'Half-height of each hanging dish and its wires.' },
    pan: { default: 0.64, min: 0.47, max: 0.79, about: 'Half-width of the weighing dishes, including their lips.' },
    shaft: { default: 0.68, min: 0.32, max: 0.96, about: 'Width of the light fanning out over the loaded dish.' },
    coins: { default: 1, min: 0, max: 4, about: 'Number of coins in the right pan, 0 for none.' },
    sparkles: { default: 11, min: 4, max: 22, about: 'Number of glints shed when the weight settles.' },
  },
  variants: {
    coinScale: { about: 'A fan of stamped coins pulls down a wide pan under a narrow glimmer for a merchant payout.', params: { coins: 4, tilt: 0.43, pan: 0.78, shaft: 0.34, span: 1.52 }, speed: 1.2 },
    judgment: { about: 'An empty silver balance tips slowly under a wide blue light for a verdict.', colors: ['#a8dbff', '#434682', '#38b8ff', '#ffffff'], params: { coins: 0, shaft: 0.95, tilt: 0.21, drop: 1 }, speed: 0.78 },
    appraisal: { about: 'A small jade balance gives a quick restrained nod for an item valuation.', colors: ['#54e0aa', '#176164', '#ffbe49'], scale: 0.76, speed: 1.36, params: { span: 1.12, drop: 0.7, tilt: 0.16, sparkles: 5 } },
    featherTilt: { about: 'Empty pearl-white scales glow and tilt slowly under a wide soft light as if a feather touched one pan.', colors: ['#fff3dc', '#d98b7a', '#ffe08a'], glow: 2.1, speed: 0.72, particleSize: 1.5, params: { coins: 0, tilt: 0.21, shaft: 0.86, sparkles: 22, span: 1.36 }, sounds: { coin: false } },
  },
  build(fx) { weigh(fx, false); },
  reduced(fx) { weigh(fx, true); },
});
