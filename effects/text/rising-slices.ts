import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { typeSlice } from '../../shapes/type-slice.ts';

// Five columns per row. The cut is made in letter space, not by covering the scene.
const rows: Record<string, readonly number[]> = {
  A: [14,17,17,31,17,17,17], B: [30,17,17,30,17,17,30], C: [15,16,16,16,16,16,15],
  D: [30,17,17,17,17,17,30], E: [31,16,16,30,16,16,31], F: [31,16,16,30,16,16,16],
  G: [15,16,16,23,17,17,15], H: [17,17,17,31,17,17,17], I: [31,4,4,4,4,4,31],
  J: [7,2,2,2,2,18,12], K: [17,18,20,24,20,18,17], L: [16,16,16,16,16,16,31],
  M: [17,27,21,21,17,17,17], N: [17,25,25,21,19,19,17], O: [14,17,17,17,17,17,14],
  P: [30,17,17,30,16,16,16], Q: [14,17,17,17,21,18,13], R: [30,17,17,30,20,18,17],
  S: [15,16,16,14,1,1,30], T: [31,4,4,4,4,4,4], U: [17,17,17,17,17,17,14],
  V: [17,17,17,17,17,10,4], W: [17,17,17,21,21,27,17], X: [17,17,10,4,10,17,17],
  Y: [17,17,10,4,4,4,4], Z: [31,1,2,4,8,16,31],
  '0': [14,17,19,21,25,17,14], '1': [4,12,4,4,4,4,14], '2': [30,1,1,14,16,16,31],
  '3': [30,1,1,14,1,1,30], '4': [2,6,10,18,31,2,2], '5': [31,16,16,30,1,1,30],
  '6': [14,16,16,30,17,17,14], '7': [31,1,2,4,8,8,8], '8': [14,17,17,14,17,17,14],
  '9': [14,17,17,15,1,1,14], '+': [0,4,4,31,4,4,0], '-': [0,0,0,31,0,0,0],
  '!': [4,4,4,4,4,0,4], '.': [0,0,0,0,0,0,4], ' ': [0,0,0,0,0,0,0],
};
const smooth = (u: number) => ease.smooth(clamp01(u));

export default defineEffect({
  id: 'text.rising-slices', title: 'Rising text slices', category: 'text',
  use: 'Play at a score or title anchor to lift a short word in horizontal cuts; use up to eight Latin letters or digits for sliced type, with other labels rising intact.',
  find: {
    en: ['stacked text slices rising up', 'split letters lifting apart', 'horizontal sliced type reveal', 'striped score popup'],
    zh: ['层叠文字切片上升', '字母横向切割上浮', '分层数字弹出', '条带文字动画'],
  },
  events: ['ui.ready'], timing: 'once', duration: 1.8, extent: 2.65, extentMax: 3.65,
  kind: 'glyph', objects: [], needs: ['text'],
  params: {
    slices: { default: 4, min: 3, max: 6, about: 'Number of horizontal strips cut through the entire label.' },
    height: { default: 1.52, min: 1.05, max: 1.98, about: 'Cap height before fitting long words to the line.' },
    rise: { default: 1.75, min: 0.85, max: 2.55, about: 'Distance the stack lifts from entrance to exit.' },
    spread: { default: 0.88, min: 0.32, max: 1.45, about: 'Extra space opened across the stack at full separation.' },
    shear: { default: 0.13, min: 0, max: 0.29, about: 'Sideways throw of alternating cuts, with 0 for a straight lift.' },
    lock: { default: 0.5, min: 0.37, max: 0.62, about: 'Fraction of the play when all the cuts click into place.' },
    bevel: { default: 0.32, min: 0.12, max: 0.65, about: 'Depth of the lit and shaded edges in letter cells.' },
    tabs: { default: 0.28, min: 0.12, max: 0.46, about: 'Length of the alignment marks beside each slice.' },
  },
  variants: {
    splitFlap: { about: 'Three chunky gold strips snap together for an award.', params: { slices: 3, height: 1.85, lock: 0.39, bevel: 0.55 }, colors: ['#ffba32', '#e7511a', '#fff2a5'], speed: 1.18 },
    scanlines: { about: 'Six thin, perfectly aligned cuts rise in a slow cyan scan.', params: { slices: 6, shear: 0, spread: 1.23, lock: 0.61 }, colors: ['#31e6dc', '#4376f8', '#c3fff2'], speed: 0.85 },
    stagger: { about: 'Pink strips slide sharply left and right over a short climb.', params: { shear: 0.29, rise: 0.92, tabs: 0.44, spread: 0.61 }, colors: ['#ff569e', '#994be8', '#ffe4cf'] },
  },
  build(fx) {
    const { slices, height, rise, spread, shear, lock, bevel, tabs } = fx.p as Record<
      'slices' | 'height' | 'rise' | 'spread' | 'shear' | 'lock' | 'bevel' | 'tabs', number>;
    const calm = fx.reduced === true;
    const k = Math.sqrt(fx.intensity);
    const label = fx.label.trim() || 'RISE';
    const chars = Array.from(label.toUpperCase());
    const custom = chars.length <= 8 && chars.every(c => rows[c] !== undefined);
    const count = Math.round(slices);
    const cap = height * k * Math.min(1, 3.1 / chars.length);
    const unit = cap / 7;
    const half = custom ? chars.length * 3 * unit : height * k * 1.34;
    const side = fx.rand.sign();
    const shift = (fx.rand.next() - 0.5) * 0.14 * k;
    const travel = rise * k * (calm ? 0.12 : 1);
    const y = (u: number) => travel * (0.64 * ease.outCubic(u) + 0.36 * u * u - 0.5);
    const open = (u: number) => (calm ? 0.15 : 1) * (smooth(u / 0.23) * (1 - smooth((u - 0.23) / (lock - 0.23))) + smooth((u - 0.69) / 0.26));
    const presence = (u: number) => smooth(u / 0.11) * smooth((0.95 - u) / 0.19);
    if (!custom) {
      fx.text({ name: 'letters', text: label, color: 'primary', pos: u => [shift, y(u)],
        size: u => Math.min(height * k, 3.5 * k / chars.length) * presence(u) });
    }
    for (let i = 0; i < count; i++) {
      const start = Math.round(7 * i / count);
      const end = Math.round(7 * (i + 1) / count);
      const index = i / (count - 1);
      const lane = 0.5 - index;
      const color = i === 0 ? 'accent' : i === count - 1 ? 'secondary' : 'primary';
      const drift = side * (i % 2 ? -1 : 1) * shear * k * (0.72 + fx.rand.next() * 0.36);
      const x = (u: number) => shift + drift * open(u);
      const line = (u: number) => y(u) + (3.5 - (start + end) / 2) * unit + lane * spread * k * open(u);
      const weight = (u: number) => calm ? presence(u) : smooth((u - index * 0.064) / 0.105) * smooth((0.86 + index * 0.065 - u) / 0.16);
      if (custom) {
        // Even the largest cut has only three rows, so every packed integer is exact.
        const codes = chars.map(c => rows[c]!.slice(start, end).reduceRight((v, row) => 32 * v + row, 0));
        const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0] = codes;
        fx.shape(typeSlice, {
          name: i === 0 ? 'caps' : i === count - 1 ? 'feet' : 'centres',
          pos: u => [x(u), line(u)], size: [half * 1.24, u => unit * (end - start + 1.2) * 0.5 * weight(u)],
          color, color2: 'secondary', color3: 'core', glow: 0.1,
          p: { a, b, c, d, e, f, g, h, count: chars.length, rows: end - start, bevel },
        });
      }
      for (const sign of [-1, 1]) {
        fx.ribbon({ name: sign === 1 ? 'rightTabs' : 'leftTabs', color: [color, 'core'], segments: 2,
          dur: fx.duration * 0.94, tail: u => smooth((u - 0.8) / 0.17),
          path: (s, u) => [x(u * 0.94) + sign * (half + k * (0.07 + tabs * s * (0.52 + open(u * 0.94)))), line(u * 0.94)],
          width: u => k * (0.041 + 0.08 * bevel) * weight(u * 0.94), taper: () => 1,
        });
      }
    }
    fx.sound('pop', { at: 0.08, volume: 0.24, pitch: 1.12 });
    fx.sound('pop', { at: lock * fx.duration, volume: 0.18, pitch: 1.48 });
  },
});
