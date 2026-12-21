import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { beatCrown, horsePlinth, horseRelief } from '../../shapes/horse-carving.ts';
import { HORSE_OUTLINE, horseFloorPool, PLINTH_OUTLINE } from '../../shapes/ambient-horse-carving-depth.ts';

type Param = 'size' | 'beats' | 'decay' | 'swell' | 'locks' | 'bevel' | 'bars' | 'travel';
// The plinth's foot sits 0.859 carving radii below the shape centre. The carving now stands on the floor through
// the effect origin, so it is lifted by that amount; `center` follows at the default size so the 2D projection sits
// exactly where it did before.
const FOOT = 0.859;
const CENTER_Y = FOOT * 1.85;

export default defineEffect({
  id: 'ambient.horse-carving',
  title: 'Horse carving on the beat',
  category: 'ambient',
  use: 'Center on a music box or rhythm shrine and feed beat from 0 to 1 to make the horse carving pulse to the music instead of its built-in rhythm.',
  find: {
    en: ['horse carving pulses with music', 'carved horse head', 'rhythmic equine statue', 'music reactive wooden horse', 'horse bust', 'dancing chess knight', 'sound bars', 'pulsing bridle'],
    zh: ['随音乐脉动的马雕', '木雕马头', '骏马雕像', '节拍律动', '音乐盒木马', '发光马鞍饰纹'],
  },
  events: ['ui.target', 'world.quake'],
  timing: 'reactive', duration: 2, release: 0.56, center: [0, CENTER_Y],
  extent: 2.85, extentMax: 4.1,
  kind: 'glow', objects: ['horse', 'plinth'],
  params: {
    size: { default: 1.85, min: 1.25, max: 2.65, about: 'Half-size of the carved figure before the downbeat.' },
    beats: { default: 4, min: 2, max: 5, about: 'Whole pulses per two seconds without an external beat.' },
    decay: { default: 0.72, min: 0.32, max: 0.88, about: 'Fraction of the beat taken by the return to rest.' },
    swell: { default: 0.14, min: 0.04, max: 0.23, about: 'Fraction the carving grows as the beat strikes.' },
    locks: { default: 7, min: 4, max: 11, about: 'Number of chiseled flutes down the mane.' },
    bevel: { default: 0.053, min: 0.026, max: 0.094, about: 'Width of the polished edge around the horse in carving radii.' },
    bars: { default: 34, min: 17, max: 46, about: 'Number of radial sound bars along the arch.' },
    travel: { default: 0.17, min: 0.075, max: 0.22, about: 'Extra length of the tallest sound bars in arch radii.' },
  },
  variants: {
    walnut: { about: 'A broad walnut horse with gilded tack keeping slow time on a mantelpiece.',
      colors: ['#cf7435', '#57251b', '#ffcf70', '#fff1c9'], params: { beats: 2, locks: 5, bevel: 0.09, bars: 19, decay: 0.88 } },
    festival: { about: 'A large lacquered festival horse with tightly spaced bars and a sharp kick.',
      colors: ['#e03954', '#4c1740', '#ffb732', '#fff3c0'], params: { size: 2.3, beats: 5, swell: 0.22, bars: 45, travel: 0.21, decay: 0.4 } },
    cameo: { about: 'A small jade horse without a pedestal for a quiet music selector.',
      colors: ['#36bda2', '#125069', '#b2ffcd'], params: { size: 1.35, swell: 0.05, travel: 0.08, locks: 10 }, parts: { plinth: { off: true } } },
  },
  build(fx) {
    const { size, beats, decay, swell, locks, bevel, bars, travel } = fx.p as Record<Param, number>;
    const grain = fx.rand.range(0, TAU);
    const count = Math.round(beats);
    const radius = size * Math.sqrt(fx.intensity);
    // Height of the plinth foot's floor contact in the effect's own space, and the resting lift of the carving.
    const base = FOOT * radius;
    const pulse = (u: number) => {
      const phase = u * count - Math.floor(u * count);
      const tap = phase < 0.12 ? ease.outCubic(phase / 0.12) : (1 - clamp01((phase - 0.12) / decay)) ** 2;
      const value = clamp01(fx.input('beat', tap));
      return fx.reduced ? 0.22 + 0.16 * value : value;
    };
    const close = { size: (u: number) => 1 - ease.smooth(clamp01(u / 0.83)) };
    // The carving stands on the floor mark and swells upward from its foot instead of growing down through the floor.
    const lift = (u: number) => base + FOOT * radius * swell * pulse(u);
    const scale = (u: number) => radius * (1 + swell * pulse(u));
    const carvingDepth = 0.28;
    const plinthDepth = 0.38;
    const carving = { size: scale, pos: (u: number): [number, number, number] => [0, lift(u), (carvingDepth * 0.5 + 0.006) * scale(u)], facing: 'upright' as const, glow: 0, close };
    const plinthFace = { size: scale, pos: (u: number): [number, number, number] => [0, lift(u), (plinthDepth * 0.5 + 0.006) * scale(u)], facing: 'upright' as const, glow: 0, close };

    // The floor under the plinth: a pool of warm light, the socle's contact shadow and ripples travelling outward on
    // each beat, lying flat on the ground (space: 'ground'). The carving itself stays upright above it.
    const poolPos: [number, number] = [-0.11 * radius, 0.02 * radius];
    fx.shape(horseFloorPool, {
      name: 'horse', space: 'ground', pos: poolPos,
      size: [(u: number) => radius * 1.0 * (1 + 0.06 * pulse(u)), (u: number) => radius * 0.38 * (1 + 0.1 * pulse(u))],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      close: { size: (u: number) => 1 - ease.smooth(clamp01(u / 0.55)) },
      p: { beat: pulse, seed: grain, foot: fx.partOff('plinth') ? 0 : 1 },
    });
    fx.shape(beatCrown, { name: 'soundBars', pos: [0, base, -0.06 * radius], facing: 'upright', size: radius * 1.54, color: 'secondary', color2: 'accent', color3: 'core',
      glow: 0.32, close, p: { bars: Math.round(bars), beat: pulse, travel, seed: grain } });
    // Solid extruded horse carving and plinth stand upright on the floor in 3D behind the detailed relief faces.
    // Slightly inset silhouettes keep the 2D flat view identical beneath the opaque carved relief shapes.
    const meshClose = { size: (u: number) => 1 - ease.smooth(clamp01(u / 0.48)) };
    fx.mesh({
      name: 'horse', size: scale, pos: [0, 0, base], close: meshClose,
      geometry: { kind: 'extrude', outline: HORSE_OUTLINE, depth: carvingDepth, bevel: 0.025 },
      color: 'secondary', color2: 'primary', color3: 'accent', emissive: 0.14, rim: 0.55, fallback: 'none',
    });
    fx.mesh({
      name: 'plinth', size: scale, pos: [0, 0, base], close: meshClose,
      geometry: { kind: 'extrude', outline: PLINTH_OUTLINE, depth: plinthDepth, bevel: 0.02 },
      color: 'secondary', color2: 'primary', color3: 'accent', emissive: 0.1, rim: 0.45, fallback: 'none',
    });
    fx.shape(horseRelief, { ...carving, name: 'horse', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { beat: pulse, grain, locks: Math.round(locks), depth: bevel } });
    fx.shape(horsePlinth, { ...plinthFace, name: 'plinth', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { beat: pulse, cuts: Math.round(bars / 5) } });

    // Gilded motes lift off the arch and carving through a real depth volume around them; they rise, swirl and
    // answer the scene's gravity and wind.
    fx.field({
      name: 'soundBars', sprite: 'mote', rate: 28 * fx.intensity, life: [0.7, 1.45],
      from3d: { shape: 'box', at: [-0.05 * radius, base + 0.25 * radius, 0], w: 1.7 * radius, h: 1.7 * radius, d: 0.6 * radius },
      dir: Math.PI / 2, spread: 1.05, tilt: 0.55,
      speed: [0.03 * radius, 0.2 * radius], drag: 1.4, dragZ: 1.2,
      gravity: -0.22 * radius,
      flow: { strength: 0.1 * radius, scale: 0.5, scroll: 0.9, z: 0.1 },
      size: [0.045 * radius, 0.105 * radius],
      sizeOver: keys([0, 0], [0.14, 1], [0.68, 0.82], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });

    // Two beat-driven lights spill the carving's glow across the floor around it: the warm key at the chest and the
    // cool accent from the arch of bars.
    const fadeOut = { alpha: (u: number) => 1 - ease.smooth(clamp01(u / 0.83)) };
    fx.light({ name: 'horse', color: 'primary', pos: [-0.05 * radius, base + 0.35 * radius], radius: 2.5 * radius,
      intensity: (u: number) => 0.4 + 1.05 * pulse(u), close: fadeOut });
    fx.light({ name: 'soundBars', color: 'accent', pos: [0, base + 0.95 * radius], radius: 2.2 * radius,
      intensity: (u: number) => 0.2 + 0.7 * pulse(u), close: fadeOut });

    fx.sound('hit', { volume: 0.28, pitch: 0.72 });
  },
});
