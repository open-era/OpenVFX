import { defineEffect, ease, TAU, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { mintedStackCoin } from '../../shapes/minted-stack-coin.ts';

type Param = 'count' | 'radius' | 'thickness' | 'lean' | 'cycles' | 'damping' | 'stamp' | 'glints';
const unit = (t: number) => Math.max(0, Math.min(1, t));

function pile(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { count, radius, thickness, lean, cycles, damping, stamp, glints } = fx.p as Record<Param, number>;
    const n = Math.round(count);
    const R = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.45, 0.45);
    const sense = fx.rand.sign();
    const up = Math.sqrt(0.75);
    const grow = (u: number) => ease.outCubic(unit(u / 0.13)) * ease.smooth(unit((0.96 - u) / 0.17));
    // Feet on the table, in coin radii (x, z toward viewer). Draw back to front.
    const groups = [
      ['tower', 0, -1.13, n, 0],
      ['leftStack', -1.53, 0.24, Math.round(n * 0.6), 0.8],
      ['rightStack', 1.5, 0.37, Math.round(n * 0.43), -1.1],
      ['looseCoin', -0.08, 1.79, 1, 1.9],
    ] as const;
    for (const [, x, z] of groups) {
      const shadow = fx.recoloured('shadow', true) ? 'primary' : 'dark';
      fx.shape(disc, { name: 'shadow', space: 'ground', dur: fx.duration,
        pos: u => [R * grow(u) * (x + 0.07), -R * grow(u) * z * 0.5],
        size: [u => 1.24 * R * grow(u), u => 0.66 * R * grow(u)],
        color: shadow, color2: shadow, alpha: 0.68, glow: 0, p: { radius: 0.93, hole: -0.2, bloom: 0 } });
    }
    for (const [name, x, z, coins, lag] of groups) {
      const custom = fx.recoloured(name);
      const bias = fx.rand.range(-0.065, 0.065);
      // Precess about the lowest rim contact, with the upper coins slipping
      // farther than the foot. Project the axle onto a view 30 degrees up.
      const turn = (u: number) => phase + lag + TAU * (calm ? 0.68 : cycles) * u;
      const amplitude = (u: number) => lean * (calm ? 0.16 : 1) * (1 - u) ** damping;
      const ax = (u: number) => sense * amplitude(u) * Math.sin(turn(u));
      const az = (u: number) => 0.56 * amplitude(u) * Math.cos(turn(u));
      const ay = (u: number) => Math.sqrt(1 - ax(u) ** 2 - az(u) ** 2);
      const vertical = (u: number) => up * ay(u) - 0.5 * az(u);
      const facing = (u: number) => 0.5 * ay(u) + up * az(u);
      const tilt = (u: number) => -Math.atan2(ax(u), vertical(u));
      const lift = (u: number) => up * Math.hypot(ax(u), az(u));
      for (let i = 0; i < coins; i += 2) {
        const pair = i + 1 < coins ? 1 : 0;
        const level = (i + 0.5 + 0.5 * pair) * thickness;
        const slip = fx.rand.range(-0.075, 0.075) + i * bias * 0.4;
        const die = fx.rand.range(-0.47, 0.47);
        fx.shape(mintedStackCoin, { name, dur: fx.duration,
          pos: u => [R * grow(u) * (x + slip + level * ax(u)),
            R * grow(u) * (level * vertical(u) - z * 0.5 + lift(u))],
          size: [u => R * 1.08 * grow(u), u => R * (0.95 + 0.22 * pair) * grow(u)], rot: tilt,
          color: 'gold', color2: 'secondary', color3: custom ? 'accent' : 'core', glow: 0,
          p: { pair, facing, half: thickness * 0.5, die, glint: u => 1.35 * ax(u) + slip,
            relief: stamp, custom: custom ? 1 : 0 } });
      }
    }
    // Free glints, unlike the minted faces, can drift in the game's wind.
    fx.field({ name: 'glints', sprite: 'flare', at: 0.18, emit: 0.94, count: glints * fx.intensity,
      from3d: { shape: 'box', at: [0, R * (0.72 + 0.66 * thickness * n), 0], w: 4.9 * R, h: 2.3 * R, d: 3.4 * R },
      life: [0.29, 0.52], speed: [0.07 * R, 0.32 * R], size: [0.2 * R, 0.43 * R],
      sizeOver: u => Math.sin(Math.PI * u) ** 2, color: ['gold', 'core', 'gold'], glow: 0.65 });
    fx.sound('coin', { at: 0.09, volume: 0.55, pitch: 0.93 });
    fx.sound('coin', { at: 0.09 + 0.54 / cycles, volume: 0.32, pitch: 1.2 });
  };
}

export default defineEffect({
  id: 'reward.wobbling-coin-pile', category: 'reward', title: 'Wobbling gold coin pile',
  use: 'Place at the foot of a treasure payout to show stacks of gold teetering and settling together.',
  find: { en: ['wobbling gold coin pile', 'shaky stacks of coins', 'teetering treasure heap', 'jiggling cash reward'],
    zh: ['摇摇晃晃的金币堆', '金币堆晃动', '摇摆的钱币塔', '宝藏奖励'] },
  events: ['pickup.item', 'spawn'], timing: 'once', duration: 2.2,
  kind: 'orbit', objects: ['tower', 'leftStack', 'rightStack', 'looseCoin'],
  extent: 1.82, extentMax: 3.15, center: [0, 0.4],
  params: {
    count: { default: 7, min: 4, max: 9, about: 'Coins in the tallest stack, with proportionally shorter side stacks.' },
    radius: { default: 0.57, min: 0.38, max: 0.72, about: 'Radius of each coin in world units.' },
    thickness: { default: 0.32, min: 0.23, max: 0.41, about: 'Milled edge height in coin radii.' },
    lean: { default: 0.36, min: 0.12, max: 0.51, about: 'Initial sideways excursion per unit of stack height.' },
    cycles: { default: 3.4, min: 1.5, max: 4.7, about: 'Wobbles before the coins settle.' },
    damping: { default: 1.46, min: 0.65, max: 3.1, about: 'How quickly the rocking dies away.' },
    stamp: { default: 0.53, min: 0.31, max: 0.7, about: 'Width of the raised diamond on each exposed face.' },
    glints: { default: 13, min: 4, max: 26, about: 'Number of little reflections twinkling above the money.' },
  },
  variants: {
    jackpot: { about: 'Tall piles rock wildly under a shower of glints for a big payout.', params: { count: 9, lean: 0.49, damping: 0.78, glints: 26, thickness: 0.38 } },
    pocketChange: { about: 'A few small copper coins give a quick shake for a minor reward.', colors: ['#ec8944', '#762d20', '#ffe3a5'], speed: 1.27, params: { count: 4, radius: 0.43, glints: 5 } },
    silver: { about: 'A slowly swaying silver hoard for a second-place prize.', colors: ['#bad4ea', '#425379', '#f9ffff'], speed: 0.85, params: { cycles: 1.8, thickness: 0.26, stamp: 0.66 } },
    glowingCopper: { about: 'A full pile of hot copper coins glowing molten orange with bright warm highlights and a dense shower of sparkles.', colors: ['#ff9438', '#a34618', '#fff0bd'], glow: 2, edge: 0.95, saturation: 1.22, brightness: 1.1, params: { count: 8, radius: 0.62, thickness: 0.34, glints: 26 }, parts: { glints: { glow: 2.4, size: 1.6, density: 1.5, colors: ['#ffd27a', '#fff0c0', '#ffab45'] } } },
  },
  build: pile(false), reduced: pile(true),
});
