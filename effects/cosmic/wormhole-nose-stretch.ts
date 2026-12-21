import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { spaceshipHull, wormholeMouth } from '../../shapes/wormhole-nose.ts';

type Params = 'mouth' | 'hull' | 'strands' | 'arms' | 'twist' | 'spin' | 'pull' | 'thickness' | 'stars';

/** Whole play in seconds: a whole number of drawings in the stepped themes (45 at 15 fps, 36 at 12 fps). */
const D = 3;

/** Fractions of the play: the throat opens, grabs the nose, stretches it, drags the ship in and snaps shut. */
const OPEN_START = 0.02;
const OPEN_END = 0.18;
const TURN_END = 0.86;
const CLOSE_END = 0.98;
const GRAB_START = 0.20;
const GRAB_END = 0.44;
const SWALLOW_START = 0.80;
const SWALLOW_END = 0.93;
const TAIL_START = 0.83;
const TAIL_END = 0.95;

/** The ship sits to the left of the throat, nose pointing right toward it. */
const SHIP_X = -1.92;
const NOSE_TIP = 0.72;
/** Tilt that stands the 3D rim torus up so it reads as a ring around the mouth in the flat view too. */
const RIM_TILT = 0.71;

/** Both full and reduced-motion versions share one builder. `calm` slows the swirl and the star gyre. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { mouth, hull, strands, arms, twist, spin, pull, thickness, stars } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.angle();
  const R = mouth * k;
  const S = hull * k;
  const spinRate = spin * (calm ? 0.24 : 1);
  const spinAngle = (u: number): number => TAU * spinRate * D * u;

  // ---- Timeline curves, all zero at both ends so nothing lingers past the play.
  const open = (u: number): number =>
    ease.outCubic(clamp01((u - OPEN_START) / (OPEN_END - OPEN_START))) *
    (1 - ease.inCubic(clamp01((u - TURN_END) / (CLOSE_END - TURN_END))));
  const drag = (u: number): number => ease.smooth(clamp01((u - 0.26) / 0.56));
  const swallow = (u: number): number => ease.inCubic(clamp01((u - SWALLOW_START) / (SWALLOW_END - SWALLOW_START)));
  const tailUp = (u: number): number => ease.inCubic(clamp01((u - TAIL_START) / (TAIL_END - TAIL_START)));

  // ---- The caught spaceship: dragged toward the throat while the vortex pulls, then swallowed.
  const shipX = (u: number): number => (SHIP_X + pull * 0.55 * drag(u)) * (1 - swallow(u));
  const shipY = (u: number): number =>
    0.035 * drag(u) * (1 - swallow(u)) * Math.sin(u * 37 + phase);
  const shipRot = (u: number): number => {
    const strain = drag(u) * (1 - swallow(u));
    return -0.07 * strain + 0.05 * strain * Math.sin(u * 31 + phase + 1.3) + swallow(u) * 1.7;
  };
  // The vortex pulls the hull lengthwise: it stretches toward the throat and thins as the nose is drawn out.
  const strainOf = (u: number): number => drag(u) * (1 - swallow(u));
  const shipW = (u: number): number =>
    S * (1 - swallow(u)) * (1 + 0.45 * strainOf(u)) * (1 + 0.02 * strainOf(u) * Math.sin(u * 29 + phase));
  const shipH = (u: number): number => S * (1 - swallow(u)) * (1 - 0.16 * strainOf(u));

  // ---- The stretched nose: strands grow from the nose tip and wind into the throat.
  const noseRoot = (u: number): [number, number] => {
    const size = shipW(u);
    const rot = shipRot(u);
    const dx = NOSE_TIP * size * Math.cos(rot);
    const dy = NOSE_TIP * size * Math.sin(rot);
    return [shipX(u) + dx, shipY(u) + dy];
  };
  const strandCount = Math.max(2, Math.round(strands));
  const rnd = fx.rand;
  const strandMeta: { delta: number; tw: number; ph: number; thick: number }[] = [];
  for (let i = 0; i < strandCount; i++) {
    const mid = (strandCount - 1) / 2;
    strandMeta.push({
      delta: (i - mid) * 0.36 * rnd.range(0.82, 1.18),
      tw: twist * rnd.range(0.86, 1.14),
      ph: rnd.range(0, TAU),
      thick: i === 0 ? 1.18 : rnd.range(0.72, 1.0),
    });
  }
  const strandHead = (u: number): number => ease.outCubic(clamp01((u - GRAB_START) / (GRAB_END - GRAB_START)));
  const strandWidth = (u: number): number =>
    thickness * k * (0.35 + 0.65 * strandHead(u)) * (1 - tailUp(u)) * (1 + 0.14 * Math.sin(u * 53 + phase));

  // ---- 1. The wormhole throat: spinning spiral mouth, a soft halo and a volumetric glow in 3D scenes.
  if (soft) {
    fx.shape(glow, {
      name: 'throat', dur: D, pos: [0, 0],
      size: (u) => R * 1.28 * open(u) * (1 + 0.06 * Math.sin(u * 24 + phase)),
      color: 'primary', color2: 'core', alpha: (u) => 0.24 * open(u), glow: 0.6, p: { radius: 1, power: 2.2 },
    });
  }
  fx.shape(wormholeMouth, {
    name: 'throat', dur: D, pos: [0, 0],
    size: (u) => (R * open(u) / 0.8) * (1 + 0.035 * Math.sin(u * 19 + phase)),
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.18 : 0.04,
    p: { arms: Math.round(arms), twist, turn: (u) => phase + spinAngle(u) },
  });
  fx.volume({
    name: 'throat', material: 'steam', fallback: glow, dur: D, pos: [0, 0],
    size: (u) => R * 0.8 * open(u), thickness: 0.9,
    density: (u) => 0.7 * open(u), turbulence: 0.55, flow: 0.6,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.24 : 0,
    alpha: 0.42, p: { radius: 1, power: 2 },
  });

  // ---- 2. The 3D throat rim: an upright torus wheel that breathes and wobbles around the mouth.
  fx.mesh({
    name: 'rim', geometry: 'ring3', dur: D, pos: [0, 0, 0],
    size: (u) => R * 1.42 * open(u) * (1 + 0.03 * Math.sin(u * 23 + phase)),
    tilt: (u) => RIM_TILT + 0.07 * Math.sin(u * 17 + phase),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.2,
    fallback: {
      shape: ring,
      spec: {
        dur: D, size: (u) => R * 1.02 * open(u), color: 'primary', color2: 'secondary', alpha: 1,
        glow: soft ? 0.5 : 0.06, p: { radius: 0.88, width: 0.11, bloom: soft ? 0.7 : 0 },
      },
    },
  });

  // ---- 3. Stars and debris torn from the surrounding space and wound into the throat in 3D.
  fx.field({
    name: 'stars', sprite: 'spark', at: 0.12, emit: 1.82,
    count: Math.max(1, Math.round(stars * fx.intensity)),
    life: [0.6, 1.0], from3d: { shape: 'sphere', at: [0, 0, 0], r: R * 1.38 },
    speed: [0.1, 0.45], drag: 2.2, size: [0.04, 0.085], aspect: [2.2, 4.2],
    sizeOver: keys([0, 0.25], [0.45, 1], [1, 0]), alphaOver: fade(0.1, 0.32),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85,
    orbit: [TAU * spinRate * 0.55, TAU * spinRate * 1.05],
    pull: { to: [0, 0], over: (u) => ease.in(u) },
  });

  // ---- 4. The spaceship hull (the object the effect happens to).
  fx.shape(spaceshipHull, {
    name: 'ship', dur: D,
    pos: (u) => [shipX(u), shipY(u)], rot: shipRot, size: [(u) => shipW(u), (u) => shipH(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.22 : 0.04,
  });

  // ---- 5. The nose strands: the hull's nose pulled into tapering ribbons that spiral down the throat.
  for (let i = 0; i < strandCount; i++) {
    const m = strandMeta[i] as { delta: number; tw: number; ph: number; thick: number };
    fx.ribbon({
      name: 'nose', dur: D, segments: 48,
      path: (s, u) => {
        const [rx, ry] = noseRoot(u);
        const d0 = Math.max(0.001, Math.hypot(rx, ry));
        const a0 = Math.atan2(ry, rx);
        const swirl = (TAU * m.tw + spinAngle(u) * 0.9) * Math.pow(s, 1.15);
        const theta = a0 + m.delta * s + swirl;
        const wiggle = 1 + 0.06 * s * Math.sin(s * 8 - u * 20 + m.ph);
        const rr = d0 * Math.pow(1 - s, 1.15) * wiggle;
        return [rr * Math.cos(theta), rr * Math.sin(theta)];
      },
      head: strandHead, tail: tailUp,
      width: (u) => strandWidth(u) * m.thick,
      taper: (s) => Math.pow(1 - s, 0.7) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, s * 1.15 + 0.1))),
      color: ['primary', 'accent', 'core'],
      alpha: 1, glow: 0.65,
    });
  }

  // ---- 6. Sound and a small camera punch when the throat snaps shut.
  fx.sound('portal', { at: 0.04, pitch: 0.78, volume: 0.42 });
  fx.sound('whoosh', { at: 0.5, pitch: 1.04, volume: 0.36 });
  fx.sound('boom', { at: 2.45, pitch: 0.86, volume: 0.32 });
  if (!calm) fx.feel({ at: 2.38, shake: 0.28, hitstop: 28, zoom: 0.03 });
}

export default defineEffect({
  id: 'cosmic.wormhole-nose-stretch',
  title: 'Wormhole nose stretch',
  category: 'cosmic',
  use: 'Play at the mouth of a wormhole in space when a passing spaceship gets caught and its nose is drawn out into the throat.',
  find: {
    en: ['wormhole stretches spaceship nose', 'spaceship nose pulled into wormhole', 'wormhole catching a ship', 'ship stretched into a vortex', 'cosmic portal grabbing a nose'],
    zh: ['虫洞拉伸飞船船头', '飞船船头被虫洞吸入', '飞船被虫洞吸住拉长', '太空漩涡拉扯飞船'],
  },
  events: ['spawn', 'teleport.out'],
  timing: 'once',
  duration: D,
  center: [-0.5, 0],
  extent: 2.25,
  extentMax: 2.6,
  kind: 'vortex',
  objects: ['ship'],
  elemental: false,
  params: {
    mouth: { default: 0.9, min: 0.7, max: 1.35, about: 'Radius of the wormhole mouth.' },
    hull: { default: 0.98, min: 0.7, max: 1.12, about: 'Size of the caught spaceship.' },
    strands: { default: 4, min: 2, max: 6, about: 'Number of strands the stretched nose splits into.' },
    arms: { default: 3, min: 2, max: 5, about: 'Number of spiral arms winding inside the mouth.' },
    twist: { default: 2.1, min: 0.8, max: 3.8, about: 'Turns each nose strand winds before reaching the centre.' },
    spin: { default: 0.8, min: 0.3, max: 1.7, about: 'Turns per second the whole vortex spins.' },
    pull: { default: 0.55, min: 0.2, max: 1, about: 'How far the ship is dragged toward the mouth before it is swallowed.' },
    thickness: { default: 0.18, min: 0.1, max: 0.28, about: 'Thickness of the stretched nose at its root.' },
    stars: { default: 90, min: 20, max: 160, about: 'Number of star motes pulled into the vortex.' },
  },
  variants: {
    gentle: {
      about: 'A small pale wormhole takes only a light hold, stretching the nose thinly and slowly.',
      colors: ['#9fd8ff', '#3b5c9e', '#7de8ff', '#ffffff'],
      params: { mouth: 0.74, strands: 2, twist: 1.1, spin: 0.34, pull: 0.3, thickness: 0.11, arms: 2 },
    },
    violent: {
      about: 'A huge blazing mouth tears at the ship with six thick strands, a fast spin and a storm of stars.',
      colors: ['#ff7a2a', '#a11d2e', '#ffd84a', '#fff4c8'],
      params: { mouth: 1.3, hull: 1.05, strands: 6, arms: 5, twist: 3.4, spin: 1.55, pull: 0.95, thickness: 0.24, stars: 150 },
    },
    void: {
      about: 'A broad violet throat drags the ship in with a heavy slow pull and fewer stars.',
      colors: ['#8a5cff', '#2a0f66', '#e6a8ff', '#ffffff'],
      speed: 0.85,
      params: { mouth: 1.15, strands: 3, arms: 4, twist: 3, spin: 0.45, pull: 0.8, thickness: 0.2, stars: 40 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
