import { defineEffect, ease, keys } from '../../core/index.ts';
import { crescentIce } from '../../shapes/crescent-ice.ts';

export default defineEffect({
  id: 'ice.curved-ice-walls',
  title: 'Rising curved ice walls',
  category: 'ice',
  use: 'Centre on a target as two walls freeze around its flanks from behind, leaving a narrow escape in front before the ice recedes.',
  find: {
    en: ['rising curved ice walls freezing', 'horseshoe ice barrier', 'wraparound frost wall', 'crescent ice rampart', 'encircling glacial prison'],
    zh: ['弧形冰墙升起', '寒冰环绕', '冰冻围墙', '半月形冰障', '冰牢合围'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.16, elemental: true,
  extent: 2.55, extentMax: 3.6, center: [0, 0.8],
  kind: 'growth', objects: [],
  params: {
    radius: { default: 2.1, min: 1.55, max: 2.8, about: 'Outside horizontal radius of the frozen enclosure.' },
    height: { default: 1.65, min: 1.1, max: 2.2, about: 'Height of the ice at the back of the arc.' },
    depth: { default: 0.9, min: 0.6, max: 1.18, about: 'Projected depth from the centre to the rear bank.' },
    opening: { default: 0.51, min: 0.24, max: 0.79, about: 'Width of the opening as a fraction of the full diameter.' },
    thickness: { default: 0.19, min: 0.12, max: 0.3, about: 'Fraction of the radius occupied by the thick ice lip.' },
    facets: { default: 12, min: 6, max: 18, about: 'Number of chisel cuts around each wing.' },
    roughness: { default: 0.13, min: 0.04, max: 0.24, about: 'Unevenness of the fractured top edge.' },
    sweep: { default: 0.54, min: 0.3, max: 0.74, about: 'Seconds for the freeze to reach both ends of the crescent.' },
    rise: { default: 0.43, min: 0.29, max: 0.58, about: 'Seconds for each local ice face to lift into place.' },
    crystals: { default: 32, min: 16, max: 56, about: 'Number of loose crystals shaken off as the walls grow.' },
  },
  variants: {
    prison: { about: 'A high, nearly closed ring of thick sapphire ice for a trap.',
      colors: ['#229ce7', '#172775', '#aeffff'], params: { radius: 1.65, opening: 0.25, height: 2.12, thickness: 0.27 } },
    breakwater: { about: 'A broad low parapet that freezes quickly across a wide approach.',
      params: { radius: 2.74, height: 1.12, opening: 0.78, sweep: 0.32, facets: 7, roughness: 0.06 }, speed: 1.24 },
    roseQuartz: { about: 'A slow rose crystal formation with a broken ridgeline and abundant splinters.',
      colors: ['#ff83b4', '#732257', '#ffe4cd'], params: { roughness: 0.24, crystals: 56, facets: 16, rise: 0.56 }, speed: 0.78 },
  },
  build(fx) {
    const { radius, height, depth, opening, thickness, facets, roughness, sweep, rise, crystals } = fx.p as
      Record<'radius' | 'height' | 'depth' | 'opening' | 'thickness' | 'facets' | 'roughness' | 'sweep' | 'rise' | 'crystals', number>;
    const seed = fx.rand.next();
    const k = Math.sqrt(fx.intensity);
    const arc = Math.PI - Math.asin(opening);
    const frame = depth + height * (0.52 + roughness);
    const span = 1.98;
    const quiet = fx.reduced;
    const run = quiet ? sweep * 0.52 : sweep;
    const lift = quiet ? rise + 0.14 : rise;

    // Two fine hoarfrost tracks precede the walls and mark the gap at the front.
    for (const sign of [-1, 1]) {
      fx.ribbon({ name: 'hoarfrost', dur: 2.05, segments: 36,
        path: s => [sign * radius * 1.015 * Math.sin(arc * s), depth * 1.045 * Math.cos(arc * s)],
        head: u => Math.min(1, u * 2.05 / run, Math.max(0, (1.94 - u * 2.05) / 0.41)), tail: 0,
        taper: s => 0.5 + 0.5 * Math.sin(Math.PI * s),
        width: keys([0, 0.02], [0.13, 0.14 * k], [0.6, 0.09 * k], [0.86, 0.045 * k], [1, 0]),
        color: ['secondary', 'primary', 'core', 'accent'], glow: 0.46 });
    }
    for (const nearSide of [0, 1]) {
      fx.shape(crescentIce, {
        name: nearSide ? 'wings' : 'rampart', dur: span,
        pos: [0, height / 2], size: [radius * 1.06, frame],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
        p: { depth, high: height, frame, gap: opening, rind: thickness, nearSide,
          seed, facets: Math.round(facets), rough: roughness, age: u => u * span, sweep: run, lift },
      });
    }
    // Release small splinters in sequence from the shoulder of each rising face.
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const s = (j + 0.28 + 0.4 * fx.rand.next()) / 4;
        const x = sign * radius * 0.9 * Math.sin(s * arc);
        const y = depth * 0.9 * Math.cos(s * arc) + height * (0.9 - s * 0.13);
        fx.sprites({ name: 'splinters', at: run * s + lift * 0.77, emit: 0.09,
          sprite: 'shard', from: { shape: 'disc', at: [x, y], r: 0.12 },
          count: crystals * fx.intensity / 8, life: [0.32, 0.58], gravity: 6.4, drag: 1.7,
          dir: Math.PI / 2, spread: 1.6, speed: quiet ? [0.32, 0.65] : [1.1, 2.65],
          size: [0.052, 0.106], aspect: [1.3, 2.25], spin: [-4, 4], sizeOver: u => 1 - ease.in(u),
          color: ['core', 'accent', 'primary'], glow: 0.48 });
      }
    }
    fx.sound('rise', { pitch: 1.18, volume: 0.6 });
    fx.sound('shield', { at: lift * 0.85, pitch: 1.35, volume: 0.45 });
    fx.sound('sparkle', { at: run + lift * 0.75, volume: 0.52, pitch: 1.24 });
    fx.feel({ at: lift * 0.85, shake: 0.08 });
  },
});
