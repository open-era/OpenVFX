import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { cashDrawer, tillGleam, tillMoney } from '../../shapes/cash-tray-gleam.ts';

export default defineEffect({
  id: 'reward.cash-tray-gleam',
  title: 'Cash tray gleam',
  category: 'reward',
  use: 'Centre on a checkout reward when the register drawer springs open and the sorted coins catch the light.',
  find: {
    en: ['open cash tray coins gleaming', 'cash register drawer opening', 'till full of shiny coins', 'cashier sale', 'change drawer sparkle', 'shop payout'],
    zh: ['收银机钱箱弹开', '收银台硬币闪光', '零钱盘', '金币闪耀', '商店结账'],
  },
  events: ['pickup.coin', 'score.gain'],
  timing: 'once', duration: 1.8, extent: 2.2, extentMax: 2.75,
  kind: 'sweep', objects: ['register', 'coins'],
  params: {
    width: { default: 2.25, min: 1.65, max: 2.75, about: 'Half-width of the case and tray in units, before perspective.' },
    bins: { default: 4, min: 3, max: 5, about: 'How many compartments hold denominations of change.' },
    depth: { default: 0.83, min: 0.68, max: 0.94, about: 'How far the tray slides out of the register.' },
    opening: { default: 0.38, min: 0.21, max: 0.58, about: 'Seconds for the drawer to reach its stop.' },
    radius: { default: 0.96, min: 0.72, max: 1.08, about: 'Coin diameter relative to the width of each compartment.' },
    stack: { default: 0.43, min: 0.12, max: 0.72, about: 'Height of the layered coin edges beneath each stamped face.' },
    gleam: { default: 0.37, min: 0.22, max: 0.46, about: 'Reach of each four-point reflection on the coin rims.' },
    sweep: { default: 0.52, min: 0.28, max: 0.64, about: 'Seconds between the first and last compartment catching the light.' },
  },
  variants: {
    pettyCash: { about: 'A small, quick three-bin till with just a few thin piles for everyday sales.', scale: 0.78, speed: 1.26, params: { bins: 3, stack: 0.15, depth: 0.7, gleam: 0.22 } },
    silver: { about: 'A long blue register with five wells of pale silver change for a token exchange.', colors: ['#94c7ec', '#283663', '#69fff2', '#efffff'], params: { bins: 5, width: 2.65, sweep: 0.62 } },
    windfall: { about: 'A deep red till snaps out with high stacks of gold and broad glints for a record sale.', parts: { register: { colors: ['#da4b39', '#591334', '#ffc46e'] } }, params: { stack: 0.72, opening: 0.23, gleam: 0.42, depth: 0.93 } },
  },
  build(fx) {
    const { width, bins, depth, opening, radius, stack, gleam, sweep } = fx.p as Record<
      'width' | 'bins' | 'depth' | 'opening' | 'radius' | 'stack' | 'gleam' | 'sweep', number>;
    const n = Math.round(bins);
    const span = width * Math.sqrt(fx.intensity);
    const t = (u: number) => u * fx.duration;
    const envelope = keys([0, 0], [0.055, 0.9], [0.095, 1], [0.8, 1], [0.87, 0.93], [0.97, 0]);
    const size = (u: number) => span * envelope(u);
    const travel = (u: number) => {
      const open = clamp01((t(u) - 0.09) / opening);
      const close = clamp01((t(u) - 1.4) / 0.29);
      return depth * (0.035 + 0.965 * (ease.outCubic(open) + 0.055 * Math.sin(Math.PI * open ** 2)) * (1 - close * close));
    };
    fx.shape(cashDrawer, {
      name: 'register', dur: fx.duration, size,
      pos: u => [0, 0, -0.03 * size(u)], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { travel, bins: n },
    });
    // Coins move with the drawer. The top of each stack disappears under the keypad as the drawer shuts.
    const r = Math.min(0.79 / n, depth * 0.295) * radius;
    for (let row = 1; row >= 0; row--) {
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * 1.52 + fx.rand.range(-0.011, 0.011);
        const y = depth * (row ? 0.72 : 0.275) + fx.rand.range(-0.018, 0.018);
        const h = stack * fx.rand.range(0.55, 1);
        const z = row ? 0.005 : 0.025;
        const peak = opening + 0.095 + sweep * i / (n - 1) + (row ? -0.065 : 0.035);
        const mid = (u: number) => 0.21 - travel(u) + y;
        const visible = (u: number) => clamp01((travel(u) - y + r * 0.8) / (r * 0.55));
        fx.shape(tillMoney, {
          name: 'coins', dur: fx.duration, size: u => size(u) * r * visible(u),
          pos: u => [size(u) * x * (1 - 0.14 * mid(u)), size(u) * mid(u), size(u) * z],
          facing: 'upright',
          color: 'gold', color2: 'core', color3: 'accent',
          p: { height: h, edge: u => (travel(u) - y) / r, shine: u => clamp01(1 - Math.abs(t(u) - peak) / 0.18) },
        });
      }
    }
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * 1.52 - r * 0.37;
      const y = depth * (i % 2 ? 0.72 : 0.275) + r * 0.43;
      const z = i % 2 ? 0.035 : 0.055;
      const peak = opening + 0.09 + sweep * i / (n - 1);
      const turn = fx.rand.range(-0.3, 0.15);
      fx.shape(tillGleam, {
        name: 'gleams', dur: fx.duration, color: 'core', color2: 'accent', color3: fx.recoloured('gleams') ? 'primary' : 'gold', glow: 0.83,
        pos: u => [size(u) * x * (1 - 0.14 * (0.21 - travel(u) + y)), size(u) * (0.21 - travel(u) + y), size(u) * z],
        facing: 'camera',
        size: u => size(u) * gleam * Math.min(1, 4 / n) * clamp01(1 - Math.abs(t(u) - peak) / 0.195) ** 1.35,
        rot: u => turn + (t(u) - peak) * 2.1,
      });
    }
    fx.sound('pop', { at: 0.09, volume: 0.34 });
    fx.sound('coin', { at: opening + 0.09, volume: 0.57 });
    fx.sound('sparkle', { at: opening + 0.09 + sweep * 0.55, volume: 0.35 });
  },
});
