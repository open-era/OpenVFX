import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Particle } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

/** Speed the horse runs at, in units a second: how far apart in time one hoof strike is from the next. */
const PACE = 8;
/** Gravity the clods fall with at weight 1, in units a second squared. */
const G = 14;
// Where the clods fly: up and back (the horse runs toward +x), in radians, 0 along +x.
const BACK = Math.PI * 0.72;

/** A clod that drops to the ground sinks into it and is gone: its size shrinks to nothing over the last 0.3 units. */
function land(p: Particle): void {
  if (p.y < 0.2) p.size *= Math.max(0, (p.y + 0.1) / 0.3);
}

export default defineEffect({
  id: 'ambient.horses',
  title: 'Clod kick from hooves',
  category: 'ambient',
  kind: 'spray',
  objects: [],
  use: 'A horse gallops over soft ground (sand, mud, turf): play it at the hooves, facing right, and it kicks clods back from each stride. Flip it with mirror for a horse running left.',
  find: {
    en: ['clod kick', 'horse hooves', 'galloping', 'hoof dirt', 'mud spray', 'kicked up dirt', 'horse riding', 'sand kick', 'turf', 'stampede', 'dust trail'],
    zh: ['马蹄', '泥块', '奔马', '踢起泥土', '马蹄扬尘', '策马', '沙土飞溅'],
  },
  events: ['footstep', 'dash'],
  timing: 'once',
  duration: 2,
  extent: 4.4,
  // The kick reaches 8 units back and the strides 11 forward at most (5 strides 2.4 apart); the square is centred between.
  center: [0.4, 1.3],
  extentMax: 11,
  source: 'horses/clod-kick-from-shoes',
  params: {
    strides: { default: 3, min: 1, max: 5, about: 'Hoof strikes in the run, each kicking its own fan of clods. Rounded to a whole number.' },
    reach: { default: 1.6, min: 0.8, max: 2.4, about: 'Distance covered between one strike and the next, in units: a longer reach is a faster, longer-striding gallop.' },
    clods: { default: 9, min: 2, max: 16, about: 'Clods thrown from each strike.' },
    weight: { default: 1, min: 0.5, max: 2, about: 'How heavy the clods are: light ones are small and loft high, heavy ones are big, fly low and drop fast.' },
    fan: { default: 0.9, min: 0.3, max: 1.6, about: 'How wide the fan of clods opens, in radians: 0.3 a tight jet, 1.6 a broad spray.' },
    kick: { default: 1, min: 0.6, max: 1.6, about: 'How hard each hoof flicks: the speed the clods leave at, as a share of the usual.' },
    grit: { default: 22, min: 0, max: 40, about: 'Fine grit and wet sand thrown with each strike; 0 for none.' },
    dust: { default: 4, min: 0, max: 8, about: 'Puffs of dust rolling back from each strike; 0 for none.' },
  },
  variants: {
    mud: {
      about: 'Wet dark mud after rain: fewer, much heavier clods that fly low and splat, with no dust.',
      colors: ['#b0763a', '#7a4a22', '#e0b27a'], params: { weight: 1.9, clods: 8, kick: 0.9, dust: 0, grit: 12 }, parts: { dust: { off: true } },
    },
    desert: {
      about: 'Dry desert sand: light pale grit that lofts high in a wide fan, with big soft dust puffs.',
      colors: ['#e6c27a', '#c99a4b', '#fff1c8'], params: { weight: 0.55, fan: 1.4, grit: 36, dust: 7, clods: 4, kick: 1.2 },
    },
    snow: {
      about: 'A horse ploughing through powder: white spray in a tight jet, no heavy clods.',
      colors: ['#8cc8f5', '#3f8fd6', '#ffffff'], params: { weight: 0.6, fan: 0.5, grit: 40, clods: 3, dust: 5 },
    },
    charge: {
      about: 'A full cavalry charge: five long strides, big heavy clods and a hard kick.',
      params: { strides: 5, reach: 2.2, clods: 12, weight: 1.4, kick: 1.5 }, pitch: 0.8,
    },
    trot: {
      about: 'A slow trot: three short strides with a few small clods and little dust.',
      params: { strides: 3, reach: 1, clods: 5, weight: 0.8, kick: 0.8, grit: 10, dust: 2 }, volume: 0.7,
    },
    tumblingClods: {
      about: 'Big dark dirt clods tumbling and scattering wide from a hoof strike, with no grit or dust to hide them.',
      colors: ['#8a5a30', '#5e3a1a', '#d9a86c'], speed: 0.6, scale: 1.6,
      params: { strides: 2, reach: 1.4, clods: 16, weight: 1.7, fan: 1.6, kick: 1.1, grit: 0, dust: 0 },
      parts: { grit: { off: true }, dust: { off: true }, glints: { off: true }, light: { off: true }, clods: { size: 1.3 } },
    },
    dustRibbon: {
      about: 'A continuous low ribbon of fine hoof dust trailing along a dry lane, with no heavy clods.',
      colors: ['#9e7b54', '#c7a478', '#e2c99e'], speed: 0.7, density: 1.5, stretch: [1.15, 0.6], glow: 0.1, volume: 0.55,
      params: { strides: 5, reach: 0.8, clods: 2, weight: 1.5, fan: 0.35, kick: 0.6, grit: 18, dust: 8 },
      parts: { clods: { off: true }, glints: { off: true }, light: { off: true }, dust: { size: 1.65 }, grit: { size: 0.75 }, scuff: { size: 0.75 } },
    },
    turfLanding: {
      about: 'A single landing tears up the turf, flinging brown soil clumps and green grass blades into the air.',
      colors: ['#ba753b', '#78ba39', '#a1c255'], glow: 0, speed: 0.85, stretch: [1, 1.2],
      params: { strides: 1, clods: 13, weight: 1.3, fan: 1.6, kick: 1.05, grit: 16, dust: 0 },
      parts: { clods: { size: 1.8 }, grit: { size: 1.75 }, scuff: { off: true }, dust: { off: true }, glints: { off: true }, light: { off: true } },
    },
    tornTurf: {
      about: 'One heavy impact tears a wide fast spray of dark sod chunks and bright green grass blades off the turf.',
      colors: ['#8a5528', '#58b832', '#e6f280'], glow: 0.6, scale: 1.45, speed: 0.95,
      params: { strides: 1, clods: 16, weight: 1.55, fan: 1.6, kick: 1.5, grit: 38, dust: 0 },
      parts: { dust: { off: true }, glints: { off: true }, light: { off: true }, clods: { size: 2 }, grit: { size: 2 } },
    },
    dryingMud: {
      about: 'Crusted drying mud kicking up clods, dry grit and dusty puffs from the ground.',
      colors: ['#8c633b', '#b89264', '#dbc39a'], speed: 0.75, scale: 1.45, glow: 0.2,
      params: { strides: 2, reach: 0.8, clods: 12, weight: 1.35, fan: 1.35, kick: 1.05, grit: 30, dust: 6 },
      parts: { glints: { off: true }, light: { off: true }, scuff: { size: 0.85 }, clods: { size: 1.2 }, grit: { size: 1.15 }, dust: { size: 1.3 } },
    },
    beakPecks: {
      about: 'A bird pecking at a wet riverbank: each small strike knocks a few dark wet clods loose, with no dust.',
      colors: ['#6b5238', '#4a3826', '#c9b08a'], speed: 0.6, scale: 0.9, glow: 0.35,
      params: { strides: 4, reach: 1, clods: 9, weight: 0.9, fan: 0.9, kick: 0.8, grit: 16, dust: 0 },
      parts: { dust: { off: true }, clods: { size: 1.4 }, scuff: { size: 0.6 }, glints: { size: 0.8 } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const strides = Math.max(1, Math.round(fx.p.strides));
    const w = fx.p.weight;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const kick = fx.p.kick;
    // Heavy clods are bigger, fall faster and so land sooner: their lives shrink with their gravity, so they have just
    // reached the ground (and are gone) when they end, never fall through it.
    const pull = 0.5 + 0.5 * w;
    const fly = 1 / Math.sqrt(pull);
    const speed = (a: number, b: number): [number, number] => [(a * kick) / (0.8 + 0.2 * w), (b * kick) / (0.8 + 0.2 * w)];
    const big = 0.6 + 0.4 * w;
    const half = fx.p.fan / 2;

    for (let k = 0; k < strides; k++) {
      const t = (k * fx.p.reach) / PACE;
      const at: [number, number] = [k * fx.p.reach, 0];
      // The fan of clods: chunky shards thrown up and back, each a little different in size and speed.
      fx.sprites({
        name: 'clods', at: t, sprite: 'shard', count: fx.p.clods * n, emit: 0.03, life: [0.7 * fly, 0.95 * fly], from: { shape: 'disc', r: 0.1, at },
        dir: BACK, spread: fx.p.fan, speed: speed(5.5, 9), gravity: G * pull, drag: 0.2, size: [0.15 * big, 0.28 * big], aspect: [1, 1.5],
        spin: [-9, 9], sizeOver: keys([0, 1], [0.8, 0.9], [1, 0]), color: 'primary', glow: 0.6, each: land,
      });
      // Wet sand and grit, thrown faster and farther than the clods in a tighter fan.
      fx.sprites({
        name: 'grit', at: t, sprite: 'mote', count: fx.p.grit * n, emit: 0.05, life: [0.5 * fly, 0.8 * fly], from: { shape: 'disc', r: 0.15, at },
        dir: BACK, spread: fx.p.fan * 1.15, speed: speed(3, 8), gravity: 11 * pull, drag: 0.6, size: [0.09, 0.14], sizeOver: fall(0.2),
        color: 'secondary', glow: 0.5, aspect: [1.6, 3], rot: 'velocity', each: land,
      });
      // The few clods that catch the low light flash as they turn.
      fx.sprites({
        name: 'glints', at: t + 0.02, sprite: 'flare', count: Math.max(1, Math.round(fx.p.clods * 0.3)) * n, emit: 0.03, life: [0.4, 0.6],
        from: { shape: 'disc', r: 0.1, at }, dir: BACK, spread: fx.p.fan * 0.8, speed: speed(4, 6.5), gravity: G * pull, drag: 0.2, size: [0.13, 0.2],
        sizeOver: keys([0, 0], [0.2, 1], [0.7, 0.8], [1, 0]), spin: [-6, 6], color: 'core', glow: 1, each: land,
      });
      // Dust rolling back along the ground, rising slowly.
      fx.sprites({
        name: 'dust', at: t, sprite: 'puff', count: fx.p.dust * n, emit: 0.06, life: [0.5, 0.8], from: { shape: 'box', w: 0.3, h: 0.1, at },
        dir: Math.PI * 0.9, spread: 0.5, speed: [1.2, 2.6], gravity: -0.6, drag: 1.4, size: [0.3, 0.45], sizeOver: flat ? keys([0, 0.5], [0.3, 1], [1, 0]) : bump(0.3),
        alphaOver: flat ? undefined : fade(0.1, 0.8), color: 'accent', glow: 0,
      });
      // The hoof's dent: a ring of disturbed ground spreading from the strike.
      if (flat) {
        fx.shape(solidRing, {
          name: 'scuff', at: t, dur: 0.3, space: 'ground', pos: at, size: 0.9, color: 'primary', color2: 'accent', glow: 0,
          p: { radius: ramp(0.2, 0.8, ease.outCubic), width: ramp(0.14 * fx.look.chunk, 0) },
        });
      } else {
        fx.shape(ring, {
          name: 'scuff', at: t, dur: 0.3, space: 'ground', pos: at, size: 0.9, color: 'primary', color2: 'accent', glow: 0.3, alpha: fall(0.5, ease.out),
          p: { radius: ramp(0.2, 0.8, ease.outCubic), width: ramp(0.14, 0.03), bloom: 0.4 },
        });
      }
      if (soft) {
        fx.shape(glow, { name: 'light', at: t, dur: 0.2, pos: [at[0], 0.15], size: 0.7, color: 'core', color2: 'primary', glow: 1, alpha: ramp(0.45, 0, ease.out) });
      }
      fx.sound('hit', { at: t, volume: 0.35, pitch: 0.6 });
    }
  },
});
