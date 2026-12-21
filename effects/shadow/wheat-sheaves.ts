import { defineEffect, TAU } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

// The cut ends fan out below the rope. Above it, alternating kernels narrow into a fine awn.
// Spend most of the path samples on kernels, not the straight section below them.
function stalkTime(s: number) {
  return s < 0.4 ? 1.7 * s : 0.68 + (s - 0.4) * (0.32 / 0.6);
}

function ear(sample: number) {
  const s = stalkTime(sample);
  if (s < 0.68) return 0.57 - 0.34 * s / 0.68;
  if (s > 0.94) return 0.16 * (1 - s) / 0.06;
  const v = (s - 0.68) / 0.26;
  return 0.18 + Math.pow(Math.sin(Math.PI * v), 0.55) * (0.69 - 0.22 * Math.cos(8 * Math.PI * v));
}

export default defineEffect({
  id: 'shadow.wheat-sheaves', title: 'Wheat bundles casting long shadows', category: 'shadow',
  use: 'Place between the feet of tied sheaves to sweep their long shadows across a harvested field in low sunlight.',
  find: {
    en: ['wheat bundles casting long shadows', 'tied wheat sheaves', 'harvest stalk shadows', 'grain shocks in evening light', 'swaying bundles of straw'],
    zh: ['麦捆投下长影', '夕阳下的麦束', '收割后的麦穗', '随风摇曳的麦秆'],
  },
  events: ['ambient.dust'], kind: 'shadow', objects: ['straw', 'ears', 'twine'],
  timing: 'loop', duration: 6, release: 0.65, center: [0.83, -0.36], extent: 3.1, extentMax: 5.75,
  params: {
    count: { default: 2, min: 1, max: 3, about: 'Number of tied wheat bundles standing in the row.' },
    spacing: { default: 1.72, min: 1.45, max: 2.05, about: 'Distance between the feet of adjacent sheaves.' },
    height: { default: 2.08, min: 1.68, max: 2.4, about: 'Height of the tallest stalks above the cut ends.' },
    fan: { default: 0.66, min: 0.49, max: 0.82, about: 'Half spread of the grain heads above each knot.' },
    reach: { default: 1.52, min: 1.1, max: 1.85, about: 'Length of a cast shadow per unit of wheat height.' },
    angle: { default: 1.01, min: 0.75, max: 1.31, about: 'Direction of the shadows below the rightward ground axis in radians.' },
    breeze: { default: 0.13, min: 0.03, max: 0.26, about: 'Sideways bend of the grain tips in a gust.' },
    binding: { default: 0.36, min: 0.27, max: 0.46, about: 'Height of the rope as a fraction of each bundle.' },
  },
  variants: {
    stubble: { about: 'Three squat sheaves cast short shadows across a closely cut field.', params: { count: 3, height: 1.7, reach: 1.13, fan: 0.55, spacing: 1.5 } },
    sundown: { about: 'An isolated copper sheaf throws a long violet shadow at sunset.', colors: ['#efad41', '#60344c', '#ffdb7a', '#fff3cc'], params: { count: 1, height: 2.39, fan: 0.8, reach: 1.82, angle: 0.83 }, speed: 0.65 },
    greenHarvest: { about: 'Fresh green heads bow in a strong breeze above high bindings.', colors: ['#a4c44a', '#36534b', '#e7ef8a', '#fff4bd'], params: { binding: 0.45, breeze: 0.26, angle: 1.31, spacing: 2 }, speed: 1.3 },
  },
  build(fx) {
    const { count, spacing, height, fan, reach, angle, breeze, binding } = fx.p as Record<
      'count' | 'spacing' | 'height' | 'fan' | 'reach' | 'angle' | 'breeze' | 'binding', number>;
    const n = Math.round(count), k = Math.sqrt(fx.intensity);
    const close = { size: (v: number) => Math.max(0, 1 - (v / 0.59) ** 2) ** 2,
      alpha: (v: number) => Math.max(0, 1 - (v / 0.61) ** 3) };
    const motion = fx.reduced ? 0.14 : 1;
    const sun = (u: number) => angle + 0.21 * motion * Math.sin(TAU * u);
    const crop = Array.from({ length: n }, (_, i) => {
      const x = (i - (n - 1) / 2) * spacing + fx.rand.range(-0.04, 0.04);
      const h = height * (i % 2 ? 0.84 : 1) * fx.rand.range(0.95, 1.02);
      const w = fan * fx.rand.range(0.91, 1.04);
      const phase = fx.rand.range(-0.3, 0.3) - 0.72 * i;
      const bend = (u: number) => motion * breeze * (Math.sin(2 * TAU * u + phase) + 0.32 * Math.sin(5 * TAU * u + phase));
      const stems = Array.from({ length: 5 }, (_, j) => {
        const side = (j - 2) / 2;
        const depth = fx.rand.range(-0.19, 0.19);
        const top = 1 - 0.14 * side * side + fx.rand.range(-0.04, 0.04);
        const foot = fx.rand.range(0.49, 0.64);
        const point = (sample: number, u: number) => {
          const s = stalkTime(sample);
          const t = s * top, above = Math.max(0, (t - binding) / (1 - binding));
          const radius = 0.22 + (t < binding ? (foot - 0.22) * (1 - t / binding) : 0.93 * above ** 1.25);
          const tip = Math.max(0, Math.min(1, (s - 0.68) / 0.26));
          const grain = 0.026 * Math.sin(8 * Math.PI * tip);
          return [x + w * (side * radius + grain) + bend(u) * above ** 2, h * t, depth * radius] as const;
        };
        return { point, side, depth };
      }).sort((a, b) => a.depth - b.depth);
      return { x, h, w, bend, stems };
    });

    // Intersect a ray from each stalk sample with the floor, retaining its depth in the footprint.
    const shade = fx.recoloured('shadows') ? 'secondary' : 'dark';
    for (const { x, h, w, bend, stems } of crop) {
      fx.ribbon({ name: 'shadows', space: 'ground', width: w * k, segments: 6, close, glow: 0,
        color: [shade, 'secondary', shade], alpha: 0.79,
        taper: s => (0.35 + Math.abs(s * 0.79 - binding) * 1.3) * Math.min(1, (1 - s) * 6),
        path: (s, u) => {
          const t = s * 0.79, a = sun(u), distance = h * t * reach;
          const sway = bend(u) * Math.max(0, (t - binding) / (1 - binding)) ** 2;
          return [x + sway + distance * Math.cos(a), -distance * Math.sin(a)];
        } });
      fx.shape(disc, { name: 'shadows', space: 'ground', pos: [x, 0], size: [w * 0.84, w * 0.31], close,
        color: shade, color2: shade, glow: 0, p: { radius: 0.93, hole: -0.1, bloom: 0 } });
      for (const { point } of stems) {
        fx.ribbon({ name: 'shadows', space: 'ground', width: 0.39 * w * k, segments: 10, close,
          color: [shade, shade, 'secondary'], alpha: 0.86, glow: 0, taper: ear,
          path: (s, u) => {
            const [px, y, z] = point(s, u), a = sun(u);
            return [px + y * reach * Math.cos(a), z - y * reach * Math.sin(a)];
          } });
      }
    }
    for (const { x, h, w, bend, stems } of crop) {
      const straw = fx.recoloured('straw') ? 'primary' : 'gold';
      const grain = fx.recoloured('ears') ? 'primary' : 'gold';
      fx.ribbon({ name: 'straw', width: w * k, taper: s => 0.37 + Math.abs(s * 0.76 - binding) * 1.51,
        color: ['secondary', straw, 'accent', straw], segments: 6, close, glow: 0,
        path: (s, u) => [x + bend(u) * Math.max(0, s * 0.76 - binding) ** 2, h * 0.76 * s] });
      for (const { point, side, depth } of stems) {
        fx.ribbon({ name: 'ears', segments: 15, width: w * 0.41 * k, taper: ear, close, glow: 0,
          color: [side < 0 ? 'accent' : grain, grain, depth < 0 ? 'secondary' : grain, side < 0 ? 'accent' : grain, 'accent'],
          path: (s, u) => {
            const [px, y] = point(s, u);
            return [px, y];
          } });
      }
      for (const sign of [-1, 1]) {
        fx.ribbon({ name: 'twine', width: w * 0.136 * k, segments: 4, close, glow: 0, taper: () => 1,
          color: ['secondary', 'accent', 'secondary'], path: s => [x + (s - 0.5) * 0.73 * w,
            h * binding + w * (0.11 * sign * s - 0.05 * Math.sin(s * Math.PI))] });
        fx.ribbon({ name: 'twine', width: w * 0.091 * k, segments: 3, close, glow: 0,
          color: ['secondary', 'accent'], taper: s => 1 - 0.52 * s,
          path: (s, u) => [x + w * (0.13 + s * (0.17 + sign * 0.19)) + bend(u) * s * 0.24,
            h * binding - w * s * (0.37 - sign * 0.1 + 0.09 * s)] });
      }
      fx.shape(disc, { name: 'twine', pos: [x + 0.13 * w, h * binding - w * 0.035], size: 0.16 * w * k,
        color: 'secondary', color2: 'accent', p: { radius: 0.9, hole: -0.1, bloom: 0 }, glow: 0, close });
      fx.sprites({ name: 'chaff', sprite: 'shard', rate: 3 * fx.intensity, life: [0.6, 1],
        from: { shape: 'disc', at: [x, h * 0.79], r: w * 0.38 },
        flight: { from3d: { shape: 'sphere', at: [x, h * 0.79, 0], r: w * 0.38 }, tilt: 0.22, dragZ: 1 },
        dir: 0.1, spread: 0.45, speed: [0.42, 0.84], gravity: 1.8, spin: [-5, 5],
        size: [0.019, 0.043], aspect: 1.6, sizeOver: u => Math.sin(Math.PI * u), color: ['core', 'accent'],
        glow: 0, close: { size: u => Math.max(0, 1 - 3.5 * u) } });
    }
    fx.sound('sweep', { loop: true, volume: 0.07, pitch: 0.66 });
  },
});
