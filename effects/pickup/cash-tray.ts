import { defineEffect, ease } from '../../core/index.ts';
import { cashReceiver, strappedNotes } from '../../shapes/cash-tray.ts';

const unit = (v: number) => Math.min(1, Math.max(0, v));

export default defineEffect({
  id: 'pickup.cash-tray', title: 'Banded bills stacking into a tray', category: 'pickup',
  use: 'Play at the centre of a payout tray when the cashier counts out a cash reward in bundles.',
  find: {
    en: ['banded bills stacking into tray', 'cash bundles sliding into a teller tray', 'stack of banknotes', 'strapped money payout', 'cash drawer filling up', 'bundles of bills'],
    zh: ['成捆钞票叠入托盘', '捆扎纸币', '现金堆叠', '收银盘装钱', '发放现金奖励'],
  },
  events: ['pickup.coin', 'score.gain'], kind: 'growth', objects: ['tray'],
  timing: 'once', duration: 2.5, center: [0, 0.84], extent: 2.38, extentMax: 3.12,
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of bundles paid out in sequence.' },
    width: { default: 1.5, min: 1.19, max: 1.68, about: 'Half width of the paper artwork in units.' },
    thickness: { default: 0.265, min: 0.18, max: 0.34, about: 'Height of each pack of notes in the stack.' },
    band: { default: 0.139, min: 0.078, max: 0.195, about: 'Width of the currency strap relative to the note.' },
    travel: { default: 1.21, min: 0.67, max: 1.6, about: 'Vertical clearance of a pack as it slides into alignment.' },
    tempo: { default: 1.05, min: 0.72, max: 1.32, about: 'Seconds from the first bundle to the last.' },
    notch: { default: 0.36, min: 0.21, max: 0.64, about: 'Width of the thumb cutout in the front rail.' },
    offset: { default: 0.41, min: 0.12, max: 0.72, about: 'Sideways reach of alternating feed strokes in units.' },
  },
  variants: {
    pettyCash: { about: 'Two slim packets arrive in quick succession for a small payout.', speed: 1.36, scale: 0.8, params: { count: 2, width: 1.28, thickness: 0.2, travel: 0.72, tempo: 0.74 } },
    vault: { about: 'Five thick emerald bundles in gold bands fill a deep blue tray.', colors: ['#70d899', '#17335b', '#ffba38', '#fff5c8'], params: { count: 5, thickness: 0.33, band: 0.18, tempo: 1.31, offset: 0.22 } },
    express: { about: 'A fast alternating feed flings narrow violet packets through a wide opening.', colors: ['#b691ff', '#382078', '#ff698e', '#fff1f4'], params: { width: 1.2, offset: 0.72, band: 0.086, notch: 0.61, tempo: 0.75 }, speed: 1.21 },
  },
  build(fx) {
    const { count, width, thickness, band, travel, tempo, notch, offset } = fx.p as Record<
      'count' | 'width' | 'thickness' | 'band' | 'travel' | 'tempo' | 'notch' | 'offset', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const duration = fx.duration;
    const close = (t: number) => k * ease.smooth(unit((duration - 0.095 - t) / 0.39));
    const open = (u: number) => close(duration*u) * ease.outCubic(unit(duration*u / 0.23));
    const tray = {
      name: 'tray', dur: duration, glow: 0, color: 'secondary', color2: 'primary', color3: 'core',
      facing: 'upright' as const,
      size: [(u: number) => (width+0.59) * open(u), open] as const,
    } as const;
    // Give the teller tray a deep recessed 3D cavity between shaded back wall and scooped front rail; 2D ignores z.
    for (const [zf, shade] of [[-0.24, 0.65], [-0.16, 0.82], [-0.08, 1]] as const) {
      fx.shape(cashReceiver, { ...tray, pos: (u) => [0, 0, zf * open(u)], p: { front: 0, notch, shade } });
    }
    const hand = fx.rand.sign();
    const motion = fx.reduced ? 0.11 : 1;
    const flight = 0.39;
    const height = 0.8;
    for (let i = 0; i < n; ++i) {
      const at = 0.075 + tempo * i / (n-1);
      const dur = duration - at;
      const hit = at + flight;
      const sign = i % 2 === 0 ? hand : -hand;
      const dock = fx.rand.range(-0.042, 0.042);
      const tilt = sign * fx.rand.range(0.13, 0.26) * motion;
      const level = -0.37 + 0.44*height + (i+1)*thickness;
      const zSeat = -0.03 + i * 0.032;
      const advance = (u: number) => unit(u * dur / flight);
      const press = (u: number) => {
        const t = unit((u*dur-flight) / 0.174);
        return Math.sin(t*Math.PI) * (1-t) * motion;
      };
      const size = (u: number) => close(at+u*dur) * ease.outCubic(unit(advance(u)*2.3));
      // Every feed ends at the same contact time for the strap, sheet edges and sound.
      const packetAt = (zBias: number) => ({
        at, dur, glow: 0, facing: 'upright' as const,
        size: [(u: number) => width * size(u), (u: number) => height * size(u) * (1 - 0.14*press(u))] as const,
        pos: (u: number) => {
          const a = advance(u);
          const slide = sign*offset * (motion*(1-ease.smooth(a)) - 0.1*press(u));
          const lift = travel * motion * (1-a*a) + 0.117*press(u);
          const zSlide = sign * 0.42 * motion * (1 - ease.smooth(a));
          const s = close(at+u*dur);
          return [(dock+slide)*s, (level+lift)*s, (zSeat + zBias + zSlide)*s] as const;
        },
        rot: (u: number) => tilt * (1-ease.smooth(advance(u)) - 0.22*press(u)),
      });
      const p = {
        depth: thickness/height, band, offset: fx.rand.range(0.094,0.163),
        sweep: (u: number) => -1.3 + 2.7 * unit((u*dur - flight + 0.08)/0.33),
        skew: (u: number) => 0.133 + 0.28*tilt*(1-advance(u)),
      };
      fx.shape(strappedNotes, { ...packetAt(0), name: 'bills', color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, wrap: 0 } });
      fx.shape(strappedNotes, { ...packetAt(0.025), name: 'bands', color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, wrap: 1 } });
      fx.sound('hit', { at: hit, pitch: 1.32 + i*0.07, volume: 0.19 });
      if (i === n-1) fx.sound('coin', { at: hit + 0.055, volume: 0.48 });
    }
    for (const [zf, shade] of [[0.155, 0.78], [0.22, 1]] as const) {
      fx.shape(cashReceiver, { ...tray, pos: (u) => [0, 0, zf * open(u)], p: { front: 1, notch, shade } });
    }
  },
});
