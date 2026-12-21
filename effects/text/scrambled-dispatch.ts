import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { dispatchCursor, dispatchRails } from '../../shapes/scrambled-dispatch.ts';

const messages = ['LINK UP', 'WEST 07', 'HOLD', 'RELAY 4', 'MOVE IN', 'GATE 12', 'ALL SET'];
const noise = 'ABDFHKMQRXZ2356789/#?';

export default defineEffect({
  id: 'text.scrambled-dispatch',
  title: 'Scrolling scrambled dispatch text',
  category: 'text',
  use: 'Place over a radio log to scroll numbered transmissions upward as scrambled symbols resolve into orders.',
  find: {
    en: ['scrolling scrambled dispatch text', 'incoming radio orders', 'garbled message feed', 'decoding terminal log'],
    zh: ['滚动乱码电文', '通讯指令滚屏', '终端消息解码', '无线电报文'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 4, release: 0.36, attack: 0.13,
  extent: 2.45, extentMax: 3.65,
  kind: 'hud', objects: [], needs: ['text'],
  params: {
    rows: { default: 5, min: 4, max: 7, about: 'Number of numbered dispatches in a complete roll.' },
    height: { default: 0.36, min: 0.28, max: 0.42, about: 'Letter height and scale of the receiver.' },
    spacing: { default: 1.85, min: 1.6, max: 2.2, about: 'Distance between baselines in letter heights.' },
    decode: { default: 0.48, min: 0.32, max: 0.68, about: 'Share of the trip spent resolving an incoming message.' },
    changes: { default: 6, min: 3, max: 9, about: 'Number of scrambled readings before the text locks.' },
    weight: { default: 0.16, min: 0.08, max: 0.27, about: 'Thickness of the signal bars and reading head in letter heights.' },
  },
  variants: {
    priority: { about: 'Large urgent orders lock quickly in a short queue.', colors: ['#ffab43', '#e94e35', '#ffe398'], speed: 1.35, params: { rows: 4, height: 0.42, decode: 0.34 } },
    interference: { about: 'A dense violet intercept keeps shuffling until late in the roll.', colors: ['#b5a8ff', '#9691ef', '#ff6abd'], params: { rows: 7, decode: 0.68, changes: 9, spacing: 1.66 } },
    telex: { about: 'A slow green teletype prints widely spaced lines without the reading head.', colors: ['#8cffa4', '#39ba91', '#e7ffb0'], speed: 0.72, params: { spacing: 2.2, changes: 3 }, parts: { cursor: { off: true } } },
  },
  build(fx) {
    const { rows, height, spacing, decode, changes, weight } = fx.p as Record<'rows' | 'height' | 'spacing' | 'decode' | 'changes' | 'weight', number>;
    const count = Math.round(rows);
    const calm = fx.reduced;
    const h = height * Math.sqrt(fx.intensity);
    const pitch = h * spacing;
    const box: [number, number] = [6 * h, pitch * count / 2 + h];
    const start = fx.rand.int(80) + 10;
    const offset = fx.rand.range(0.18, 0.82);
    const close = { size: (u: number) => 1 - ease.smooth(clamp01(u * 1.55)) };
    const input = Array.from(fx.label.trim());
    const steps = calm ? 1 : Math.round(changes);
    const half = pitch * count / 2;

    // Each message follows one continuous track, including across the period boundary.
    for (let i = 0; i < count; i++) {
      const phase = (count - 1 - i + offset) / count;
      const age = (u: number) => calm ? phase : (phase + u) % 1;
      const y = (u: number) => (age(u) * 2 - 1) * half;
      const edge = (u: number) => ease.smooth(clamp01(Math.min(age(u), 1 - age(u)) * count * 1.45));
      const text = i === 2 && input.length ? input.slice(0, 10) : Array.from(messages[i]!);
      const number = String(start + i);
      fx.text({ name: 'serial', text: number, pos: u => [-4.65 * h, y(u)],
        size: u => h * 1.02 * edge(u), color: 'secondary', close });

      // Only one reading per line is visible. The prefix stays locked while the suffix changes.
      for (let j = 0; j <= steps; j++) {
        const clear = j === steps;
        const locked = Math.floor(text.length * j / steps);
        const chars = text.map((c, n) => n < locked || c === ' ' ? c : noise[fx.rand.int(noise.length)]!);
        const units = chars.reduce((sum, c) => sum + (c.charCodeAt(0) > 255 ? 1.45 : 1), 0);
        const size = h * 1.28 * Math.min(1, 7.1 / units);
        fx.text({ name: clear ? 'orders' : 'scramble', text: chars.join(''), color: clear ? 'primary' : 'accent', close,
          pos: u => [1.05 * h, y(u)],
          size: u => Math.min(steps, Math.floor(age(u) * steps / decode)) === j ? size * edge(u) : 0 });
      }
    }
    fx.shape(dispatchCursor, { name: 'cursor', size: box, close,
      color: 'accent', color2: 'secondary', color3: 'primary',
      p: { rows: count, spacing, weight, decode, phase: u => offset + (calm ? 0 : u * count) } });
    fx.shape(dispatchRails, { name: 'rails', size: box, close,
      color: 'secondary', color2: 'accent', color3: 'primary',
      p: { half: count * spacing / 2, weight, sweep: u => calm ? offset : u * 2 + offset } });
    fx.sound('hit', { pitch: 1.8, volume: 0.13 });
  },
});
