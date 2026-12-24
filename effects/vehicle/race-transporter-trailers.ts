import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { rampBayGlow, transporterRamp } from '../../shapes/vehicle-race-transporter-trailers.ts';

type Params =
  | 'rampAngle'
  | 'vapourPuff'
  | 'sighLength'
  | 'rampSize'
  | 'plates'
  | 'edgeGlow'
  | 'ringSpread'
  | 'tarmacSparks';

const DURATION = 1.04;
const UP = Math.PI / 2;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const startAngle = fx.p.rampAngle;
  const sighLen = fx.p.sighLength;
  const rampSize = fx.p.rampSize;
  const plates = Math.max(3, Math.round(fx.p.plates));
  const edgeGlow = fx.p.edgeGlow;
  const ringR = fx.p.ringSpread;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Per-play subtle ramp angle and timing variation so repeated lowerings visibly differ.
  const angleJitter = fx.rand.range(-0.16, 0.16);
  const timeJitter = fx.rand.range(-0.04, 0.04);
  const restAngle = -0.22;
  // Touchdown moment scales cleanly with sighLength, clamped so the settled edge-light ring finishes inside DURATION.
  const touchAt = Math.min(0.56, Math.max(0.22, 0.15 + sighLen * 0.72 + timeJitter));

  // Square quad positioned so tarmac (uv.y = -0.44) sits exactly at world y = 0.
  const rampQuad = rampSize * 1.2 * k;
  const quadY = 0.44 * rampQuad;
  const hingeX = -0.34 * rampQuad;
  const hingeY = 0.24 * rampQuad;
  const tipX = (-0.34 + 1.08 * Math.cos(restAngle)) * rampQuad;
  const tipY = Math.max(0, (0.24 + 1.08 * Math.sin(restAngle)) * rampQuad);

  // ---- 1. Warm open-bay paddock work light & tarmac reflection strip aligned at y = 0
  const bayDur = 0.94;
  const bayTouchU = touchAt / bayDur;
  const bayW = (0.068 + 0.036 * edgeGlow) * (flat ? Math.max(1, chunk * 0.85) : 1);
  const bayAlpha = flat ? 1 : keys([0, 0.28], [0.16, 0.9], [bayTouchU, 1], [0.78, 0.85], [0.93, 0]);

  fx.shape(rampBayGlow, {
    name: 'bayGlow',
    dur: bayDur,
    pos: [0, quadY],
    size: rampQuad,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.74,
    alpha: bayAlpha,
    p: {
      width: keys([0, 0.015], [0.18, bayW * 0.65], [bayTouchU, bayW], [0.76, bayW * 0.85], [0.92, 0]),
      glow: (u) => edgeGlow * keys([0, 0.35], [bayTouchU, 1], [0.76, 0.85], [0.93, 0])(u),
      reach: keys([0, 0.42], [bayTouchU, 0.78], [0.76, 0.82], [0.92, 0.18]),
    },
  });

  fx.light({
    name: 'bayGlow',
    dur: 0.9,
    pos: [0.05 * rampQuad, 0.35 * rampQuad],
    color: 'accent',
    intensity: (u) => (0.85 + 0.55 * edgeGlow) * keys([0, 0.3], [bayTouchU, 1.2], [1, 0])(u),
    radius: rampSize * 2.5 + 1,
  });

  // ---- 2. Rear transporter deck, wheel, telescoping hydraulic arm & segmented aluminium ramp lowering onto tarmac
  const rampDur = 0.95;
  const rampTouchU = touchAt / rampDur;
  const rampAlpha = flat ? 1 : keys([0, 0.85], [0.07, 1], [0.78, 1], [0.92, 0]);
  const initialAngle = Math.min(1.52, Math.max(0.38, startAngle + angleJitter));

  fx.shape(transporterRamp, {
    name: 'ramp',
    dur: rampDur,
    pos: [0, quadY],
    size: rampQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.34,
    alpha: rampAlpha,
    p: {
      angle: (u) => {
        if (calm) {
          const t = Math.min(1, u / Math.max(0.2, rampTouchU));
          return initialAngle * 0.45 + (restAngle - initialAngle * 0.45) * ease.inOut(t);
        }
        if (u >= rampTouchU) return restAngle;
        return initialAngle + (restAngle - initialAngle) * ease.inOut(u / rampTouchU);
      },
      plates,
      edgeGlow: (u) => edgeGlow * (u < rampTouchU ? 0.35 : 0.65 + 0.75 * Math.sin(Math.min(1, (u - rampTouchU) / (1 - rampTouchU)) * Math.PI)),
      sigh: (u) => (u < rampTouchU ? Math.sin((u / rampTouchU) * Math.PI) : 0),
      vis: keys([0, 0.9], [0.08, 1], [0.78, 1], [0.95, 0]),
    },
  });

  // ---- 3. Faint ring of light sweeping along the upper & lower aluminium ramp edges as the plates settle
  const sweepDur = Math.min(0.4, 0.94 - touchAt);
  const sweepAlpha = flat ? 1 : fade(0.08, 0.3);
  const sweepBaseW = (0.072 + 0.03 * chunk) * Math.min(1.25, 0.55 + 0.45 * edgeGlow) * k;
  const nx = -Math.sin(restAngle);
  const ny = Math.cos(restAngle);
  for (const side of [-1, 1] as const) {
    const off = side * 0.07 * rampQuad;
    fx.ribbon({
      name: 'edgeLight',
      at: touchAt,
      dur: sweepDur,
      segments: 14,
      path: (s) => [hingeX + (tipX - hingeX) * s + nx * off, hingeY + (tipY - hingeY) * s + ny * off],
      head: ramp(0.06, 1, ease.outCubic),
      tail: keys([0, 0], [0.24, 0], [1, 1]),
      width: (u) => sweepBaseW * keys([0, 0.25], [0.22, 1], [0.7, 0.65], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'accent', 'secondary'],
      alpha: sweepAlpha,
      glow: 0.9,
    });
  }

  // ---- 4. Tarmac landing ring spreading outward where the aluminium lip meets the ground
  const ringDur = Math.min(0.38, 0.96 - touchAt);
  const ringQuad = ringR * 1.08 * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'touchRing',
      space: 'ground',
      at: touchAt,
      dur: ringDur,
      pos: [tipX * 0.85, 0],
      size: ringQuad,
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      p: {
        radius: ramp(0.18, 0.92, ease.outCubic),
        width: ramp(0.14 * chunk, 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'touchRing',
      space: 'ground',
      at: touchAt,
      dur: ringDur,
      pos: [tipX * 0.85, 0],
      size: ringQuad,
      color: 'secondary',
      color2: 'accent',
      glow: 0.75,
      alpha: fall(0.18, ease.out),
      p: {
        radius: ramp(0.18, 0.92, ease.outCubic),
        width: ramp(0.13, 0.025, ease.out),
        bloom: 0.68,
      },
    });
  }

  // ---- 5. Cold hydraulic vapour sigh puffing cleanly out of the hinge seal during descent
  if (fx.p.vapourPuff >= 1) {
    const emitW = Math.min(0.42, Math.max(0.1, sighLen * 0.78));
    fx.sprites({
      name: 'vapour',
      at: 0.04,
      sprite: 'puff',
      count: fx.p.vapourPuff * fx.intensity,
      emit: emitW,
      life: [0.26, 0.46],
      from: { shape: 'disc', r: 0.1 * rampSize, at: [hingeX, hingeY] },
      dir: UP - 0.38,
      spread: 1.4,
      speed: [1.1, 2.7],
      drag: 2.2,
      gravity: -1.05,
      wobble: calm ? undefined : { amp: 0.15, freq: 2.2 },
      size: [0.14, 0.27],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.76, 0.8], [1, 0]) : bump(0.28),
      alphaOver: pix ? undefined : fade(0.08, 0.42),
      color: ['accent', 'secondary', 'primary'],
      glow: 0.65,
    });
  }

  // ---- 6. Tarmac grit and tiny latch specks kicked outward when the aluminium plates settle
  if (fx.p.tarmacSparks >= 1) {
    fx.sprites({
      name: 'gravelDust',
      at: touchAt,
      sprite: 'spark',
      count: fx.p.tarmacSparks * fx.intensity,
      emit: 0.06,
      life: [0.2, 0.34],
      from: { shape: 'box', w: 0.32 * rampSize, h: 0.1, at: [tipX, 0.05] },
      dir: UP - 0.45,
      spread: 1.9,
      speed: [1.6, 3.6 + ringR * 0.7],
      drag: 2.0,
      gravity: 5.8,
      size: [0.06, 0.105],
      aspect: [1.8, 3.4],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.55], [0.16, 1], [0.76, 0.8], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });
  }

  fx.feel({ at: touchAt, shake: 0.16, zoom: 0.025, hitstop: 25 });
  fx.sound('whoosh', { at: 0.05, volume: 0.55, pitch: 1.2 });
  fx.sound('heavy', { at: touchAt, volume: 0.8, pitch: 0.88 });
  fx.sound('sparkle', { at: touchAt + 0.04, volume: 0.35, pitch: 1.15 });
}

export default defineEffect({
  id: 'vehicle.race-transporter-trailers',
  title: 'Race Transporter Trailers',
  category: 'vehicle',
  kind: 'peel',
  objects: ['ramp'],
  use: 'The rear ramp of an open race transporter lowers smoothly on hydraulic arms, venting a puff of cold vapour at the hinge and settling onto the tarmac with edge light; play at tarmac level.',
  find: {
    en: ['race transporter', 'trailer ramp', 'hydraulic ramp', 'loading ramp', 'paddock trailer', 'hydraulic sigh', 'vapour vent', 'aluminium ramp'],
    zh: ['赛车运输拖车', '液压尾板', '装卸斜坡', '赛场拖车', '液压蒸汽', '尾门放下'],
  },
  events: ['land.heavy', 'land', 'spawn'],
  timing: 'once',
  duration: DURATION,
  attack: 0.16,
  extent: 2.5,
  center: [0.12, 0.5],
  // At max rampSize (2.35), ringSpread (1.85), vapourPuff (38) and tarmacSparks (28), all shapes and particles stay inside 4.2 units.
  extentMax: 4.2,
  elemental: true,
  source: 'race-transporter-trailers/transporter-ramp-hydraulic-sigh',
  params: {
    rampAngle: { default: 1.05, min: 0.45, max: 1.48, about: 'Starting tilt angle of the raised rear ramp in radians before lowering onto the tarmac.' },
    vapourPuff: { default: 16, min: 0, max: 38, about: 'Cold hydraulic vapour puffs escaping from the hinge seal during the sigh; 0 for none.' },
    sighLength: { default: 0.36, min: 0.14, max: 0.62, about: 'Duration of the pressurized hydraulic vapour sigh and ramp descent window in seconds.' },
    rampSize: { default: 1.65, min: 1, max: 2.35, about: 'Half-size scale of the transporter rear deck and folding aluminium ramp in units.' },
    plates: { default: 5, min: 3, max: 8, about: 'Number of segmented aluminium tread plates along the ramp; rounded to a whole number.' },
    edgeGlow: { default: 1, min: 0.3, max: 2, about: 'Strength of the paddock work-light wash and illuminated edge ring along the settled ramp.' },
    ringSpread: { default: 1.15, min: 0.55, max: 1.85, about: 'Radius of the tarmac light ring expanding where the ramp lip meets the ground in units.' },
    tarmacSparks: { default: 12, min: 0, max: 28, about: 'Small tarmac grit and latch specks kicked up on ramp touchdown; 0 for none.' },
  },
  variants: {
    paddockNight: {
      about: 'A night-race paddock load-out with warm amber bay light, steel-blue mist, bright ramp edge light and tarmac specks.',
      colors: ['#c9d6e8', '#33445c', '#ffb833', '#fff8e0'],
      params: { edgeGlow: 1.75, vapourPuff: 24, ringSpread: 1.5, tarmacSparks: 18 },
    },
    cryoVent: {
      about: 'A slow cold-weather hydraulic sigh venting dense icy cyan vapour from a steep upright ramp with no tarmac sparks.',
      colors: ['#8ce8ff', '#274766', '#e0faff', '#ffffff'],
      speed: 0.82,
      params: { rampAngle: 1.42, vapourPuff: 34, sighLength: 0.58, tarmacSparks: 0 },
    },
    pitDrop: {
      about: 'A rapid sprint-pit ramp drop slamming from a low angle with a brief hiss, broad landing ring and heavy sparks.',
      colors: ['#ff6a2b', '#4d2a24', '#ffe052', '#ffffff'],
      speed: 1.35,
      params: { rampAngle: 0.6, sighLength: 0.18, vapourPuff: 8, tarmacSparks: 26, ringSpread: 1.65 },
    },
    compactBay: {
      about: 'A compact three-plate utility trailer lowering gently with light mist, modest tarmac ring and no gravel sparks.',
      params: { rampSize: 1.15, plates: 3, vapourPuff: 10, tarmacSparks: 0, ringSpread: 0.75 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
