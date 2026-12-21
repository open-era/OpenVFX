import { defineEffect } from '../../core/index.ts';
import { sortingPebble } from '../../shapes/sorting-pebble.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function layout(count: number, gap: number, spacing: number, radius: number, intensity: number) {
  const n = Math.round(count);
  const scale = Math.sqrt(intensity);
  const pitch = spacing * scale;
  const half = pitch * (n - 1) / 2;
  return Array.from({ length: 3 }, (_, row) => ({
    y: (1 - row) * gap * scale,
    color: (['accent', 'primary', 'secondary'] as const)[row]!,
    shade: (['secondary', 'secondary', 'primary'] as const)[row]!,
    size: radius * scale * (0.62 + 0.22 * row),
    half: half + pitch * 0.53,
    places: Array.from({ length: n }, (_, i) => i * pitch - half),
  }));
}

const envelope = (u: number) => smooth(u / 0.12) * smooth((0.93 - u) / 0.15);

export default defineEffect({
  id: 'light.pebble-sort',
  title: 'Glowing lines sorting pebbles',
  category: 'light',
  use: 'Center on a puzzle board when a mixed handful of stones sorts into rows by size and color.',
  find: {
    en: ['glowing lines sorting pebbles', 'light trails grouping river stones', 'sort rocks by size', 'magnetic puzzle rows'],
    zh: ['发光线条分拣鹅卵石', '光轨排列小石子', '石头按大小分类', '磁力整理石子'],
  },
  events: ['ui.confirm', 'pickup.item'],
  timing: 'once', duration: 1.8, extent: 2.15, extentMax: 3.1,
  kind: 'trail', objects: ['pebbles'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of stones in each finished row.' },
    radius: { default: 0.4, min: 0.32, max: 0.45, about: 'Size of the largest river stones.' },
    spacing: { default: 0.8, min: 0.74, max: 1.03, about: 'Distance between neighboring stones along a line.' },
    gap: { default: 0.96, min: 0.76, max: 1.25, about: 'Distance between sorted rows.' },
    width: { default: 0.085, min: 0.05, max: 0.15, about: 'Thickness of the luminous guide lines.' },
    bend: { default: 0.32, min: 0.12, max: 0.58, about: 'Sideways bow of the threads pulling stones into place.' },
    travel: { default: 0.38, min: 0.24, max: 0.47, about: 'Fraction of the play spent moving each stone.' },
  },
  variants: {
    jade: { about: 'Three broad jade stones per row for a small garden puzzle.', colors: ['#47c7a7', '#286485', '#c6ed75'], params: { count: 3, radius: 0.45, spacing: 0.94, travel: 0.46 } },
    quickSort: { about: 'A tight grid of small stones snaps into place on narrow threads.', speed: 1.35, params: { count: 5, radius: 0.32, gap: 0.76, width: 0.055, travel: 0.24, bend: 0.15 } },
    solar: { about: 'Thick gold and copper arcs carry stones into widely separated rows.', colors: ['#ffb632', '#cf5328', '#ffed98'], params: { gap: 1.24, bend: 0.55, width: 0.14 }, speed: 0.85 },
    towelSort: { about: 'Warm rose, aqua and butter bundles glide slowly into three soft colour groups.', colors: ['#e58f84', '#7bc6cb', '#f0d27f'], speed: 0.78, glow: 0.72, stretch: [1.2, 0.8], parts: { guides: { size: 0.85, opacity: 0.9 }, threads: { opacity: 0.85 }, locks: { opacity: 0.8 }, pebbles: { size: 1.03 } }, params: { count: 3, radius: 0.45, spacing: 0.84, gap: 1.02, width: 0.08, bend: 0.2, travel: 0.45 } },
  },
  build(fx) {
    const { count, radius, spacing, gap, width, bend, travel } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const rows = layout(count, gap, spacing, radius, fx.intensity);
    const thick = width * k;
    const flat = fx.look.solid > 0;
    const shift = fx.rand.int(2);
    for (const [r, row] of rows.entries()) {
      const path = (s: number): [number, number] => [(2 * s - 1) * row.half, row.y - row.size * 0.55];
      const head = (u: number) => smooth((u - r * 0.045) / 0.35);
      const tail = (u: number) => smooth((u - 0.73 - r * 0.025) / 0.17);
      fx.ribbon({ name: 'guides', path, head, tail, segments: 2, taper: () => 1,
        width: u => thick * (flat ? 1.7 : 2.5) * envelope(u), color: row.color, glow: 0.65, alpha: flat ? 1 : 0.54 });
      fx.ribbon({ name: 'guides', path, head, tail, segments: 2, taper: () => 1,
        width: u => thick * 0.68 * envelope(u), color: 'core', glow: 0.8 });
    }
    const stones = rows.flatMap((row, r) => row.places.map((x, i) => {
      const sign = (i + shift) % 2 ? -1 : 1;
      const startY = rows[(r + (sign > 0 ? 1 : 2)) % 3]!.y * 0.74 + k * fx.rand.range(-0.1, 0.1);
      const startX = x * 0.88 + k * fx.rand.range(-0.08, 0.08);
      // Adjacent pebbles in one row sweep in parallel, not into each other.
      const bow = (r === 1 ? -1 : 1) * (shift ? -1 : 1) * bend * k * (r === 2 ? 0.65 : 1);
      const start = 0.1 + 0.1 * i / (row.places.length - 1) + r * 0.045;
      const progress = (u: number) => smooth((u - start) / travel);
      const point = (s: number): [number, number] => [startX + (x - startX) * s + bow * 4 * s * (1 - s), startY + (row.y - startY) * s];
      const tilt = fx.rand.range(-0.46, 0.46);
      const skew = fx.rand.range(-0.23, 0.23);
      return { row, x, point, progress, tilt, skew, start };
    }));
    for (const { row, point, progress, start } of stones) {
      const tail = (u: number) => progress(u - travel * 0.48);
      const weight = (u: number) => thick * smooth((u - start) / 0.06) * smooth((start + travel * 1.4 - u) / 0.14);
      fx.ribbon({ name: 'threads', path: point, head: progress, tail, segments: 7, taper: s => 0.3 + 0.7 * s,
        width: u => weight(u) * (flat ? 1.6 : 2.3), color: row.color, glow: 0.8, alpha: flat ? 1 : 0.6 });
      fx.ribbon({ name: 'threads', path: point, head: progress, tail, segments: 7, taper: s => 0.2 + 0.8 * s,
        width: weight, color: ['primary', 'core'], glow: 1 });
    }
    // Keep all the lit strokes in a single ribbon batch behind the stones.
    for (const { row, x, start } of stones) {
      fx.ribbon({ name: 'locks', at: (start + travel) * fx.duration, dur: 0.24, segments: 10,
        path: (s, u) => {
          const angle = -0.36 + 3.86 * s;
          const reach = row.size * (0.64 + 0.42 * smooth(u));
          return [x + reach * Math.cos(angle), row.y + reach * 0.85 * Math.sin(angle)];
        },
        width: u => thick * 0.84 * smooth((0.96 - u) / 0.72), taper: s => Math.sin(Math.PI * s),
        color: [row.color, 'core', row.color], glow: 0.8 });
    }
    for (const { row, point, progress, tilt, skew } of stones) {
      fx.shape(sortingPebble, { name: 'pebbles', pos: u => point(progress(u)),
        size: u => row.size * envelope(u) * (1 + 0.12 * Math.sin(Math.PI * progress(u))),
        rot: u => tilt * (1 - 0.81 * progress(u)), color: row.color, color2: row.shade, color3: 'core', p: { skew } });
    }
    fx.sound('sweep', { at: 0.12, volume: 0.32 });
    fx.sound('sparkle', { at: (0.29 + travel) * fx.duration, volume: 0.44 });
  },
  reduced(fx) {
    const { count, radius, spacing, gap, width, travel } = fx.p;
    for (const row of layout(count, gap, spacing, radius, fx.intensity)) {
      fx.ribbon({ name: 'guides', path: s => [(2 * s - 1) * row.half, row.y - row.size * 0.55],
        width: u => width * Math.sqrt(fx.intensity) * 1.6 * envelope(u), color: row.color, glow: 0.65, taper: () => 1 });
      for (const x of row.places) {
        fx.shape(sortingPebble, { name: 'pebbles', pos: [x, row.y], size: u => row.size * envelope(u),
          color: row.color, color2: row.shade, color3: 'core', p: { skew: fx.rand.range(-0.22, 0.22) } });
      }
    }
    fx.sound('sweep', { at: 0.12, volume: 0.32 });
    fx.sound('sparkle', { at: (0.29 + travel) * fx.duration, volume: 0.44 });
  },
});
