import { clamp01, defineEffect, ease, fall, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mudLattice, mudPaddle } from '../../shapes/paddle-mud-lattice.ts';

const DURATION = 2.6;
// Board quad half-size in units at board scale 1, and the lattice panel inside its uv.
const QUAD_X = 1.42;
const QUAD_Y = 1.04;
const PANEL_X = 0.88;
const PANEL_Y = 0.74;

type Param = 'board' | 'cells' | 'slat' | 'press' | 'ridges' | 'drips' | 'spatter' | 'sweep' | 'blade' | 'tilt';

function paddle(fx: Fx<Param>, calm: boolean): void {
  const { board, cells, slat, press, ridges, drips, spatter, sweep, blade, tilt } = fx.p;
  const s = board * Math.sqrt(fx.intensity);
  const panelHalfW = PANEL_X * QUAD_X * s;
  const panelHalfH = PANEL_Y * QUAD_Y * s;
  const bwx = 0.32 * blade * s;
  const phase = fx.rand.next();
  const seed = fx.rand.next();
  const lean = fx.rand.range(-0.04, 0.04);

  const pressAt = 0.13;
  const liftAt = pressAt + sweep;
  const liftDur = 0.08;
  const endStart = 0.82;
  const endStop = 0.95;
  const prog = (u: number) => ease.smooth(clamp01((u - pressAt) / sweep));
  // Front runs from a small heap at the left edge to just past the right edge.
  const front0 = -panelHalfW + 1.58 * bwx;
  const front1 = panelHalfW + 0.09 * s;
  const frontU = (u: number) => lerp(front0, front1, prog(u)) / (QUAD_X * s);
  const fold = (u: number) => 1 - ease.in(clamp01((u - endStart) / (endStop - endStart)));
  const appear = (u: number) => ease.outCubic(clamp01(u / 0.09));
  const boardScale = (u: number) => appear(u) * fold(u);
  const sizeX = (u: number) => QUAD_X * s * boardScale(u);
  const sizeY = (u: number) => QUAD_Y * s * boardScale(u);
  const shared = {
    dur: DURATION,
    size: [sizeX, sizeY] as [number | ((u: number) => number), number | ((u: number) => number)],
    glow: 0,
    p: {
      front: frontU,
      cells,
      slat,
      press,
      ridges,
      seed,
      phase,
    },
  };

  // 1. The open lattice itself (front and rear upright faces for slab thickness in 3D).
  fx.shape(mudLattice, {
    ...shared,
    name: 'lattice',
    facing: 'upright',
    pos: [0, 0, -0.1 * s],
    color: 'secondary',
    color2: 'dark',
    color3: 'primary',
    p: { ...shared.p, layer: 0 },
  });
  fx.shape(mudLattice, {
    ...shared,
    name: 'lattice',
    facing: 'upright',
    pos: [0, 0, -0.02 * s],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: { ...shared.p, layer: 0 },
  });

  // 2. Wet mud pressed across the lattice up to the paddle's front.
  fx.shape(mudLattice, {
    ...shared,
    name: 'mud',
    facing: 'upright',
    pos: [0, 0, 0.06 * s],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: { ...shared.p, layer: 1 },
  });

  // 3. Dragged smear ridges and the wet crest behind the blade.
  fx.shape(mudLattice, {
    ...shared,
    name: 'smear',
    facing: 'upright',
    pos: [0, 0, 0.13 * s],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    p: { ...shared.p, layer: 2 },
  });

  // 4. Tongues of mud oozing through the bottom openings, then falling droplets.
  fx.shape(mudLattice, {
    ...shared,
    name: 'drips',
    facing: 'upright',
    pos: [0, 0, 0.02 * s],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: { ...shared.p, layer: 3 },
  });
  fx.sprites({
    name: 'drips',
    depthOffset: (p) => 0.02 * s + (p.r[3] - 0.5) * 0.48 * s * (0.25 + 0.75 * p.u),
    sprite: 'mote',
    count: Math.max(3, Math.round(drips * fx.intensity)),
    at: (pressAt + 0.10) * DURATION,
    emit: Math.max(0.15, (sweep - 0.08) * DURATION),
    life: [0.36, 0.55],
    from: { shape: 'line', from: [-panelHalfW * 0.7, -panelHalfH - 0.16 * s], to: [panelHalfW * 0.7, -panelHalfH - 0.16 * s] },
    dir: -Math.PI / 2,
    spread: 0.55,
    speed: [0.05 * s, 0.45 * s],
    gravity: 3.6 * s,
    drag: 0.15,
    size: [0.046 * s, 0.078 * s],
    aspect: [1.05, 1.5],
    sizeOver: fall(0.25),
    alphaOver: fall(0.55),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.4,
  });

  // 5. The paddle: drops onto the left edge, sweeps right, lifts off.
  const liftOff = 0.24 * s * (calm ? 0.7 : 1);
  const liftCurve = (u: number) => {
    const down = 1 - ease.outCubic(clamp01((u - (pressAt - 0.09)) / 0.09));
    const up = ease.in(clamp01((u - liftAt) / liftDur));
    return liftOff * (down + up);
  };
  const leanTilt = tilt + (calm ? 0 : lean);
  const paddleSizeX = 0.5 * 1.14 * blade * s;
  const paddleSizeY = 1.45 * 1.14 * s;
  const paddleRot = (u: number) => -leanTilt - 0.06 * (liftCurve(u) / Math.max(liftOff, 0.001)) * (u < pressAt ? 1 : -1);
  const paddleAlpha = keys([0, 0], [pressAt - 0.085, 0], [pressAt - 0.045, 1], [liftAt + liftDur - 0.02, 1], [liftAt + liftDur + 0.02, 0]);
  fx.shape(mudPaddle, {
    name: 'paddle',
    facing: 'upright',
    dur: DURATION,
    size: [u => paddleSizeX * fold(u), u => paddleSizeY * fold(u)],
    pos: u => [
      lerp(front0, front1, prog(u)) - 1.38 * bwx,
      0.06 * s + liftCurve(u),
      0.22 * s + liftCurve(u) * 0.72,
    ],
    rot: paddleRot,
    color: 'secondary',
    color2: 'dark',
    color3: 'primary',
    alpha: paddleAlpha,
    glow: 0,
    p: { press, seed },
  });
  fx.shape(mudPaddle, {
    name: 'paddle',
    facing: 'upright',
    dur: DURATION,
    size: [u => paddleSizeX * fold(u), u => paddleSizeY * fold(u)],
    pos: u => [
      lerp(front0, front1, prog(u)) - 1.38 * bwx,
      0.06 * s + liftCurve(u),
      0.29 * s + liftCurve(u) * 0.72,
    ],
    rot: paddleRot,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: paddleAlpha,
    glow: 0,
    p: { press, seed },
  });

  // 6. Flecks of mud flung ahead of the paddle.
  fx.sprites({
    name: 'spatter',
    depthOffset: (p) => 0.16 * s + (p.r[3] - 0.5) * 0.9 * s * (0.25 + 0.75 * p.u),
    sprite: 'mote',
    count: Math.max(3, Math.round(spatter * fx.intensity)),
    at: (pressAt + 0.03) * DURATION,
    emit: Math.max(0.2, sweep * 0.86 * DURATION),
    life: [0.30, 0.50],
    from: { shape: 'line', from: [-panelHalfW * 0.7, -0.06 * s], to: [panelHalfW * 0.7, 0.10 * s] },
    dir: 0.48,
    spread: 0.8,
    speed: [1.0 * s, 2.2 * s],
    gravity: 4.5 * s,
    drag: 0.7,
    size: [0.036 * s, 0.066 * s],
    aspect: [1.05, 1.75],
    rot: 'velocity',
    sizeOver: fall(0.3),
    alphaOver: fall(0.55),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.3,
  });

  fx.feel({ at: pressAt * DURATION + 0.04, shake: 0.07 });
  fx.sound('sweep', { at: pressAt * DURATION + 0.02, pitch: 0.66, volume: 0.2 });
  fx.sound('drip', { at: (pressAt + sweep * 0.74) * DURATION, pitch: 0.82, volume: 0.13 });
}

export default defineEffect({
  id: 'earth.paddle-mud-lattice',
  title: 'Paddle spreading mud over a lattice',
  category: 'earth',
  use: 'Place on an open lattice panel as a flat paddle presses a heap of wet mud across it, squeezing ridges and drips through the openings.',
  find: {
    en: ['paddle spreading mud over lattice', 'trowel pressing mud on a trellis', 'mud squeezed through a grid', 'wet clay spread over wooden lattice', 'float pressing clay across a lattice panel'],
    zh: ['抹子把泥浆抹过格子', '泥浆压过格栅', '在格架上刮泥', '湿泥挤过格子', '泥板抹过木格'],
  },
  events: ['hit.light', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 1.8,
  extentMax: 2.55,
  kind: 'creep',
  objects: ['lattice', 'paddle'],
  params: {
    board: { default: 1, min: 0.72, max: 1.25, about: 'Overall size of the lattice board, paddle and mud spread.' },
    cells: { default: 6, min: 4, max: 8, about: 'Number of openings across the lattice width.' },
    slat: { default: 0.2, min: 0.1, max: 0.3, about: 'Thickness of the lattice slats as a share of each cell.' },
    press: { default: 0.72, min: 0.3, max: 1, about: 'How strongly the slats emboss ridges into the spread mud and grow the hanging tongues.' },
    ridges: { default: 5, min: 2, max: 9, about: 'Number of wavy smear ridges dragged across the mud.' },
    drips: { default: 18, min: 4, max: 28, about: 'Number of mud droplets sagging from the openings.' },
    spatter: { default: 18, min: 4, max: 30, about: 'Number of mud flecks flung ahead of the paddle.' },
    sweep: { default: 0.48, min: 0.34, max: 0.58, about: 'Share of the play the paddle spends crossing the lattice.' },
    blade: { default: 1, min: 0.78, max: 1.25, about: 'Width of the paddle blade.' },
    tilt: { default: 0.12, min: 0, max: 0.3, about: 'Lean of the paddle in radians as it presses down.' },
  },
  variants: {
    heavyClay: {
      about: 'Thick brown clay is pressed slowly across a coarse open lattice with deep ridges and few flecks.',
      colors: ['#9a6237', '#4b2a17', '#d49a62', '#fff0d2'],
      speed: 1.25,
      params: { press: 1, ridges: 8, slat: 0.28, spatter: 6, drips: 20, tilt: 0.22, sweep: 0.56 },
    },
    thinSlurry: {
      about: 'Pale runny slurry floods the lattice quickly, leaving shallow smears and many falling drips.',
      colors: ['#cdbb9a', '#7c6a4e', '#efe6cf', '#fffdf2'],
      speed: 0.8,
      params: { press: 0.38, ridges: 3, slat: 0.12, spatter: 26, drips: 26, sweep: 0.38 },
    },
    quickSlap: {
      about: 'A small wide paddle slaps mud over a tight lattice in one fast pass.',
      colors: ['#b46c3f', '#5d321c', '#e5a56b', '#ffeccb'],
      speed: 1.5,
      scale: 0.86,
      params: { sweep: 0.36, blade: 1.22, tilt: 0.05, cells: 7, ridges: 2, spatter: 20, drips: 8 },
    },
    broadFloat: {
      about: 'A broad flat float lays smooth grey mud across a large lattice with a slow wet sheen.',
      colors: ['#96928a', '#4d4a43', '#d8d2c4', '#fffaf0'],
      speed: 0.9,
      params: { board: 1.12, blade: 1.25, tilt: 0.26, ridges: 4, press: 0.6, drips: 18, spatter: 10 },
    },
  },
  build(fx) { paddle(fx, false); },
  reduced(fx) { paddle(fx, true); },
});
