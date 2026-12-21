import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'earth.beach-sand-coils',
  title: 'Beach sand coils',
  category: 'earth',
  use: 'Place on wet beach sand to mark a burrowing trail with three little heaps of sand wound up one after another.',
  find: {
    en: ['sequential sand coils on beach', 'lugworm casts', 'wet sand spirals', 'coiled sand mounds', 'shoreline worm trail'],
    zh: ['沙滩上依次出现的沙卷', '沙蚕粪堆', '湿沙螺旋', '海滩沙堆'],
  },
  events: ['checkpoint', 'level.start'],
  kind: 'grains', objects: [], elemental: true,
  timing: 'once', duration: 2.6, extent: 2.65, extentMax: 3.65,
  params: {
    radius: { default: 1, min: 0.72, max: 1.25, about: 'Outer radius of the largest sand cast, scaling the whole group.' },
    spacing: { default: 1.52, min: 1.34, max: 1.85, about: 'Sideways distance between casts in coil radii.' },
    turns: { default: 2.15, min: 1.45, max: 2.75, about: 'Number of turns in each sand rope.' },
    thickness: { default: 0.68, min: 0.46, max: 0.85, about: 'Fraction of the gap between turns covered by wet sand.' },
    stagger: { default: 0.43, min: 0.26, max: 0.56, about: 'Seconds between the starts of neighbouring coils.' },
    grains: { default: 6, min: 2, max: 12, about: 'Loose grains squeezed out at each bend.' },
    depth: { default: 0.81, min: 0.6, max: 1, about: 'Front to back depth of each coil relative to its width.' },
  },
  variants: {
    tideLine: { about: 'Low, wide ochre casts with dark wet grooves along the tide line.', colors: ['#d69c54', '#734527', '#ffe1a1'], params: { depth: 0.61, spacing: 1.82, thickness: 0.82 } },
    fineSpools: { about: 'Tiny tight spirals of fine sand with a long pause between casts.', params: { turns: 2.7, radius: 0.75, thickness: 0.54, stagger: 0.55, grains: 3 } },
    looseCurls: { about: 'Broad loose curls spill coarse grains in quick succession.', params: { turns: 1.5, radius: 1.17, grains: 12, stagger: 0.27, thickness: 0.76 } },
  },
  build(fx) {
    const { radius, spacing, turns, thickness, stagger, grains, depth } = fx.p as Record<
      'radius' | 'spacing' | 'turns' | 'thickness' | 'stagger' | 'grains' | 'depth', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const windTime = 0.67;
    for (let i = 0; i < 3; i++) {
      const at = i * stagger;
      const dur = 1.96 + i * 0.255 - at;
      const x = (i - 1) * spacing * scale;
      const y = (i === 1 ? -0.68 : i === 0 ? 0.39 : 0.65) * scale;
      const r = (i === 1 ? 1 : i === 0 ? 0.77 : 0.86) * scale * fx.rand.range(0.95, 1.04);
      const phase = fx.rand.angle();
      const start = fx.rand.range(-1.5, 1.5);
      const spin = (i === 1 ? -1 : 1) * Math.PI * 2 * turns;
      const w = r * 0.91 * thickness * depth / turns;
      // A slightly eccentric rope: adjacent turns share the same indentations.
      const point = (s: number, lift: number): [number, number] => {
        const a = start + spin * s;
        const d = r * (0.09 + s * 0.91) * (1 + 0.046 * Math.sin(3 * a + phase) + 0.024 * Math.cos(5 * a));
        return [x + d * Math.cos(a), y + depth * d * Math.sin(a) + lift * w];
      };
      // More sand is needed for the outside turn, so the tip slows as the coil fills.
      const progress = (s: number) => s * (0.36 + 0.64 * s);
      const head = (u: number) => calm ? 1 : (Math.sqrt(0.1296 + 2.56 * Math.min(1, u * dur / windTime)) - 0.36) / 1.28;
      const width = keys([0, 0], [calm ? 0.26 : 0.055, 1], [1 - 0.56 / dur, 1], [0.98, 0]);
      const tail = (u: number) => calm ? 0 : 1 - (1 - Math.max(0, (u - 1) * dur / 0.51 + 1)) ** 1.45;
      const taper = (s: number) => (0.59 + 0.41 * Math.min(1, 24 * s, 22 * (1 - s))) * (1 + 0.12 * Math.sin(37 * s + phase) + 0.075 * Math.cos(61 * s));
      const band = { at, dur, head, tail, taper, segments: Math.ceil(18 * turns), space: 'ground' as const, glow: 0 };
      fx.ribbon({ ...band, name: 'grooves', path: (s, u) => point(s, -0.19 * width(u) * taper(s)), width: u => 1.17 * w * width(u), color: 'secondary' });
      fx.ribbon({ ...band, name: 'coils', path: s => point(s, 0), width: u => w * width(u), color: 'primary' });
      fx.ribbon({ ...band, name: 'crests', path: (s, u) => point(s, 0.21 * width(u) * taper(s)), width: u => 0.32 * w * width(u), color: 'accent' });
      if (!calm) {
        fx.shape(disc, { name: 'coils', space: 'ground', at, dur: windTime + 0.15,
          pos: u => point(head(u * (windTime + 0.15) / dur), 0), color: 'primary', glow: 0,
          size: keys([0, 0], [0.12, w * 1.1], [0.8, w], [1, 0]), p: { radius: 0.52, hole: -0.1, bloom: 0 } });
      }
      for (let j = 0; j < 6; j++) {
        const s = (j + fx.rand.range(0.44, 0.98)) / 6;
        fx.sprites({ name: 'grains', space: 'ground', sprite: j % 2 ? 'shard' : 'mote',
          at: at + (calm ? 0.15 : windTime * progress(s)), count: grains * fx.intensity,
          from: { shape: 'disc', at: point(s, 0), r: w * 0.76 },
          life: [0.38, 0.65], speed: calm ? 0 : [0.85 * r, 2.25 * r], drag: 5,
          size: [0.039 * r, 0.082 * r], sizeOver: keys([0, 0.5], [0.17, 1], [0.62, 0.85], [1, 0]),
          color: ['accent', 'primary', 'secondary'], glow: 0 });
      }
      fx.sound('sweep', { at, volume: 0.2, pitch: 0.83 + i * 0.1 });
    }
  },
});
