import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { beadFlaskGlass, beadMotes, beadTonic, sinkingBeads } from '../../shapes/sinking-beads-flask.ts';

type Controls = 'beads' | 'size' | 'sink' | 'sway' | 'wake' | 'sinkRate' | 'fill' | 'glow';

// Seconds the whole play takes: the flask pops in, beads drop through the tonic, settle, and the flask folds away.
const DURATION = 3;
// The flask pops in over this long.
const POP = 0.26;
// The flask folds away over its last stretch.
const FOLD = 0.34;
// The flask is gone this long before the play ends, so the last drawings (held for a whole step in flat themes) are empty.
const GONE = 0.1;
// Half-size of the flask quad in effect units.
const Q = 1;

const flaskRadius = (y: number): number => {
  const t = Math.max(0, Math.min(1.02, y + 0.8));
  return 0.6 - 0.4019608 * t + 0.022 * Math.sin(t * Math.PI);
};

const FLASK_SHELL = {
  kind: 'lathe' as const,
  segments: 16,
  profile: [
    [0.01, -0.83],
    [0.64, -0.83],
    [0.64, -0.77],
    [0.6, -0.75],
    [0.56, -0.62],
    [0.39, -0.2],
    [0.205, 0.22],
    [0.195, 0.65],
    [0.22, 0.69],
    [0.22, 0.75],
    [0.01, 0.75],
  ] as const,
};

function makeBeads(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { beads, size, sink, sway, wake, sinkRate, fill, glow } = fx.p as Record<Controls, number>;
    const n = fx.intensity;
    const phase = fx.rand.angle();
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const level = -0.8 + 1.02 * fill;
    const wall = 0.046 * (soft ? 1 : 1.12);

    // Seconds into the play, from a layer's age over the whole play.
    const sec = (u: number): number => u * DURATION;
    // The flask pops in solid and folds away solid: a fade is a ghost in the flat themes.
    const flaskScale = (u: number): number => {
      const t = sec(u);
      if (t < POP) return 0.34 + 0.66 * ease.outBack(clamp01(t / POP));
      if (t > DURATION - GONE - FOLD) return Math.max(0, 1 - ease.in(clamp01((t - (DURATION - GONE - FOLD)) / FOLD)));
      return 1;
    };
    const quad = (u: number): number => Q * flaskScale(u);
    const quadSize = [quad, quad] as const;

    // The tonic lights up from the base as the glowing beads gather there.
    const glowOf = (u: number): number => glow * (0.45 + 0.55 * ease.outCubic(clamp01((sec(u) - 0.12) / 1.5)));
    const rBase = Math.max(0.18, flaskRadius(-0.74) - 0.065);
    const rLevel = Math.max(0.12, flaskRadius(level) - 0.065);
    const rMid = Math.max(0.14, flaskRadius((-0.74 + level) * 0.5) - 0.065);
    const zBase = -0.75;
    const zLevel = level;
    const tonicBody = {
      kind: 'lathe' as const,
      segments: 16,
      profile: [
        [0.01, zBase],
        [rBase, zBase],
        [rMid, (zBase + zLevel) * 0.5],
        [rLevel, zLevel],
        [0.01, zLevel],
      ] as const,
    };

    fx.mesh({
      name: 'tonic', dur: DURATION, geometry: tonicBody, size: quad,
      color: 'primary', color2: 'core', color3: 'secondary',
      alpha: flat ? 0.08 : 0.42, emissive: flat ? 0.08 : 0.36, rim: flat ? 0.35 : 0.95,
      fallback: 'none',
    });

    fx.shape(beadTonic, {
      name: 'tonic', dur: DURATION, size: quadSize,
      color: 'primary', color2: 'core', color3: 'secondary', glow: soft ? 0.06 : 0,
      p: {
        level,
        wall,
        wave: 0.010 * (calm ? 0.35 : 1),
        phase: (u) => phase + u * (calm ? 2.4 : 11),
        glow: glowOf,
      },
    });

    fx.shape(sinkingBeads, {
      name: 'beads', dur: DURATION, size: quadSize,
      color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.55 : 0,
      p: {
        count: Math.max(1, Math.round(beads * (calm ? 0.6 : 1))),
        size: (size * (calm ? 1.08 : 1)) / Q,
        sink: sink * (calm ? 0.55 : 1),
        sway: (sway * (calm ? 0.35 : 1)) / Q,
        wake: (wake * (calm ? 1.1 : 1)) / Q,
        rate: sinkRate * (calm ? 0.72 : 1),
        level,
        glow,
        gravity: fx.look.gravity,
        wind: fx.look.wind * 0.018,
      },
    });

    fx.shape(beadFlaskGlass, {
      name: 'flask', dur: DURATION, size: quadSize,
      color: 'accent', color2: 'core', color3: 'secondary', glow: soft ? 0.55 : 0,
      p: { wall, sheen: 1 },
    });

    fx.mesh({
      name: 'flask', dur: DURATION, geometry: FLASK_SHELL, size: quad,
      color: 'accent', color2: 'core', color3: 'secondary',
      alpha: flat ? 0.06 : 0.24, emissive: flat ? 0.05 : 0.22, rim: flat ? 0.4 : 1,
      fallback: 'none',
    });

    // Fine motes of light hang in the tonic and drift down with the beads.
    fx.shape(beadMotes, {
      name: 'motes', dur: DURATION, size: quadSize,
      color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.5 : 0,
      p: {
        level,
        wall,
        phase: (u) => phase + u * 3.2,
        glow: glowOf,
      },
    });

    fx.sound('bubble', { at: 0.16, volume: 0.26, pitch: 1.12 });
    fx.sound('sparkle', { at: 1.42, volume: 0.16, pitch: 1.22 });
  };
}

export default defineEffect({
  id: 'liquid.sinking-glow-beads',
  title: 'Glowing beads sinking in flask',
  category: 'liquid',
  use: 'Play on an alchemy flask or potion vessel when luminous beads drop through the tonic and settle glowing at the bottom.',
  find: {
    en: ['glowing beads sinking in flask', 'luminous beads in potion', 'glowing orbs sinking in liquid', 'alchemy flask beads', 'glowing drops in a flask', 'potion with glowing beads'],
    zh: ['发光珠子沉入烧瓶', '烧瓶里的发光珠', '药水中下沉的光珠', '炼金烧瓶沉珠', '发光珠子液体'],
  },
  events: ['pickup.item', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.05,
  extentMax: 1.05,
  center: [0, 0],
  elemental: true,
  kind: 'motes',
  objects: ['flask'],
  params: {
    beads: { default: 6, min: 2, max: 8, about: 'Number of glowing beads that sink through the tonic.' },
    size: { default: 0.095, min: 0.065, max: 0.135, about: 'Radius of each glowing bead, in units.' },
    sink: { default: 0.9, min: 0.35, max: 1, about: 'How far down the liquid the beads sink, as a share of its depth.' },
    sway: { default: 0.055, min: 0.01, max: 0.1, about: 'Sideways drift of the beads as they sink, in units.' },
    wake: { default: 0.38, min: 0.12, max: 0.55, about: 'Length of the luminous wake trailing above each bead, in units.' },
    sinkRate: { default: 1, min: 0.65, max: 1.45, about: 'How quickly the beads descend through the tonic.' },
    fill: { default: 0.68, min: 0.42, max: 0.82, about: 'How full the flask is, from a shallow pool to just below the shoulder.' },
    glow: { default: 1, min: 0.35, max: 1.6, about: 'Brightness of the bead halos and the light they cast through the tonic.' },
  },
  variants: {
    amber: {
      about: 'A warm amber tonic with a full set of large, slowly settling golden beads.',
      colors: ['#ffbe3d', '#a8430d', '#fff2b0'], speed: 0.92,
      params: { beads: 8, size: 0.105, wake: 0.46, fill: 0.74, sinkRate: 0.9 },
    },
    swift: {
      about: 'A few small bright beads dart quickly through a shallow blue tonic.',
      colors: ['#5ff2ff', '#1d62d8', '#f0ffff'], speed: 1.15,
      params: { beads: 4, size: 0.072, sinkRate: 1.4, sway: 0.08, wake: 0.2, fill: 0.6 },
    },
    deep: {
      about: 'Oversized violet beads drift slowly all the way to the foot of a nearly full flask.',
      colors: ['#caa8ff', '#4a2bb0', '#fff0ff'], speed: 0.88,
      params: { beads: 5, size: 0.13, sinkRate: 0.68, sink: 1, wake: 0.5, fill: 0.8, glow: 1.35 },
    },
    venom: {
      about: 'A crowded green brew with many small glowing beads and strong light rising from the base.',
      colors: ['#8cf24a', '#18753b', '#f4ffae'],
      params: { beads: 8, size: 0.078, fill: 0.7, sinkRate: 1.2, sway: 0.075, glow: 1.2 },
    },
    flowerTube: {
      about: 'Blossom nectar in a nearly full flask: rose-pink glowing liquid where a few large golden beads sink slowly with long light trails.',
      colors: ['#ff8fc7', '#a1216f', '#ffd76a'],
      speed: 0.85,
      params: { beads: 4, size: 0.11, sink: 1, sinkRate: 0.72, sway: 0.025, wake: 0.5, fill: 0.82, glow: 1.5 },
    },
  },
  build: makeBeads(false),
  reduced: makeBeads(true),
});
