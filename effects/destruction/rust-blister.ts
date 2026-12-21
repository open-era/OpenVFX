import { defineEffect } from '../../core/index.ts';
import { enamelPanel, liftedEnamel } from '../../shapes/rust-blister.ts';

const duration = 2.6;

function rise(t: number, start: number, span: number): number {
  const u = Math.min(1, Math.max(0, (t - start) / span));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'destruction.rust-blister',
  title: 'Rust blistering through paint',
  category: 'destruction',
  use: 'Place on weathered metal as corrosion lifts its enamel into blisters that crack open to reveal rust.',
  find: {
    en: ['rust blistering through blue paint', 'paint bubbles splitting', 'rust under enamel', 'paint lifting off corroded steel', 'blistering metal paint'],
    zh: ['蓝漆下生锈起泡', '漆面鼓包开裂', '铁锈顶破油漆', '金属漆起皮', '锈蚀鼓泡'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 1.95, extentMax: 2.65,
  kind: 'deform', objects: ['panel'],
  params: {
    radius: { default: 1.85, min: 1.2, max: 2.5, about: 'Half-width of the painted area in units.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of separate blisters along the corrosion front.' },
    bulge: { default: 1, min: 0.68, max: 1.14, about: 'Size of the swollen paint caps relative to their spacing.' },
    swell: { default: 0.65, min: 0.34, max: 0.9, about: 'Seconds for a cap to swell before the first split.' },
    opening: { default: 0.58, min: 0.3, max: 0.7, about: 'Fraction of the blister radius torn open to show rust.' },
    roughness: { default: 1, min: 0.35, max: 1.35, about: 'How ragged the tears and pitted edges become.' },
    flakes: { default: 8, min: 3, max: 16, about: 'Paint chips that break free from the largest blister.' },
  },
  variants: {
    bluePaint: {
      about: 'Deep blue industrial enamel buckles around wide patches of orange iron oxide.',
      colors: ['#459cde', '#103978', '#c44918', '#ffc46c'], params: { bulge: 1.08, opening: 0.67, roughness: 1.2 },
    },
    pinholes: {
      about: 'Many small, slow pinholes break the finish on lightly weathered metal.',
      params: { count: 8, bulge: 0.7, swell: 0.86, opening: 0.34, flakes: 3 },
    },
    flaking: {
      about: 'Three large blisters shed a shower of brittle paint from a badly rusted surface.',
      params: { count: 3, bulge: 1.14, swell: 0.4, flakes: 16, roughness: 1.35, opening: 0.7 }, speed: 1.2,
    },
  },
  build(fx) {
    const { radius, count, bulge, swell, opening, roughness, flakes } = fx.p as Record<
      'radius' | 'count' | 'bulge' | 'swell' | 'opening' | 'roughness' | 'flakes', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const scale = (u: number) => size * rise(u, 0, 0.105) * (1 - rise(u, 0.77, 0.2));
    fx.shape(enamelPanel, {
      name: 'panel', dur: duration, size: scale, color: 'secondary', color2: 'primary',
      color3: fx.recoloured('panel') ? 'accent' : 'bad', glow: 0,
      p: { grain: fx.rand.range(1, 30), patina: u => rise(u * duration, swell * 0.45, 0.96) },
    });

    // The large split leads; smaller pockets advance along and then away from the seam.
    const pockets = [
      [-0.14, 0.05, 0.405], [0.345, 0.21, 0.265], [-0.52, -0.25, 0.194],
      [0.22, -0.29, 0.17], [0.61, 0.015, 0.128], [-0.54, 0.29, 0.117],
      [0.04, 0.44, 0.105], [0.49, -0.27, 0.09],
    ] as const;
    const customRust = fx.recoloured('rust');
    for (let i = 0; i < Math.round(count); i++) {
      const [cx, cy, r] = pockets[i]!;
      const x = cx + fx.rand.range(-0.035, 0.035);
      const y = cy + fx.rand.range(-0.036, 0.036);
      const start = 0.09 + i * 0.089;
      const burst = start + swell;
      const pressure = (u: number) => rise(u * duration, start, swell);
      const tear = (u: number) => 0.21 * rise(u * duration, burst, 0.14) + 0.79 * rise(u * duration, burst + 0.21, 0.44);
      const cap = (u: number) => scale(u) * r * bulge * Math.sqrt(pressure(u));
      const spec = {
        dur: duration, glow: 0,
        pos: (u: number): [number, number] => [x * scale(u), y * scale(u)],
        size: [cap, (u: number) => cap(u) * (0.68 + pressure(u) * 0.18)] as const,
      };
      // The youngest satellite domes still have unbroken paint when the front passes.
      const p = { seed: fx.rand.range(1, 29), pressure, tear: i < 6 ? tear : 0, opening, roughness };
      fx.shape(liftedEnamel, { ...spec, name: 'blisters', color: 'secondary', color2: 'primary', color3: 'core', p });
      if (i < 6) {
        fx.shape(liftedEnamel, {
          ...spec, name: 'rust', color: customRust ? 'accent' : 'bad', color2: customRust ? 'accent' : 'gold',
          color3: 'core', p: { ...p, oxide: 1 },
        });
      }
      if (i === 0) {
        fx.sprites({
          name: 'flakes', sprite: 'shard', at: burst + 0.1, emit: 0.21, count: flakes * fx.intensity,
          from: { shape: 'disc', at: [x * size, y * size], r: r * size * bulge * 0.36 },
          life: [0.34, 0.55], speed: [size * 0.48, size * 0.98], drag: 1.6, gravity: size * 2.3,
          rot: [0, 6.28], spin: [-9, 9], size: [size * 0.022, size * 0.044], aspect: [1.1, 1.8],
          sizeOver: u => 1 - rise(u, 0.36, 0.64), color: ['core', 'primary', 'secondary'], glow: 0,
        });
        fx.signal('split', burst);
        fx.sound('hit', { at: burst, volume: 0.25, pitch: 1.45 });
        fx.feel({ at: burst, shake: 0.035 });
      }
    }
  },
});
