import { defineEffect, keys } from '../../core/index.ts';
import { tarpHem, tieRim } from '../../shapes/tarp-eyelet-drips.ts';

export default defineEffect({
  id: 'water.tarp-eyelet-drips',
  title: 'Rain dripping from tarp eyelets',
  category: 'water',
  use: 'Place under the centre of a wet tarpaulin to let collected rain pinch off its metal tie holes.',
  find: {
    en: ['rain dripping from tarp eyelets', 'tarpaulin grommet drips', 'rainwater through tent tie holes', 'wet canvas eyelets shedding drops'],
    zh: ['雨水从篷布扣眼滴落', '防水布金属孔滴水', '帐篷绳孔挂水珠', '帆布鸡眼漏雨'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3, center: [0, 1.5], extent: 2.18, extentMax: 2.68,
  kind: 'drops', objects: ['tarp', 'eyelets'], elemental: true,
  params: {
    span: { default: 3.84, min: 3.1, max: 4.8, about: 'Width of the reinforced canvas edge.' },
    sag: { default: 0.29, min: 0.09, max: 0.52, about: 'Dip in the fabric between the two outer ties.' },
    fold: { default: 0.53, min: 0.3, max: 0.76, about: 'Height of the pleated cloth above the hem.' },
    radius: { default: 0.163, min: 0.126, max: 0.2, about: 'Outer radius of the rolled metal eyelets.' },
    count: { default: 4, min: 2, max: 6, about: 'Drops released by each eyelet during the shower.' },
    bead: { default: 0.087, min: 0.061, max: 0.117, about: 'Width of a drop as it breaks free.' },
    gravity: { default: 10, min: 6, max: 11.5, about: 'Downward acceleration of detached rain in units per second squared.' },
  },
  variants: {
    drizzle: { about: 'A taut narrow flysheet sheds a few fine beads after light rain.',
      params: { span: 3.12, sag: 0.1, fold: 0.34, count: 2, bead: 0.063 }, speed: 0.84 },
    downpour: { about: 'A slack waterlogged canopy pours plump drops from oversized grommets.',
      params: { sag: 0.5, fold: 0.74, count: 6, radius: 0.195, bead: 0.112 }, speed: 1.15 },
    fieldTent: { about: 'An olive canvas shelter with brass fittings and slow clear drops.',
      parts: { tarp: { colors: ['#87965b', '#394939', '#bdc284'] }, eyelets: { colors: ['#c29045', '#754832', '#ffe398'] } },
      params: { span: 4.52, count: 3, gravity: 7, fold: 0.68, radius: 0.14 } },
  },
  build(fx) {
    const { span, sag, fold, radius, count, bead, gravity } = fx.p as Record<
      'span' | 'sag' | 'fold' | 'radius' | 'count' | 'bead' | 'gravity', number>;
    const phase = fx.rand.range(-0.44, 0.44);
    const show = keys([0, 0], [0.055, 1], [0.88, 1], [0.976, 0]);
    const hem = (s: number) => 2.35 - sag * (1 - s * s) + 0.045 * s;
    // The tie line recedes from the near corner to the far one.
    const bow = (s: number) => -0.29 * span * s / 2 + 0.08 * (1 - s * s);
    const ties = [-0.72, 0, 0.72].map(s => ({ x: span * s / 2, y: hem(s), z: bow(s) }));
    fx.shape(tarpHem, { name: 'tarp', pos: [0, 2.45], size: [span * 0.55, 1.18],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: show, p: { span, sag, fold, radius, phase, open: show } });

    const n = Math.max(1, Math.round(count * (fx.reduced ? 0.55 : 1) * Math.sqrt(fx.intensity)));
    const beats: { x: number; y: number; z: number; at: number; r: number; gather: number }[] = [];
    for (const [index, { x, y, z }] of ties.entries()) {
      fx.shape(tieRim, { name: 'eyelets', pos: [x, y], size: u => radius * 1.16 * show(u),
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.06 });
      const gap = 1.84 / n;
      const delay = [0.64, 0.1, 0.38][index]!;
      for (let j = 0; j < n; j++) {
        const at = 0.39 + (j + delay + fx.rand.range(-0.08, 0.08)) * gap;
        const r = bead * fx.rand.range(0.83, 1.12);
        const lip = y - radius * 0.68;
        const start = lip - r * 1.64;
        beats.push({ x, y: lip, z: z + 0.065, at, r, gather: Math.min(0.36, gap * 0.75) });
        fx.sprites({ name: 'drops', at, count: 1, life: 0.66, sprite: 'drop',
          from: { shape: 'point', at: [x, start] }, flight: { from3d: { shape: 'sphere', at: [x, start, z + 0.07], r: 0.012 }, flowZ: 0.06 },
          speed: 0, gravity, size: r * 1.31 / Math.sqrt(fx.look.chunk), sizeOver: keys([0, 1], [0.66, 1], [0.85, 0.82], [1, 0]),
          aspect: 1.42, rot: -Math.PI / 2, velocityStretch: { amount: 0.13, max: 2.3 },
          color: ['core', 'primary', 'accent'], glow: 0.1 });
        fx.sprites({ name: 'spray', at: at + 0.065, count: 2 * fx.intensity, emit: 0.072, life: [0.36, 0.54],
          from: { shape: 'point', at: [x, start] }, flight: { from3d: { shape: 'sphere', at: [x, start, z + 0.07], r: r * 0.41 }, flowZ: 0.15 },
          sprite: 'mote', speed: [0.11, 0.39], gravity, size: [r * 0.24, r * 0.5], sizeOver: keys([0, 0.8], [0.45, 1], [1, 0]),
          color: ['core', 'primary'], glow: 0.24 });
      }
    }
    // Surface tension holds each bead to the inner lip until its neck snaps.
    fx.sim({ name: 'beads', init: () => ({}), step() {}, draw(_, pen, t) {
      for (const { x, y, z, at, r, gather } of beats) {
        const u = 1 + (t - at) / gather;
        if (u > 0 && u < 1) {
          const b = r * Math.sqrt(u), length = r * (0.55 * u + 1.09 * u ** 4);
          pen.mark({ x, y: y - length / 2, z, sprite: 'disc', size: b * (1 - 0.8 * u ** 6),
            rot: Math.PI / 2, aspect: 0.9 + 2.6 * u ** 5, color: 'primary', glow: 0 });
          pen.mark({ x, y: y - length, z, sprite: 'disc', size: b, aspect: 1 + 0.33 * u, rot: Math.PI / 2, color: 'primary', glow: 0 });
          pen.mark({ x: x - b * 0.26, y: y - length + b * 0.38, z: z + 0.01, sprite: 'disc', size: b * 0.39, color: 'core', glow: 0.16 });
        }
      }
    } });
    fx.sound('rain', { volume: 0.18 + 0.04 * count });
  },
});
