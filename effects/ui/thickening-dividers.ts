import { clamp01, defineEffect, ease } from '../../core/index.ts';

export default defineEffect({
  id: 'ui.thickening-dividers',
  title: 'Green menu dividers growing thicker',
  category: 'ui',
  use: 'Center on a menu when its row separators change from fine rules to bold bars, hiding the row marks over existing labels.',
  find: {
    en: ['green menu dividers growing thicker', 'menu separators getting bolder', 'thicken horizontal lines between options', 'list row border weight', 'menu focus'],
    zh: ['绿色菜单分隔线逐渐变粗', '选项之间的横线加粗', '列表分隔条', '菜单聚焦'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once', duration: 1.4, extent: 2.55, extentMax: 3.4,
  kind: 'hud', objects: ['rowMarks', 'labels'],
  params: {
    rows: { default: 3, min: 2, max: 5, about: 'Number of menu entries between the dividers.' },
    length: { default: 4.8, min: 3.4, max: 6.4, about: 'Full length of every horizontal rule in units.' },
    spacing: { default: 1.05, min: 0.79, max: 1.28, about: 'Vertical distance from one divider to the next.' },
    weight: { default: 0.26, min: 0.15, max: 0.36, about: 'Final thickness of the bold dividers in units.' },
    growth: { default: 0.65, min: 0.33, max: 0.88, about: 'Seconds for the fine lines to reach full thickness.' },
    bevel: { default: 0.24, min: 0.12, max: 0.38, about: 'Fraction of each line set aside for its lower bevel.' },
    labelLength: { default: 0.47, min: 0.29, max: 0.62, about: 'Longest label as a share of the menu width.' },
  },
  variants: {
    compact: { about: 'Five closely spaced options get fine mint rules for a dense settings list.',
      params: { rows: 5, spacing: 0.8, weight: 0.16, labelLength: 0.33 }, colors: ['#56e9ac', '#196757', '#8fead8'] },
    twoChoices: { about: 'Heavy amber rules close around two widely spaced choices in a confirmation prompt.',
      params: { rows: 2, spacing: 1.27, weight: 0.35, length: 3.7, growth: 0.4 }, colors: ['#ffbd42', '#a75623', '#ffe095'] },
    bareRules: { about: 'Wide green dividers grow slowly between the labels of an existing list.',
      params: { length: 6.25, growth: 0.85, bevel: 0.16 }, parts: { labels: { off: true }, rowMarks: { off: true } } },
  },
  build(fx) {
    const { rows, length, spacing, weight, growth, bevel, labelLength } = fx.p as Record<
      'rows' | 'length' | 'spacing' | 'weight' | 'growth' | 'bevel' | 'labelLength', number>;
    const n = Math.round(rows);
    const half = length / 2;
    const calm = fx.reduced;
    const bold = weight * Math.pow(fx.intensity, 0.2);
    const green = fx.recoloured('dividers') ? 'primary' : 'good';
    const end = (u: number) => ease.smooth(clamp01((0.96 - u) / 0.2));
    const progress = (u: number) => ease.smooth(clamp01((u * fx.duration - 0.12) / growth));
    const fine = fx.look.theme.pixel > 0 ? 0.31 : 0.21;
    const thickness = (u: number) => bold * (calm ? 0.68 + 0.32 * progress(u) : fine + (1 - fine) * progress(u)) * end(u);
    const row = (u: number) => ease.outCubic(clamp01(u / 0.12)) * ease.smooth(clamp01((0.9 - u) / 0.16));
    const span = (s: number, u: number) => (2 * s - 1) * half * (calm ? 1 : end(u));
    const flat = () => 1;
    const line = { head: 1, tail: 0, taper: flat, segments: 2, glow: 0,
      alpha: (u: number) => ease.smooth(clamp01((0.94 - u) / 0.09)) };

    // The two faces share a centreline envelope: neither the menu nor the ends drift as the weight changes.
    for (let i = 0; i <= n; i++) {
      const y = (n / 2 - i) * spacing;
      fx.ribbon({ ...line, name: 'bevel', color: 'secondary', width: thickness,
        path: (s, u) => [span(s, u), y] });
      fx.ribbon({ ...line, name: 'dividers', color: green, glow: 0.08,
        width: u => thickness(u) * (1 - bevel), path: (s, u) => [span(s, u), y + bevel * thickness(u) / 2] });
    }

    for (let i = 0; i < n; i++) {
      const mid = (n / 2 - i - 0.5) * spacing;
      const mark = Math.min(spacing * 0.15, length * 0.038);
      const label = length * labelLength * (i % 2 === 0 ? fx.rand.range(0.78, 1) : fx.rand.range(0.48, 0.65));
      fx.ribbon({ ...line, name: 'rowMarks', color: 'accent', taper: s => 1 - Math.abs(2 * s - 1),
        path: (s, u) => [-half * 0.86 + (2 * s - 1) * mark * row(u), mid], width: u => 2 * mark * row(u) });
      fx.ribbon({ ...line, name: 'labels', color: 'accent', width: u => mark * 0.88 * row(u),
        path: s => [-half * 0.71 + s * label, mid] });
      fx.ribbon({ ...line, name: 'rowMarks', color: 'accent', width: u => mark * 0.86 * row(u),
        path: (s, u) => [half * 0.84 + (1 - Math.abs(2 * s - 1)) * mark * row(u), mid + (2 * s - 1) * mark * row(u)] });
    }
    fx.sound('sweep', { at: 0.12, volume: 0.19, pitch: 1.2 });
    fx.signal('bold', 0.12 + growth);
  },
});
