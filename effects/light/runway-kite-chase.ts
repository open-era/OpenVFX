import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { kiteBody, runwayChase } from '../../shapes/runway-kite-chase.ts';

type Params = 'lamps' | 'lampSize' | 'chase' | 'kiteSize' | 'swing' | 'altitude' | 'glow' | 'glints';

// Two seconds is a whole number of drawings at 12 and 15 a second, and every particle life divides it.
const DURATION = 2;
const RELEASE = 0.5;

// The whole scene is laid out in world units (right, away along the strip, height) and projected through one
// pin-hole camera standing just in front of and above the near threshold. The ground decal and the kite share it,
// so the kite's screen position, size and its pool of light on the tarmac line up. The quad half-size is QUAD.
const QUAD = 1.6;
const CAM_D = 0.8;
const CAM_H = 0.85;
const HY = 0.36;
const Y_MID = 3.3;
const RUN_W = 0.56;
const ROW_Y0 = 0.12;
const ROW_LEN = 6.28;

type Vec3 = readonly [number, number, number];

/** The kite's 3D flight: a weaving loop above the runway, periodic every period. */
function kite3(t: number, swing: number, altitude: number): Vec3 {
  const a = TAU * t;
  return [
    swing * Math.sin(a),
    Y_MID + swing * 0.82 * Math.cos(a),
    altitude + 0.3 * Math.sin(2 * a + 0.6),
  ];
}

/** Project a world point to the decal's uv (-1..1) and its camera depth. */
function proj(x: number, y: number, z: number): Vec3 {
  const d = y + CAM_D;
  return [x / d, HY + (z - CAM_H) / d, d];
}

/** Closing curve for standing shapes and ribbons: a short swell, then shut to nothing before the release ends. */
const closePop: Curve = (e) => (e < 0.08 ? 1 + 0.04 * (e / 0.08) : 1.04 * (1 - clamp01((e - 0.08) / 0.82)));
/** Ribbon closing: the width shuts to nothing, and the vertex alpha drops to 0 too (flat themes cut late, once thin). */
const closeRibbon = {
  size: closePop,
  alpha: keys([0, 1], [0.5, 1], [0.86, 0]),
};
const closeRibbonFlat = {
  size: closePop,
  alpha: (e: number): number => (e < 0.84 ? 1 : 0),
};

function make(fx: Fx<Params>, calm: boolean): void {
  const { lamps, lampSize, chase, kiteSize, swing, altitude, glow, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const sw = calm ? swing * 0.55 : swing;
  const alt = altitude;
  const n = Math.max(2, Math.round(lamps));
  const ys = ROW_LEN / (n - 1);
  const rollAmp = calm ? 0.16 : 0.34;
  const kiteScale = kiteSize * k;

  // The kite's screen position and camera depth at loop time t (any real t, periodic).
  const kitePos = (t: number): readonly [number, number] => {
    const w = kite3(t, sw, alt);
    const pr = proj(w[0], w[1], w[2]);
    return [pr[0] * QUAD, pr[1] * QUAD];
  };
  const kiteDepth = (t: number): number => kite3(t, sw, alt)[1] + CAM_D;

  // The chase head sweeps the whole row with the kite's ground track, a touch behind the kite: the kite's away
  // position cosine maps straight onto the row from far (1) to near (0).
  const chaseHead = (u: number): number => clamp01(0.5 + 0.5 * Math.cos(TAU * (u - 0.05)));
  // -1 left / 1 right: the edge row on the kite's side lights brighter.
  const kiteSide = (u: number): number => Math.sin(TAU * u);
  // The pool of light on the tarmac under the kite, projected onto the ground plane (height 0).
  const poolAt = (u: number): readonly [number, number] => {
    const w = kite3(u, sw, alt);
    const d = w[1] + CAM_D;
    return [w[0] / d, HY - CAM_H / d];
  };

  // 1. The runway strip on the ground: tarmac, Painted edge lines, centreline dashes and threshold bars.
  fx.shape(runwayChase, {
    name: 'runway', space: 'ground', dur: DURATION,
    size: QUAD,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.22 : 0.04,
    p: {
      mode: 0, w: RUN_W, y0: ROW_Y0, ys, count: n,
      lamp: 0.082 * lampSize * k, glow, base: 0.18, head: chaseHead, plen: chase,
      kx: kiteSide, poolx: (u) => poolAt(u)[0], pooly: (u) => poolAt(u)[1],
      pool: 0.9, dash: 0.92,
    },
    close: { size: closePop },
  });

  // 2. The edge lamp rows on the ground in 3D: the chase wave lights them as it follows the kite, and the pool of
  //    light under the kite sweeps across the tarmac.
  fx.shape(runwayChase, {
    name: 'lamps', space: 'ground', dur: DURATION,
    size: QUAD,
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: soft ? 0.78 : 0.14,
    p: {
      mode: 1, w: RUN_W, y0: ROW_Y0, ys, count: n,
      lamp: 0.082 * lampSize * k * (calm ? 1.05 : 1),
      glow: glow,
      base: 0.18,
      head: chaseHead,
      plen: chase * (calm ? 1.25 : 1),
      kx: kiteSide,
      poolx: (u) => poolAt(u)[0],
      pooly: (u) => poolAt(u)[1],
      pool: calm ? 0.7 : 0.9,
      dash: 0.92,
    },
    close: { size: closePop },
  });

  // 3. The kite itself, a diamond shape flying its 3D loop and banking into the turn.
  fx.shape(kiteBody, {
    name: 'kite', dur: DURATION,
    pos: (u) => kitePos(u),
    size: (u) => (1.4 * kiteScale * QUAD) / kiteDepth(u),
    rot: (u) => rollAmp * Math.cos(TAU * u) + 0.07 * Math.sin(2 * TAU * u + 0.7),
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.5 : 0.06,
    p: {
      billow: (u) => 0.42 + 0.16 * Math.sin(2 * TAU * u + 0.5),
      gleam: (u) => Math.cos(2 * TAU * u + 0.4),
      flutter: (u) => 0.55 + 0.45 * Math.sin(2 * TAU * u + 1.2),
    },
    close: { size: closePop },
  });

  // 4. The kite's two streamers: ribbons that ride the last part of its 3D loop, waving behind it.
  for (let i = 0; i < 2; i += 1) {
    const span = i === 0 ? 0.32 : 0.2;
    const wMul = i === 0 ? 1 : 0.56;
    const ph = i === 0 ? 0 : 1.9;
    const droop = i === 0 ? 0.055 : 0.028;
    fx.ribbon({
      name: 'kite', dur: DURATION, segments: 22,
      path: (s, u) => {
        const t = u - span * (1 - s);
        const pt = kitePos(t);
        const fall = 1 - s;
        const wave = Math.sin(s * 7.5 + u * TAU * 2 + ph);
        return [
          pt[0] + wave * 0.055 * fall * (calm ? 0.5 : 1),
          pt[1] - droop * fall - 0.02 * fall * Math.sin(s * 9 + u * TAU * 2 + ph + 1),
        ];
      },
      head: 1, tail: 0,
      width: (u) => 0.2 * kiteSize * k * wMul * (calm ? 0.9 : 1) * (0.85 + 0.15 * Math.sin(2 * TAU * u + ph)),
      taper: (s) => 0.28 + 0.72 * Math.pow(s, 0.8),
      color: ['secondary', 'accent', 'primary', 'core'],
      alpha: 1,
      glow: soft ? 0.6 : 0.12,
      close: fx.look.solid > 0 ? closeRibbonFlat : closeRibbon,
    });
  }

  // 5. Fine glints drifting in the 3D air above the runway, lit as the chase passes below them.
  fx.field({
    name: 'glints', sprite: 'mote',
    rate: glints * fx.intensity * (calm ? 0.45 : 1),
    life: [0.5, 1],
    from3d: {
      shape: 'box',
      w: 1.9 * (0.7 + 0.3 * sw),
      h: 0.9,
      d: 3.0,
      at: [0, 0.35 + 0.36 * alt, 0],
    },
    dir: Math.PI / 2, spread: 0.85,
    speed: [0.06, 0.28],
    gravity: -0.1, gravityZ: 0.04,
    drag: 0.6, dragZ: 0.8,
    size: [0.03, 0.065], sizeOver: (u) => 1 - 0.45 * u,
    aspect: [0.8, 1.25],
    color: ['core', 'primary', 'accent', 'secondary'],
    alphaOver: fade(0.18, 0.42),
    glow: 0.9,
  });

  fx.sound('hum', { loop: true, volume: 0.28, pitch: 1.12 });
  fx.sound('sparkle', { at: 0.02, volume: 0.2, pitch: 1.3 });
}

export default defineEffect({
  id: 'light.runway-kite-chase',
  title: 'Runway kite chase',
  category: 'light',
  use: 'Play as a looping airfield backdrop or marker when a kite weaves above a night runway and the edge lamps chase it along both rows, trailing a pool of light on the tarmac.',
  find: {
    en: ['runway lights chasing a kite', 'runway edge lights', 'kite over runway', 'chase lights follow kite', 'airfield kite lights', 'runway lamp chase', 'night runway kite'],
    zh: ['跑道灯追逐风筝', '风筝掠过跑道灯', '跑道边灯追逐', '夜间跑道风筝'],
  },
  events: ['objective', 'ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.95,
  extentMax: 3.3,
  kind: 'lamprow',
  objects: ['kite'],
  params: {
    lamps: { default: 11, min: 5, max: 18, about: 'Number of lamps in each edge row, spread evenly along the strip.' },
    lampSize: { default: 1, min: 0.6, max: 1.7, about: 'Size of every runway lamp and the bloom around a lit one.' },
    chase: { default: 0.2, min: 0.06, max: 0.5, about: 'How long the lit chase wave is along the rows; 0.5 lights most of the strip at once.' },
    kiteSize: { default: 1.2, min: 0.6, max: 1.8, about: 'Size of the kite and its streamers.' },
    swing: { default: 1, min: 0.45, max: 1.7, about: 'How wide the kite loops across and along the strip.' },
    altitude: { default: 1.9, min: 1.1, max: 3.2, about: 'How high the kite flies above the runway in world units.' },
    glow: { default: 1.1, min: 0.4, max: 2.2, about: 'Reach of the halo round each lit lamp.' },
    glints: { default: 60, min: 12, max: 140, about: 'Glints drifting per second in the air above the runway; 12 is a few sparkles.' },
  },
  variants: {
    amber: {
      about: 'Warm amber taxiway lamps, closer together with fat glowing halos and a slower loop.',
      colors: ['#ffb347', '#a85a14', '#ffd37a', '#fff3d1'],
      speed: 0.85,
      params: { lamps: 15, lampSize: 1.3, glow: 1.5, chase: 0.26 },
    },
    swift: {
      about: 'The kite skims low and wide in a fast, tight loop while a long chase sweeps the row.',
      speed: 1.6,
      params: { swing: 1.6, altitude: 1.25, chase: 0.36, kiteSize: 1.25, lamps: 13 },
    },
    hush: {
      about: 'A quiet pale-blue runway with only a handful of small dim lamps and no drifting glints.',
      colors: ['#bfe8ff', '#3d6fa8', '#d9f5ff', '#ffffff'],
      speed: 0.7,
      parts: { glints: { off: true } },
      params: { lamps: 6, lampSize: 0.75, glow: 0.5, chase: 0.12, swing: 0.6 },
    },
    festival: {
      about: 'A red and gold night show with a big kite, bold lamps, a long chase and a full sky of glints.',
      colors: ['#ff4d5e', '#7a1b3a', '#ffb84d', '#fff1c9'],
      params: { glints: 130, chase: 0.42, lampSize: 1.45, kiteSize: 1.35, glow: 1.3 },
    },
    mini: {
      about: 'A small compact version of the chase for icons, map markers and crowded scenes.',
      scale: 0.62,
      params: { swing: 0.55, altitude: 1.3, lamps: 7, kiteSize: 0.9, glints: 36 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
