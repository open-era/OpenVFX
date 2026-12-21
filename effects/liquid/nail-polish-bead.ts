import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { solidRing } from '../../shapes/solid.ts';
import { polishBead, polishContact, polishSheen } from '../../shapes/nail-polish-bead.ts';

type Params = 'radius' | 'sheen' | 'sweeps' | 'glint' | 'sparkles' | 'drift' | 'wobble' | 'contact';

// One period of the held state: 2 s is a whole number of drawings at both 15 fps (toon) and 12 fps (pixel).
// Every highlight curve closes on itself each period and every sparkle life (0.4 s, 0.5 s) divides the period,
// so the held loop repeats cleanly.
const PERIOD = 2;
const RELEASE = 0.5;

/** Both versions share one builder; `calm` holds the highlight bands and glint still for reduced motion. */
function paint(fx: Fx<Params>, calm: boolean): void {
  const { radius, sheen, sweeps, glint, sparkles, drift, wobble, contact } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.range(0, TAU);
  const phaseTurn = fx.rand.next();
  const sweepsN = Math.max(1, Math.round(sweeps));

  // Bead radius breathing gently over the period; the fallback shapes, highlight bands and contact follow it.
  const beadR = (u: number): number => R * (1 + 0.06 * wobble * Math.sin(TAU * u + phase));
  const closeBead = { size: keys([0, 1], [0.38, 1], [0.8, 0], [1, 0]) };
  const closePool = { size: keys([0, 1], [0.34, 1], [0.74, 0], [1, 0]) };
  const closeSheen = { size: keys([0, 1], [0.3, 1], [0.66, 0], [1, 0]) };

  // ---- 1. The wet contact ring on the surface beneath the bead, plus one ring that spreads as the bead settles.
  // Drawn first so in 2D hosts the bead stands on its pool instead of the pool covering it.
  const Rc = (u: number): number => beadR(u) * (0.86 + 0.34 * contact);
  fx.shape(polishContact, {
    name: 'contact',
    space: 'ground',
    dur: PERIOD,
    size: Rc,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.18 : 0.05,
    close: closePool,
    p: { wet: 0.8, phase: (u: number): number => phase / TAU + u },
  });
  fx.shape(solidRing, {
    name: 'contact',
    loop: false,
    dur: 0.5,
    space: 'ground',
    size: (u: number): number => R * 1.42 * (0.9 + 0.1 * ease.outCubic(clamp01(u * 3))),
    color: 'core',
    color2: 'accent',
    glow: soft ? 0.4 : 0.12,
    p: { radius: ramp(0.3, 0.86, ease.outCubic), width: ramp(0.075, 0) },
  });

  // ---- 2. The bead itself: a 3D dome mesh standing on the ground, with the side-view dome shape as the flat
  // fallback for 2D hosts.
  fx.mesh({
    name: 'bead',
    geometry: 'dome',
    size: beadR,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.32,
    emissive: 0.12,
    variation: 0,
    close: closeBead,
    fallback: {
      shape: polishBead,
      spec: {
        name: 'bead',
        dur: PERIOD,
        pos: (u: number): [number, number] => [0, beadR(u) * 0.5],
        size: [(u: number): number => beadR(u), (u: number): number => beadR(u) * 0.5],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: 0,
        close: closeBead,
        p: { phase: phase / TAU, wobble, gloss: 0.8 },
      },
    },
  });

  // ---- 3. Moving glossy highlights carried in 3D: a thin luminous sheen band hugging the dome's surface and
  // precessing around it, plus a small hot glint cap tilted along the surface normal orbiting the shoulder. The
  // light sweeps across the wet bead and turns with the camera. In 2D hosts their fallback is the side-view sheen
  // shape laid over the bead dome.
  const sweepAt = (u: number): number => (calm ? 0.62 : 0.5 + 0.5 * Math.sin(TAU * sweepsN * u + phase));
  const sweepBack = (u: number): number => (calm ? 0.38 : 0.5 - 0.5 * Math.sin(TAU * sweepsN * u + phase));
  const turnAt = (u: number): number => (calm ? phaseTurn : u + phaseTurn);
  const glintAt = (u: number): number => 0.16 * glint * (calm ? 1 : 0.84 + 0.16 * Math.sin(TAU * 2 * u + phase));
  const glintTilt = 0.95;
  fx.mesh({
    name: 'sheen',
    geometry: 'ring3',
    size: (u: number): number => beadR(u) * (0.99 + 0.09 * sheen),
    tilt: 1.05,
    rot: (u: number): number => (calm ? phase + 0.7 : phase + TAU * sweepsN * u),
    color: 'accent',
    color2: 'core',
    color3: 'core',
    rim: 0.4,
    emissive: soft ? 0.38 : 0.2,
    close: closeSheen,
    fallback: {
      shape: polishSheen,
      spec: {
        name: 'sheen',
        dur: PERIOD,
        pos: (u: number): [number, number] => [0, beadR(u) * 0.5],
        size: [(u: number): number => beadR(u), (u: number): number => beadR(u) * 0.5],
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        glow: soft ? 0.55 : 0.2,
        close: closeSheen,
        p: { sweep: sweepAt, width: 0.34 * sheen, glint: 0.16 * glint, turn: turnAt, rim: 0.85, bow: 1, mode: 0 },
      },
    },
  });
  fx.mesh({
    name: 'sheen',
    geometry: 'dome',
    size: (u: number): number => beadR(u) * (0.13 + 0.05 * glint),
    radius: (u: number): number => beadR(u) * 0.9 * Math.sin(glintTilt),
    pos: [0, 0, R * 0.9 * Math.cos(glintTilt)],
    tilt: glintTilt,
    rot: (u: number): number => (calm ? phase - 0.5 : phase * 0.5 + 1.3 - TAU * sweepsN * u),
    color: 'core',
    color2: 'accent',
    color3: 'core',
    rim: 0.5,
    emissive: soft ? 0.55 : 0.25,
    close: closeSheen,
    fallback: {
      shape: polishSheen,
      spec: {
        name: 'sheen',
        dur: PERIOD,
        pos: (u: number): [number, number] => [0, beadR(u) * 0.5],
        size: [(u: number): number => beadR(u), (u: number): number => beadR(u) * 0.5],
        color: 'core',
        color2: 'accent',
        color3: 'primary',
        glow: soft ? 0.6 : 0.2,
        close: closeSheen,
        p: { sweep: sweepBack, width: 0.15 * sheen, glint: glintAt, turn: turnAt, rim: 0.85, bow: 1, mode: 1 },
      },
    },
  });

  // ---- 4. Shimmering sparkle motes: a spatial field born on a sphere around the crown of the bead, drifting out
  // and rising on buoyant gravity (negative, so the game's gravity setting still moves them).
  const count = Math.round(sparkles * fx.intensity);
  if (count > 0) {
    fx.field({
      name: 'sparkles',
      sprite: 'spark',
      rate: count / 0.45,
      life: [0.4, 0.5],
      from3d: { shape: 'sphere', at: [0, R * 0.6, 0], r: R * 0.55 },
      speed: [0.12 * drift * k, 0.48 * drift * k],
      drag: 0.8,
      gravity: -(0.12 + 0.1 * drift),
      size: [0.05 * k, 0.11 * k],
      sizeOver: keys([0, 0.3], [0.35, 1], [0.75, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 1], [0.55, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.85 : 0.25,
      close: { size: keys([0, 0.55], [0.4, 0.25], [0.8, 0], [1, 0]) },
    });
  }

  // ---- Sound: a soft shimmering loop while the bead glows, a soft tick as it beads up, and a pop on stop.
  fx.sound('shimmer', { loop: true, volume: 0.15 });
  fx.sound('pop', { at: 0.03, volume: 0.12, pitch: 1.3 });
  fx.sound('pop', { when: 'stop', volume: 0.1, pitch: 0.9 });
}

export default defineEffect({
  id: 'liquid.nail-polish-bead',
  title: 'Shimmering nail polish bead',
  category: 'liquid',
  use: 'Place on a nail or a glossy prop where one rounded bead of viscous polish sits and catches moving highlights.',
  find: {
    en: [
      'shimmering nail polish bead',
      'nail polish drop',
      'glossy polish bead',
      'glittering polish drop',
      'shiny lacquer bead',
    ],
    zh: ['闪烁的指甲油珠', '指甲油滴', '亮片指甲油', '光泽甲油珠'],
  },
  events: ['buff.luck'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.55,
  center: [0, 0.1],
  extentMax: 2.1,
  kind: 'liquid',
  objects: [],
  params: {
    radius: { default: 1, min: 0.72, max: 1.32, about: 'Radius of the rounded polish bead.' },
    sheen: { default: 0.8, min: 0.25, max: 1.35, about: 'Width of the moving glossy highlight bands.' },
    sweeps: { default: 2, min: 1, max: 4, about: 'How many highlight sweeps cross the bead each cycle.' },
    glint: { default: 0.5, min: 0.15, max: 0.95, about: 'Size of the hot specular glint on the shoulder.' },
    sparkles: { default: 30, min: 0, max: 60, about: 'Sparkle motes twinkling around the bead each cycle; 0 for none.' },
    drift: { default: 0.6, min: 0.15, max: 1.25, about: 'How far the sparkles drift away from the bead.' },
    wobble: { default: 0.5, min: 0, max: 1, about: 'How much the bead breathes and swells; 0 for a still bead.' },
    contact: { default: 0.8, min: 0.3, max: 1.4, about: 'Size of the wet contact ring on the surface beneath the bead.' },
  },
  variants: {
    cherryGloss: {
      about: 'A deep cherry lacquer bead with a broad slow sheen and a big hot glint.',
      colors: ['#c8102e', '#5e0716', '#ff8192', '#fff0ef'],
      params: { sheen: 1.25, sweeps: 1, glint: 0.85, wobble: 0.4, sparkles: 18, drift: 0.4 },
    },
    glitter: {
      about: 'A dense storm of glitter sparkles rises off a violet holographic bead.',
      colors: ['#8f5bff', '#2f1668', '#ff9de7', '#ffffff'],
      params: { sparkles: 58, drift: 1.1, sheen: 0.55, glint: 0.4, contact: 0.9 },
    },
    mini: {
      about: 'A tiny neat bead with a tight ring of sparkles for a small nail or gem slot.',
      colors: ['#e3116c', '#6b0838', '#ff9cc4', '#fff2f8'],
      params: { radius: 0.74, contact: 0.45, sparkles: 14, drift: 0.3, sheen: 0.65, glint: 0.35 },
    },
    honey: {
      about: 'A warm amber lacquer bead almost as wide as its wet pool, with slow thick sweeps.',
      colors: ['#e09a1f', '#7a4508', '#ffd86b', '#fff8e2'],
      params: { radius: 1.24, contact: 1.35, sheen: 1.1, sweeps: 1, glint: 0.7, wobble: 0.85 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
