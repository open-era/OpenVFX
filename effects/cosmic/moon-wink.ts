import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import {
  moonWinkCat, moonWinkCrescent, moonWinkEye, moonWinkHeart, moonWinkSpark,
} from '../../shapes/moon-wink.ts';

// The vignette floats in space: the crescent character hangs further back, tilted back a touch and turned
// slightly toward the cat; the seated cat stands nearer the viewer, turned to look up at the moon. Its eye
// rides on the moon's face plane, the hearts rise toward the viewer and the stars and sparks fill the depth.
const MOON_Z = -0.34;
const MOON_TURN = 0.12;
const MOON_PITCH = 0.13;
const MOON_FACE: readonly [number, number, number] = [
  Math.sin(MOON_TURN) * Math.cos(MOON_PITCH), Math.sin(MOON_PITCH), Math.cos(MOON_TURN) * Math.cos(MOON_PITCH),
];
const CAT_Z = 0.40;
const CAT_TURN = -0.25;
const CAT_PITCH = 0.04;
const CAT_FACING: readonly [number, number, number] = [
  Math.sin(CAT_TURN) * Math.cos(CAT_PITCH), Math.sin(CAT_PITCH), Math.cos(CAT_TURN) * Math.cos(CAT_PITCH),
];

type Param =
  | 'moonSize' | 'moonTilt' | 'eyeSize' | 'wink' | 'catSize' | 'headTilt'
  | 'earPerk' | 'tailSwing' | 'stars' | 'haloSize' | 'hearts';

const DURATION = 2.6;

/** A crescent moon glances at a seated cat and winks; a twist of light flies to the cat, whose ears perk, eyes close happily and tail curls while little hearts rise. */
function scene(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.range(-0.35, 0.35);
  const MQ = 1.02 * p.moonSize * k;
  const CQ = 1.25 * p.catSize * k;
  const moonPos: [number, number] = [-0.74, 0.5];
  const catPos: [number, number] = [0.94, -0.5];

  const grow = (u: number) => Math.max(
    0,
    ease.outBack(clamp01(u / 0.14)) * (1 - ease.outCubic(clamp01((u - 0.82) / 0.14))),
  );
  const catGrow = (u: number) => Math.max(
    0,
    ease.outBack(clamp01((u - 0.03) / 0.15)) * (1 - ease.outCubic(clamp01((u - 0.82) / 0.14))),
  );

  const winkK = keys([0, 0], [0.34, 0], [0.395, 1], [0.505, 1], [0.575, 0], [1, 0]);
  const openBase = keys([0, 0], [0.14, 0], [0.24, 1], [0.84, 1], [0.94, 0.35], [1, 0.1]);
  const react = keys([0, 0], [0.53, 0], [0.62, 1], [0.84, 1], [0.93, 0.35], [1, 0.1]);
  const blinkK = keys([0, 0], [0.55, 0], [0.64, 1], [0.84, 1], [0.92, 0.15], [1, 0]);
  const gazeK = keys([0, 0.05], [0.16, 0.05], [0.26, 0.28], [0.34, 0.28], [0.40, 0.3], [0.84, 0.28], [1, 0.2]);

  const tiltAt = (u: number) => p.moonTilt
    - 0.07 * winkK(u) * (calm ? 0.35 : 1)
    + 0.03 * Math.sin(TAU * u + phase) * (calm ? 0 : 1);
  const turn = (x: number, y: number, a: number): [number, number] => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [x * c - y * s, x * s + y * c];
  };
  const eyeLocal: [number, number] = [0.49, -0.07];
  const eyeExtra = -0.14;
  const eyePos = (u: number): [number, number] => {
    const g = grow(u);
    const [dx, dy] = turn(eyeLocal[0] * MQ * g, eyeLocal[1] * MQ * g, tiltAt(u));
    return [moonPos[0] + dx, moonPos[1] + dy];
  };
  // The eye rides on the moon's tilted face plane, just in front of it.
  const eyePos3 = (u: number): [number, number, number] => {
    const e = eyePos(u);
    const ax = e[0] - moonPos[0];
    const ay = e[1] - moonPos[1];
    const st = Math.sin(MOON_TURN);
    const ct = Math.cos(MOON_TURN);
    const sp = Math.sin(MOON_PITCH);
    return [e[0], e[1], MOON_Z - st * ax - ct * sp * ay + 0.022];
  };
  const eyeCorner = (u: number): [number, number] => {
    const s = p.eyeSize * MQ * grow(u);
    const [dx, dy] = turn(0.78 * s, 0.02 * s, tiltAt(u) + eyeExtra);
    const e = eyePos(u);
    return [e[0] + dx, e[1] + dy];
  };
  const catHead = (u: number): [number, number] => {
    const g = catGrow(u);
    return [catPos[0] - 0.066 * CQ * g, catPos[1] + 0.243 * CQ * g];
  };

  // Halo: soft light in soft themes, a bigger accent crescent behind the moon in flat ones.
  if (soft) {
    fx.shape(glow, {
      name: 'moon', dur: DURATION, pos: [moonPos[0], moonPos[1], MOON_Z - 0.22], facing: 'upright',
      size: (u) => MQ * (0.9 + 0.35 * p.haloSize) * grow(u),
      color: 'accent', color2: 'core', glow: 0.9, p: { radius: 1, power: 2.2 },
      alpha: (u) => (0.42 + 0.2 * winkK(u)) * clamp01(grow(u) * 1.5),
    });
  } else {
    fx.shape(moonWinkCrescent, {
      name: 'moon', dur: DURATION, pos: [moonPos[0], moonPos[1], MOON_Z - 0.14], facing: MOON_FACE,
      size: (u) => MQ * (1.06 + 0.1 * p.haloSize + 0.05 * winkK(u)) * grow(u), rot: tiltAt,
      color: 'accent', color2: 'accent', color3: 'core', glow: 0.2,
      p: { radius: 0.8, cutX: -0.36, cutY: 0.18, cutR: 0.6, maria: 0, rim: 0 },
    });
  }

  // The crescent moon: a drawn character plate held upright in space, tilted back and turned to the viewer.
  fx.shape(moonWinkCrescent, {
    name: 'moon', dur: DURATION, pos: [moonPos[0], moonPos[1], MOON_Z], facing: MOON_FACE,
    size: (u) => MQ * grow(u), rot: tiltAt,
    color: 'core', color2: 'secondary', color3: 'accent', glow: 0.6,
    p: { radius: 0.8, cutX: -0.36, cutY: 0.18, cutR: 0.6, maria: 0.8, rim: 0.75 },
  });
  fx.light({
    name: 'moon', dur: DURATION, color: 'core', radius: MQ * 3.4 * p.haloSize, pos: moonPos,
    intensity: (u) => clamp01(grow(u)) * (0.75 + 0.5 * winkK(u)),
  });

  // The moon's expressive eye.
  fx.shape(moonWinkEye, {
    name: 'eye', dur: DURATION, pos: eyePos3, facing: MOON_FACE, size: (u) => p.eyeSize * MQ * grow(u),
    rot: (u) => tiltAt(u) + eyeExtra,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.25,
    p: {
      open: (u) => openBase(u) * (1 - p.wink * winkK(u)),
      gaze: gazeK,
      brow: (u) => 0.32 + 0.55 * winkK(u),
      lash: 0.44,
    },
  });

  // The seated cat, looking up and reacting to the wink.
  fx.shape(moonWinkCat, {
    name: 'cat', dur: DURATION, pos: [catPos[0], catPos[1], CAT_Z], facing: CAT_FACING, size: (u) => CQ * catGrow(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: {
      tilt: (u) => -p.headTilt * (0.72 + 0.28 * react(u)),
      perk: (u) => clamp01(p.earPerk * (0.22 + 0.82 * react(u))),
      sway: (u) => {
        const wave = calm ? 0 : 0.08 * Math.sin(TAU * 1.6 * (u - 0.56)) * react(u);
        return clamp01(p.tailSwing * (0.22 + 0.85 * react(u) + wave));
      },
      blink: blinkK,
    },
  });

  // The wink glint and the little star that flies from the eye to the cat.
  const corner = eyeCorner(0.42);
  const headEnd = catHead(0.6);
  const target: [number, number] = [headEnd[0] - 0.03 * CQ, headEnd[1] + 0.46 * CQ];
  const start = eyeCorner(0.4);
  const travelAt = 0.385 * DURATION;
  const travelDur = 0.18 * DURATION;
  fx.shape(moonWinkSpark, {
    name: 'twinkle', at: travelAt, dur: travelDur, loop: false,
    pos: (u: number): [number, number, number] => {
      const e = ease.inOut(clamp01(u));
      const bump = Math.sin(Math.PI * clamp01(u)) * (calm ? 0.16 : 0.34);
      const zArc = Math.sin(Math.PI * clamp01(u)) * 0.30;
      return [
        start[0] + (target[0] - start[0]) * e,
        start[1] + (target[1] - start[1]) * e + bump,
        MOON_Z + 0.04 + (CAT_Z + 0.06 - (MOON_Z + 0.04)) * e + zArc,
      ];
    },
    size: (u) => 0.34 * k * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.55),
    rot: (u) => phase + (calm ? 0.2 : TAU * u),
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.9,
  });
  fx.shape(moonWinkSpark, {
    name: 'twinkle', at: 0.385 * DURATION, dur: 0.19 * DURATION, loop: false,
    pos: [corner[0] + 0.12 * MQ, corner[1] + 0.14 * MQ, MOON_Z + 0.07],
    size: (u) => 0.3 * k * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.6),
    rot: phase + 0.35,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.9,
  });

  // A small puff of sparks off the winking eye, drifting toward the cat.
  const aim = Math.atan2(target[1] - start[1], target[0] - start[0]);
  fx.sprites({
    name: 'twinkle', sprite: 'spark', at: 0.39 * DURATION, count: Math.round(7 * fx.intensity),
    from: { shape: 'point', at: corner }, dir: aim, spread: 0.75,
    flight: { from3d: { shape: 'sphere', at: [corner[0], corner[1], MOON_Z + 0.07], r: 0.06 }, tilt: 0.35, dragZ: 3.2 },
    speed: [1.2 * k, 3.2 * k], drag: 3.2, life: [0.25, 0.5], size: [0.035, 0.075],
    color: ['core', 'accent', 'primary'], glow: 1, alphaOver: fade(0.12, 0.5),
  });

  // Twinkling stars around the pair.
  const starCount = Math.max(1, Math.round(p.stars * fx.intensity));
  fx.sprites({
    name: 'twinkle', sprite: 'flare', at: 0.05, count: starCount, emit: 1.55,
    life: [0.45, 0.85], from: { shape: 'box', w: 2.9, h: 1.6, at: [0, 0.62] },
    depthOffset: (pt) => (pt.r[3] - 0.5) * 1.15,
    speed: 0, size: [0.065, 0.14], color: ['core', 'accent', 'primary'], glow: 0.9,
    alphaOver: fade(0.16, 0.45),
    each: calm ? undefined : (pt) => {
      pt.alpha *= 0.62 + 0.38 * Math.sin(TAU * (pt.r[0] * 1.5 + pt.age * 3.2));
    },
  });

  // Little hearts rising from the cat once the wink lands.
  const heartCount = Math.max(1, Math.round(p.hearts));
  for (let i = 0; i < heartCount; i += 1) {
    const dx = fx.rand.range(-0.3, 0.3);
    const lean = fx.rand.range(-0.3, -0.05);
    const rise = fx.rand.range(0.42, 0.72);
    const ph = fx.rand.range(0, TAU);
    const size = fx.rand.range(0.23, 0.3) * k;
    const pop = keys([0, 0], [0.22, 1], [0.62, 1], [1, 0]);
    fx.shape(moonWinkHeart, {
      name: 'heart', at: 0.57 * DURATION + i * 0.085, dur: 0.62, loop: false,
      pos: (u: number): [number, number, number] => {
        const e = ease.outCubic(clamp01(u));
        return [
          catPos[0] + dx + lean * CQ * e + 0.055 * Math.sin(TAU * u + ph) * (calm ? 0.35 : 1),
          catPos[1] + 0.72 * CQ + rise * e * (calm ? 0.65 : 1),
          CAT_Z + 0.12 + 0.24 * e,
        ];
      },
      facing: [0, 0, 1],
      size: (u) => size * pop(u),
      rot: (u) => 0.14 * Math.sin(ph + TAU * u * 0.5),
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.5,
    });
  }

  fx.sound('sparkle', { at: 0.395 * DURATION, volume: 0.36, pitch: 1.18 });
  fx.sound('chime', { at: 0.56 * DURATION, volume: 0.24, pitch: 1.35 });
}

export default defineEffect({
  id: 'cosmic.moon-wink',
  title: 'Crescent moon wink',
  category: 'cosmic',
  use: 'Place above a cat or companion when a crescent moon character gives it an expressive wink and the cat perks up and hearts float out.',
  find: {
    en: ['crescent moon winks at cat', 'moon winks at cat', 'winking crescent moon', 'cat reacts to moon wink', 'cute moon and cat'],
    zh: ['弯月向猫眨眼', '月亮对猫眨眼', '月牙眨眼', '猫看见月亮眨眼', '可爱月亮和猫'],
  },
  events: ['spawn'],
  timing: 'once', duration: DURATION,
  extent: 2.15, extentMax: 2.65,
  kind: 'figure', objects: ['moon', 'cat'],
  params: {
    moonSize: { default: 1, min: 0.78, max: 1.28, about: 'Half-size of the crescent moon quad in units.' },
    moonTilt: { default: -0.08, min: -0.5, max: 0.42, about: 'Tilt of the crescent moon in radians.' },
    eyeSize: { default: 0.35, min: 0.25, max: 0.46, about: 'Size of the moon eye relative to its quad.' },
    wink: { default: 1, min: 0.35, max: 1, about: 'How tightly the eye shuts when it winks; 1 shuts it fully, lower leaves a squint.' },
    catSize: { default: 1, min: 0.75, max: 1.3, about: 'Size of the cat quad in units.' },
    headTilt: { default: 0.22, min: 0, max: 0.55, about: 'How far the cat tilts its head up toward the moon in radians; 0 keeps it level.' },
    earPerk: { default: 0.65, min: 0.15, max: 1, about: 'How much the cat ears lift when the wink arrives.' },
    tailSwing: { default: 0.55, min: 0.1, max: 1, about: 'How high and far the cat curls its tail after the wink.' },
    stars: { default: 8, min: 4, max: 16, about: 'How many twinkling stars surround the pair.' },
    haloSize: { default: 1, min: 0.6, max: 1.5, about: 'Reach of the moon halo and its light.' },
    hearts: { default: 3, min: 1, max: 5, about: 'How many little hearts float up from the cat.' },
  },
  variants: {
    midnight: {
      about: 'A cool indigo moon and silver-blue cat share a slow, wide-awake wink.',
      colors: ['#a9d9ff', '#3b3d9c', '#d6b6ff', '#fff9ee'], speed: 0.82,
      params: { moonSize: 1.14, haloSize: 1.3, stars: 14, tailSwing: 0.35 },
    },
    sunny: {
      about: 'A warm golden cat wiggles its ears and tail for a quick, cheerful wink.',
      colors: ['#ffc65a', '#b8503f', '#ff9b78', '#fff6d8'], speed: 1.16,
      params: { catSize: 1.16, earPerk: 1, tailSwing: 0.95 },
    },
    hush: {
      about: 'A small quiet moon winks at a still cat with no twinkling stars or hearts.',
      colors: ['#a8f0dd', '#397b8d', '#ffe0a6', '#f7fffb'], speed: 0.92,
      params: { moonSize: 0.86, haloSize: 0.72, stars: 4, earPerk: 0.2, tailSwing: 0.15, hearts: 1 },
      parts: { twinkle: { off: true } },
    },
    tinyPals: {
      about: 'Tiny moon and kitten exchange a fast little wink in a compact frame.',
      scale: 0.84, speed: 1.26,
      colors: ['#ffc4ef', '#7b3aa8', '#fff2a8', '#fff6ff'],
      params: { moonSize: 0.82, catSize: 0.8, eyeSize: 0.34, stars: 12, haloSize: 0.7, hearts: 2 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
