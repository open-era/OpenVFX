import { defineEffect, ease, keys } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'text.column-total', title: 'Glowing line under a column of numbers', category: 'text',
  use: 'Centre on a score recap to add a list such as 125+80+45, or split a single score into illustrative rows above the total.',
  find: {
    en: ['number column total glowing line', 'add up scores', 'vertical addition', 'glowing sum underline', 'score breakdown tally', 'ledger subtotal'],
    zh: ['数字列合计发光横线', '分数累加', '竖式加法', '发光求和线', '得分明细', '结算总分'],
  },
  events: ['score.gain', 'reward.big'], needs: ['text'], timing: 'once', duration: 2.4,
  extent: 2.25, extentMax: 3.45, kind: 'hud', objects: [],
  params: {
    rows: { default: 3, min: 2, max: 5, about: 'Number of example rows when not given a list of addends.' },
    spacing: { default: 0.76, min: 0.62, max: 0.89, about: 'Vertical distance between entries in units.' },
    digits: { default: 0.94, min: 0.68, max: 1.06, about: 'Type size as a share of the row spacing.' },
    emphasis: { default: 1.42, min: 1.1, max: 1.7, about: 'Size of the answer relative to an entry.' },
    span: { default: 1.39, min: 1.05, max: 1.84, about: 'Half length of the glowing sum line.' },
    weight: { default: 0.105, min: 0.065, max: 0.16, about: 'Thickness of the luminous rule in units.' },
    sweep: { default: 0.42, min: 0.21, max: 0.72, about: 'Seconds for the light to travel across the column.' },
    flare: { default: 0.32, min: 0.18, max: 0.48, about: 'Radius of the star at the leading edge of the rule.' },
  },
  variants: {
    quickPair: { about: 'Two tight rows and a fast fine line for a small score popup.', speed: 1.35,
      params: { rows: 2, span: 1.08, spacing: 0.65, sweep: 0.22, weight: 0.07 } },
    jackpot: { about: 'A thick gold streak and an oversized answer for a winning round.',
      colors: ['#ffb938', '#dd5525', '#ffed75', '#fffadd'], params: { emphasis: 1.7, span: 1.76, weight: 0.16, flare: 0.47 } },
    ledger: { about: 'A long mint ledger with a slow, precise stroke for an end of day report.',
      colors: ['#5adfbd', '#5288cf', '#b2fa84', '#ecffec'], params: { rows: 5, spacing: 0.65, digits: 0.82, sweep: 0.68, emphasis: 1.18 } },
  },
  build(fx) {
    const { rows, spacing, digits, emphasis, span, weight, sweep, flare } = fx.p as Record<
      'rows' | 'spacing' | 'digits' | 'emphasis' | 'span' | 'weight' | 'sweep' | 'flare', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const k = 0.75 + 0.25 * Math.sqrt(fx.intensity);
    const label = fx.label.trim().replace(/^\+/, '');
    const entries = /^\d{1,7}(?:\s*\+\s*\d{1,7}){1,4}$/.test(label) ? label.split('+').map(Number) : [];
    if (!entries.length) {
      let left = /^\d{1,7}$/.test(label) ? Number(label) : Math.floor(fx.rand.range(240, 990));
      for (let n = Math.round(rows); n > 1; n--) {
        const value = Math.round(left / n * fx.rand.range(0.52, 1.48));
        entries.push(value);
        left -= value;
      }
      entries.push(left);
    }
    const sum = String(entries.reduce((a, b) => a + b, 0));
    const count = entries.length;
    const pitch = spacing * k;
    const half = span * k;
    const y = -(count - 1) * pitch * 0.5;
    const columns = Math.max(...entries.map(v => String(v).length));
    const textHeight = Math.min(pitch * digits, half * 1.72 / columns);
    const answerHeight = Math.min(pitch * digits * emphasis, half * 2.05 / sum.length);
    const right = Math.min(half * 0.7, 0.32 * columns * textHeight + half * 0.15);
    const start = 0.54;
    const finish = start + sweep;
    const angle = fx.rand.range(-0.23, 0.23);
    const shine = fx.rand.range(0.86, 1.14);
    for (let i = 0; i < count; i++) {
      const at = calm ? 0 : i * 0.38 / (count - 1);
      const text = String(entries[i]!);
      const x = right - 0.28 * text.length * textHeight;
      const rowY = y + (count - i - 0.24) * pitch;
      const level = keys([0, 0], [0.08, 1], [0.8, 1], [0.97, 0]);
      const timing = { at, dur: 2.03 + i * 0.035 - at };
      fx.text({ name: 'entries', ...timing, text, pos: [x, rowY],
        color: i % 2 === 0 ? 'primary' : 'secondary', alpha: flat ? 1 : level,
        size: u => textHeight * (flat ? ease.smooth(level(u)) : 0.8 + 0.2 * level(u)) });
      if (i === count - 1) {
        const arm = Math.min(0.24 * pitch, 0.15 * half);
        for (const axis of [0, 1]) {
          fx.ribbon({ name: 'plus', ...timing, segments: 4, taper: () => 1,
            path: (s, u) => {
              const offset = (2 * s - 1) * arm * level(u);
              return [-half * 0.59 + (axis ? 0 : offset), rowY + (axis ? offset : 0)];
            },
            color: 'accent', width: u => arm * 0.57 * level(u), glow: 0.24 });
        }
      }
      fx.sound('pop', { at, volume: 0.13, pitch: 0.89 + i * 0.09 });
    }

    // The two edges and the travelling star share one pen position, including on stepped frames.
    const dur = 2.23 - start;
    const head = (u: number) => calm ? 1 : ease.smooth(Math.min(1, u * dur / sweep));
    const tail = (u: number) => calm ? 0 : ease.smooth(Math.max(0, (u - 0.8) / 0.2));
    const path = (s: number): [number, number] => [half * (2 * s - 1), y];
    const line = { at: start, dur, path, head, tail, segments: 20, taper: () => 1 };
    const ink = keys([0, 0], [0.08, 1], [0.78, 1], [1, 0]);
    const width = weight * k;
    if (flat) {
      // A solid, tapered corona reads as light without screening the scene through a dither.
      fx.ribbon({ ...line, name: 'halo', color: ['primary', 'secondary', 'primary'], glow: 0,
        width: u => width * 3.1 * ink(u) * shine, taper: s => 0.54 + 0.46 * Math.sin(Math.PI * s) });
    } else {
      fx.shape(glow, { name: 'halo', at: start, dur, color: 'primary', glow: 0.95,
        pos: u => [half * (head(u) + tail(u) - 1), y],
        size: [u => 1.2 * half * (head(u) - tail(u)), u => width * 4.5 * ink(u)],
        alpha: u => shine * ink(u) * 0.65, p: { power: 2 } });
    }
    fx.ribbon({ name: 'rule', ...line, width: u => width * 1.5 * ink(u), color: ['secondary', 'primary', 'accent'], glow: 0.48 });
    fx.ribbon({ name: 'rule', ...line, width: u => width * 0.56 * ink(u), color: 'core', glow: 0.94 });
    const starLife = sweep + 0.26;
    const star = keys([0, 0], [0.15, 0.73], [sweep / starLife, 1], [1, 0]);
    fx.shape(burst, { name: 'glint', at: start, dur: starLife, pos: u => path(head(u * starLife / dur)),
      size: u => flare * k * star(u) * (calm ? 0.56 : 1), rot: angle, color: 'core', color2: 'accent',
      p: { spikes: 4, inner: 0.16, sharp: 2.4, jitter: 0 }, glow: 0.85 });
    const settle = keys([0, 0], [0.13, calm ? 1 : 1.09], [0.22, 1], [0.78, 1], [0.96, 0]);
    const answerY = y - 0.38 * pitch - 0.42 * answerHeight - width;
    const bar = Math.min(0.29 * pitch, 0.17 * half);
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'equals', at: finish, dur: 2.31 - finish, segments: 5, taper: () => 1,
        path: (s, u) => [-half * 0.59 + (2 * s - 1) * bar * settle(u), answerY + side * bar * 0.51 * settle(u)],
        width: u => bar * 0.58 * settle(u), color: 'accent', glow: 0.24 });
    }
    // A calculator display below the printed entries. The centre bar is segment 6.
    const segments = [
      [-0.17, 0.32, 0.17, 0.32], [0.17, 0.32, 0.17, 0], [0.17, 0, 0.17, -0.32],
      [-0.17, -0.32, 0.17, -0.32], [-0.17, 0, -0.17, -0.32], [-0.17, 0.32, -0.17, 0],
      [-0.17, 0, 0.17, 0],
    ] as const;
    const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
    const center = Math.max(0.23 * half, right - 0.25 * sum.length * answerHeight);
    for (let i = 0; i < sum.length; i++) {
      const mask = masks[Number(sum[i]!)]!;
      const offset = (i - (sum.length - 1) / 2) * 0.54;
      for (let j = 0; j < segments.length; j++) {
        const [x0, y0, x1, y1] = segments[j]!;
        if (mask & (1 << j)) fx.ribbon({ name: 'total', at: finish, dur: 2.31 - finish, segments: 6,
          path: (s, u) => {
            const h = answerHeight * settle(u);
            return [center + (offset + x0 + (x1 - x0) * s) * h, answerY + (y0 + (y1 - y0) * s) * h];
          },
          taper: s => Math.min(1, 0.24 + 5 * Math.min(s, 1 - s)),
          width: u => 0.117 * answerHeight * settle(u), color: 'accent', glow: 0.24 });
      }
    }
    fx.sound('sweep', { at: start, volume: 0.22 });
    fx.sound('sparkle', { at: finish, volume: 0.42, pitch: 1.13 });
    fx.signal('total', finish);
  },
});
