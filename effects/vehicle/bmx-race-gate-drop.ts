import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { gateSlam, launchBeacon } from '../../shapes/vehicle-bmx-race-gate-drop.ts';

type Params =
  | 'pinSnapForce'
  | 'gritPuffSize'
  | 'pinCount'
  | 'gateWidth'
  | 'slats'
  | 'sparks'
  | 'gritCount'
  | 'launchGlow';

const UP = Math.PI / 2;
/** Vertical position of the start gate hinge line inside the effect frame. */
const HINGE_Y = -0.58;
/** Duration of the whole drop sequence, in seconds. */
const DURATION = 0.8;

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * In `calm`, the start gate lowers smoothly with no strobe flash or camera shake,
 * and sparks, steel pins and packed-soil grit lift in gentle, readable arcs.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const force = fx.p.pinSnapForce;
  const gSize = fx.p.gritPuffSize;
  const pins = Math.round(fx.p.pinCount);
  const gw = fx.p.gateWidth;
  const slats = Math.round(fx.p.slats);
  const sparkN = fx.p.sparks;
  const gritN = fx.p.gritCount;
  const lGlow = fx.p.launchGlow;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // When a single part is recoloured on its own (fx.recoloured(part, true)), paint it with primary/secondary so it
  // takes the exact colour asked for instead of near-white core or a hue-shifted accent.
  const own = (part: string): boolean => fx.recoloured(part, true);
  // Over a light backdrop when unrecoloured, use the launch green itself as the hot core so it reads crisply on paper.
  const launchHot: Role = fx.look.backdrop === 'light' && !fx.recoloured() ? 'good' : 'core';

  // ---- 1. Start gate frame drop: tall slatted steel gate slamming forward onto its hinge stop with spring whip.
  const slamAt = calm ? 0.58 : Math.max(0.28, 0.48 - 0.11 * force);
  const frameDur = calm ? 0.36 : 0.3;
  const frameHalfH = 1.44 * k;
  fx.shape(gateSlam, {
    name: 'gateFrame',
    dur: frameDur,
    // Align the shader's hinge line (uv.y = -0.44) with HINGE_Y; wider quad gives the outer halo clean margin.
    pos: [0, HINGE_Y + 0.44 * frameHalfH],
    size: [gw * 1.2 * k, frameHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: own('gateFrame') ? 'primary' : 'accent',
    glow: 0.48,
    alpha: flat ? 1 : keys([0, 1], [0.7, 0.92], [1, 0]),
    p: {
      drop: (u) => ease.inCubic(Math.min(1, u / slamAt)),
      slats,
      pins,
      whip: calm
        ? keys([0, 0], [0.22, 0.36], [0.65, 0.2], [1, 0])
        : keys([0, 0.15], [slamAt * 0.65, 1], [slamAt, 0.88], [0.86, 0]),
      fade: keys([0, 1], [0.66, 1], [0.95, 0]),
    },
  });

  // ---- 2. Ground hinge shockwave: a sleek wide elliptical shock racing across the packed soil on slam.
  const shockAt = calm ? 0.08 : 0.05;
  const shockDur = calm ? 0.28 : 0.24;
  const shockW = gw * (0.86 + 0.34 * lGlow) * k;
  const shockH = shockW * 0.4;
  if (flat) {
    fx.shape(solidRing, {
      name: 'hingeShock',
      space: 'ground',
      at: shockAt,
      dur: shockDur,
      pos: [0, HINGE_Y],
      size: [shockW, shockH],
      color: 'primary',
      color2: own('hingeShock') ? 'secondary' : 'accent',
      glow: 0,
      p: {
        radius: ramp(0.22, 0.92, ease.outCubic),
        width: keys([0, 0.07 * chunk], [0.16, 0.14 * chunk], [0.88, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'hingeShock',
      space: 'ground',
      at: shockAt,
      dur: shockDur,
      pos: [0, HINGE_Y],
      size: [shockW, shockH],
      color: 'primary',
      color2: own('hingeShock') ? 'secondary' : 'accent',
      alpha: calm ? keys([0, 0], [0.22, 0.68], [1, 0]) : fall(0.2, ease.out),
      glow: 0.82,
      p: {
        radius: ramp(0.2, 0.92, ease.outCubic),
        width: ramp(0.16, 0.025, ease.out),
        bloom: 0.78,
      },
    });
  }

  // ---- 3. Green launch flash: bold horizontal start-line beacon firing across the hinge at release.
  const launchHalfW = gw * (0.88 + 0.32 * lGlow) * k;
  const launchHalfH = (0.52 + 0.54 * lGlow) * k;
  const launchDur = calm ? 0.26 : 0.22;
  fx.shape(launchBeacon, {
    name: 'launchFlash',
    dur: launchDur,
    pos: [0, HINGE_Y + 0.12],
    size: [launchHalfW, launchHalfH],
    color: 'good',
    color2: own('launchFlash') ? 'primary' : launchHot,
    color3: own('launchFlash') ? 'secondary' : 'accent',
    glow: 0.95,
    alpha: flat ? 1 : calm ? keys([0, 0], [0.25, 0.88], [0.68, 0.65], [1, 0]) : keys([0, 1], [0.55, 0.85], [1, 0]),
    p: {
      open: calm ? ramp(0.45, 1, ease.outCubic) : ramp(0.35, 1, ease.outExpo),
      thick: calm
        ? keys([0, 0.32], [0.24, 0.88], [0.68, 0.55], [0.94, 0])
        : keys([0, 0.95], [0.16, 1], [0.58, 0.52], [0.92, 0]),
      flare: 0.65 + 0.55 * lGlow,
    },
  });
  if (soft && !calm) {
    fx.shape(glow, {
      name: 'launchFlash',
      dur: 0.19,
      pos: [0, HINGE_Y + 0.12],
      size: [launchHalfW * 0.92, launchHalfH * 1.1],
      color: 'good',
      color2: own('launchFlash') ? 'primary' : launchHot,
      glow: 1,
      alpha: keys([0, 0.58 * fx.look.edge], [0.35, 0.36 * fx.look.edge], [1, 0]),
      p: { power: 1.8 },
    });
  }
  fx.light({
    name: 'launchFlash',
    dur: 0.24,
    pos: [0, HINGE_Y + 0.18],
    color: 'good',
    intensity: calm ? keys([0, 0], [0.25, 1.15], [1, 0]) : keys([0, 2.2 * lGlow], [0.3, 1.15 * lGlow], [1, 0]),
    radius: (2.4 + 1.4 * lGlow) * gw * 0.65,
  });

  // ---- 4. Packed-soil grit puff: wide leaping billow of dirt clouds + flying soil clods off the hinge.
  const puffUnit = gSize / Math.pow(chunk, 0.36);
  const gritPuffPaint: Role | readonly Role[] = own('grit') ? ['primary', 'secondary'] : 'secondary';
  const gritClodPaint: Role | readonly Role[] = own('grit') ? ['primary', 'secondary'] : 'secondary';
  fx.sprites({
    name: 'grit',
    sprite: 'puff',
    at: 0.05,
    count: gritN * fx.intensity,
    emit: 0.08,
    life: [0.38, 0.6],
    from: { shape: 'box', w: gw * 1.8, h: 0.22, at: [0, HINGE_Y + 0.08] },
    dir: UP,
    spread: 1.75,
    speed: calm ? [2.0 * gSize, 3.8 * gSize] : [3.2 * gSize, 6.2 * gSize],
    drag: calm ? 2.6 : 2.3,
    gravity: calm ? 2.2 : 3.6,
    size: soft ? [0.32 * puffUnit, 0.6 * puffUnit] : [0.28 * puffUnit, 0.54 * puffUnit],
    sizeOver: flat
      ? keys([0, 0.35], [0.22, 1.15], [0.68, 0.92], [0.94, 0])
      : keys([0, 0.35], [0.25, 1.2], [0.72, 1.32], [1, 0.55]),
    rot: [0, 6.28],
    spin: [-1.8, 1.8],
    wobble: { amp: 0.08, freq: 2.0 },
    alpha: soft ? 0.95 : 1,
    alphaOver: flat ? undefined : fade(0.1, 0.42),
    color: gritPuffPaint,
    glow: soft ? 0.42 : 0.1,
  });
  // Fine packed-soil grains and pebbles leaping higher from the hinge and falling under real gravity.
  fx.sprites({
    name: 'grit',
    sprite: 'mote',
    at: 0.04,
    count: Math.max(5, Math.round(gritN * 0.85)) * fx.intensity,
    emit: 0.07,
    life: [0.34, 0.56],
    from: { shape: 'line', from: [-gw * 0.9, HINGE_Y + 0.04], to: [gw * 0.9, HINGE_Y + 0.04] },
    dir: UP,
    spread: 1.65,
    speed: calm ? [2.8 * gSize, 5.0 * gSize] : [4.4 * gSize, 7.6 * gSize],
    drag: 1.25,
    gravity: calm ? 7.2 : 13.5,
    size: [0.065 * Math.sqrt(gSize), 0.12 * Math.sqrt(gSize)],
    sizeOver: flat ? keys([0, 0.65], [0.16, 1], [0.74, 0.72], [0.94, 0]) : bump(0.22),
    alphaOver: flat ? undefined : fade(0.08, 0.35),
    color: gritClodPaint,
    glow: soft ? 0.5 : 0.15,
  });

  // ---- 5. Crisp metallic sparks: high-velocity hot streaks sheared off the release pins along the hinge.
  const sparkSpeedMul = calm ? 0.55 * force : force;
  const sparkPaint: readonly Role[] = own('sparks')
    ? ['primary', 'primary', 'secondary']
    : soft
      ? ['core', 'accent', 'accent']
      : ['accent', 'accent', 'primary'];
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: 0.01,
    count: sparkN * fx.intensity,
    emit: calm ? 0.07 : 0.04,
    life: [0.24, 0.44],
    from: { shape: 'line', from: [-gw * 0.88, HINGE_Y + 0.06], to: [gw * 0.88, HINGE_Y + 0.06] },
    dir: UP,
    spread: 1.9,
    speed: [6.8 * sparkSpeedMul, 11.8 * sparkSpeedMul],
    drag: calm ? 3.2 : 2.7,
    gravity: calm ? 6.0 : 12.0,
    size: pix ? [0.06, 0.095] : [0.07, 0.115],
    aspect: pix ? [2.0, 3.0] : soft ? [3.6, 6.2] : [2.4, 3.8],
    sizeOver: flat ? keys([0, 0.85], [0.16, 1], [0.72, 0.65], [0.94, 0]) : fall(0.28),
    alphaOver: flat ? undefined : fall(0.45),
    color: sparkPaint,
    glow: 1,
  });

  // ---- 6. Clattering steel release pins: bold tumbling metallic pins kicked high above the grit from the
  //         hinge sockets by the spring snap, then arcing back down onto the packed soil under real gravity.
  const pinSpeedMul = calm ? 0.6 * force : force;
  const pinPaint: readonly Role[] = own('pins')
    ? ['primary', 'primary', 'secondary']
    : soft
      ? ['core', 'accent', 'primary']
      : ['accent', 'accent', 'primary'];
  fx.sprites({
    name: 'pins',
    sprite: 'shard',
    at: 0.02,
    count: pins * fx.intensity,
    emit: calm ? 0.06 : 0.04,
    life: [0.44, 0.64],
    from: { shape: 'line', from: [-gw * 0.8, HINGE_Y + 0.08], to: [gw * 0.8, HINGE_Y + 0.08] },
    dir: UP,
    spread: 1.05,
    speed: [6.4 * pinSpeedMul, 9.2 * pinSpeedMul],
    drag: 0.7,
    gravity: calm ? 8.8 : 15.5,
    size: [0.11, 0.16],
    aspect: pix ? [1.7, 2.5] : [2.3, 3.3],
    rot: [0, 6.28],
    spin: calm ? [-6, 6] : [-18, 18],
    sizeOver: flat
      ? keys([0, 0.55], [0.1, 1], [0.76, 0.9], [0.95, 0])
      : keys([0, 0.6], [0.1, 1], [0.78, 0.92], [1, 0.12]),
    alphaOver: flat ? undefined : keys([0, 1], [0.78, 0.95], [1, 0]),
    color: pinPaint,
    glow: 0.7,
  });

  // ---- Feel & audio
  fx.feel(calm ? { hitstop: 35 } : { shake: 0.26, hitstop: 35, zoom: 0.03 });
  fx.sound('hit', { at: 0, pitch: 1.55, volume: 0.8 });
  fx.sound('heavy', { at: 0.08, pitch: 1.15, volume: 0.85 });
  fx.sound('whoosh', { at: 0.1, pitch: 0.9, volume: 0.55 });
}

export default defineEffect({
  id: 'vehicle.bmx-race-gate-drop',
  title: 'BMX Race Gate Drop',
  category: 'vehicle',
  kind: 'jolt',
  objects: ['gateFrame'],
  use: 'A BMX race start gate snaps open at the start line: play it on the hinge line at race launch.',
  find: {
    en: ['bmx gate drop', 'start gate', 'race start', 'holeshot', 'gate release', 'pin snap', 'launch flash', 'dirt grit'],
    zh: ['小轮车起跑门', '起跑门落下', '赛车发车', '发车信号', '插销弹开', '起跑尘土'],
  },
  events: ['level.start', 'charge.release', 'dash'],
  timing: 'once',
  duration: DURATION,
  attack: 0.08,
  extent: 2.95,
  center: [0, 0.28],
  // At gateWidth 3, pinSnapForce 1.8, gritPuffSize 1.8 and launchGlow 1.8 the sparks, pins and grit reach ~6.9 units.
  extentMax: 7.2,
  elemental: true,
  source: 'bmx-race-gate-drop/start-gate-pin-snap',
  params: {
    pinSnapForce: {
      default: 1.0, min: 0.4, max: 1.8,
      about: 'How hard the steel release pins snap free, scaling spark speed, pin leap height and gate slam snap.',
    },
    gritPuffSize: {
      default: 1.0, min: 0.45, max: 1.8,
      about: 'Size and reach of the packed-soil grit cloud and soil pebbles leaping from the gate hinge.',
    },
    pinCount: {
      default: 6, min: 2, max: 14,
      about: 'Number of steel release pins ejected from the hinge sockets; rounded to a whole number.',
    },
    gateWidth: {
      default: 1.8, min: 0.9, max: 3.0,
      about: 'Half-width of the start gate bar and hinge line in units; 1.8 spans a full BMX race lane.',
    },
    slats: {
      default: 6, min: 3, max: 10,
      about: 'Number of vertical steel ribs across the dropping start gate frame; rounded to a whole number.',
    },
    sparks: {
      default: 18, min: 4, max: 40,
      about: 'Number of crisp metallic sparks sheared off the release pins along the hinge.',
    },
    gritCount: {
      default: 16, min: 4, max: 34,
      about: 'Number of packed-soil grit puffs and flying soil clods kicked up by the gate drop.',
    },
    launchGlow: {
      default: 1.0, min: 0.35, max: 1.8,
      about: 'Size and punch of the green launch signal flash and ground hinge shockwave.',
    },
  },
  variants: {
    holeshot: {
      about: 'An explosive pro holeshot launch: a wide, hard-snapping gate with fierce gold sparks and a heavy wall of packed-soil grit.',
      colors: ['#39ff7a', '#c97b3a', '#ffd23f', '#fffbe6'],
      params: { pinSnapForce: 1.6, gritPuffSize: 1.45, gateWidth: 2.4, sparks: 32, gritCount: 28, launchGlow: 1.4 },
      shake: 1.6,
    },
    wetTrack: {
      about: 'A rain-soaked dirt gate drop: heavy wet clay clods flying low with fewer sparks and no ground shockwave.',
      colors: ['#2ed6a1', '#8a735c', '#8fd8ff'],
      params: { pinSnapForce: 0.75, gritPuffSize: 1.35, sparks: 8, gritCount: 26, pinCount: 4 },
      gravity: 1.4,
      parts: { hingeShock: { off: true } },
    },
    practice: {
      about: 'A compact single-lane practice gate: narrow frame, quick crisp snap, light grit puff and minimal sparks.',
      scale: 0.75,
      speed: 1.25,
      params: { gateWidth: 1.1, pinCount: 3, sparks: 10, gritCount: 8, gritPuffSize: 0.7, launchGlow: 0.75 },
      shake: 0.5,
    },
    nightHeat: {
      about: 'A floodlit night race start: electric green launch flare, heavy tungsten spark shower and dramatic slow-motion gate drop.',
      colors: ['#00ffaa', '#4a5c96', '#ff6430', '#ffffff'],
      speed: 0.75,
      params: { pinSnapForce: 1.5, sparks: 38, pinCount: 10, slats: 8, launchGlow: 1.65 },
      parts: { launchFlash: { glow: 1.5 }, sparks: { size: 1.25 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
