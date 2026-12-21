import { defineEffect } from '../../core/index.ts';
import { graniteSkin, rakingSun } from '../../shapes/granite-peel.ts';

function easeInOut(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'light.granite-peel',
  title: 'Light on peeling granite',
  category: 'light',
  use: 'Play at the centre of a weathered rock face when grazing light reveals thin layers of granite peeling away.',
  find: {
    en: ['light reveals peeling granite layers', 'raking light on rock flakes', 'granite exfoliation', 'stone sheets lifting', 'sunlit rock strata'],
    zh: ['掠光照出花岗岩剥落层', '岩石片状剥落', '光扫过岩层', '花岗岩风化'],
  },
  events: ['ui.confirm', 'achievement'],
  timing: 'once', duration: 2, extent: 2, extentMax: 2.7,
  kind: 'peel', objects: ['bedrock'],
  params: {
    radius: { default: 2, min: 1.35, max: 2.7, about: 'Half-size of the lit rock face in world units.' },
    layers: { default: 4, min: 2, max: 6, about: 'Number of thin granite skins that part in the light.' },
    opening: { default: 0.55, min: 0.26, max: 0.75, about: 'Lift of the outer edge as a fraction of the radius.' },
    breadth: { default: 0.23, min: 0.1, max: 0.42, about: 'Width of the grazing light across the surface.' },
    sweep: { default: 0.58, min: 0.42, max: 0.7, about: 'Fraction of the play spent crossing the granite.' },
    grain: { default: 26, min: 12, max: 48, about: 'Mineral grains per radius, from coarse to fine.' },
    grit: { default: 14, min: 5, max: 26, about: 'Number of loose mineral chips shed from the split.' },
  },
  variants: {
    mica: { about: 'Many fine silver leaves separate under a narrow glint.', colors: ['#a6c9d5','#384155','#e7f8ff'], params: { layers: 6, grain: 43, breadth: 0.12, opening: 0.73 } },
    sandstone: { about: 'A broad warm shaft catches two coarse slabs on a canyon wall.', colors: ['#ca7951','#6a3546','#ffc270'], params: { layers: 2, grain: 13, breadth: 0.41, grit: 23 } },
    hairline: { about: 'A quick inspection light picks out a shallow split in a small rock.', speed: 1.3, params: { radius: 1.45, opening: 0.28, grit: 6, sweep: 0.44 } },
    membrane: { about: 'A slim clinical light parts six thin translucent blue-green membrane sheets like a cross-section scan.', colors: ['#62d4ec','#1b5674','#e8fff9'], glow: 1.3, params: { layers: 6, grain: 12, breadth: 0.12, opening: 0.52, grit: 5, sweep: 0.62 } },
  },
  build(fx) {
    const { radius, layers, opening, breadth, sweep, grain, grit } = fx.p as Record<'radius' | 'layers' | 'opening' | 'breadth' | 'sweep' | 'grain' | 'grit', number>;
    const count = Math.round(layers);
    const salt = fx.rand.range(0.1, 6);
    const r = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => r * easeInOut((u + 0.04) / 0.18) * easeInOut((0.96 - u) / 0.24);
    const tip = fx.rand.range(0.65, 0.71);
    const contact = (u: number) => (fx.reduced ? 0.4 : 0.73) * (2 * easeInOut((u - 0.07) / sweep) - 1);
    const lift = opening * (fx.reduced ? 0.57 : 1);
    const peel = (u: number, depth: number) => lift * depth * easeInOut((u - 0.09 - sweep * (0.44 - 0.32 * depth)) / (0.74 * sweep));
    const crest = (u: number) => {
      const x = contact(u);
      const t = (x + 0.76) / 1.48;
      const root = 0.025 - 0.19 * Math.abs(x + 0.13) - 0.66 * Math.max(0, -x - 0.47);
      return root + 0.38 * (0.52 + 0.48 * easeInOut((x + 0.78) / 0.53)) + peel(u, 1) * t * t * (0.62 + 0.38*t);
    };
    const sun = (u: number) => contact(u) - 0.26 * crest(u);
    const strength = (u: number) => easeInOut((u - 0.04) / 0.1) * easeInOut((0.09 + sweep - u) / 0.16)
      * easeInOut((tip - 0.13 * peel(u, 1) - contact(u)) / 0.14);
    const common = { sun, breadth, grain, salt, strength };
    fx.shape(graniteSkin, {
      name: 'bedrock', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...common, cut: 0.81 },
    });
    for (let i = 1; i <= count; i++) {
      const depth = i / count;
      fx.shape(graniteSkin, {
        name: 'flakes', size, color: i % 2 ? 'primary' : 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { ...common, level: 0.38 * depth, thickness: 0.38 / count, lift: u => peel(u, depth),
          cut: i === count ? tip : 0.8 - 0.12 * depth + fx.rand.range(-0.045, 0.045) },
      });
    }
    fx.shape(rakingSun, {
      name: 'sunbeam', size, color: 'primary', color2: 'accent', color3: 'core', glow: fx.reduced ? 0.2 : 0.72,
      p: { sun, breadth, crest, strength },
    });
    const crack = 0.18 + 1.16 * sweep;
    fx.sprites({
      name: 'grit', at: crack, sprite: 'shard', count: grit * fx.intensity, emit: 0.26, life: [0.24, 0.48],
      from: { shape: 'box', at: [0.54*r, 0.29*r], w: 0.32*r, h: 0.33*r },
      dir: 0.13, spread: 1.6, speed: [0.12*r, 0.54*r], gravity: 2.9*r, drag: 1.4, spin: [-6, 6],
      size: [0.014*r, 0.036*r], aspect: [1, 2], sizeOver: u => 1 - u*u, color: ['core', 'accent', 'secondary'], glow: 0.12,
    });
    fx.sound('sweep', { at: 0.14, volume: 0.28 });
    fx.sound('hit', { at: crack, volume: 0.17 });
  },
});
