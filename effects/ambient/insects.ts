import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'beats' | 'arc' | 'wingLength' | 'vortexWidth' | 'drift' | 'ringWeight' | 'blur' | 'puffs';

/** One second: a whole number of drawings at 12 and at 15 a second, and every beat count divides it. */
const PERIOD = 1;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.5;
/** The wing's resting direction, in radians above +x: the stroke swings evenly round it. */
const LEAN = 0.12;
/** A vortex ring's radius inside its quad, as a share of the quad's half-size. */
const BODY = 0.5;
/** How far a ring drifts away from where it was shed, in units, at drift 1. */
const AWAY = 0.8;
/** Slope of the wing's stroke plane in depth: leans the arc toward the viewer, hinged at the joint. */
const STROKE = 0.62;
/** Sideways turn of the stroke plane about the hinge's upright, so the looped rings open up from a quarter view too. */
const STROKE_SIDE = 0.22;
/** Normal of that stroke plane: faces the viewer (+z), tips back over the top of the arc and turns slightly sideways. */
const STROKE_FACING: Vec3 = [STROKE_SIDE, -STROKE, 1];

const dirOf = (angle: number): Vec2 => [Math.cos(angle), Math.sin(angle)];

/** Both versions share one builder; `calm` is the reduced-motion one: slow, wide strokes, no stirred air. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const L = fx.p.wingLength;
  // Whole beats, so the wing is back where it began when the loop wraps. A beat is one stroke out and one back.
  const beats = calm ? 1 : Math.max(1, Math.round(fx.p.beats));
  const arc = calm ? fx.p.arc * 0.8 : fx.p.arc;
  const strokes = 2 * beats;
  // The wing's angle off its resting direction at layer time u (seconds, 0..1): the reversals fall at j / strokes.
  const swing = (u: number): number => 0.5 * arc * Math.cos(TAU * beats * u);
  const tipAt = (r: number, u: number): Vec2 => {
    const d = dirOf(LEAN + swing(u));
    return [r * d[0], r * d[1]];
  };
  // Lift a point of the flat stroke into space: the plane stays the hinge's x axis and tilts in depth, so the 2D
  // view sees the same x and y while the sweeping wing, its pale trail and the rings shed at its tip all read in 3D.
  const lift = (p: Vec2): Vec3 => [p[0], p[1], STROKE * p[1] - STROKE_SIDE * p[0]];

  // Flat themes (toon, pixel, anything mixed or made from them) have no see-through paint: what fades by alpha is a
  // grey ghost or a checker there, so their rings and trails leave by thinning and shrinking, solid.
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  // Soft themes blur a thin line, so they get a little more width to keep the same weight.
  const wide = 1 + 0.35 * fx.look.edge;
  const shut = { size: (e: number): number => 1 - ease.in(e) };
  // A ribbon that only narrows still counts as drawn, so ribbons leave by alpha as well.
  const shutBand = { size: shut.size, alpha: (e: number): number => 1 - ease.in(e) };

  // ---- the hinge: the small joint the wing turns on, with a soft light round it where light is soft
  fx.shape(disc, {
    name: 'hinge', size: 0.17 * Math.sqrt(chunk), color: 'primary', color2: 'core', glow: 0.8,
    p: { radius: 0.7, bloom: 1 }, close: shut,
  });

  // ---- the swept arc: the tip's last few moments, drawn as a pale band that follows the wing round its stroke. It is
  // what the eye keeps of a wing too quick to follow, so it reaches back by `blur` of one sweep.
  const lag = fx.p.blur * (PERIOD / strokes);
  const reach = (r: number) => (s: number, u: number): Vec3 => lift(tipAt(r, u - lag * (1 - s)));
  fx.ribbon({
    name: 'sweep', path: reach(L), segments: 28, width: 0.17 * wide * chunk * L ** 0.3,
    taper: (s) => 0.15 + 0.85 * s, color: ['accent', 'secondary', 'primary'], alpha: calm ? 0.95 : 0.9, glow: 0.7, close: shutBand,
  });
  fx.ribbon({
    name: 'sweep', path: reach(0.62 * L), segments: 24, width: 0.12 * wide * chunk * L ** 0.3,
    taper: (s) => 0.1 + 0.9 * s, color: ['accent', 'secondary'], alpha: 0.65, glow: 0.6, close: shutBand,
  });

  // ---- the wing: a narrow blade from the hinge to the tip, bright at the tip
  fx.ribbon({
    name: 'wing', path: (s, u) => lift(tipAt(s * L, u)), segments: 4, width: 0.17 * wide * Math.sqrt(chunk) * L ** 0.3,
    taper: (s) => Math.sin(Math.PI * (0.1 + 0.8 * s)) ** 0.7, color: ['secondary', 'primary', 'core'], alpha: 1, glow: 0.9, close: shutBand,
  });

  // ---- the vortex rings: each reversal sheds one at the wing tip. It starts small and sharp, swells a little, drifts
  // away along the line the tip was moving out on, and thins to nothing over a whole period. Rings are on the clock
  // of the loop, each a share of a period behind the one before, so the air is full from the first moment and the
  // loop closes: the layer that wraps is the one that has already vanished.
  const size = 0.36 * fx.p.vortexWidth;
  const band = 0.07 * fx.p.ringWeight * wide;
  for (let j = 0; j < strokes; j += 1) {
    const born = j / strokes;
    const side = j % 2 === 0 ? 1 : -1;
    const out = LEAN + side * 0.5 * arc;
    const away = dirOf(out);
    const tip = tipAt(L, born);
    const age = (u: number): number => (((u - born) % 1) + 1) % 1;
    const pos = (u: number): Vec3 => {
      const a = age(u);
      const d = fx.p.drift * AWAY * ease.out(a);
      return lift([tip[0] + away[0] * d, tip[1] + away[1] * d]);
    };
    // Grows in over the first twelfth, swells a third more, and shuts in the last quarter.
    const grow = (a: number): number => Math.min(1, a / 0.1) * (1 + 0.35 * ease.out(a)) * (1 - ease.in(Math.max(0, (a - 0.7) / 0.3)));
    const reach2 = (u: number): number => (size * grow(age(u))) / BODY;
    const paint = side > 0 ? 'primary' : 'accent';
    if (flat) {
      fx.shape(solidRing, {
        name: 'vortex', pos, facing: STROKE_FACING, size: [(u) => 0.62 * reach2(u), reach2], rot: out, color: paint, color2: 'secondary', color3: 'core', glow: 0,
        p: { radius: BODY, width: (u) => Math.min(0.3, band * chunk * 1.6 * (1 - 0.55 * age(u)) * 2.2) }, close: shut,
      });
    } else {
      fx.shape(ring, {
        name: 'vortex', pos, facing: STROKE_FACING, size: [(u) => 0.62 * reach2(u), reach2], rot: out, color: paint, color2: 'secondary', color3: 'core', glow: 0.9,
        alpha: (u) => keys([0, 1], [0.5, 0.8], [1, 0])(age(u)),
        p: { radius: BODY, width: (u) => Math.min(0.16, band * 1.6 * (1 - 0.5 * age(u))), bloom: 0.6 }, close: shut,
      });
    }
  }

  // ---- stirred air: pale motes lifted off the swept arc that coast away from the hinge. A stream repeats every
  // longest life, so every life divides the period.
  if (!calm) {
    const half = 0.5 * arc;
    fx.sprites({
      name: 'puffs', sprite: 'mote', rate: fx.p.puffs * strokes * n, life: [0.5, 1],
      from: { shape: 'arc', r: L, a0: LEAN - half, a1: LEAN + half }, speed: [0.25, 0.7], drag: 0.6,
      depthOffset: (p) => STROKE * p.y - STROKE_SIDE * p.x + (p.r[3] - 0.5) * 0.24 * p.u,
      size: [0.05, 0.1], sizeOver: pix ? keys([0, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.6], [0.2, 1], [1, 0.3]),
      alphaOver: pix ? undefined : fade(0.12, 0.5), color: ['secondary', 'accent'], glow: 0.9, close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  // The whine of the wing: the more beats, the higher it sits.
  fx.sound('whoosh', { loop: true, volume: 0.22, pitch: 0.9 + 0.2 * beats });
}

export default defineEffect({
  id: 'ambient.insects',
  title: 'Insects',
  category: 'ambient',
  kind: 'figure',
  objects: ['hinge', 'wing'],
  use: 'A mosquito or other tiny flier hovers somewhere in the scene. Play it at the creature, pointing along +x, and stop it when the creature leaves.',
  find: {
    en: ['insect', 'mosquito', 'wing beat', 'buzzing', 'fly', 'tiny creature', 'vortex ring', 'wing vortex', 'bug wing'],
    zh: ['昆虫', '蚊子', '翅膀', '振翅', '嗡嗡', '涡环', '小虫'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.9,
  center: [0.9, 0],
  extentMax: 4,
  source: 'insects/mosquito-hinge',
  params: {
    beats: { default: 2, min: 1, max: 4, about: 'Wing beats a second, each a stroke out and a stroke back, each stroke leaving a ring. Rounded to a whole number so the loop has no jump.' },
    arc: { default: 1.3, min: 0.6, max: 2.2, about: 'How wide the wing swings, in radians: 0.6 a tight twitch, 2.2 nearly half a turn.' },
    wingLength: { default: 1, min: 0.6, max: 1.6, about: 'Length of the wing from the hinge, in units.' },
    vortexWidth: { default: 1, min: 0.5, max: 2, about: 'How large the vortex rings are, as a share of the usual size.' },
    drift: { default: 1, min: 0.3, max: 2, about: 'How far a ring drifts away from the wing before it is gone, as a share of the usual distance.' },
    ringWeight: { default: 1, min: 0.5, max: 2, about: 'How thick the rings\' lines are: 0.5 a hair, 2 a broad band.' },
    blur: { default: 0.7, min: 0.2, max: 1.2, about: 'How much of each sweep the pale arc behind the wing keeps, as a share of one stroke.' },
    puffs: { default: 3, min: 0, max: 8, about: 'Motes of stirred air lifted off the arc for each stroke; 0 for none.' },
  },
  variants: {
    midge: {
      about: 'A tiny, fast midge: a short wing beating quickly in a tight arc with small, thin rings.',
      params: { beats: 4, arc: 0.7, wingLength: 0.7, vortexWidth: 0.6, ringWeight: 0.6, drift: 0.6 }, scale: 0.8,
    },
    dragonfly: {
      about: 'A big slow flier: a long wing in a wide lazy sweep, broad rings and a long drift.',
      colors: ['#5fe0b0', '#2f9fff', '#c8fff0'], params: { beats: 1, arc: 1.9, wingLength: 1.5, vortexWidth: 1.6, drift: 1.6, ringWeight: 1.4, blur: 1.1 },
    },
    wasp: {
      about: 'An angry wasp: warm yellow and orange, quick strokes and a thick spray of stirred air.',
      colors: ['#ffc928', '#ff7a1a', '#fff2a8'], params: { beats: 3, arc: 1.5, puffs: 7, ringWeight: 1.5, blur: 0.9 },
    },
    flicker: {
      about: 'A fast wing flashing in black and white: quick strokes with white and dark rings alternating.',
      colors: ['#ffffff', '#e8e8e8', '#3a3a3a'], params: { beats: 4, arc: 1.6, blur: 0.5, ringWeight: 1.2 },
    },
    still: {
      about: 'Only the rings: the wing and its arc are gone and the vortices hang and drift on their own.',
      params: { drift: 1.4, vortexWidth: 1.4 }, parts: { wing: { off: true }, sweep: { off: true }, hinge: { off: true } },
    },
    airDistortion: {
      about: 'Tiny, fast air ripples and faint vortex rings stirred up by a minute hovering insect.',
      colors: ['#4b8cc4', '#2e5f8a', '#b8e0ff'], scale: 0.85, glow: 0.4, intensity: 0.85,
      params: { beats: 4, arc: 0.95, wingLength: 0.75, vortexWidth: 0.9, drift: 1, ringWeight: 0.8, blur: 0.9, puffs: 4 },
      parts: { hinge: { off: true }, wing: { size: 0.7 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
