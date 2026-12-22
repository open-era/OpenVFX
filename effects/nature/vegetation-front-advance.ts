import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Closing, Fx, Role } from '../../core/index.ts';
import {
  verdureDewSparks,
  verdureFrontSprouts,
  verdurePlainSplit,
} from '../../shapes/nature-vegetation-front-advance.ts';

type Param =
  | 'edgeWidth'
  | 'frontSpeed'
  | 'greenDepth'
  | 'plainSpan'
  | 'sproutHeight'
  | 'tendrilReach'
  | 'sporeRate'
  | 'dewGlow';

/** Exact 2.0 s loop period: whole frames at 12 fps (pixel), 15 fps (toon), 30 fps and 60 fps. */
const PERIOD = 2.0;
const ATTACK = 0.26;
const RELEASE = 0.48;
const UP = Math.PI / 2;

function closeIn(e: number): number {
  if (e < 0.16) return 1 + 0.06 * ease.out(e / 0.16);
  return 1.06 * (1 - ease.in(Math.min(1, (e - 0.16) / 0.60)));
}

function buildFront(fx: Fx<Param>, calm: boolean): void {
  const { edgeWidth, greenDepth, plainSpan, sproutHeight, tendrilReach, sporeRate, dewGlow } = fx.p;
  const speedCycles = calm ? 1 : Math.max(1, Math.round(fx.p.frontSpeed));
  const surgeParam = calm ? 0.5 : 0.4 + 0.4 * speedCycles;
  const surgeAmp = Math.min(0.14, Math.max(0.06, 0.06 + 0.04 * surgeParam));
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hiRole = (part: string): Role => (own(part) ? 'primary' : 'accent');

  const slabW = plainSpan * 1.24;
  const slabH = plainSpan * 0.80;
  const slabY = -0.18;

  const solidClose: Closing = flat
    ? { size: (e) => (closeIn(e) < 0.30 ? 0 : closeIn(e)) }
    : { size: (e) => (closeIn(e) < 0.05 ? 0 : closeIn(e)), alpha: (e) => Math.max(0, 1 - ease.in(Math.min(1, e / 0.76))) };
  const ribbonClose: Closing = flat
    ? { size: keys([0, 1], [0.22, 0.5], [0.24, 0]), alpha: keys([0, 1], [0.22, 1], [0.24, 0]) }
    : { size: keys([0, 1], [0.30, 0]), alpha: keys([0, 1], [0.30, 0]) };
  const shrinkSprites: Closing = { size: keys([0, 1], [0.34, 0]) };

  // Seamless advancing phase completing exact integer `speedCycles` per PERIOD = 2.0 s.
  const phase = (u: number): number => (u * speedCycles) % 1;
  // Exact diagonal world x matching verdurePlainSplit & verdureFrontSprouts at slab y in [-0.40, +0.40].
  const seamX = (ySlab: number, ph: number): number =>
    (0.05 - 0.14 * ySlab + surgeAmp * Math.sin(ph * TAU) + 0.045 * Math.sin(ySlab * 6.0 - ph * TAU)) * slabW;

  // ---- 1) Split 3/4 perspective plain terrace: lush meadow tufts behind the seam, bare cracked flagstones ahead
  // Lay the terrain slab flat on the floor in 3D with two opaque bedrock layers underneath; 2D ignores space/z.
  fx.shape(verdurePlainSplit, {
    name: 'plainPatch',
    loop: false,
    dur: ATTACK,
    space: 'ground',
    pos: [0, slabY, 0],
    size: [slabW, slabH],
    color: 'primary',
    color2: 'secondary',
    color3: hiRole('plainPatch'),
    glow: 0.52,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u * 1.4))) : 0),
    p: {
      scale: (u) => 0.28 + 0.72 * ease.outBack(u),
      phase: 0,
      edgeW: edgeWidth,
      depth: greenDepth,
      surge: surgeParam,
      px,
    },
  });
  for (const z of [-0.12, -0.06]) {
    fx.shape(verdurePlainSplit, {
      name: 'plainPatch',
      at: ATTACK,
      space: 'ground',
      pos: [0, slabY, z],
      size: [slabW, slabH],
      color: 'primary',
      color2: 'secondary',
      color3: hiRole('plainPatch'),
      glow: 0,
      alpha: 1,
      p: {
        scale: 1,
        phase,
        edgeW: edgeWidth,
        depth: greenDepth,
        surge: surgeParam,
        px,
        base: 1,
      },
      close: solidClose,
    });
  }
  fx.shape(verdurePlainSplit, {
    name: 'plainPatch',
    at: ATTACK,
    space: 'ground',
    pos: [0, slabY, 0],
    size: [slabW, slabH],
    color: 'primary',
    color2: 'secondary',
    color3: hiRole('plainPatch'),
    glow: 0.52,
    alpha: 1,
    p: {
      scale: 1,
      phase,
      edgeW: edgeWidth,
      depth: greenDepth,
      surge: surgeParam,
      px,
    },
    close: solidClose,
  });

  // ---- 2) Razor-bright knife-edge frontier seam ribbon hugging the exact diagonal verdure boundary
  const seamW = (0.068 + 0.056 * edgeWidth) * (flat ? 1.24 : 1);
  const seamColor: Role | readonly Role[] = own('knifeSeam')
    ? (soft ? ['primary', 'secondary'] : 'primary')
    : 'accent';
  fx.ribbon({
    name: 'knifeSeam',
    at: ATTACK,
    space: 'ground',
    path: (s, u) => {
      const ph = phase(u);
      const ySlab = -0.40 + 0.80 * s;
      return [seamX(ySlab, ph), slabY + ySlab * slabH, 0.035];
    },
    width: seamW,
    taper: (s) => 0.28 + 0.72 * Math.sin(s * Math.PI),
    color: seamColor,
    alpha: flat ? 1 : 0.92,
    glow: 0.94,
    segments: 20,
    close: ribbonClose,
  });

  // ---- 3) Leading vine tendrils probing ahead of the knife-edge seam across the bare flagstones
  if (tendrilReach > 0) {
    const tW = (0.048 + 0.028 * edgeWidth) * (flat ? 1.24 : 1);
    const lanes = [-0.26, 0.02, 0.28] as const;
    for (const [i, lane] of lanes.entries()) {
      const tColor: Role | readonly Role[] = own('tendrilCreep')
        ? (soft ? ['primary', 'secondary'] : 'primary')
        : soft
          ? ['accent', 'primary']
          : 'accent';
      fx.ribbon({
        name: 'tendrilCreep',
        at: ATTACK,
        space: 'ground',
        path: (s, u) => {
          const ph = phase(u);
          const surge = 0.52 + 0.48 * Math.sin((ph + i / 3) * TAU);
          const reach = (0.20 + 0.24 * tendrilReach) * slabW * surge;
          const x0 = seamX(lane, ph);
          const curl = Math.sin(s * Math.PI * 2 - ph * TAU + i * 1.4) * 0.08 * slabH * s;
          return [x0 + reach * s, slabY + lane * slabH + curl, 0.045];
        },
        width: tW,
        taper: (s) => 1 - 0.80 * s,
        color: tColor,
        alpha: flat ? 1 : 0.88,
        glow: 0.82,
        segments: 14,
        close: ribbonClose,
      });
    }
  }

  // ---- 4) Curved knee-high grass blades and shoots erupting along the exact diagonal knife-edge seam
  const sproutY = slabY + 0.22 * slabH;
  fx.shape(verdureFrontSprouts, {
    name: 'sproutRow',
    loop: false,
    dur: ATTACK,
    facing: 'upright',
    pos: [0, sproutY, -slabY],
    size: [slabW, slabH],
    color: 'primary',
    color2: hiRole('sproutRow'),
    color3: 'secondary',
    glow: 0.58,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u * 1.4))) : 0),
    p: {
      scale: (u) => 0.28 + 0.72 * ease.outBack(u),
      phase: 0,
      height: sproutHeight,
      depth: greenDepth,
      surge: surgeParam,
      px,
    },
  });
  fx.shape(verdureFrontSprouts, {
    name: 'sproutRow',
    at: ATTACK,
    facing: 'upright',
    pos: [0, sproutY, -slabY],
    size: [slabW, slabH],
    color: 'primary',
    color2: hiRole('sproutRow'),
    color3: 'secondary',
    glow: 0.58,
    alpha: 1,
    p: {
      scale: 1,
      phase,
      height: sproutHeight,
      depth: greenDepth,
      surge: surgeParam,
      px,
    },
    close: solidClose,
  });

  // ---- 5) Sunlit dew-glint stars twinkling right on the curved advancing blade tips
  if (dewGlow > 0) {
    fx.shape(verdureDewSparks, {
      name: 'dewGlints',
      at: ATTACK,
      facing: 'upright',
      pos: [0, sproutY, -slabY + 0.04],
      size: [slabW, slabH],
      color: hiRole('dewGlints'),
      color2: 'primary',
      color3: 'secondary',
      glow: 0.92,
      alpha: flat ? 1 : 0.92,
      p: {
        scale: Math.min(1, 0.55 + 0.35 * dewGlow),
        phase,
        height: sproutHeight,
        surge: surgeParam,
        px,
      },
      close: solidClose,
    });
  }

  // ---- 6) Buoyant pollen spores and dew motes lifting upward off the advancing knife-edge under negative gravity
  const rate = sporeRate > 0 ? Math.max(2, sporeRate * fx.intensity) : 0;
  const sporeColor: Role | readonly Role[] = own('pollenSpore')
    ? ['primary', 'secondary']
    : [hiRole('pollenSpore'), 'primary', 'secondary'];
  const sporeSizeOver = flat ? keys([0, 0.4], [0.15, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.35], [0.15, 1], [0.78, 0.75], [1, 0.2]);
  const sporeAlphaOver = flat ? undefined : fade(0.08, 0.32);

  if (rate > 0) {
    // Opening sprout burst as the verdure seam first cuts across the stone.
    fx.sprites({
      name: 'pollenSpore',
      loop: false,
      at: 0.05,
      emit: 0.14,
      sprite: 'mote',
      count: Math.max(4, Math.round(rate * 0.4)),
      life: [0.45, 0.85],
      from: { shape: 'box', w: 0.28 * slabW, h: 0.78 * slabH, at: [0.06 * slabW, slabY + 0.08 * slabH] },
      depthOffset: 0.45 * slabH,
      dir: UP,
      spread: 0.85,
      speed: [0.42, 0.92],
      gravity: -2.2,
      drag: 0.75,
      size: px > 0 ? [0.055, 0.085] : [0.05, 0.09],
      sizeOver: sporeSizeOver,
      alphaOver: sporeAlphaOver,
      color: sporeColor,
      glow: 0.88,
    });
    // Sustained buoyant stream: max life (1.0 s) divides PERIOD (2.0 s) cleanly.
    fx.sprites({
      name: 'pollenSpore',
      at: ATTACK,
      sprite: 'mote',
      rate,
      life: [0.45, 1.0],
      from: { shape: 'box', w: 0.34 * slabW, h: 0.82 * slabH, at: [0.06 * slabW, slabY + 0.08 * slabH] },
      depthOffset: 0.48 * slabH,
      dir: UP,
      spread: 0.8,
      speed: [0.35, 0.85],
      gravity: -2.3,
      drag: 0.72,
      size: px > 0 ? [0.055, 0.088] : [0.05, 0.095],
      sizeOver: sporeSizeOver,
      alphaOver: sporeAlphaOver,
      wobble: calm ? undefined : { amp: 0.12, freq: 1.6 },
      color: sporeColor,
      glow: 0.88,
      close: shrinkSprites,
    });
    // Crisp short settling lift when stopped, finishing cleanly well before release ends.
    fx.sprites({
      name: 'pollenSpore',
      when: 'stop',
      emit: 0.06,
      sprite: 'mote',
      count: Math.max(4, Math.round(rate * 0.35)),
      life: [0.16, 0.24],
      from: { shape: 'box', w: 0.3 * slabW, h: 0.72 * slabH, at: [0.06 * slabW, slabY + 0.12 * slabH] },
      depthOffset: 0.45 * slabH,
      dir: UP,
      spread: 0.9,
      speed: [1.0, 1.85],
      gravity: -2.1,
      drag: 0.8,
      size: px > 0 ? [0.055, 0.085] : [0.05, 0.09],
      sizeOver: keys([0, 1], [0.72, 0.85], [1, 0]),
      alphaOver: flat ? undefined : fade(0.06, 0.25),
      color: sporeColor,
      glow: 0.88,
    });
  }

  // ---- 7) Living verdure glow light illuminating the advancing frontier seam
  fx.light({
    name: 'light',
    at: ATTACK,
    pos: [0.06 * slabW, slabY + 0.08 * slabH],
    color: 'primary',
    radius: plainSpan * 1.9,
    intensity: (u) => 0.6 + 0.35 * Math.sin(u * TAU * speedCycles),
    close: { alpha: (e) => Math.max(0, 1 - ease.in(Math.min(1, e / 0.8))) },
  });

  if (!calm) {
    fx.feel({ at: 0.05, shake: 0.03, zoom: 0.01 });
  }
  fx.sound('whoosh', { at: 0.02, pitch: 1.15, volume: 0.5 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.3, volume: 0.45 });
}

export default defineEffect({
  id: 'nature.vegetation-front-advance',
  title: 'Vegetation Front Advance',
  category: 'nature',
  kind: 'creep',
  objects: ['plainPatch'],
  use: 'Play on barren stone or terraformed terrain as greenery claims the land: a bright knife-edge seam of sprouting verdure advances steadily across bare cracked rock while pollen lifts into the air.',
  find: {
    en: ['vegetation front', 'verdure line', 'knife edge green', 'terraforming', 'overgrowth', 'moss advance', 'nature spread', 'sprouting grass'],
    zh: ['植被推进', '绿意边界', '生态蔓延', '青苔扩散', '草木萌发', '荒石变绿'],
  },
  events: ['buff.regen', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 2.05,
  center: [0, 0.14],
  // At plainSpan 1.85, sproutHeight 1.75, tendrilReach 1.8: slab x reaches 2.15 and buoyant spores reach y ≈ 2.25.
  extentMax: 3.15,
  elemental: true,
  params: {
    edgeWidth: {
      default: 1, min: 0.45, max: 1.9,
      about: 'Width and crispness of the bright knife-edge seam dividing the lush verdure from the bare stone.',
    },
    frontSpeed: {
      default: 2, min: 1, max: 4,
      about: 'Advance cycles of the scrolling ground and verdure seam every two seconds; rounded to a whole number so the loop joins cleanly.',
    },
    greenDepth: {
      default: 1, min: 0.35, max: 1.8,
      about: 'Richness and layered shading depth of the lush green carpet behind the advancing seam.',
    },
    plainSpan: {
      default: 1.4, min: 0.85, max: 1.85,
      about: 'Width of the split plain diorama slab showing verdure behind and bare stone ahead, in units.',
    },
    sproutHeight: {
      default: 1, min: 0.45, max: 1.75,
      about: 'Height of the knee-high grass blades and shoots rising right along the advancing seam.',
    },
    tendrilReach: {
      default: 1, min: 0, max: 1.8,
      about: 'How far leading vine tendrils probe ahead of the knife-edge seam onto bare stone: 0 for none.',
    },
    sporeRate: {
      default: 20, min: 0, max: 44,
      about: 'Buoyant pollen motes lifting off the advancing verdure edge per second: 0 for none.',
    },
    dewGlow: {
      default: 1, min: 0, max: 1.8,
      about: 'Size and brightness of sunlit dew glints twinkling along the advancing front tips: 0 for none.',
    },
  },
  variants: {
    emeraldTide: {
      about: 'Vibrant spring-emerald verdure sweeping briskly over slate stone with tall sprouting blades and bright dew glints.',
      colors: ['#3be87a', '#3d4854', '#e0ff9c'],
      params: { greenDepth: 1.55, sproutHeight: 1.45, dewGlow: 1.45, sporeRate: 30 },
    },
    mossCreep: {
      about: 'Slow creeping forest moss advancing steadily across weathered basalt with a wide glowing seam and probing tendrils.',
      colors: ['#74c947', '#4a453f', '#fff3a1'],
      speed: 0.8,
      params: { frontSpeed: 1, edgeWidth: 1.7, tendrilReach: 1.65, greenDepth: 1.4 },
    },
    biolumFront: {
      about: 'Night-pond teal flora racing across dark volcanic rock with a blazing razor seam and dense rising spores.',
      colors: ['#29f2d4', '#1d2738', '#d4fff9'],
      speed: 1.35,
      params: { frontSpeed: 4, edgeWidth: 1.3, sporeRate: 40, dewGlow: 1.6 },
    },
    autumnBracken: {
      about: 'Warm golden-amber bracken advancing across dry limestone with tall shoots, zero tendrils and no dew glints.',
      colors: ['#e8a638', '#4f4640', '#fff0b8'],
      params: { sproutHeight: 1.55, tendrilReach: 0, dewGlow: 0, sporeRate: 12 },
    },
    quietSeam: {
      about: 'Clean minimal spring-sage knife-edge dividing a compact plain with gentle pace, zero spores and knifeSeam off.',
      colors: ['#6be6a0', '#384a48', '#e3fff0'],
      params: { plainSpan: 1.0, edgeWidth: 0.65, sporeRate: 0, tendrilReach: 0 },
      parts: { knifeSeam: { off: true } },
      volume: 0.5,
    },
    forestBorder: {
      about: 'Shimmering green-and-gold grass forest border with lush sunlit blades, crisp golden dew glints, rising shimmer motes, and no creeping tendrils.',
      colors: ['#30bd4e', '#5c4b36', '#ffe052'],
      glow: 1.25,
      speed: 0.85,
      params: { plainSpan: 1.65, frontSpeed: 1, edgeWidth: 0.75, greenDepth: 1.6, sproutHeight: 1.5, tendrilReach: 0, sporeRate: 42, dewGlow: 0.65 },
      parts: { dewGlints: { colors: ['#fff8b8', '#ffdf4d'] } },
    },
  },
  source: 'vegetation-front-advance/verdure-knife-edge-line',
  build(fx) {
    buildFront(fx, false);
  },
  reduced(fx) {
    buildFront(fx, true);
  },
});
