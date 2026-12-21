import { defineEffect, ease } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { prizeCase, prizeLights, prizeSeven } from '../../shapes/jackpot-marquee.ts';

const duration = 3.2;
const unit = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'light.jackpot-marquee', title: 'Jackpot marquee lights speeding up', category: 'light',
  use: 'Centre on a prize display as the winning reels settle and the chase lights race up to the payout.',
  find: {
    en: ['jackpot marquee lights speeding up', 'accelerating chase bulbs', 'slot machine win lights', 'triple seven payout', 'casino sign light chase'],
    zh: ['大奖跑马灯加速', '老虎机中奖灯光', '三个七头奖', '加速追逐灯', '中奖灯牌'],
  },
  events: ['combo', 'ui.confirm'], kind: 'lamprow', objects: ['cabinet', 'sevens'],
  timing: 'once', duration, extent: 2.65, extentMax: 3.65,
  params: {
    span: { default: 2.5, min: 1.65, max: 3.2, about: 'Half width of the sign including the glow.' },
    height: { default: 0.46, min: 0.36, max: 0.6, about: 'Height of the bulb track relative to the sign width.' },
    count: { default: 10, min: 7, max: 14, about: 'Bulb intervals along each long edge; the sides match their spacing.' },
    bulb: { default: 0.38, min: 0.28, max: 0.46, about: 'Lamp radius as a share of socket spacing.' },
    laps: { default: 2.65, min: 1.6, max: 3.3, about: 'Half perimeter sweeps before the entire sign lights up.' },
    ramp: { default: 2.45, min: 1.7, max: 3.4, about: 'How late in the chase the bulbs pick up speed.' },
    tail: { default: 0.38, min: 0.21, max: 0.58, about: 'Length of the cooling wake behind each bright bulb.' },
    prize: { default: 0.28, min: 0.19, max: 0.31, about: 'Size of each lucky seven in the reel window.' },
    flare: { default: 0.21, min: 0.12, max: 0.32, about: 'Reach of the four corner glints at payout.' },
  },
  variants: {
    highRoller: { about: 'Large amber bulbs sprint round a ruby cabinet for a top prize.',
      colors: ['#ffb023', '#861138', '#ffdf52', '#fff7cd'], params: { count: 8, height: 0.54, bulb: 0.45, flare: 0.3, ramp: 3.1 } },
    ticket: { about: 'A slim violet ticket with a close row of tiny ice lights for a smaller win.',
      colors: ['#48fafa', '#53149d', '#f569fc'], params: { span: 2, height: 0.36, count: 13, prize: 0.21, tail: 0.52 }, speed: 1.2 },
    border: { about: 'A bare string of chasing lights wraps a game’s own payout display.',
      parts: { cabinet: { off: true }, sevens: { off: true } }, params: { count: 9, bulb: 0.46, tail: 0.55, laps: 2 } },
  },
  build(fx) {
    const { span, height, count, bulb, laps, ramp, tail, prize, flare } = fx.p as
      Record<'span' | 'height' | 'count' | 'bulb' | 'laps' | 'ramp' | 'tail' | 'prize' | 'flare', number>;
    const calm = fx.reduced;
    const start = fx.rand.range(0, 1);
    const across = Math.round(count);
    const down = Math.round(across * height / 0.82);
    const pitch = Math.min(1.64 / across, 2 * height / down);
    const radius = bulb * pitch;
    const rim = radius + 0.034;
    const scale = span * Math.sqrt(fx.intensity);
    const win = (u: number) => ease.smooth(unit((u - 0.74) / 0.075));
    const envelope = (u: number) => ease.outCubic(unit(u / 0.095)) * ease.smooth(unit((0.985 - u) / 0.13));
    const size = (u: number) => scale * envelope(u);
    const shine = (u: number) => calm ? 1.6 : 3.4 * unit((u - 0.6) / 0.27) - 1.7;
    // The slope of this phase, not the opacity of a repeating loop, sets the chase speed.
    const phase = (u: number) => {
      const t = unit(u / 0.82);
      return start + laps * (0.18 * t + 0.82 * t ** ramp);
    };
    // 3D-first: the marquee stands upright in space as layered plates — the cabinet face at the
    // back, the three reel sevens proud over the reel window, the lamp track over that and the
    // payout glints floating furthest off the corners. Flat 2D hosts project every plate at z = 0
    // and skip facing, so the 2D sheet keeps the exact drawing, layout, colour and timing.
    const plane = (z: number) => (u: number): [number, number, number] => [0, 0, z * size(u)];
    fx.shape(prizeCase, { name: 'cabinet', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'core',
      pos: plane(0), facing: 'upright',
      p: { height, rim, shine } });
    for (let i = -1; i <= 1; i++) {
      const lock = 0.34 + 0.18 * i;
      const charge = (u: number) => ease.smooth(unit((u - lock) / 0.09));
      const h = Math.min(prize, height - rim - 0.005, (0.79 - rim) / 2.45);
      fx.shape(prizeSeven, { name: 'sevens', dur: duration,
        pos: (u) => [0.47 * i * size(u), 0, 0.07 * size(u)],
        facing: 'upright', size: u => h * size(u) * (calm ? 1 : 0.78 + 0.22 * charge(u)),
        color: 'primary', color2: 'accent', color3: 'secondary', p: { charge, shine: u => shine(u) * 3.4 - i * 1.7 } });
    }
    fx.shape(prizeLights, { name: 'bulbs', dur: duration, size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.48,
      pos: plane(0.10), facing: 'upright',
      p: { height, across, down, radius, phase, tail, win, calm: calm ? u => 0.2 + 0.5 * u : 0 } });
    const twist = fx.rand.range(-0.24, 0.24);
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? 0.82 : -0.82;
      const y = i < 2 ? height : -height;
      const at = 0.745 + 0.013 * i;
      fx.shape(burst, { name: 'glints', dur: duration,
        pos: (u) => [x * size(u), y * size(u), 0.15 * size(u)],
        size: u => size(u) * flare * (calm ? 0.48 : 1) * Math.sin(Math.PI * unit((u - at) / 0.145)),
        rot: u => twist + (calm ? 0 : (u-at) * 2.4), color: 'core', color2: 'accent', glow: 0.85,
        p: { spikes: 4, inner: 0.16, sharp: 2, jitter: 0, radius: 0.94 } });
    }
    // The cadence follows equal intervals of distance along the accelerating run.
    for (let i = 1; i <= 6; i++) {
      let lo = 0, hi = 0.76;
      const target = start + (phase(hi) - start) * i / 6;
      for (let j = 0; j < 12; j++) {
        const mid = (lo + hi) / 2;
        if (phase(mid) < target) lo = mid;
        else hi = mid;
      }
      fx.sound('hit', { at: duration * hi, pitch: 1.05 + i * 0.14, volume: 0.11 + 0.018 * i });
    }
    fx.sound('sweep', { at: duration * 0.7, pitch: 1.35, volume: 0.35 });
    fx.signal('payout', duration * 0.815);
  },
});
