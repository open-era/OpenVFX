import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { swatchSweep } from '../../shapes/swatch-sweep.ts';

type Control = 'count' | 'radius' | 'height' | 'gap' | 'tilt' | 'breadth' | 'travel' | 'lift' | 'glint';

function palette(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, radius, height, gap, tilt, breadth, travel, lift, glint } = fx.p as Record<Control, number>;
    const phase = fx.rand.angle();
    const dur = fx.duration;
    const reach = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * ease.outCubic(clamp01(u / 0.16)) * ease.smooth(clamp01((0.95 - u) / 0.17));
    // Enter and leave beyond the corners, including the lean of the stripe.
    const edge = 0.92 + breadth + (height + lift) * tilt * 1.1;
    const scan = (u: number) => {
      const x = 2 * clamp01((u - 0.46) / travel + 0.5) - 1;
      return (calm ? 0.14 : edge) * x * (1.18 - 0.18 * x * x);
    };
    const p = { count: Math.round(count), height, gap, tilt, breadth, scan, phase,
      lift: calm ? lift * 0.12 : lift, glint: calm ? glint * 0.6 : glint };
    // The row of sample plates stands in space as a shallow curved rack: cards are split into five
    // contiguous blocks, each an upright plane at its own depth and turn, so the 0 and 45 degree
    // views show the palette genuinely receding and fanning while every 2D host gets the same drawing.
    const groups = 5;
    const c = p.count;
    const pitch = 1.84 / c;
    const centres = Array.from({ length: c }, (_, i) => (i + 0.5) * pitch - 0.92);
    const racks = new Map<number, number[]>();
    for (let i = 0; i < c; i += 1) {
      const g = Math.min(groups - 1, Math.floor((i * groups) / c));
      const list = racks.get(g) ?? [];
      list.push(centres[i]!);
      racks.set(g, list);
    }
    const ordered = [...racks.entries()]
      .map(([g, xs]) => ({ g, u: Math.max(-1, Math.min(1, xs.reduce((a, b) => a + b, 0) / xs.length / 0.92)) }))
      .sort((a, b) => a.u - b.u);
    for (const { g, u } of ordered) {
      const yaw = -0.45 * u;
      const depth = 0.24 * reach * u;
      const facing: [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)];
      const at = (front: number) => (v: number): [number, number, number] => {
        const fade = size(v) / reach;
        return [0, 0, (depth + front) * fade];
      };
      fx.shape(swatchSweep, { name: 'swatches', dur, size, pos: at(0), facing,
        p: { ...p, pass: 0, group: g, groups }, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 });
      fx.shape(swatchSweep, { name: 'band', dur, size, pos: at(0.012), facing,
        p: { ...p, pass: 1, group: g, groups }, color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.22 });
      fx.shape(swatchSweep, { name: 'glints', dur, size, pos: at(0.024), facing,
        p: { ...p, pass: 2, group: g, groups }, color: 'core', color2: 'accent', glow: 0.58 });
    }
    fx.sound('sweep', { at: dur * (0.46 - travel * 0.36), volume: 0.25, pitch: 1.3 });
  };
}

export default defineEffect({
  id: 'ui.swatch-sweep', title: 'Color band sweeping across swatches', category: 'ui',
  use: 'Center on a palette picker when the player previews a new set of colors.',
  find: {
    en: ['color band sweeping across swatches', 'paint chip palette wipe', 'diagonal stripe across color samples', 'palette preview shimmer'],
    zh: ['彩色光带扫过色卡', '调色板换色预览', '斜向色带划过色块', '色样依次亮起'],
  },
  events: ['ui.select', 'ui.confirm'], timing: 'once', duration: 1.6, extent: 2.5, extentMax: 3.2,
  kind: 'sweep', objects: ['swatches'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of paint samples across the row.' },
    radius: { default: 2.5, min: 1.6, max: 3.2, about: 'Half-width of the palette including its margins.' },
    height: { default: 0.32, min: 0.21, max: 0.44, about: 'Card half-height relative to the palette radius.' },
    gap: { default: 0.11, min: 0.05, max: 0.26, about: 'Fraction of a sample slot left open between cards.' },
    tilt: { default: 0.45, min: 0.1, max: 0.75, about: 'Horizontal lean per unit of stripe height.' },
    breadth: { default: 0.22, min: 0.11, max: 0.37, about: 'Half-width of the color band relative to the radius.' },
    travel: { default: 0.7, min: 0.46, max: 0.82, about: 'Fraction of the play spent sweeping the palette.' },
    lift: { default: 0.075, min: 0.02, max: 0.14, about: 'Distance each card rises under the band in palette radii.' },
    glint: { default: 0.1, min: 0.05, max: 0.15, about: 'Length of the flare at the top of each sample, limited by its slot.' },
  },
  variants: {
    sunset: { about: 'A slow wash of peach and raspberry crosses three broad paint chips.', speed: 0.81, colors: ['#fe7246', '#aa2472', '#ffe67a'], params: { count: 3, breadth: 0.35, height: 0.39, tilt: 0.68 } },
    proofStrip: { about: 'A fine near-vertical scan checks a compact strip of eight print samples.', speed: 1.2, params: { count: 8, height: 0.22, tilt: 0.12, gap: 0.065, breadth: 0.12, lift: 0.025 }, parts: { glints: { off: true } } },
    sliderTicks: { about: 'A bright glint picks out eight color slider ticks in turn from left to right.', scale: 0.54, colors: ['#2664b3', '#6733af', '#30beae', '#fff8cc'], params: { count: 8, height: 0.29, gap: 0.26, tilt: 0.1, breadth: 0.145, travel: 0.8, lift: 0.06, glint: 0.055 } },
    seaGlass: { about: 'Tall turquoise and violet cards lift in turn for a new palette unlock.', colors: ['#32cfc2', '#553cb1', '#beff9c'], params: { count: 4, lift: 0.14, gap: 0.23, height: 0.44, glint: 0.15 } },
  },
  build: palette(false),
  reduced: palette(true),
});
