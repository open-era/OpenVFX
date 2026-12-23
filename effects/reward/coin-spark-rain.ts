import { defineEffect, ease, fall, fade } from '../../core/index.ts';
import { mintedStack } from '../../shapes/minted-stack.ts';

export default defineEffect({
  id: 'reward.coin-spark-rain',
  title: 'Glitter rain on coins',
  category: 'reward',
  use: 'Place at the foot of a payout to shower three coin stacks with twinkling sparks that skip off the rims.',
  find: {
    en: ['glittering sparks raining onto coins', 'sparkle shower over gold stacks', 'treasure payout glitter', 'falling stars on coin pile'],
    zh: ['闪光火花洒落在金币上', '金币堆星光雨', '宝藏奖励闪光', '金币上落下的星星'],
  },
  events: ['pickup.coin'],
  timing: 'once',
  duration: 1.85,
  center: [0, 1.27],
  extent: 1.98,
  extentMax: 2.52,
  kind: 'spray',
  objects: ['coins'],
  params: {
    count: { default: 54, min: 24, max: 96, about: 'Number of bright streaks shared between the three piles.' },
    radius: { default: 0.54, min: 0.4, max: 0.65, about: 'Radius of each minted coin in the pile.' },
    height: { default: 2.25, min: 1.35, max: 2.72, about: 'Distance the shower falls before reaching the coins.' },
    flight: { default: 0.52, min: 0.38, max: 0.65, about: 'Seconds for a spark to fall onto the money.' },
    glitter: { default: 0.065, min: 0.045, max: 0.094, about: 'Width of the falling sparks and size of their stars.' },
    spread: { default: 0.88, min: 0.56, max: 1.08, about: 'Distance from the centre stack to the two shorter stacks.' },
    kick: { default: 2.6, min: 1.3, max: 3.7, about: 'Speed of the little sparks jumping off the coin rims.' },
  },
  variants: {
    jackpot: { about: 'A thick golden downpour on broad piles for a big win.', params: { count: 90, radius: 0.64, glitter: 0.081, spread: 1.06 }, colors: ['#ffbf25', '#b84a13', '#fff899', '#ffffef'] },
    silver: { about: 'Cool silver coins catch a slow shower of blue stars.', colors: ['#a4dbff', '#4560b2', '#51fff3', '#f6ffff'], params: { flight: 0.64, kick: 1.5, count: 36 } },
    pocket: { about: 'A small quick sprinkle for everyday pickups.', scale: 0.72, speed: 1.25, params: { height: 1.44, spread: 0.65, radius: 0.41, count: 26 } },
    strobe: {
      about: 'Fast neon sparks that blink out of step as they rain down on gold coins.',
      speed: 1.2, glow: 1.35,
      colors: ['#ff5ad1', '#5b2bff', '#9bfbff', '#ffffff'],
      params: { count: 96, flight: 0.38, glitter: 0.094, height: 2.25 },
      parts: {
        coins: { colors: ['#ffc63a', '#a3541a', '#fff1a8'] },
        rain: { size: 0.5, opacity: 0.72 },
        stars: { size: 1.6 },
        skips: { off: true },
      },
    },
    goldSparks: {
      about: 'Pure gold sparks and stars pour down from above with no coin stacks under them, as if a bell overhead shed them.',
      glow: 1.1,
      colors: ['#ffd43b', '#c97a10', '#fff1a0', '#fffdf0'],
      params: { count: 88, height: 2.72, spread: 0.56, flight: 0.58, glitter: 0.075, radius: 0.58 },
      parts: {
        coins: { off: true },
        skips: { off: true },
        glints: { off: true },
        rain: { size: 1.1 },
        stars: { size: 1.15 },
      },
    },
    silverJingles: {
      about: 'Loose silver sparks shake quickly out of the air overhead with no coin stacks under them, like a tambourine rattled offscreen.',
      glow: 1.15,
      colors: ['#d6ebff', '#6b8fd6', '#9ffff0', '#ffffff'],
      params: { count: 90, height: 2.42, spread: 0.92, flight: 0.4, glitter: 0.08, radius: 0.54 },
      parts: {
        coins: { off: true },
        skips: { off: true },
        glints: { off: true },
        rain: { size: 1.08 },
        stars: { size: 1.22 },
      },
    },
  },
  build(fx) {
    const { radius, height, flight, count, spread, glitter, kick } = fx.p;
    const stacks: [number, number, number][] = [[0, 5, 0.07], [-spread, 3, -0.03], [spread, 2, -0.12]];
    const volume = Math.sqrt(fx.intensity);
    const shower = 0.78;
    for (const [x, layers, floor] of stacks) {
      const half = layers * 0.1075 * radius;
      const start = (5 - layers) * 0.023;
      fx.shape(mintedStack, {
        name: 'coins', at: start, dur: 1.79 - start, pos: [x, floor + half],
        size: u => 1.12 * radius * ease.outCubic(Math.min(1, u * 8)) * fall(0.84, ease.out)(u),
        color: layers === 2 ? 'accent' : 'gold', color2: 'secondary', color3: layers === 2 ? 'gold' : 'accent', glow: 0,
        p: { layers, sweep: u => 4.8*u - 2.1 + start * 5, tilt: 0.4 },
      });
    }
    for (const [x, layers, floor] of stacks) {
      const y = floor + radius * layers * 0.215;
      const start = (5 - layers) * 0.023;
      const drop = height - 0.38*y;
      const gravity = 2 * drop / (flight * flight);
      const n = count * fx.intensity / 3;
      fx.sprites({
        name: 'rain', sprite: 'spark', at: start, count: n, emit: shower, life: flight,
        from: { shape: 'line', from: [x - radius * 0.78, y + drop], to: [x + radius * 0.78, y + drop] }, gravity,
        size: [glitter * 0.62, glitter], aspect: [1.2, 1.95], velocityStretch: { amount: 0.19, max: fx.look.solid > 0 ? 1.55 : 2.35 },
        sizeOver: fade(0.13, 0.075), color: ['accent', 'primary', 'gold', 'core'], glow: 0.65,
      });
      fx.sprites({
        name: 'stars', sprite: 'flare', at: start, count: n * 0.65, emit: shower, life: flight,
        from: { shape: 'line', from: [x - radius * 0.8, y + drop], to: [x + radius * 0.8, y + drop] }, gravity,
        size: [1.35 * glitter, 2.25 * glitter], rot: [-0.35, 0.35],
        sizeOver: u => fade(0.18, 0.08)(u) * (0.73 + 0.27 * Math.cos(13*u)),
        color: ['gold', 'core', 'accent'], glow: 0.82,
      });
      fx.sprites({
        name: 'skips', sprite: 'spark', at: start + flight, count: 0.8*n, emit: shower, life: [0.16, 0.29],
        from: { shape: 'line', from: [x - radius * 0.67, y], to: [x + radius * 0.67, y] }, dir: Math.PI/2, spread: 2.3,
        speed: [kick * 0.56, kick], gravity: 4.7*kick, size: [0.038, 0.072], aspect: [1.1, 2.1],
        sizeOver: fall(0.21), color: ['core', 'gold', 'primary'], glow: 0.6,
      });
      fx.sprites({
        name: 'glints', sprite: 'flare', at: start + flight - 0.035, count: 6*fx.intensity, emit: shower, life: 0.21,
        from: { shape: 'line', from: [x - radius * 0.75, y], to: [x + radius * 0.75, y] }, rot: [-0.4, 0.4],
        size: [0.13*volume, 0.25*volume], sizeOver: fade(0.18, 0.32), color: ['core', 'gold'], glow: 0.9,
      });
    }
    fx.sound('coin', { at: flight });
    fx.sound('coin', { at: flight + 0.34, pitch: 1.24 });
  },
});
