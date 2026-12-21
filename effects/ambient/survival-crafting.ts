import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { cracks } from '../../shapes/ambient-cracks.ts';
import type { Curve } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.survival-crafting',
  title: 'Stone chip spray',
  category: 'ambient',
  kind: 'spray',
  objects: [],
  use: 'A tool strikes a rock, ore or boulder in a survival or crafting game. Play it on the rock face at the point of the blow, aimed along +x.',
  find: {
    en: ['stone chip spray', 'rock chips', 'mining hit', 'pickaxe strike', 'boulder crack', 'resource node hit', 'stone debris', 'rubble spray'],
    zh: ['碎石飞溅', '岩石碎片', '挖矿打击', '镐击', '岩石裂纹', '资源点受击'],
  },
  events: ['break.stone', 'hit.light', 'hit.heavy'],
  timing: 'once',
  duration: 1.35,
  extent: 3.9,
  // At chipSpeed 12 the fastest chips fly about 6 units, and the cracks at reach 1.8 span 2 units.
  extentMax: 8,
  elemental: true,
  source: 'survival-crafting/stone-chip-spray',
  params: {
    chips: { default: 14, min: 4, max: 36, about: 'How many stone chips pop out of the rock: few big bites or a heavy shower.' },
    spread: { default: 1.7, min: 0.4, max: 6.28, about: 'Width of the fan the chips fly in, in radians: 0.4 a tight jet, 6.28 all round.' },
    chipSpeed: { default: 9, min: 4, max: 13, about: 'Top speed of the chips in units per second; the slowest go half of it. Faster chips fly further.' },
    chipSize: { default: 1, min: 0.6, max: 1.9, about: 'How big each chip is: 0.6 gravel, 1.9 fist-sized lumps.' },
    dust: { default: 10, min: 0, max: 24, about: 'How many puffs of rock dust rise from the strike; 0 for none.' },
    dustLife: { default: 0.7, min: 0.25, max: 1.1, about: 'How long the dust hangs in the air, in seconds.' },
    crackReach: { default: 1.4, min: 0.7, max: 2.2, about: 'How far the cracks run across the rock face, in units.' },
    cracks: { default: 6, min: 3, max: 8, about: 'How many cracks split out of the strike point.' },
    scarLife: { default: 0.8, min: 0.3, max: 1.2, about: 'How long the dull scar of the cracks stays on the rock before it is gone, in seconds.' },
    grit: { default: 12, min: 0, max: 30, about: 'How many fine specks of grit are flung out with the chips; 0 for none.' },
  },
  variants: {
    granite: {
      about: 'Plain grey granite: grey chips and dust and a pale flash, for a boulder in any world.',
      colors: { core: '#f4f4f2', primary: '#a8aaae', secondary: '#6c6f76', accent: '#8f9298' },
    },
    ore: {
      about: 'Striking ore: a few big gold-flecked lumps fly in a tight fan, with a long bright crack and little dust.',
      colors: { core: '#fff3b0', primary: '#ffc83a', secondary: '#8a5a2b', accent: '#c8cdd6' },
      params: { chips: 8, chipSize: 1.7, spread: 1, crackReach: 1.4, dust: 4, grit: 20 }, shake: 1.3,
    },
    pebbles: {
      about: 'A light tap in clay brown: a small spray of tiny pebbles and a short-lived scratch.',
      colors: { core: '#ffe2b8', primary: '#d9822b', secondary: '#8a4a1c', accent: '#b9b2a6' },
      params: { chips: 18, chipSize: 0.9, chipSpeed: 6, spread: 2.4, crackReach: 0.9, cracks: 4, scarLife: 0.6, dust: 6, dustLife: 0.5, grit: 26 },
    },
    avalanche: {
      about: 'A shattering blow: a heavy shower of big chips thrown all round, wide cracks, thick drifting dust and a long dark scar.',
      params: { chips: 34, chipSize: 1.5, spread: 6.28, chipSpeed: 10, crackReach: 1.6, cracks: 8, dust: 22, dustLife: 1, scarLife: 1.1 },
      shake: 2, parts: { dust: { size: 1.3 } },
    },
    glinting: {
      about: 'Shattered quartz rock: big crystal shards catch the light and darken in turn as they tumble, with sparkling grit and little dust.',
      colors: { core: '#d9f2ff', primary: '#3f9fd9', secondary: '#254a72', accent: '#e0a33a' },
      params: { chips: 22, chipSize: 1.85, chipSpeed: 10, spread: 2.6, crackReach: 1.1, cracks: 4, dust: 2, dustLife: 0.4, scarLife: 0.55, grit: 24 },
      glow: 1.5, gravity: 0.7,
      parts: {
        chips: {
          glow: 2.6, brightness: 1.1,
          colors: [
            { at: 0, color: '#b9e3fb' }, { at: 0.12, color: '#3f7fae' }, { at: 0.25, color: '#f2b94b' },
            { at: 0.37, color: '#315d80' }, { at: 0.5, color: '#8fd0f2' }, { at: 0.62, color: '#3a6e93' },
            { at: 0.75, color: '#e0a33a' }, { at: 0.88, color: '#375f83' }, { at: 0.96, color: '#f2c060' }, { at: 1, color: '#34516e' },
          ],
        },
        grit: {
          glow: 2.4, brightness: 1.2,
          colors: [{ at: 0, color: '#ffd27a' }, { at: 0.4, color: '#e0a33a' }, { at: 0.7, color: '#ffe6a8' }, { at: 1, color: '#3f7fae' }],
        },
        dust: { opacity: 0.3, density: 0.5 },
        flash: { size: 0.8, opacity: 0.8, glow: 1.1 },
        cracks: { opacity: 0.4 },
        scar: { opacity: 0.65 },
      },
    },
    shedding: {
      about: 'A standing stone wall shedding dusty chips: no strike flash or cracks, just a slow trickle of small fragments and thick drifting dust dropping down.',
      colors: { core: '#f7efe2', primary: '#c9bca6', secondary: '#a89882', accent: '#cfc2ad' },
      params: { chips: 36, chipSize: 1.15, chipSpeed: 4.8, spread: 2, dust: 24, dustLife: 1.1, grit: 30 },
      gravity: 1.25, shake: 0.25, hitstop: 0, glow: 0.6, light: 0.5,
      parts: {
        flash: { off: true },
        cracks: { off: true },
        scar: { off: true },
        dust: { size: 1.6, density: 1.35, opacity: 0.95 },
        chips: { size: 1.05, density: 1.1, brightness: 1.15, glow: 1.4 },
        grit: { size: 1.3, density: 1.2 },
      },
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const reach = fx.p.crackReach;
    // Flat themes enlarge small marks; dust puffs are already big, so keep part of that back.
    const P = 1 / Math.sqrt(fx.look.chunk);
    // Soft styles draw a chip as a light spot: make it larger so it reads as a lump.
    const soft = fx.look.edge > 0.2 ? 1.45 : 1;
    const quad = reach * 1.2;
    // The cracks and their scar are one pattern of cracks (the shape pins it to the play), a flash then a dull stain.
    const crackLook = (grow: Curve, width: Curve): Record<string, Curve> => ({
      branches: Math.round(fx.p.cracks), reach: reach / quad, grow, width, jag: 1, turn: 0.3, pit: 0.09,
    });

    // The pop: a short star at the strike that snaps open and is gone in a few frames.
    fx.shape(burst, {
      name: 'flash', dur: 0.13, size: ramp(0.35 * k, 0.8 * k, ease.outExpo), rot: fx.rand.angle(), color: 'core', color2: 'primary',
      alpha: fall(0.4), glow: 0.9, p: { spikes: 8, sharp: 2.4, inner: ramp(0.3, 0.1), jitter: 0.5 },
    });

    // Cracks: split open at once, blazing, and gone to the scar within a few frames.
    fx.shape(cracks, {
      name: 'cracks', dur: 0.3, size: quad * k, color: 'core', color2: 'primary', alpha: fall(0.5, ease.out), glow: 1,
      p: crackLook(ramp(0.25, 1, ease.outExpo), ramp(0.22, 0.13)),
    });

    // The scar: the same cracks, dull and thin, left on the rock until it fades.
    fx.shape(cracks, {
      name: 'scar', at: 0.12, dur: fx.p.scarLife, size: quad * k, color: 'secondary', color2: 'secondary',
      alpha: keys([0, 0.8], [0.55, 0.65], [1, 0]), glow: 0.3,
      p: crackLook(1, ramp(0.13, 0.07)),
    });

    // Chips thrown out in a fan, falling as they go.
    const top = fx.p.chipSpeed;
    fx.sprites({
      name: 'chips', sprite: 'shard', count: fx.p.chips * fx.intensity, emit: 0.03, life: [0.55, 0.95],
      dir: 0, spread: fx.p.spread, speed: [top * 0.5, top], drag: 1.8, gravity: 9,
      size: [0.12 * fx.p.chipSize * soft, 0.24 * fx.p.chipSize * soft], aspect: [1, 1.7], rot: [0, 6.28], spin: [-9, 9],
      sizeOver: fall(0.25), color: ['core', 'primary', 'secondary', 'accent'], glow: 0.3,
    });

    // Fine grit, quick and short.
    if (fx.p.grit >= 1) {
      fx.sprites({
        name: 'grit', sprite: 'mote', count: fx.p.grit * fx.intensity, emit: 0.04, life: [0.25, 0.5],
        dir: 0, spread: fx.p.spread * 1.15, speed: [top * 0.5, top * 1.1], drag: 3, gravity: 8,
        size: [0.04, 0.07], sizeOver: fall(0.3), color: ['core', 'primary', 'secondary'], glow: 0.5,
      });
    }

    // Dust: soft puffs that billow out of the strike, drift up and thin out.
    if (fx.p.dust >= 1) {
      const dl = fx.p.dustLife;
      fx.sprites({
        name: 'dust', sprite: 'puff', at: 0.03, count: fx.p.dust * fx.intensity, emit: 0.08, life: [0.7 * dl, dl],
        from: { shape: 'disc', r: 0.25 }, dir: 0.6, spread: 3.4, speed: [0.5, 1.8], drag: 2.2, gravity: -1.2,
        size: [0.22 * P, 0.38 * P], sizeOver: ramp(0.6, 1.5, ease.outCubic), rot: [0, 6.28], spin: [-0.8, 0.8],
        color: ['secondary', 'accent', 'secondary'], alpha: 0.7, alphaOver: bump(0.18), glow: 0.1,
      });
    }

    // A low warm glow at the strike for the soft styles.
    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'flash', dur: 0.2, size: ramp(0.7 * k, 1.3 * k, ease.outCubic), color: 'primary', color2: 'core',
        alpha: keys([0, 0.5], [1, 0]), glow: 1, p: { power: 1.8 },
      });
    }

    fx.light({ name: 'light', dur: 0.2, color: 'primary', intensity: fall(0), radius: 2.5 });
    fx.feel({ shake: 0.14, hitstop: 40 });
    fx.sound('hit');
  },
});
