import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { WALL_GAP, WALL_PAD, wetBrickFace, wetBrickPulse, wetBrickWall, wetSpill } from '../../shapes/wet-bricks.ts';

/** Seconds in one cycle: 45 drawings at 15 fps and 36 at 12 fps. */
const PERIOD = 3;
/** Seconds the wall and the shower take to close after stop(). */
const RELEASE = 0.6;

type Params =
  | 'span' | 'height' | 'rows' | 'bond' | 'relief'
  | 'band' | 'tail' | 'sweep' | 'wet' | 'rain' | 'streak';

/**
 * A rain-soaked brick wall built in space: solid staggered bricks with real thickness stand on the
 * wet ground, a faceted brick-face bed closes the mortar joints, four lights travel with the pulse
 * down the masonry, the blue band and its wet glints ride just in front of the brick faces, rain
 * falls through a box in front of the wall and the light pools on the floor at its foot.
 * `calm` is the reduced-motion build: the band holds still and glows steadily, the shower stays.
 */
function build(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const { span, height, rows, bond, relief, band, tail, wet, rain, streak } = p;
  const sweep = clamp01(p.sweep);
  const k = Math.sqrt(fx.intensity);
  const gain = Math.min(1.5, fx.intensity);
  const W = span * k;
  const H = height * k;
  const S = H / 2;
  const R = Math.max(2, Math.round(rows));
  const ReliefN = relief / 0.16;
  const bricksOn = !fx.partOff('bricks');
  const salt = fx.rand.range(0, 50);
  const flow = 2 / PERIOD;

  const padW = W * WALL_PAD;
  const padH = S * WALL_PAD;
  const pulseZ = relief + 0.022;
  const glossZ = relief + 0.006;
  const closeWall = { size: keys([0, 1], [0.3, 0.98], [0.72, 0.6], [0.9, 0]) };
  const closeLight = { size: keys([0, 1], [0.42, 0.96], [0.88, 0]), alpha: keys([0, 1], [0.45, 0.86], [0.9, 0]) };
  const closeRain = { size: keys([0, 1], [0.36, 0]) };

  // The crest is below the wall at `ub`, when its light reaches the wet floor.
  const ub = clamp01(sweep * 2.03 / (2.06 + band + tail));

  // ---- 1. Lights ride down with the pulse and light the solid bricks in 3D. Their peaks follow
  // the crest past four heights, with equal zero intensity at both ends of the cycle. ----
  const lightR = 1.25 * W + 0.4;
  const lightZ = 0.5 * k + 0.06;
  for (let i = 0; i < 4; i += 1) {
    const hy = 0.14 + 0.24 * i;
    const up = clamp01(sweep * (2.03 - 2 * hy) / (2.06 + band + tail));
    const amp = (0.6 - 0.05 * i) * gain;
    const steady = i === 0 ? 0.62 : i === 1 ? 0.42 : i === 2 ? 0.2 : 0.08;
    fx.light({
      name: 'pulse', color: 'primary', pos: [0, hy * H, lightZ], radius: lightR,
      intensity: calm ? amp * steady : (u: number) => {
        const w = Math.min(1, u / 0.06) * Math.min(1, (1 - u) / 0.06);
        const d = (u - up) / 0.12;
        return amp * Math.max(0, w) * Math.exp(-d * d);
      },
    });
  }

  // ---- 2. Solid staggered bricks standing on the floor, with real thickness toward the viewer. ----
  fx.mesh({
    name: 'bricks',
    geometry: wetBrickWall({ span: W, height: H, rows: R, bond, gap: WALL_GAP, relief, salt }),
    size: 1, pos: [0, 0, S],
    color: 'secondary', color2: 'secondary', color3: 'accent',
    rim: 0.3, emissive: 0.03, close: closeWall, fallback: 'none',
  });

  // ---- 3. The wet brick face and mortar bed, just in front of the brick backs: it closes the gaps
  // between solid bricks in 3D and carries the whole brickwork in the 2D projection. ----
  fx.shape(wetBrickFace, {
    name: 'bricks', pos: [0, S, 0.008], size: [padW, padH],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.04, close: closeWall,
    p: { rows: R, bond, gap: WALL_GAP, relief: ReliefN, wet, flow, pass: 0 },
  });

  // ---- 3b. The wet gloss, rivulets and glints laid over the solid brick faces in 3D and over the
  // painted brickwork in 2D, so the wall reads soaked in every view. ----
  fx.shape(wetBrickFace, {
    name: 'bricks', pos: [0, S, glossZ], size: [padW, padH],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.16, close: closeWall,
    p: { rows: R, bond, gap: WALL_GAP, relief: ReliefN, wet, flow, pass: 1 },
  });

  // ---- 4. The descending blue band of light, riding just in front of the brick faces and masked
  // to their grid and wet rivulets. With the bricks switched off it becomes a smooth scan band. ----
  fx.shape(wetBrickPulse, {
    name: 'pulse', pos: [0, S, pulseZ], size: [padW, padH],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.85, close: closeLight,
    p: { rows: R, bond, gap: WALL_GAP, band, tail, sweep, hold: calm ? 1 : 0, wet, bricks: bricksOn ? 1 : 0, flow },
  });

  // ---- 5. The pulse's light spilling onto the wet floor at the wall foot, with ripples. ----
  const lift = calm
    ? 0.82
    : keys([0, 0], [clamp01(ub * 0.5), 0.07], [ub, 1], [Math.min(0.978, ub + 0.14), 0.7], [Math.min(0.996, ub + 0.34), 0]);
  const wave = calm
    ? 0.58
    : keys([0, 0], [clamp01(ub - 0.04), 0], [Math.min(0.995, ub + 0.44), 1]);
  fx.shape(wetSpill, {
    name: 'spill', space: 'ground', pos: [0, -0.42 * k, 0.006], size: [W * 1.08, 0.52 * k],
    color: 'primary', color2: 'accent', color3: 'core', glow: calm ? 0.55 : 0.72, close: closeLight,
    p: { lift, wave, ring: calm ? 0.55 : 0.8, spread: 0.9 },
  });

  // ---- 6. Rain falling through a box in front of the wall in 3D and spreading across its face in
  // the 2D projection. Its life (0.6 s) divides the 3 s cycle, so the loop closes. ----
  const rainTop = H * 0.985;
  const life = 0.6;
  const grav = Math.max(2, (H * 0.98 - 0.42 * k) / 0.18);
  fx.field({
    name: 'rain', sprite: 'spark', rate: rain * fx.intensity, life,
    from: { shape: 'box', w: 2 * W * 0.96, h: 0.12 * k, at: [0, rainTop] },
    from3d: { shape: 'box', at: [0, rainTop, relief + 0.5 * k], w: 2 * W * 0.96, h: 0.12 * k, d: 0.95 * k },
    dir: -Math.PI / 2, spread: 0.1, speed: [0.6 * k, 0.82 * k],
    gravity: grav, drag: 0, rot: Math.PI / 2,
    size: [0.028 * k, 0.05 * k], aspect: [4.2 * streak, 7.2 * streak],
    color: ['core', 'primary', 'accent'],
    alphaOver: keys([0, 0], [0.07, 1], [0.9, 1], [1, 0]),
    glow: 0.32, close: closeRain,
  });

  fx.sound('rain', { loop: true, volume: 0.16 + rain / 420, pitch: 0.92 });
  fx.sound('sweep', { at: 0.05, pitch: 0.78, volume: 0.34 });
  fx.sound('drip', { at: ub * PERIOD, pitch: 0.85, volume: 0.24 });
}

export default defineEffect({
  id: 'weather.wet-brick-pulse',
  title: 'Pulse down wet bricks',
  category: 'weather',
  use: 'Place at the centre of a rain-soaked brick wall to send a descending band of blue light down the wet masonry to its foot.',
  find: {
    en: ['blue pulse down wet bricks', 'light pulse running down a wet brick wall', 'descending blue light on rain-soaked brickwork', 'wet brick wall scan pulse', 'falling light band on wet masonry'],
    zh: ['蓝光沿湿砖墙下落', '湿砖墙上的蓝色脉冲', '雨水浸湿的砖墙滑落光带', '蓝光扫过湿砖墙'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 2.8, extentMax: 3.0, center: [0, 1.75],
  kind: 'sweep', objects: ['bricks'],
  params: {
    span: { default: 1.9, min: 1.2, max: 2.5, about: 'Half-width of the brick wall and its pulse band in units.' },
    height: { default: 3.5, min: 2.4, max: 4.3, about: 'Height of the brick wall standing on the floor in units.' },
    rows: { default: 7, min: 4, max: 9, about: 'Number of staggered brick courses stacked up the wall.' },
    bond: { default: 2.2, min: 1.6, max: 3.0, about: 'Length of each brick relative to its course height.' },
    relief: { default: 0.16, min: 0.04, max: 0.32, about: 'How far the solid bricks stand out of the wet mortar bed.' },
    band: { default: 0.42, min: 0.18, max: 0.8, about: 'Thickness of the descending blue band as a share of wall half-height.' },
    tail: { default: 0.5, min: 0.15, max: 1.0, about: 'Length of the fading light trail above the pulse crest.' },
    sweep: { default: 0.78, min: 0.45, max: 0.92, about: 'Share of each cycle the pulse takes to fall from the top of the wall to the floor.' },
    wet: { default: 1, min: 0.35, max: 1.4, about: 'Strength of the wet gloss, rivulets and glints on the bricks.' },
    rain: { default: 110, min: 34, max: 190, about: 'Rain streaks falling past the wall each second.' },
    streak: { default: 1, min: 0.55, max: 1.6, about: 'Length of each falling rain streak relative to its width.' },
  },
  variants: {
    blue: {
      about: 'A cold electric-blue pulse sweeps down a rain-dark brick wall with bright wet rims.',
      colors: ['#1a8cff', '#082a66', '#7ce9ff', '#eefaff'],
      params: { band: 0.46, tail: 0.58, wet: 1.15, rain: 84 },
    },
    downpour: {
      about: 'A heavy midnight downpour with long silver rain and a slow wide blue pulse.',
      colors: ['#2fb8ff', '#0b365c', '#d6f6ff', '#ffffff'],
      speed: 0.9,
      params: { rain: 165, streak: 1.5, sweep: 0.88, band: 0.36, tail: 0.78, rows: 8, bond: 2.0 },
    },
    flash: {
      about: 'A quick narrow violet pulse snaps down big wet bricks in light drizzle.',
      colors: ['#b06bff', '#2c1566', '#7fe0ff', '#f6eaff'],
      params: { sweep: 0.48, band: 0.26, tail: 0.22, rain: 34, rows: 5, bond: 2.8, relief: 0.28, wet: 0.8 },
    },
    verdigris: {
      about: 'A slow mint-green pulse glides down narrow mossy wet brickwork in a thin drizzle.',
      colors: ['#3dffc8', '#0e3d3a', '#d8fff4', '#ffffff'],
      speed: 0.88,
      params: { span: 2.2, height: 3.0, rows: 9, bond: 2.35, band: 0.5, tail: 0.62, sweep: 0.84, wet: 1.35, rain: 48, streak: 0.8 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
