import { defineEffect, ease, fall } from '../../core/index.ts';
import { savingsGlass, mintedCoin } from '../../shapes/coin-jar.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'pickup.coin-jar', title: 'Coins stacking in a jar', category: 'pickup',
  use: 'Play at the centre of a savings jar when a reward is deposited, or hide the glass to fill an existing vessel.',
  find: {
    en: ['coins stacking inside vessel', 'coins stacking in a jar', 'tip jar filling up', 'deposit gold coins', 'savings jar', 'stack of money', 'coin bank reward'],
    zh: ['金币在容器内堆叠', '金币落入储钱罐', '玻璃罐装钱', '硬币堆叠', '小费罐', '存钱奖励'],
  },
  events: ['pickup.coin', 'score.gain'], timing: 'once', duration: 2.8,
  center: [0, 0.61], extent: 2.34, extentMax: 2.85, kind: 'debris', objects: ['jar'],
  params: {
    count: { default: 6, min: 3, max: 7, about: 'Number of minted coins deposited in the jar.' },
    interval: { default: 0.255, min: 0.17, max: 0.29, about: 'Seconds between the starts of two deposits.' },
    radius: { default: 0.78, min: 0.59, max: 0.88, about: 'Half width of a coin in units, before the rim inset.' },
    thickness: { default: 0.268, min: 0.19, max: 0.292, about: 'Height added to the stack by each coin in units.' },
    mouth: { default: 1.5, min: 1.34, max: 1.87, about: 'Horizontal scale of the glass and its opening in units.' },
    wall: { default: 0.075, min: 0.045, max: 0.11, about: 'Thickness of the rolled lip and sides in glass coordinates.' },
    loft: { default: 1.04, min: 0.54, max: 1.43, about: 'Clearance of the incoming coin above the opening.' },
    glints: { default: 4, min: 2, max: 9, about: 'Flecks of light released when each coin meets the stack.' },
  },
  variants: {
    spareChange: { about: 'Three chunky coins drop into a narrow jar for a small tip.', params: { count: 3, radius: 0.83, mouth: 1.34, thickness: 0.29, glints: 2 }, speed: 1.32 },
    silver: { about: 'A quick run of thin silver coins lands in a wide blue glass bowl.', colors: ['#cdeaff', '#294a89', '#6fbfef', '#ffffff'], params: { thickness: 0.19, interval: 0.18, mouth: 1.85, wall: 0.105 } },
    fullBank: { about: 'A tall stack of seven large coins fills the jar with a shower of glints.', params: { count: 7, radius: 0.88, thickness: 0.29, glints: 9, loft: 1.36 }, parts: { jar: { hue: 97 } } },
    withdrawal: { about: 'The stack grows in, then its coins lift out one by one until the pile shrinks away.', reverse: true, speed: 0.96, params: { count: 5, interval: 0.29, thickness: 0.29, glints: 2 } },
    shellTower: {
      about: 'A small exposed tower of seven cream shell discs stacks up with the glass jar hidden.',
      scale: 0.65,
      colors: ['#f4e4c8', '#9c6a45', '#e3c499', '#fff8ea'],
      params: { count: 7, radius: 0.59, thickness: 0.292, loft: 1.2, glints: 2, interval: 0.19 },
      parts: { jar: { off: true } },
    },
  },
  build(fx) {
    const { count, interval, radius, thickness, mouth, wall, loft, glints } = fx.p as Record<
      'count' | 'interval' | 'radius' | 'thickness' | 'mouth' | 'wall' | 'loft' | 'glints', number>;
    const calm = fx.reduced;
    const n = Math.round(count);
    const duration = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const close = (t: number) => ease.smooth(unit((duration - 0.1 - t) / 0.41));
    const jarSize = (u: number) => ease.outCubic(unit(u * duration / 0.24)) * close(u * duration);
    const glass = {
      name: 'jar', dur: duration, size: [(u: number) => mouth * jarSize(u), (u: number) => 1.5 * jarSize(u)] as const,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    } as const;
    fx.shape(savingsGlass, { ...glass, p: { wall, front: 0 } });
    for (let i = 0; i < n; ++i) {
      const at = 0.08 + i * interval;
      const dur = duration - at;
      const y = -1.094 + (i + 0.5) * thickness;
      const x = 0.061 * Math.sin(fx.rand.angle());
      const bank = Math.sin(fx.rand.angle()) * 0.38;
      const phase = fx.rand.angle();
      const flight = 0.46 - 0.015 * i;
      const hit = at + flight;
      const approach = (u: number) => unit(u * dur / flight);
      const settle = (u: number) => unit((u * dur - flight) / 0.165);
      const rock = (u: number) => Math.sin(Math.PI * settle(u)) * (1 - settle(u));
      const coinSize = (u: number) => radius * ease.outCubic(unit(approach(u) * 2.6)) * close(at + u * dur);
      // Keep each chime locked to a specific shelf in the stack, even under a crosswind.
      fx.shape(mintedCoin, {
        name: 'coins', at, dur, size: coinSize, glow: 0.04,
        color: 'gold', color2: 'core', color3: 'secondary',
        pos: u => {
          const a = approach(u);
          const s = close(at + u * dur);
          const arc = calm ? 0.1 * (1 - a) : (1.135 + loft - y) * (1 - a * a) + 0.142 * rock(u);
          return [s * (x + (calm ? 0 : bank * (1 - ease.out(a)))), s * (y + arc)];
        },
        rot: u => calm ? 0 : bank * (1 - approach(u) - 0.36 * rock(u)),
        p: {
          bevel: u => thickness / (2 * radius) * (calm ? 1 : 0.5 + 0.5 * ease.smooth(approach(u))),
          depth: u => 0.202 + (calm ? 0 : 0.64 * (1 - ease.smooth(unit((approach(u) - 0.25) / 0.59)))),
          gleam: u => 0.14 * Math.sin(phase) + (calm ? 0 : 0.82 * Math.sin(approach(u) * Math.PI)),
        },
      });
      fx.sprites({
        name: 'glints', at: hit, count: Math.ceil(glints * fx.intensity), sprite: 'flare',
        from: { shape: 'line', from: [x - 0.8 * radius, y], to: [x + 0.8 * radius, y] },
        life: [0.21, 0.32], dir: Math.PI / 2, spread: 2.82, speed: calm ? [0.3, 0.6] : [1.3, 2.8],
        gravity: 6.8, drag: 2.5, size: [0.062 * k, 0.134 * k], sizeOver: fall(0.23),
        color: ['core', 'accent', 'gold'], glow: 0.58,
      });
      fx.sound('coin', { at: hit, pitch: 0.8 + 0.083 * i, volume: 0.33 });
      if (i === n - 1) fx.sound('sparkle', { at: hit + 0.075, volume: 0.45 });
    }
    fx.shape(savingsGlass, { ...glass, color: 'accent', color2: 'accent', color3: 'core', p: { wall, front: 1 } });
  },
});
