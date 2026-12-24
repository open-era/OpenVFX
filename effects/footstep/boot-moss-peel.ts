import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { mossFlap, wetMoss, wetSoil } from '../../shapes/boot-moss-peel.ts';

type Params = 'bootSize' | 'peel' | 'curl' | 'wet' | 'spray' | 'dragTime' | 'patchSize';

/** The whole play, in seconds. */
const DURATION = 2.4;
/** Half-size of the ground quads at patchSize 1. */
const QHALF = 1.40;
/** Centre of the moss and soil patch on the floor: [right, away]. */
const P0: Vec2 = [-0.02, 0];
/** Where the free right edge of the moss mat starts, relative to the patch centre. */
const MAT_EDGE = 0.42;
/** How far the peel front travels at peel 1, relative to the patch centre. */
const TRAVEL = 0.72;
/** The boot plants on the wet soil at this second. */
const STOMP_AT = 0.26;
/** The scrape starts at this second. */
const DRAG_START = 0.34;

// Boot model in local units: right runs from the heel (-x) to the toe (+x), up is height, away is width.
const BOOT_UPPER: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-0.34, 0.085], [-0.33, 0.30], [-0.30, 0.52], [-0.27, 0.72], [-0.19, 0.80],
    [0.02, 0.80], [0.05, 0.62], [0.00, 0.44], [0.05, 0.36], [0.20, 0.26],
    [0.42, 0.24], [0.52, 0.18], [0.54, 0.085],
  ],
  depth: 0.44,
  bevel: 0.02,
};

const BOOT_SOLE: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.35, 0.0], [0.50, 0.0], [0.57, 0.04], [0.57, 0.085], [-0.35, 0.085]],
  depth: 0.47,
  bevel: 0.015,
};

const BOOT_CUFF: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.29, 0.70], [-0.21, 0.835], [0.035, 0.835], [0.06, 0.70]],
  depth: 0.48,
  bevel: 0.015,
};

// Rolled lip of the peeled flap: a curled cross-section in the right/up plane, extruded across the patch width.
const ROLL: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-0.40, 0.0], [-0.42, 0.10], [-0.40, 0.22], [-0.33, 0.33], [-0.22, 0.40],
    [-0.09, 0.42], [0.03, 0.38], [0.12, 0.28], [0.18, 0.16], [0.20, 0.07], [0.20, 0.0],
  ],
  depth: 2.0,
  bevel: 0.02,
};

function make(fx: Fx<Params>): void {
  const p = fx.p;
  const calm = fx.reduced === true;
  const flat = fx.look.solid > 0;
  const k = p.patchSize;
  const bs = p.bootSize * (1 + 0.02 * fx.rand.range(-1, 1));
  const peel = p.peel;
  const curl = p.curl;
  const wet = p.wet;
  const spray = p.spray;
  const dragTime = p.dragTime;
  const seed = fx.rand.range(0, 1);
  const countK = fx.intensity;

  const tOf = (u: number): number => u * DURATION;
  const dragEnd = DRAG_START + dragTime;
  const outStart = Math.min(dragEnd + 0.46, DURATION - 0.38);
  const outSpan = 0.32;
  const liftStart = dragEnd + 0.06;
  const liftSpan = Math.min(0.32, Math.max(0.18, DURATION - 0.16 - liftStart));

  const grow = (u: number): number => ease.smooth(clamp01(tOf(u) / 0.26));
  const out = (u: number): number => 1 - ease.smooth(clamp01((tOf(u) - outStart) / outSpan));
  const gs = (u: number): number => grow(u) * out(u);

  const dragT = (u: number): number => clamp01((tOf(u) - DRAG_START) / dragTime);
  const dragCurve = (t: number): number => (calm ? ease.smooth(t) : ease.inOut(t));
  // The boot toe presses the fold, so the peel front travels with the boot along the floor.
  const frontRel = (u: number): number => MAT_EDGE - TRAVEL * peel * dragCurve(dragT(u));
  const frontAbs = (u: number): number => P0[0] + frontRel(u);
  const bootX = (u: number): number => frontAbs(u) + 0.07 + 0.54 * bs;
  const bootY = P0[1] + 0.06;
  const foldLeft = (u: number): number => 2 * frontRel(u) - MAT_EDGE;
  const dropT = (u: number): number => clamp01((tOf(u) - 0.02) / (STOMP_AT - 0.02));
  const liftT = (u: number): number => clamp01((tOf(u) - liftStart) / liftSpan);
  const bootZ = (u: number): number =>
    0.46 * (1 - ease.in(dropT(u))) + (calm ? 0.22 : 0.42) * ease.outCubic(liftT(u));
  const bootOut = (u: number): number => 1 - ease.smooth(clamp01((tOf(u) - (outStart - 0.06)) / 0.30));
  const bootTilt = (u: number): number => -0.32 * ease.outCubic(liftT(u));

  // ---- Wet soil revealed under the peeled moss, with the boot's scraped furrow. Draw first: lowest ground layer.
  const ground = { space: 'ground' as const, dur: DURATION, pos: P0, size: (u: number): number => QHALF * k * gs(u) };
  fx.shape(wetSoil, {
    ...ground, name: 'soil', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { k, front: frontRel, seed, wet, bhalf: 0.15 * bs, furrow: 1, bootY: bootY - P0[1] },
  });

  // ---- The intact wet moss mat, receding behind the moving peel line.
  fx.shape(wetMoss, {
    ...ground, name: 'moss', color: 'primary', color2: 'accent', color3: 'core', glow: 0,
    p: { k, front: frontRel, seed, wet },
  });

  // ---- The peeled-back flap: its wet underside lying on the mat, plus the rolled lip lifted off the floor.
  fx.shape(mossFlap, {
    ...ground, name: 'flap', color: 'accent', color2: 'primary', color3: 'core', glow: 0.06,
    p: { k, front: frontRel, left: foldLeft, seed, wet, rollW: 0.30 * curl },
  });
  fx.mesh({
    name: 'flap', geometry: ROLL, dur: DURATION,
    pos: (u): Vec3 => [P0[0] + frontRel(u) * gs(u), P0[1], 0],
    size: (u): number => 0.66 * k * curl * gs(u),
    rot: 0, color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.08, fallback: 'none',
  });

  // ---- Contact ripple on the floor where the boot plants.
  const stompX = bootX(0) - 0.06 * bs;
  fx.shape(ring, {
    name: 'ripple', space: 'ground', at: STOMP_AT, dur: 0.42,
    pos: [stompX, bootY],
    size: (u): number => 0.56 * bs * (1 + 0.2 * k) * (1 - ease.smooth(clamp01((u - 0.62) / 0.38))),
    color: 'accent', color2: 'core', glow: 0.12,
    alpha: (u): number => (flat ? 1 : 1 - u * u),
    p: { radius: ramp(0.22, 0.9, ease.outCubic), width: ramp(0.28, flat ? 0.04 : 0.12, ease.outCubic) },
  });

  // ---- The boot: sole, upper and cuff standing upright in the scene, toe pressing the fold.
  const bootPos = (u: number): Vec3 => [bootX(u), bootY, bootZ(u)];
  const bootSize = (u: number): number => bs * bootOut(u);
  const tilt = (u: number): number => bootTilt(u);
  fx.mesh({
    name: 'boot', geometry: BOOT_SOLE, dur: DURATION, pos: bootPos, size: bootSize, rot: Math.PI, tilt,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.05, fallback: 'none',
  });
  fx.mesh({
    name: 'boot', geometry: BOOT_UPPER, dur: DURATION, pos: bootPos, size: bootSize, rot: Math.PI, tilt,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.06, fallback: 'none',
  });
  fx.mesh({
    name: 'boot', geometry: BOOT_CUFF, dur: DURATION, pos: bootPos, size: bootSize, rot: Math.PI, tilt,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.65, emissive: 0.08, fallback: 'none',
  });

  // ---- Water droplets squirted out where the boot plants, in the patch's 3D floor space.
  const stompSpeed = 0.85 * spray;
  fx.field({
    name: 'drops', sprite: 'mote', space: 'ground', at: STOMP_AT, count: Math.max(1, Math.round(24 * wet * countK)), emit: 0.05,
    life: [0.24, 0.46],
    from3d: { shape: 'box', at: [stompX, bootY, 0.04], w: 0.55 * bs, h: 0.34, d: 0.05 },
    dir: Math.PI / 2, spread: 6.283, tilt: 0.95, speed: [1.1 * stompSpeed, 3.0 * stompSpeed],
    gravity: 0, gravityZ: -8.5, drag: 1.2, dragZ: 0.5,
    size: [0.045, 0.095], sizeOver: keys([0, 0.45], [0.16, 1], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.2], [0.12, 1], [0.6, 0.8], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: flat ? 0 : 0.5,
  });

  // ---- Droplets flicked off the tear line as the flap rolls back.
  const dropEnd = DRAG_START + dragTime * 0.92;
  const dropLifeMax = Math.max(0.2, Math.min(0.62, DURATION - 0.08 - dropEnd));
  const dropLifeMin = Math.min(0.32, dropLifeMax * 0.62);
  const dragSpeed = (calm ? 0.65 : 1) * spray;
  fx.field({
    name: 'drops', sprite: 'mote', space: 'ground', at: DRAG_START, count: Math.max(1, Math.round(64 * wet * countK)),
    emit: dragTime * 0.92, life: [dropLifeMin, dropLifeMax],
    from3d: {
      shape: 'box', at: [P0[0] + MAT_EDGE - TRAVEL * peel * 0.5, bootY, 0.05],
      w: TRAVEL * peel + 0.55, h: 0.40, d: 0.08,
    },
    dir: Math.PI / 2, spread: 6.283, tilt: 1.02, speed: [0.7 * dragSpeed, 2.3 * dragSpeed],
    gravity: 0, gravityZ: -7.2, drag: 1.1, dragZ: 0.5,
    size: [0.042, 0.088], sizeOver: keys([0, 0.45], [0.18, 1], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.2], [0.12, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.55,
  });

  // ---- Wet glints drifting up from the wet soil and the curled lip.
  const glintEnd = DRAG_START + dragTime * 0.86;
  const glintLifeMax = Math.max(0.24, Math.min(0.85, DURATION - 0.08 - glintEnd));
  const glintLifeMin = Math.min(0.42, glintLifeMax * 0.6);
  fx.field({
    name: 'glints', sprite: 'mote', space: 'ground', at: DRAG_START + 0.04, count: Math.max(1, Math.round(32 * wet * countK)),
    emit: dragTime * 0.86, life: [glintLifeMin, glintLifeMax],
    from3d: {
      shape: 'box', at: [P0[0] + MAT_EDGE - TRAVEL * peel * 0.5, bootY, 0.12],
      w: TRAVEL * peel + 0.5, h: 0.52, d: 0.16,
    },
    dir: Math.PI / 2, spread: 2.4, tilt: 1.18, speed: [0.12, 0.5 * (0.6 + 0.4 * spray)],
    gravity: 0, gravityZ: -0.35, drag: 0.4, dragZ: 1.3,
    size: [0.035, 0.075], sizeOver: keys([0, 0.4], [0.2, 1], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.25], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.9,
  });

  fx.feel({ at: STOMP_AT, shake: 0.06 });
  fx.sound('step', { at: STOMP_AT, volume: 0.34, pitch: 0.72 });
  fx.sound('sweep', { at: DRAG_START + 0.04, volume: 0.30, pitch: 0.62 });
  fx.sound('splash', { at: DRAG_START + dragTime * 0.62, volume: 0.20, pitch: 0.88 });
  fx.sound('drip', { at: Math.min(DURATION - 0.2, DRAG_START + dragTime + 0.32), volume: 0.16, pitch: 1.12 });
}

export default defineEffect({
  id: 'footstep.boot-moss-peel',
  title: 'Boot peeling back wet moss',
  category: 'footstep',
  use: 'Place on wet ground where a heavy boot scrapes a flap of moss backwards, folding it over to reveal glistening wet soil and flicking water off the tear.',
  find: {
    en: [
      'boot peeling back wet moss', 'boot drags moss flap back', 'wet moss peeled back by a boot',
      'scraping wet moss off soil', 'boot scrapes moss aside', 'peeled wet moss flap',
    ],
    zh: ['靴子蹭开湿苔藓', '靴子拖开湿苔藓', '湿苔藓被蹭开露出湿泥', '脚步踩开湿苔藓', '拖开苔藓看湿土', '靴底掀开湿苔藓'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 1.36,
  extentMax: 1.62,
  center: [-0.1, 0.12],
  kind: 'peel',
  objects: ['boot', 'soil', 'moss'],
  params: {
    bootSize: { default: 0.78, min: 0.64, max: 0.92, about: 'Size of the boot relative to the moss patch.' },
    peel: { default: 1, min: 0.55, max: 1.2, about: 'How far back the flap is peeled; small leaves most of the mat in place.' },
    curl: { default: 1, min: 0.88, max: 1.12, about: 'Thickness and height of the rolled lip of the peel.' },
    wet: { default: 1, min: 0.4, max: 1.6, about: 'How wet the moss and soil look and how many droplets and glints fly.' },
    spray: { default: 1, min: 0.5, max: 1.7, about: 'How hard the boot throws water droplets on the drag and the stomp.' },
    dragTime: { default: 1.15, min: 0.8, max: 1.55, about: 'Seconds the boot takes to scrape the flap back.' },
    patchSize: { default: 1, min: 0.82, max: 1.18, about: 'Size of the moss and soil patch on the ground.' },
  },
  variants: {
    muddy: {
      about: 'A heavy muddy scrape in dark earth with a wide wet furrow and plenty of water, dragged slowly.',
      colors: ['#86a850', '#48331f', '#e8d48a', '#f4fbe6'],
      params: { peel: 0.82, curl: 1.08, wet: 1.45, dragTime: 1.35, spray: 0.85 },
    },
    quickFlick: {
      about: 'A quick hard scrape that flips the moss back fast and throws a wide spray of droplets.',
      params: { dragTime: 0.82, peel: 1.12, curl: 1.1, spray: 1.55, wet: 1.1 },
    },
    gentle: {
      about: 'A small careful peel on a compact patch with a heavy boot standing still for longer and only a few drips.',
      params: { patchSize: 0.86, bootSize: 0.7, peel: 0.68, curl: 0.9, wet: 0.62, spray: 0.7, dragTime: 1.5 },
    },
    bigBoot: {
      about: 'An oversized boot on a broad patch dragging a wide flap far back with lots of glistening water.',
      params: { bootSize: 0.92, patchSize: 1.14, peel: 1.15, curl: 1.1, wet: 1.35, spray: 1.25 },
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
