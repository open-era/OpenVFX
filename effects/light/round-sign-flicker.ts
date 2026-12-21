import { defineEffect, keys, TAU } from '../../core/index.ts';
import { signCase, signMarquee, signTube } from '../../shapes/round-sign-flicker.ts';

export default defineEffect({
  id: 'light.round-sign-flicker',
  title: 'Flickering check and cross sign',
  category: 'light',
  use: 'Place at a checkpoint or over an access panel while its round sign flickers between allowed and denied.',
  find: {
    en: ['round sign flickering two symbols', 'circular sign alternating check and cross', 'blinking access sign', 'neon yes no indicator'],
    zh: ['两个符号交替闪烁的圆形招牌', '对勾叉号切换', '通行指示灯', '闪烁霓虹圆牌'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 2, release: 0.4,
  extent: 1.6, extentMax: 2.25,
  kind: 'glyph', objects: ['housing'],
  params: {
    radius: { default: 1.5, min: 0.85, max: 2.2, about: 'Half-size of the sign enclosure in scene units.' },
    rim: { default: 0.155, min: 0.11, max: 0.21, about: 'Depth of the bulb rail as a fraction of the sign radius.' },
    lamps: { default: 18, min: 8, max: 28, about: 'Number of bulbs around the outer rail.' },
    symbol: { default: 0.73, min: 0.52, max: 0.81, about: 'Size of the symbols relative to the case.' },
    weight: { default: 0.145, min: 0.09, max: 0.19, about: 'Thickness of the luminous tubing.' },
    balance: { default: 0.5, min: 0.34, max: 0.66, about: 'Share of the loop spent on the check mark.' },
    flicker: { default: 0.66, min: 0.15, max: 0.96, about: 'Depth of the voltage dip just after each switch.' },
  },
  variants: {
    arcade: { about: 'A broad pink and gold marquee for an arcade entrance.', colors: ['#ff4786', '#5636ae', '#ffca38'], params: { lamps: 26, rim: 0.21, weight: 0.18 } },
    service: { about: 'A slow amber service warning that holds the cross longer.', colors: ['#ffe082', '#924627', '#ff702e'], speed: 0.72, params: { balance: 0.34, lamps: 10, flicker: 0.94 } },
    compact: { about: 'A small, thin-rimmed indicator for a door control.', scale: 0.66, params: { rim: 0.11, symbol: 0.8, weight: 0.105, lamps: 12 } },
  },
  build(fx) {
    const { radius, rim, lamps, symbol, weight, balance, flicker } = fx.p as Record<
      'radius' | 'rim' | 'lamps' | 'symbol' | 'weight' | 'balance' | 'flicker', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const start = TAU * fx.rand.next();
    const dip = 0.062 + 0.035 * fx.rand.next();
    const close = { size: keys([0, 1], [0.22, 0.9], [0.69, 0.12], [0.82, 0]) };
    // Both changes happen inside the loop, so the seam falls in a steady lit hold.
    const clock = (u: number) => (u + 0.17) % 1;
    const power = (u: number) => {
      const t = clock(u);
      const age = t < balance ? t : t - balance;
      if (calm) return 1;
      const sag = Math.max(0, 1 - Math.abs(age - dip) / 0.047);
      return 1 - flicker * sag * sag;
    };
    fx.shape(signCase, {
      name: 'housing', size, close, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { rim, power },
    });
    fx.shape(signMarquee, {
      name: 'bulbs', size, close, color: 'accent', color2: 'primary', color3: 'core', glow: 0.36,
      p: { rim, lamps: Math.round(lamps), phase: u => start + (calm ? 0 : TAU * u * 2), power },
    });
    // The farthest bend of the check is 0.812 from center before the tube is added.
    const tubeSize = size * symbol * (0.94 - rim) / (0.86 * (0.812 + weight));
    for (const cross of [false, true]) {
      const name = cross ? 'cross' : 'check';
      fx.shape(signTube, {
        name, size: tubeSize, close, color: cross ? 'accent' : 'primary', color2: 'core', color3: 'secondary', glow: 0.28,
        alpha: u => {
          const t = clock(u);
          const age = cross ? t - balance : t;
          const left = cross ? 1 - t : balance - t;
          return Math.max(0, Math.min(1, Math.min(age, left) / (calm ? 0.085 : 0.026)));
        },
        p: { cross: Number(cross), weight, power },
      });
    }
    fx.sound('hit', { volume: 0.12, pitch: 1.5 });
  },
});
