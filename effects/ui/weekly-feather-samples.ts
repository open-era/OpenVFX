import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { weeklyPlume, weekIndex } from '../../shapes/weekly-feather-samples.ts';

export default defineEffect({
  id: 'ui.weekly-feather-samples', title: 'Weekly feather color samples', category: 'ui',
  use: 'Center over the plumage journal to reveal one feather in each week’s color, in date order.',
  find: {
    en: ['weekly feather color samples appearing', 'feather swatches revealed week by week', 'plumage color journal', 'bird feather colour progression'],
    zh: ['每周羽毛色样依次出现', '羽色变化记录', '鸟羽颜色对比', '每周羽毛色卡展示'],
  },
  events: ['ui.select', 'ui.confirm'], timing: 'once', duration: 2.4, extent: 2.45, extentMax: 3.45,
  kind: 'hud', objects: ['weekMarks'], elemental: true,
  params: {
    weeks: { default: 4, min: 3, max: 5, about: 'Number of consecutive weeks shown in the journal.' },
    spacing: { default: 1.13, min: 0.95, max: 1.35, about: 'Distance between weekly samples.' },
    length: { default: 1.36, min: 1.05, max: 1.67, about: 'Half-length of each feather before the tip tapers.' },
    breadth: { default: 0.55, min: 0.42, max: 0.63, about: 'Width of the vane relative to the sample spacing.' },
    bend: { default: 0.41, min: 0.17, max: 0.54, about: 'Sideways bow of the quill toward its tip.' },
    barbs: { default: 6, min: 4, max: 9, about: 'Frequency of the angled splits along the vane.' },
    interval: { default: 0.26, min: 0.13, max: 0.33, about: 'Seconds between successive color reveals.' },
    badge: { default: 0.28, min: 0.21, max: 0.33, about: 'Half-height of the week labels and their seven day marks.' },
  },
  variants: {
    kingfisher: { about: 'Three broad, brightly barred feathers show a change from blue to copper.', colors: ['#18c9e6','#1642a0','#ff8837'], params: { weeks: 3, breadth: 0.62, length: 1.53, barbs: 8, spacing: 1.3 } },
    autumn: { about: 'Five narrow russet and gold samples track a full month of moulting.', colors: ['#ed7832','#ad3844','#ffc03a','#fff1ab'], params: { weeks: 5, spacing: 1, interval: 0.31, breadth: 0.45, bend: 0.24 }, speed: 0.85 },
    pocket: { about: 'Short, closely spaced plumes open quickly without labels for a compact palette picker.', params: { length: 1.06, spacing: 0.96, interval: 0.14, barbs: 4 }, scale: 0.78, parts: { weekMarks: { off: true } } },
  },
  build(fx) {
    const { weeks, spacing, length, breadth, bend, barbs, interval, badge } = fx.p as Record<
      'weeks' | 'spacing' | 'length' | 'breadth' | 'bend' | 'barbs' | 'interval' | 'badge', number>;
    const count = Math.round(weeks);
    const k = Math.sqrt(fx.intensity);
    const inks = [['primary','secondary'], ['secondary','accent'], ['accent','primary'], ['core','accent'], ['primary','accent']] as const;
    const calm = fx.reduced === true;
    for (let i = 0; i < count; i++) {
      const [color, color2] = inks[i]!;
      const x = (i - (count - 1) / 2) * spacing * k;
      const h = length * fx.rand.range(0.95, 1.04) * k;
      const w = spacing * breadth * k;
      const y = 0.26 * k;
      const bow = bend * fx.rand.range(0.85, 1.04);
      const phase = fx.rand.next();
      const at = interval * i;
      const dur = fx.duration - at - 0.09 - (count - 1 - i) * 0.045;
      const open = (u: number) => ease.outCubic(clamp01(u * dur / (calm ? 0.18 : 0.36)));
      const close = (u: number) => ease.smooth(clamp01((1 - u) * dur / 0.35));
      const span = (u: number) => open(u) * close(u);
      // Each sample opens around the base of its shaft, then folds back into its own week.
      const pos = (u: number): [number, number] => [x, y - h * (1 - span(u)) * (calm ? 0 : 0.86)];
      const sx = (u: number) => w * span(u);
      const sy = (u: number) => h * span(u);
      const p = { phase, bend: bow, flutes: barbs, cap: 0.77 - 0.09 * i, spread: (u: number) => calm ? 1 : 0.34 + 0.66 * open(u),
        gleam: (u: number) => calm ? 2 : -1.1 + 2.4 * clamp01((u * dur - 0.08) / 0.43) };
      fx.shape(weeklyPlume, { name: 'feathers', at, dur, pos, size: [sx,sy], color, color2, color3: 'core', p });
      fx.shape(weekIndex, { name: 'weekMarks', at, dur, pos: [x, y - k * (length + badge + 0.04)],
        size: [u => k * spacing * 0.49 * span(u), u => k * badge * span(u)], color: 'core', color2: color, p: { week: i + 1 } });
      const tx = x + w * bow * 1.13;
      const ty = y + h * 0.88;
      fx.sprites({ name: 'flecks', at: at + 0.29, count: 6 * fx.intensity, sprite: 'mote',
        from: { shape: 'disc', at: [tx,ty], r: 0.05 * k },
        flight: { from3d: { shape: 'sphere', at: [tx,ty,0], r: 0.05 * k }, dragZ: 3, flowZ: 0.14 },
        speed: calm ? 0.24 : [0.5,1.55], drag: 3, gravity: 1.4, life: [0.21,0.43], size: [0.038,0.071],
        sizeOver: u => 1 - u*u, color: ['core',color,color2], glow: 0.55 });
      fx.sound('sweep', { at, pitch: 1.08 + 0.12 * i, volume: 0.12 });
    }
  },
});
