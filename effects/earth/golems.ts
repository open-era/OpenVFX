import { bump, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { stoneCracks, stoneRune } from '../../shapes/earth-cracks.ts';

// Seconds the whole awakening takes once the rune has flashed. The effect lasts this plus the longest wait.
const RUN = 2.2;
const DURATION = 2.7;

export default defineEffect({
  id: 'earth.golems',
  title: 'Golem kindling',
  category: 'earth',
  kind: 'glow',
  objects: [],
  use: 'A stone construct, statue or golem wakes: play it on its chest when the animating rune is lit, before it moves. Place it at the middle of the torso.',
  find: {
    en: ['golem awakening', 'golem', 'stone construct', 'statue wakes', 'rune ignite', 'animated statue', 'cracks glow', 'core kindling', 'stone heart', 'living stone'],
    zh: ['魔像苏醒', '魔像', '石像觉醒', '符文点亮', '石头裂缝发光', '岩石傀儡'],
  },
  events: ['spawn', 'spawn.enemy', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, 0],
  // Cracks run 1.5 times as far, the hollow is 1.6 times as wide, and the grit and sparks it throws off go a little
  // way past them.
  extentMax: 3.6,
  params: {
    coreRadius: { default: 1, min: 0.5, max: 1.6, about: 'Size of the hollow in the chest and the rune in it, as a share of the usual size.' },
    igniteDelay: { default: 0.3, min: 0, max: 0.5, about: 'Seconds of dark and a pinprick of light before the rune flashes; 0 flashes at once.' },
    crackGlow: { default: 1, min: 0.4, max: 2, about: 'How thick and bright the glowing cracks and the light round them are.' },
    cracks: { default: 5, min: 3, max: 8, about: 'How many cracks run out of the chest. Rounded to a whole number.' },
    reach: { default: 1, min: 0.6, max: 1.5, about: 'How far the cracks and the brightening of the stone spread, as a share of the usual reach.' },
    grit: { default: 1, min: 0, max: 3, about: 'How much grit and dust shakes off the stone as it wakes; 0 for none.' },
    throb: { default: 1, min: 0, max: 2, about: 'How strongly the light pulses once the rune is lit; 0 holds it steady.' },
    rune: { default: 0, min: 0, max: 3, about: 'Which rune is lit in the chest: 0 trident, 1 diamond cross, 2 hooked arrow, 3 ring and bar. Rounded to a whole number.' },
    leak: { default: 1, min: 0.3, max: 3, about: 'How many sparks of light leak out of the cracks.' },
  },
  variants: {
    ember: {
      about: 'A forge-fired golem: orange light pouring from seven thick cracks and plenty of sparks.',
      colors: ['#ff7a2a', '#ffc04a', '#ff3d1a', '#fff0b0'], params: { cracks: 7, crackGlow: 1.5, leak: 2.2, rune: 1 },
    },
    verdant: {
      about: 'A mossy guardian: green light through a few cracks, heavy grit and a slower, calmer pulse.',
      colors: ['#58e06c', '#b6ff8a', '#2ea84a', '#eaffd0'], params: { cracks: 4, grit: 2.6, throb: 0.5, rune: 3, igniteDelay: 0.5 },
      speed: 0.85,
    },
    arcane: {
      about: 'A sorcerer\'s construct: a big violet sigil, cracks that run far and light that surges.',
      colors: ['#a66bff', '#e0b8ff', '#5f35e0', '#ffffff'], params: { coreRadius: 1.4, reach: 1.35, throb: 1.8, rune: 2, cracks: 6 },
    },
    dormant: {
      about: 'A barely stirring statue: a small rune, a few faint cracks and no sparks, for a golem that is not yet awake.',
      colors: ['#7fc8ff', '#d4eeff', '#3a7fd0', '#ffffff'],
      params: { coreRadius: 0.6, cracks: 3, crackGlow: 0.5, reach: 0.7, throb: 0.4, igniteDelay: 0.5 }, parts: { sparks: { off: true } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const D = fx.p.igniteDelay;
    const R = fx.p.coreRadius;
    const reach = fx.p.reach;
    const lit = fx.p.crackGlow;
    const throb = fx.p.throb;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    // Light colours by role: primary is the body of the light, core the hot white root, accent the cool far end,
    // secondary the dust and the shockwave. Over a light background the theme turns core deep, so it stays readable.
    const hot: Role = 'core';
    // The pulse after the flash: a steady beat three times through the run.
    const beat = (u: number): number => 0.5 + 0.5 * Math.sin(u * TAU * 3.2);
    // The hollow's rune and rim: both grow in over the flash, then settle, throb, and shrink shut at the end.
    const runeSize = (u: number): number => {
      const pop = u < 0.05 ? 0.3 + 14 * u : u < 0.14 ? 1 + 0.5 * (1 - (u - 0.05) / 0.09) ** 2 : 1;
      const out = u > 0.78 ? ease.in(1 - (u - 0.78) / 0.22) : 1;
      return pop * out * (1 + 0.05 * throb * beat(u));
    };
    // Size of the crack quad, in units. A larger reach spreads the star out, a larger hollow starts it further out.
    const crackHalf = 2.1 * reach;
    const rimUv = Math.min(0.5, (0.55 * R) / crackHalf);
    const crackW = Math.max(0.065 * (0.6 + 0.4 * lit) * Math.sqrt(chunk) / Math.sqrt(reach), pix ? 0.1 : 0);
    const cracks = Math.round(fx.p.cracks);
    const rune = Math.round(fx.p.rune);

    // ---- the wait: one pinprick of light in the dark chest, swelling until the rune flashes
    if (D > 0.06) {
      fx.shape(glow, {
        name: 'glow', dur: D, size: (u) => (0.1 + 0.22 * ease.in(u)) * R, color: 'primary', color2: hot, glow: 1,
        alpha: (u) => (soft ? 0.25 + 0.75 * u : 1), p: { power: 1.3 },
      });
    }

    // ---- the brightening: stone lit from the middle outward
    const sheet = { at: D, dur: RUN } as const;
    if (soft) {
      fx.shape(glow, {
        name: 'glow', ...sheet, size: (u) => (0.5 + 1.9 * reach * ease.outCubic(Math.min(1, u / 0.6))) * (0.9 + 0.1 * lit),
        color: 'secondary', color2: 'primary', glow: 1,
        alpha: (u) => 0.3 * Math.min(1, lit) * (0.35 + 0.65 * Math.min(1, u / 0.12)) * (1 - ease.in(Math.max(0, (u - 0.7) / 0.3))) * (1 + 0.18 * throb * (beat(u) - 0.5)),
        p: { power: 1.7 },
      });
      fx.shape(glow, {
        name: 'glow', ...sheet, size: (u) => 0.75 * R * (0.4 + 0.6 * ease.outCubic(Math.min(1, u / 0.15))), color: 'core', color2: 'accent', glow: 1,
        alpha: (u) => 0.4 * (1 - ease.in(Math.max(0, (u - 0.5) / 0.5))), p: { power: 1.6 },
      });
    } else {
      // No soft light here: the brightening is two bands of light spreading out of the chest, drawn solid.
      for (const lag of [0, 0.2]) {
        fx.shape(solidRing, {
          name: 'glow', at: D + lag * RUN, dur: RUN * 0.4, size: 2.1 * reach * 0.82, color: lag === 0 ? 'secondary' : 'accent', color2: hot,
          p: { radius: ramp(0.22 * R, 0.8, ease.outCubic), width: keys([0, 0.02], [0.15, 0.05 * chunk], [0.8, 0.025 * chunk], [1, 0]) },
        });
      }
    }

    // The cracks: hairlines running out of the hollow, then thinning shut as the light settles.
    fx.shape(stoneCracks, {
      name: 'cracks', at: D + 0.04, dur: RUN - 0.04, size: crackHalf, color: 'primary', color2: hot, color3: 'accent', glow: 0.8,
      p: {
        reach: (u) => rimUv + (0.8 - rimUv) * ease.outCubic(Math.min(1, u / 0.5)), start: rimUv, cracks,
        width: (u) => crackW * (1 + 0.2 * throb * (beat(u) - 0.5)) * (u < 0.75 ? 1 : Math.max(0, 1 - (u - 0.75) / 0.2)),
        tilt: 0.3, bloom: lit, hot: 1,
      },
    });

    // The shock of ignition: one ring leaving the chest as the rune flashes.
    if (flat) {
      fx.shape(solidRing, {
        name: 'pulse', at: D, dur: 0.5, size: 1.2 * R + 0.5, color: 'secondary', color2: hot,
        p: { radius: ramp(0.2, 0.96, ease.outCubic), width: ramp(0.07 * chunk, 0) },
      });
    } else {
      fx.shape(glow, {
        name: 'pulse', at: D, dur: 0.18, size: 1.4 * R, color: hot, color2: 'primary', glow: 1, alpha: bump(0.2), p: { power: 1.1 },
      });
      fx.shape(solidRing, {
        name: 'pulse', at: D, dur: 0.55, size: 1.2 * R + 0.5, color: 'secondary', color2: hot,
        p: { radius: ramp(0.2, 0.96, ease.outCubic), width: ramp(0.1, 0) },
        alpha: keys([0, 0.9], [0.6, 0.6], [1, 0]),
      });
    }

    // The rune flashing awake in the hollow chest.
    fx.shape(stoneRune, {
      name: 'rune', at: D, dur: RUN, size: (u) => 0.75 * R * runeSize(u), color: hot, color2: flat ? 'secondary' : 'primary', color3: flat ? 'primary' : 'secondary', glow: 1,
      alpha: (u) => (u > 0.72 && !flat ? 1 - ease.in((u - 0.72) / 0.28) : 1) * (0.85 + 0.15 * (1 - throb * 0.5 * (1 - beat(u)))),
      p: { radius: 0.8, width: 0.1 * Math.sqrt(chunk), kind: rune, rim: 1, bloom: 1, fillIn: flat ? 0 : 0.1 },
    });

    // Light leaking out of the cracks: sparks that drift up from the chest, rising slowly.
    fx.sprites({
      name: 'sparks', at: D + 0.1, sprite: 'mote', count: 16 * fx.p.leak * n, emit: 1.2, life: [0.5, 0.95],
      from: { shape: 'disc', r: 0.9 * reach },
      dir: Math.PI / 2, spread: 2.6, speed: [0.2, 0.8], gravity: -0.8, drag: 0.5,
      size: [0.05, 0.1], sizeOver: pix ? keys([0, 0.4], [0.2, 1], [1, 0]) : bump(0.25), alphaOver: pix ? undefined : fade(0.12, 0.5),
      color: ['core', 'primary', 'accent', 'secondary'], glow: 1, wobble: { amp: 0.06, freq: 1.4 },
    });

    // Grit shaken loose as the stone stirs: dust and pebbles that fall off the body.
    fx.sprites({
      name: 'grit', at: D, sprite: 'shard', count: 14 * fx.p.grit * n, emit: 0.9, life: [0.5, 0.9],
      from: { shape: 'box', w: 1.5, h: 1.2, at: [0, 0.1] }, dir: -Math.PI / 2, spread: 2.2, speed: [0.2, 0.9], gravity: 3.2, drag: 0.4,
      size: [0.02, 0.045], sizeOver: pix ? keys([0, 1], [0.7, 1], [1, 0]) : keys([0, 0], [0.1, 1], [0.8, 0.9], [1, 0.3]), alphaOver: pix ? undefined : fade(0.08, 0.35),
      rot: [0, 6.28], spin: [-4, 4], color: ['secondary', 'secondary', 'accent'], glow: 0,
    });
    fx.sprites({
      name: 'grit', at: D, sprite: 'puff', count: 6 * fx.p.grit * n, emit: 0.7, life: [0.6, 1],
      from: { shape: 'box', w: 1.5, h: 1.2, at: [0, 0.1] }, dir: -Math.PI / 2, spread: 2.6, speed: [0.1, 0.5], gravity: 0.5, drag: 1,
      size: [0.1, 0.17], sizeOver: pix ? keys([0, 1], [0.6, 1], [1, 0]) : bump(0.3), alphaOver: pix ? undefined : fade(0.2, 0.5), alpha: 0.5,
      color: 'secondary', glow: 0,
    });

    fx.light({ name: 'glow', at: D, dur: RUN, color: 'primary', intensity: (u) => (0.4 + 1.3 * Math.min(1, u / 0.2) * (1 - ease.in(Math.max(0, (u - 0.7) / 0.3)))) * Math.min(1.4, lit), radius: 3.2 * reach });

    fx.feel({ at: D, shake: 0.1 });
    fx.sound('pop', { at: D, volume: 0.6 });
    fx.sound('rise', { at: D + 0.08, volume: 0.5 });
  },
});
