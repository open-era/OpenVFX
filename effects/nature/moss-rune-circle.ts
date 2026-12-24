import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Closing, Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { mossRing, mossSigil, runeBand } from '../../shapes/moss-rune-circle.ts';

type Params = 'radius' | 'runes' | 'band' | 'sweep' | 'thickness' | 'tufts' | 'sprigs' | 'spores' | 'rough';

// Three seconds: a whole number of drawings in toon (45 at 15 fps) and pixel (36 at 12 fps), and the longest
// spore life (1 s) divides it cleanly.
const PERIOD = 3;
// Gentle bloom-in while the circle takes hold on the floor.
const ATTACK = 0.45;
// Seconds the circle takes to dispel after stop().
const RELEASE = 0.8;
// The outer rim circle inside the quad, leaving room for glow halos so the quad edge is never visible.
const DISC = 0.86;
const MOSS_OUTER = 0.82;

function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const Q = R / DISC;
  const band = fx.p.band;
  const runes = Math.max(3, Math.round(fx.p.runes));
  const sweep = calm ? 0 : Math.round(fx.p.sweep);
  const thick = fx.p.thickness;
  const tufts = Math.max(1, Math.round(fx.p.tufts));
  const sprigs = Math.max(1, Math.round(fx.p.sprigs));
  const spores = fx.p.spores;
  const rough = fx.p.rough;
  const phase = fx.rand.next();
  const mossPhase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const main: Role = fx.look.element || fx.recoloured() ? 'primary' : 'good';
  const solid = flat ? 1 : 0;
  const lineBoost = flat ? Math.min(fx.look.chunk, 1.35) : 1;

  const inner = MOSS_OUTER - band;
  const runeMid = MOSS_OUTER - band * 0.5;
  const room = Math.min(0.135, band * 0.48);
  const sigilRing = Math.max(0.22, inner - 0.06);
  const sigilSize = (sigilRing / 0.36) * 0.72;
  const ringR = runeMid * Q;
  const riseH = 0.72 * R;

  // Closing curves on stop(): the moss recedes back into its inner rim, the runes thin out, the sigil dims, the
  // pulse ring thins away and the clumps, sprigs and spores shrink to nothing well before the release ends.
  const mossClose: Closing = {
    size: ramp(1, 1.02, ease.out),
    alpha: keys([0, 1], [0.45, 1], [0.9, 0]),
    p: { grow: keys([0, 1], [0.15, 1], [0.9, 0]) },
  };
  const runeClose: Closing = {
    size: ramp(1, 1.035, ease.out),
    alpha: keys([0, 1], [0.4, 1], [0.85, 0]),
    p: { power: keys([0, 1], [0.28, 1], [0.85, 0]) },
  };
  const sigilClose: Closing = {
    size: ramp(1, 1.03, ease.out),
    alpha: keys([0, 1], [0.35, 1], [0.8, 0]),
    p: { power: keys([0, 1], [0.24, 1], [0.8, 0]) },
  };
  const pulseClose: Closing = {
    size: ramp(1, 1.03, ease.out),
    alpha: keys([0, 1], [0.3, 1], [0.7, 0]),
    p: { width: keys([0, 1], [0.35, 1], [0.7, 0]) },
  };
  const growClose: Closing = { size: keys([0, 1], [0.35, 1], [0.82, 0]) };

  // ---- Soft ground glow pool (soft styles only: in a flat style a see-through glow would be a solid patch).
  if (soft) {
    fx.shape(glow, {
      name: 'glow', space: 'ground', size: Q, color: 'primary', color2: 'secondary', glow: 0.5,
      alpha: (u) => 0.07 + (calm ? 0.02 : 0.035 * Math.pow(0.5 + 0.5 * Math.cos(TAU * (u + phase)), 2)),
      p: { radius: 0.96, power: 2.0 },
      close: { size: ramp(1, 1.04, ease.out), alpha: keys([0, 1], [0.6, 0]) },
    });
  }

  // ---- The moss circle itself, creeping outwards from its inner rim as the play opens.
  fx.shape(mossRing, {
    name: 'moss', space: 'ground', size: Q, color: main, color2: 'accent', color3: 'secondary',
    glow: 0, p: { outer: MOSS_OUTER, band, rough, clumps: 1, grow: 1, phase: mossPhase },
    close: mossClose,
  });

  // ---- Mossy 3D clumps standing around the ring; their facets catch the scene light.
  fx.mesh({
    name: 'moss', geometry: 'chunks', count: Math.max(1, Math.round(tufts * fx.intensity)),
    radius: 0.79 * Q, pos: [0, 0, 0], variation: 0.42,
    size: 0.07 * Q, spin: 0, speed: 0, lift: 0, gravity: 0, rot: phase * TAU,
    color: main, color2: 'secondary', color3: 'accent', rim: 0.1, emissive: soft ? 0.02 : 0.01,
    fallback: 'none', close: growClose,
  });

  // ---- Short grass-like moss sprigs poking up between the clumps.
  fx.mesh({
    name: 'moss', geometry: 'spikes', count: Math.max(1, Math.round(sprigs * fx.intensity)),
    radius: 0.805 * Q, pos: [0, 0, 0], variation: 0.48,
    size: 0.12 * Q, spin: 0, speed: 0, lift: 0, gravity: 0, rot: (phase * 0.61 + 0.2) * TAU,
    color: main, color2: 'secondary', color3: 'accent', rim: 0.12, emissive: soft ? 0.03 : 0.01,
    fallback: 'none', close: growClose,
  });

  // ---- Carved runes around the moss band, lit in turn by a travelling highlight.
  fx.shape(runeBand, {
    name: 'runes', space: 'ground', size: Q, color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.38 : 0.22,
    p: {
      outer: DISC, band: runeMid, room, glyphs: runes, scale: 1, sweep, phase,
      stroke: 0.0195 * thick * lineBoost, rim: 0.0125 * thick * lineBoost, power: 1, solid,
    },
    close: runeClose,
  });

  // ---- Sprout sigil in the open centre of the circle.
  fx.shape(mossSigil, {
    name: 'sigil', space: 'ground', size: Q, color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.45 : 0.22,
    p: { ring: sigilRing, stroke: 0.0125 * thick * lineBoost, size: sigilSize, power: 1, phase, solid },
    close: sigilClose,
  });

  // ---- A glowing pulse ring that rolls out across the moss, once per loop.
  fx.shape(ring, {
    name: 'pulse', space: 'ground', size: Q, color: 'primary', color2: 'core', glow: soft ? 0.5 : 0.22,
    p: {
      radius: calm ? 0.6 : (u: number): number => 0.3 + 0.58 * ease.outCubic(u),
      width: keys([0, 0], [0.16, 0.06], [1, 0]),
      bloom: 0.85,
    },
    close: pulseClose,
  });

  // ---- Glowing spores drifting up off the moss ring. They are born on a ring in the ground plane, drift
  // outward and lift off the floor through depthOffset in the floor view; flat views keep them on the ring.
  const sporeColors: readonly Role[] = ['core', 'accent', 'primary'];
  fx.sprites({
    name: 'spores', sprite: 'mote', space: 'ground', rate: spores * fx.intensity, life: [0.6, 1],
    from: { shape: 'ring', r: ringR }, speed: [0.03, 0.16], drag: 0.8,
    size: [0.05, 0.1], sizeOver: keys([0, 0.14], [0.24, 1], [0.74, 0.88], [1, 0]),
    alphaOver: fade(0.18, 0.42), wobble: calm ? undefined : { amp: 0.022, freq: 1.1 },
    color: sporeColors, glow: 0.65,
    depthOffset: (p) => riseH * (0.06 + 0.94 * p.u) + (calm ? 0 : Math.sin(p.age * 2.4 + p.r[0] * TAU) * 0.03 * R),
    close: { size: keys([0, 1], [0.3, 1], [0.78, 0]) },
  });

  // ---- Soft ground light following the breathing glow.
  fx.light({
    name: 'glow', color: 'primary', pos: [0, 0.22], radius: R * 2.5,
    intensity: (u) => 0.2 + (calm ? 0.04 : 0.07 * Math.pow(0.5 + 0.5 * Math.cos(TAU * (u + phase)), 2)),
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.3, pitch: 0.82 });
  fx.sound('sweep', { when: 'stop', volume: 0.38, pitch: 1.15 });
}

export default defineEffect({
  id: 'nature.moss-rune-circle',
  title: 'Moss circle with glowing runes',
  category: 'nature',
  use: 'Place on the floor under a character or in a grove when a living circle of moss and glowing runes holds a blessing or ward.',
  find: {
    en: ['moss circle glowing runes', 'mossy rune circle', 'moss rune ring', 'glowing runes in moss', 'nature magic circle', 'druid rune circle', 'overgrown rune seal'],
    zh: ['苔藓符文圈', '长满苔藓的发光符文', '自然魔法阵', '德鲁伊符文阵', '苔藓圆环符文'],
  },
  events: ['buff.regen', 'buff.defense'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 1.75,
  extentMax: 3.0,
  elemental: true,
  kind: 'glyph',
  objects: [],
  params: {
    radius: { default: 1.4, min: 0.8, max: 2.4, about: 'Radius of the outer rune ring on the floor, in units; 1.4 frames a character cleanly.' },
    runes: { default: 10, min: 4, max: 16, about: 'Number of rune glyphs carved around the moss band; rounded to a whole number.' },
    band: { default: 0.4, min: 0.26, max: 0.52, about: 'Width of the mossy band carrying the runes, as a share of the outer ring; wider bands leave a smaller centre.' },
    sweep: {
      default: 1, min: 0, max: 3,
      about: 'Turns the glowing highlight makes around the runes each 3 s loop; 0 holds it still and leaves the runes evenly lit. Rounded to a whole number.',
    },
    thickness: { default: 1, min: 0.6, max: 1.8, about: 'Line weight of the carved runes, rim ticks and sprout sigil: 0.6 is delicate filigree, 1.8 is bold carved lines.' },
    tufts: { default: 12, min: 5, max: 18, about: 'Number of mossy clumps standing around the ring; rounded to a whole number.' },
    sprigs: { default: 14, min: 6, max: 22, about: 'Number of short moss sprigs poking up between the clumps; rounded to a whole number.' },
    spores: { default: 16, min: 4, max: 32, about: 'Glowing spores released around the circle per second.' },
    rough: { default: 1, min: 0.4, max: 1.6, about: 'Raggedness of the moss edge and its lumpy clumps: 0.4 is a tidy ring, 1.6 a wild overgrown edge.' },
  },
  variants: {
    ancient: {
      about: 'A broad grove circle with gold runes, big moss clumps and a brisk sweeping glow.',
      colors: ['#6fcf4e', '#1e4a30', '#ffd86b', '#fff6cc'],
      params: { radius: 1.8, runes: 12, tufts: 16, sprigs: 18, spores: 22, sweep: 2, thickness: 1.15 },
    },
    ember: {
      about: 'Dry olive moss around glowing ember-orange runes with thick carved lines.',
      colors: ['#a8b84a', '#4a2614', '#ff7d2e', '#fff0c2'],
      params: { runes: 8, sweep: 2, thickness: 1.4, band: 0.34, spores: 12, tufts: 8, rough: 1.2 },
    },
    frost: {
      about: 'Pale frosty moss with thin ice-blue runes and a calm, slow highlight.',
      colors: ['#5fbf9f', '#1c3b45', '#a8e6ff', '#f4fbff'],
      params: { runes: 14, sweep: 1, thickness: 0.7, band: 0.3, tufts: 9, sprigs: 10, spores: 9, rough: 0.7 },
    },
    overgrown: {
      about: 'Thick wild moss spilling over six faint runes, crowded with clumps, sprigs and spores.',
      params: { radius: 1.5, band: 0.52, runes: 6, thickness: 0.9, tufts: 18, sprigs: 22, spores: 28, rough: 1.5, sweep: 1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
