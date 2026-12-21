import { defineEffect, keys } from '../../core/index.ts';
import { clinkerBank, coalNewt, wick } from '../../shapes/coal-lizard-rise.ts';

function smooth(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'fire.coal-lizard-rise',
  title: 'Fire lizard rising from coals',
  category: 'fire',
  use: 'Place at the centre of a hearth when a fire familiar climbs out of the embers.',
  find: {
    en: ['fire lizard rising from coals', 'salamander emerging from embers', 'summon fire newt', 'lizard climbing out of a hearth'],
    zh: ['火蜥蜴从炭火中升起', '火蝾螈破炭而出', '召唤火蜥蜴', '余烬中现身'],
  },
  events: ['spawn', 'spawn.enemy'],
  timing: 'once', duration: 2.4,
  extent: 2.18, extentMax: 2.86, center: [0, 1.02],
  kind: 'figure', objects: ['lizard', 'coals'], elemental: true,
  params: {
    radius: { default: 1.48, min: 1.14, max: 1.74, about: 'Scale of the newt from its belly to its curled tail.' },
    rise: { default: 1.65, min: 1.23, max: 2.02, about: 'Height the belly clears above the hearth.' },
    climb: { default: 0.54, min: 0.36, max: 0.68, about: 'Fraction of the appearance spent climbing out.' },
    curl: { default: 0.42, min: 0.2, max: 0.58, about: 'Sideways sweep of the hooked tail.' },
    bedWidth: { default: 1.78, min: 1.34, max: 2.12, about: 'Half width of the bank of glowing coals.' },
    flameHeight: { default: 1.14, min: 0.62, max: 1.64, about: 'Height of the flames behind the rising lizard.' },
    sparks: { default: 32, min: 10, max: 58, about: 'Number of sparks kicked out as the feet clear the coals.' },
  },
  variants: {
    hatchling: { about: 'A little hatchling scrambles out of a small, quiet fire.', scale: 0.8, speed: 1.3,
      params: { radius: 1.16, rise: 1.3, bedWidth: 1.4, sparks: 12, flameHeight: 0.7, climb: 0.39 } },
    blueFurnace: { about: 'A blue spirit lifts high over a roaring furnace with a shower of sparks.',
      colors: ['#00bcff', '#352294', '#a6fff9', '#faffff'], params: { rise: 1.94, flameHeight: 1.62, sparks: 56, curl: 0.56 } },
    smoulder: { about: 'A heavy copper salamander pulls itself slowly out of dying embers.', speed: 0.79,
      colors: ['#e95826', '#581628', '#ffc354'], params: { climb: 0.66, radius: 1.72, flameHeight: 0.64, curl: 0.23, sparks: 16 } },
    tarPit: { about: 'A hot ember lizard hauls itself slowly out of a glossy black tar pool, barely sparking.', speed: 0.8,
      colors: ['#ff5f18', '#2b0d06', '#ffcf73', '#fff3c4'],
      params: { radius: 1.5, rise: 1.46, climb: 0.68, curl: 0.52, bedWidth: 2.02, flameHeight: 0.62, sparks: 12 },
      parts: {
        coals: { colors: ['#100e14', '#020204', '#2c303c'], glow: 0.18, saturation: 0.65, brightness: 0.9,
          stretch: [1.28, 0.58] },
        flames: { colors: ['#6a625c', '#2a2430', '#8a8078'], size: 0.8, opacity: 0.5, glow: 0.1 },
      } },
  },
  build(fx) {
    const { radius, rise, climb, curl, bedWidth, flameHeight, sparks } = fx.p as Record<
      'radius' | 'rise' | 'climb' | 'curl' | 'bedWidth' | 'flameHeight' | 'sparks', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.28);
    const stride = (u: number) => Math.sin(phase + u * (calm ? 3 : 14)) * (calm ? 0.23 : 1);
    const crest = (u: number) => smooth(u / climb);
    const height = (u: number) => k * (calm ? 0.54 + 0.52 * rise * crest(u) :
      -0.36 + (rise + 0.36) * crest(u) + 0.28 * smooth((u - climb) / (1 - climb)));
    const animal = (u: number) => radius * k * (calm ? smooth(u / 0.2) : 0.78 + 0.22 * crest(u)) * (1 - smooth((u - 0.75) / 0.24));
    const bed = (u: number) => k * smooth(u / 0.12) * (1 - smooth((u - 0.69) / 0.28));

    for (let i = -3; i <= 3; i++) {
      const x = i * 0.225 * bedWidth * k;
      const h = flameHeight * fx.rand.range(0.72, 1.3) * (1 - 0.095 * Math.abs(i));
      const a = fx.rand.range(0, 6.28);
      const burn = (u: number) => k * smooth(u / 0.24) * (1 - smooth((u - 0.52) / 0.46)) *
        (1 + (calm ? 0.035 : 0.18) * Math.sin(a + 19 * u));
      fx.shape(wick, {
        name: 'flames', at: 0.12 + Math.abs(i) * 0.035, dur: 1.94,
        pos: u => [x, h * 0.45 * burn(u)], size: [u => bedWidth * 0.236 * burn(u), u => h * 0.64 * burn(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.24,
        p: { phase: a, sway: calm ? 0.22 : 1 },
      });
    }
    // Shed sparks along the whole seam of the hearth, behind the emerging feet.
    fx.sprites({
      name: 'embers', at: 0.22 + 0.7 * climb, count: sparks * fx.intensity, emit: 0.69,
      from: { shape: 'box', w: 1.36 * bedWidth * k, h: 0.14 * k, at: [0, 0.2 * k] },
      sprite: 'spark', dir: Math.PI / 2, spread: 1.08, speed: calm ? [0.3, 0.9] : [0.9, 2.7],
      gravity: calm ? -0.55 : -1.85, drag: 1.54, life: [0.39, 0.8], velocityStretch: 0.32,
      size: [0.035 * k, 0.071 * k], sizeOver: keys([0, 0.35], [0.18, 1], [0.7, 0.57], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.76,
    });
    fx.sprites({
      name: 'cinders', at: 0.16 + 1.41 * climb, emit: 0.24, count: Math.round(sparks * fx.intensity * 0.46),
      from: { shape: 'box', w: bedWidth * 0.76 * k, h: 0.14 * k, at: [0, 0.22 * k] },
      sprite: 'shard', dir: Math.PI / 2, spread: 1.86, speed: calm ? [0.4, 1.1] : [1.5, 3.9],
      drag: 1.35, gravity: 3.9, spin: [-6, 6], life: [0.46, 0.91],
      size: [0.045 * k, 0.088 * k], sizeOver: keys([0, 0.4], [0.14, 1], [0.57, 0.7], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.32,
    });
    fx.shape(coalNewt, {
      name: 'lizard', at: 0.16, dur: 2.13, size: animal,
      pos: u => [k * (-0.28 + 0.48 * crest(u)), height(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.035,
      p: {
        turn: u => (calm ? 0.84 : 0.43 + 0.68 * smooth(u / (climb * 0.86)) - 0.44 * smooth((u - climb) / 0.34)),
        curl: u => curl + 0.066 * stride(u), stride, spots: fx.rand.range(0.88, 1.16),
        floorY: u => -height(u) / Math.max(0.001, animal(u)),
      },
    });
    fx.shape(clinkerBank, {
      name: 'coals', dur: 2.38, pos: [0, -0.04 * k], size: [u => bedWidth * bed(u), u => 0.41 * bed(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { heat: keys([0, 0.4], [0.21, 1], [0.54, 0.96], [1, 0.22]), phase },
    });
    fx.sound('fire', { volume: 0.56 });
    fx.sound('whoosh', { at: 0.16 + climb * 0.9, volume: 0.46 });
  },
});
