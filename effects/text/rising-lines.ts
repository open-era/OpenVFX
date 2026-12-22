import { defineEffect } from '../../core/index.ts';
type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

const duration = 2.4;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

function draw(fx: Builder, calm: boolean) {
  const { lines, height, rise, spacing, stagger, sweep, grid, blink, fade } = fx.p as Record<'lines' | 'height' | 'rise' | 'spacing' | 'stagger' | 'sweep' | 'grid' | 'blink' | 'fade', number>;
  const n = Math.round(lines);
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const travel = (calm ? 0.08 : 1) * rise;
  const span = 3.35;
  const pitch = height * spacing;
  const life = duration - 0.16 - stagger * (n - 1);
  const phase = fx.rand.next();
  const weight = (u: number) => smooth(u / 0.1) * smooth((0.96 - u) / 0.2);

  // Draw the lattice from the middle out, then retract it before the last row leaves.
  if (grid > 0) {
    for (const vertical of [true, false]) {
      const limit = vertical ? 4 : 2;
      for (let i = -limit; i <= limit; i++) {
        const step = span / 4;
        const reach = vertical ? step * 2.5 : span;
        fx.ribbon({
          name: 'grid', dur: duration - 0.16, color: 'secondary', taper: () => 1,
          width: u => grid * (flat ? 0.043 : 0.055) * weight(u) * k,
          path: (s, u) => {
            const along = (2 * s - 1) * reach * smooth((u * 12 - Math.abs(i) * 0.1));
            return vertical ? [step * i, along] : [along, step * i];
          },
        });
      }
    }
  }

  for (let i = 0; i < n; i++) {
    const at = stagger * i;
    const cap = height;
    const row = ((n - 1) / 2 - i) * pitch;
    const offset = (fx.rand.next() - 0.5) * 0.28;
    const x = (u: number) => offset + sweep * (calm ? 0 : 1) * (2 * smooth(u) - 1);
    const y = (u: number) => row + travel * (u * (1.25 - 0.25 * u) - 0.5);
    const opacity = (u: number) => {
      const pulse = calm ? 1 : 1 - blink * smooth(4 * Math.cos(2 * Math.PI * (3 * u + phase * 0.08)));
      return pulse * smooth(u / 0.11) * smooth((0.96 - u) / fade);
    };
    const color = (['accent', 'primary', 'secondary', 'primary'] as const)[i]!;
    fx.text({
      name: 'letters', at, dur: life, color,
      pos: u => [x(u), y(u)], size: u => cap * k * (flat ? Math.sqrt(opacity(u)) : 1),
      alpha: u => flat ? smooth(opacity(u) * 5) : opacity(u),
    });

    // Each new line carries a short leading tab and a rule that erases from the tail.
    const left = 2.86;
    fx.ribbon({
      name: 'tabs', at, dur: life, color: 'accent', taper: () => 1,
      width: u => height * 0.25 * k * opacity(u),
      path: (s, u) => [x(u) - left, y(u) + (s - 0.5) * cap * 0.88],
    });
    fx.ribbon({
      name: 'rules', at, dur: life, color: ['secondary', 'primary'], taper: s => 1 - 0.4 * s,
      width: u => height * 0.14 * k * opacity(u),
      path: (s, u) => [x(u) + left * (2 * s - 1), y(u) - cap * 0.7],
      head: u => smooth(u / 0.23), tail: u => smooth((u - 0.58) / 0.36),
    });
    fx.sound('pop', { at, volume: 0.16, pitch: 0.9 + i * 0.12 });
  }
}

export default defineEffect({
  id: 'text.rising-lines',
  title: 'Rising text lines',
  category: 'text',
  use: 'Play at the centre of a score feed to send a short label or number upward in staggered rows that fade away.',
  find: {
    en: ['rising text lines fading out', 'scrolling status messages', 'floating text stack', 'fading captions'],
    zh: ['多行文字上升淡出', '滚动提示', '漂浮字幕', '消息逐行消失'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration, extent: 3.5, extentMax: 6.5,
  kind: 'hud', objects: [], needs: ['text'],
  params: {
    lines: { default: 3, min: 1, max: 4, about: 'Number of message rows in the stack.' },
    height: { default: 0.84, min: 0.52, max: 1.1, about: 'Letter height in units, fitted down for wide messages.' },
    rise: { default: 2.8, min: 0, max: 4, about: 'Vertical travel in units, with 0 for stationary rows.' },
    spacing: { default: 1.58, min: 1.35, max: 1.9, about: 'Row spacing in letter heights.' },
    stagger: { default: 0.23, min: 0.06, max: 0.34, about: 'Seconds between successive messages.' },
    fade: { default: 0.36, min: 0.18, max: 0.58, about: 'Share of each row’s life spent fading out.' },
    sweep: { default: 0, min: 0, max: 3.2, about: 'Horizontal travel on each side of centre, with 0 for no sideways motion.' },
    grid: { default: 0, min: 0, max: 1, about: 'Weight of the background grid, with 0 for none.' },
    blink: { default: 0, min: 0, max: 1, about: 'Blink depth, with 0 for steady lettering.' },
  },
  variants: {
    blinkingGrid: {
      about: 'Blink a single mint prompt on a stationary grid while waiting for input.',
      params: { lines: 1, rise: 0, grid: 0.94, blink: 1, height: 1.05 },
      colors: { accent: '#66ffd4', primary: '#5afac9', secondary: '#378d88' },
    },
    paleGrid: {
      about: 'Set a slow column of messages against pale graph lines for a quiet instrument readout.',
      params: { grid: 0.72, rise: 0.5, height: 0.65, lines: 4, stagger: 0.09 },
      colors: { primary: '#8cd2fd', secondary: '#c2dce7', accent: '#a3f8eb', core: '#fffaff' },
      parts: { rules: { off: true } },
    },
    whiteSweep: {
      about: 'Sweep white captions from left to right across the screen for a scene change.',
      params: { sweep: 3.1, rise: 0, height: 1, stagger: 0.14 },
      colors: { primary: '#ffffff', accent: '#ffffff', core: '#ffffff', secondary: '#ffffff' },
      parts: { tabs: { off: true }, rules: { colors: ['#5180ba', '#91b8db'] } }, speed: 1.28,
    },
    foggyVisor: {
      about: 'Scroll pale dense ticker rows sideways behind a dim visor lattice for a fogged helmet readout.',
      params: { lines: 4, height: 0.64, rise: 0, spacing: 1.38, stagger: 0.09, fade: 0.52, sweep: 3.0, grid: 0.88, blink: 0.15 },
      colors: { primary: '#b6ddd7', secondary: '#7fb3ad', accent: '#dff0ec', core: '#f4fcfa' },
      parts: { tabs: { off: true }, rules: { off: true } },
      saturation: 0.6, brightness: 0.95, edge: 0.62, glow: 0.8, opacity: 0.9, speed: 0.82,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
