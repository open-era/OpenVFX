import { defineEffect } from '../../core/index.ts';
import { airLens, iceShaft, lakeSection } from '../../shapes/sunlit-bubble-layers.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ice.sunlit-bubble-layers',
  title: 'Sunlit bubble layers in ice',
  category: 'ice',
  use: 'Centre on a patch of lake ice to reveal stacked air pockets as sunlight crosses the frozen layers.',
  find: {
    en: ['sunlit bubble layers in ice', 'sunbeam through frozen lake', 'trapped air pockets', 'stacked methane bubbles', 'ice cross section'],
    zh: ['阳光下的冰层气泡', '冰封湖面', '冰中层叠气泡', '冰下甲烷气泡', '阳光穿透湖冰'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.8, extent: 2.25, extentMax: 2.9,
  kind: 'bubbles', objects: ['ice'], elemental: true,
  params: {
    radius: { default: 2, min: 1.3, max: 2.6, about: 'Half-width of the ice section in effect units.' },
    layers: { default: 5, min: 3, max: 7, about: 'Number of freeze lines containing air pockets.' },
    pocket: { default: 0.32, min: 0.19, max: 0.39, about: 'Radius of the central lenses relative to the ice.' },
    thickness: { default: 0.35, min: 0.21, max: 0.49, about: 'Height of each air pocket relative to its width.' },
    slope: { default: 0.44, min: -0.55, max: 0.61, about: 'Sideways travel of the sunlight per unit of depth.' },
    spread: { default: 0.17, min: 0.09, max: 0.32, about: 'Width of the refracted fan of light.' },
    sweep: { default: 0.69, min: 0.42, max: 0.83, about: 'Fraction of the reveal spent crossing the ice.' },
  },
  variants: {
    amberDawn: { about: 'Low amber sunlight cuts across three broad shelves of ice.', colors: ['#63bed3', '#184878', '#ffd579', '#fff7d5'], params: { layers: 3, slope: -0.52, spread: 0.3, thickness: 0.46 } },
    deepWinter: { about: 'A fine shaft of light picks out many thin layers in deep blue ice.', colors: ['#6ac5ef', '#123475', '#addeff', '#f8ffff'], params: { layers: 7, thickness: 0.22, spread: 0.1, pocket: 0.25 }, speed: 0.78 },
    skylight: { about: 'Broad overhead light catches a close group of rounder bubbles.', params: { layers: 4, thickness: 0.48, pocket: 0.37, slope: 0.04, spread: 0.31, sweep: 0.47 }, parts: { ice: { opacity: 0.55 } } },
  },
  build(fx) {
    const { radius, layers, pocket, thickness, slope, spread, sweep } = fx.p as Record<
      'radius' | 'layers' | 'pocket' | 'thickness' | 'slope' | 'spread' | 'sweep', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const n = Math.round(layers);
    const phase = fx.rand.range(-0.06, 0.06);
    const sun = (u: number) => phase + (fx.reduced ? 0.15 : 1.42) * (smooth((u - 0.48) / sweep + 0.5) - 0.5);
    const reveal = (u: number) => smooth(u / 0.16) * smooth((0.96 - u) / 0.22);
    const size = (u: number) => r * reveal(u);
    fx.shape(lakeSection, {
      name: 'ice', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { sun, slope, bevel: 0.085 },
    });
    fx.shape(iceShaft, {
      name: 'sunbeam', size, color: 'accent', color2: 'core', glow: 0.58,
      p: { sun, slope, spread },
    });

    // Each freeze front seals a large lens and smaller satellites at different depths.
    // Project an oblique view onto the ice face; only reflected flecks are free to fly.
    for (let i = 0; i < n; i++) {
      const y = 0.57 - 1.14 * i / (n - 1);
      const axis = fx.rand.range(-0.12, 0.12) - y * 0.12;
      const z = fx.rand.range(-0.34, 0.34);
      const spacing = 1.14 / (n - 1);
      const ratio = thickness * fx.rand.range(0.81, 1.08) * Math.min(1, 0.94 * spacing / pocket);
      const w = pocket * fx.rand.range(0.76, 0.95) * (1 - 0.18 * z);
      const py = y + Math.min(0.11, spacing * 0.32) * z;
      const far = fx.rand.range(-0.42, 0.42);
      const near = fx.rand.range(-0.42, 0.42);
      fx.shape(airLens, {
        name: 'pockets', pos: u => [0, py * size(u)], size: [size, u => size(u) * w * ratio / 0.36],
        rot: fx.rand.range(-0.035, 0.09), color: 'secondary', color2: 'primary', color3: 'core', glow: 0.12,
        p: { sun: u => slope * y - sun(u), slope, ratio, depth: z, grain: fx.rand.next(),
          axis: axis + 0.1 * z, radius: w, far, near,
          left: fx.rand.range(0.49, 0.59) - 0.1 * far, right: fx.rand.range(0.49, 0.59) + 0.1 * near },
      });
      const crossing = 0.48 + sweep * (axis + slope * y - phase) / 2.1;
      fx.field({
        name: 'glints', at: fx.duration * crossing - 0.19, count: 5 * fx.intensity, emit: 0.15,
        from3d: { shape: 'box', at: [axis * r, y * r, z * r], w: pocket * r * 1.75, h: 0.12 * r, d: 0.36 * r },
        sprite: 'flare', life: [0.24, 0.43], size: [0.025 * r, 0.066 * r], sizeOver: u => Math.sin(Math.PI * u),
        speed: 0, color: ['accent', 'core', 'primary'], glow: 0.83,
      });
    }
    fx.sound('sparkle', { at: 0.35, volume: 0.26 });
  },
});
