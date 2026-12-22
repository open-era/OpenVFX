import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle, Vec3 } from '../../core/index.ts';
import {
  timelineKeyframes,
  timelinePlayhead,
  timelineTrackStack,
} from '../../shapes/ui-timeline-scrub-playhead.ts';

type Params =
  | 'glideSpeed'
  | 'hairlineWidth'
  | 'glowStrength'
  | 'laneCount'
  | 'deckWidth'
  | 'deckHeight'
  | 'wakeLength'
  | 'sparkRate';

// Sustained period: 2 s divides cleanly into 15 fps (30 steps) and 12 fps (24 steps) and allows 0.5 s / 1 s lives.
const PERIOD = 2;
// Flat-theme opening span (> attack 0.24 s) so opaque layers start at full strength right after growing open.
const OPEN = 0.28;
// Fraction of deck half-width traversed by the playhead (matches headX = mix(-0.84, 0.84, prog) in shapes).
const HEAD_SPAN = 0.84;

/** Playhead normalised progress 0..1 across the timeline for layer time u and integer sweep count. */
function playheadProgress(u: number, sweeps: number, calm: boolean): number {
  if (calm) return 0.52;
  const raw = u * sweeps + 0.28;
  return raw - Math.floor(raw);
}

/** Shared builder for normal and reduced-motion versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const sweeps = Math.max(1, Math.min(4, Math.round(fx.p.glideSpeed)));
  const lineW = fx.p.hairlineWidth;
  const glowStr = fx.p.glowStrength;
  const lanes = Math.max(3, Math.min(6, Math.round(fx.p.laneCount)));
  const deckW = fx.p.deckWidth;
  const deckH = fx.p.deckHeight;
  const wakeParam = fx.p.wakeLength;
  const sparkRate = fx.p.sparkRate;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const coarse = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const layoutSeed = fx.rand.next();

  const halfW = deckW * 0.5;
  const halfH = deckH * 0.5;
  const spanX = halfW * HEAD_SPAN;
  // Wake length in uv.x units (for shaders) and in world units (for scrubWake ribbon).
  const wakeUv = clamp01(0.20 + 0.38 * wakeParam);
  const wakeWorld = wakeUv * halfW;
  const zDeck = -0.055 * deckH;
  const zKf = -0.01 * deckH;
  const zHead = 0.05 * deckH;
  const zWakeTip = zHead - 0.01 * deckH;

  const headWorldX = (u: number): number => {
    const p = playheadProgress(u, sweeps, calm);
    return -spanX + 2 * spanX * p;
  };

  // Sequenced closing envelopes: sparks and wake vanish first, then playhead retracts INSIDE the full-width deck,
  // then the deck drawer folds vertically shut, all reaching exact 0 well before release (0.5 s) ends.
  const closeWake = {
    size: keys([0, 1], [0.34, 0]),
    alpha: keys([0, 1], [0.32, 1], [0.36, 0]),
  };
  const closeSparks = {
    size: keys([0, 1], [0.32, 0]),
  };
  const closeNodes = {
    size: keys([0, 1], [0.38, 0]),
    p: { open: keys([0, 1], [0.36, 0]) },
  };
  const closePlayhead = {
    size: keys([0, 1], [0.36, 0.96], [0.46, 0]),
    alpha: keys([0, 1], [0.34, 0.92], [0.44, 0]),
    p: { open: keys([0, 1], [0.42, 0]) },
  };
  const closeDeck = {
    size: keys([0, 1], [0.48, 0.98], [0.60, 0]),
    alpha: keys([0, 1], [0.46, 0.90], [0.58, 0]),
    p: { open: keys([0, 1], [0.22, 0.95], [0.56, 0]) },
  };

  // ---- 1. Stacked horizontal timeline track lanes & ruler (trackLanes)
  const deckParams = {
    lanes,
    sweeps,
    wake: wakeUv,
    glow: glowStr,
    open: 1,
    solid: flat ? 1 : 0,
    calm: calm ? 1 : 0,
    seed: layoutSeed,
  };
  if (flat) {
    fx.shape(timelineTrackStack, {
      name: 'trackLanes',
      loop: false,
      dur: OPEN,
      facing: 'upright',
      pos: [0, 0, zDeck],
      size: [halfW, halfH],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { ...deckParams, open: ramp(0.08, 1, ease.outCubic) },
      close: closeDeck,
    });
  }
  fx.shape(timelineTrackStack, {
    name: 'trackLanes',
    at: flat ? OPEN : 0,
    facing: 'upright',
    pos: [0, 0, zDeck],
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    p: deckParams,
    close: closeDeck,
  });

  // ---- 2. Passing afterglow wake ribbons trailing directly behind the gliding playhead (scrubWake)
  // Soft themes draw a lush full-stack translucent sweep wash; flat themes draw crisp dual ruler & floor sweep bars
  // so they frame the illuminated wake cleanly without obscuring clips underneath.
  const makeWakeRibbon = (yPos: number, bandH: number, zBase: number): void => {
    const wakePath = (s: number, u: number): Vec3 => {
      const hx = headWorldX(u);
      const tx = Math.max(-spanX, hx - wakeWorld);
      return [tx + (hx - tx) * s, yPos, zBase + (zWakeTip - zBase) * s];
    };
    const wakeTaper = (s: number): number => 0.16 + 0.84 * ease.out(s);
    const wakeWidth = (u: number): number => {
      const p = playheadProgress(u, sweeps, calm);
      const edgeFade = calm ? 1 : ease.out(clamp01(p / 0.06)) * ease.out(clamp01((1 - p) / 0.03));
      return bandH * (0.52 + 0.34 * glowStr) * edgeFade;
    };

    if (flat) {
      fx.ribbon({
        name: 'scrubWake',
        loop: false,
        dur: OPEN,
        path: wakePath,
        head: 1,
        tail: 0,
        width: (u) => wakeWidth(0) * ease.out(u),
        taper: wakeTaper,
        color: ['secondary', 'primary', 'accent'],
        alpha: 0.96,
        glow: 0,
        segments: 12,
        close: closeWake,
      });
    }
    fx.ribbon({
      name: 'scrubWake',
      at: flat ? OPEN : 0,
      path: wakePath,
      head: 1,
      tail: 0,
      width: wakeWidth,
      taper: wakeTaper,
      color: ['secondary', 'primary', 'accent'],
      alpha: flat ? 0.96 : clamp01(0.32 + 0.24 * glowStr),
      glow: soft ? 0.80 : 0,
      segments: 14,
      close: closeWake,
    });
  };

  if (flat) {
    // Crisp top-ruler sweep bar and bottom-edge accent bar hugging the passing wake cleanly in toon & pixel.
    makeWakeRibbon(halfH * 0.56, halfH * 0.16, zDeck + 0.02 * deckH);
    makeWakeRibbon(-halfH * 0.78, halfH * 0.14, zDeck + 0.02 * deckH);
  } else {
    // Three sleek parallel lane-aligned light streaks trailing directly behind the gliding playhead.
    makeWakeRibbon(halfH * 0.36, halfH * 0.24, zDeck + 0.015 * deckH);
    makeWakeRibbon(-halfH * 0.12, halfH * 0.26, zDeck + 0.03 * deckH);
    makeWakeRibbon(-halfH * 0.58, halfH * 0.24, zDeck + 0.015 * deckH);
  }

  // ---- 3. Keyframe diamond markers along the lanes (keyframeNodes)
  const kfParams = {
    lanes,
    sweeps,
    wake: wakeUv,
    glow: glowStr,
    open: 1,
    solid: flat ? 1 : 0,
    calm: calm ? 1 : 0,
  };
  if (flat) {
    fx.shape(timelineKeyframes, {
      name: 'keyframeNodes',
      loop: false,
      dur: OPEN,
      facing: 'upright',
      pos: [0, 0, zKf],
      size: [halfW, halfH],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { ...kfParams, open: ramp(0.1, 1, ease.outBack) },
      close: closeNodes,
    });
  }
  fx.shape(timelineKeyframes, {
    name: 'keyframeNodes',
    at: flat ? OPEN : 0,
    facing: 'upright',
    pos: [0, 0, zKf],
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.75 : 0,
    p: kfParams,
    close: closeNodes,
  });

  // ---- 4. Gliding vertical playhead hairline needle & bold chevron cap (playheadLine)
  // Ask fx.recoloured('playheadLine', true) so single-colour recolouring of playheadLine alone shows vividly instead of near-white core.
  const playheadHot = fx.recoloured('playheadLine', true) ? 'primary' : 'core';
  const headQuadW = Math.max(0.52, (0.44 + 0.20 * lineW + 0.14 * glowStr) * (coarse ? 1.15 : 1));
  const headQuadH = halfH * 1.46;
  const phParams = {
    width: lineW,
    glow: glowStr,
    lanes,
    open: 1,
    solid: flat ? 1 : 0,
  };
  if (flat) {
    fx.shape(timelinePlayhead, {
      name: 'playheadLine',
      loop: false,
      dur: OPEN,
      facing: 'upright',
      pos: () => [headWorldX(0), 0, zHead] as Vec3,
      size: [headQuadW, headQuadH],
      color: playheadHot,
      color2: 'primary',
      color3: 'accent',
      glow: 0,
      p: { ...phParams, open: ramp(0.1, 1, ease.outCubic) },
      close: closePlayhead,
    });
  }
  fx.shape(timelinePlayhead, {
    name: 'playheadLine',
    at: flat ? OPEN : 0,
    facing: 'upright',
    pos: (u) => [headWorldX(u), 0, zHead] as Vec3,
    size: [headQuadW, headQuadH],
    color: playheadHot,
    color2: 'primary',
    color3: 'accent',
    glow: soft ? clamp01(0.60 + 0.25 * glowStr) : 0,
    p: phParams,
    close: closePlayhead,
  });

  // Dynamic playhead light shared under playheadLine.
  fx.light({
    name: 'playheadLine',
    pos: [0, 0.1],
    color: 'accent',
    intensity: (u) => (0.55 + 0.35 * glowStr) * (0.85 + 0.15 * Math.sin(u * sweeps * TAU)),
    radius: Math.max(halfW, halfH) * 1.1,
    close: { alpha: keys([0, 1], [0.44, 0]) },
  });

  // ---- 5. Tactile cue sparks & buoyant motes across the scrubbed lanes (clipSparks)
  // Real downward gravity (2.6) for crisp tick sparks and buoyant upward gravity (-1.65) for subtle cue motes
  // so Styling.gravity, Styling.wind, and Styling.floor genuinely reach them.
  const boundX = halfW * 0.94;
  const boundY = halfH * 0.92;
  const clipToDeck = (p: Particle): void => {
    const rx = boundX - Math.abs(p.x);
    const ry = boundY - Math.abs(p.y);
    p.alpha *= ease.smooth(clamp01(Math.min(rx, ry) / 0.28));
  };

  const sparkDepth = (p: Readonly<Particle>): number => zDeck + 0.02 * deckH + p.r[3] * (zHead - zDeck);

  if (sparkRate > 0) {
    const tickRate = (calm ? 0.5 : 1) * sparkRate * 0.58 * k;
    const moteRate = (calm ? 0.5 : 1) * sparkRate * 0.42 * k;

    // Falling edit-tick sparks (positive scalar gravity pulls straight down).
    fx.sprites({
      name: 'clipSparks',
      sprite: 'spark',
      rate: tickRate,
      life: [0.25, 0.5],
      from: { shape: 'box', w: spanX * 1.85, h: halfH * 1.15, at: [0, -halfH * 0.12] },
      depthOffset: sparkDepth,
      dir: Math.PI * 0.18,
      spread: 0.9,
      speed: [0.35, 0.95],
      drag: 1.8,
      gravity: 2.6,
      size: coarse ? [0.055, 0.085] : [0.052, 0.085],
      aspect: coarse ? [1, 1.35] : [1.4, 2.4],
      sizeOver: fall(0.35, ease.out),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 0.95 : 0.85,
      alphaOver: fade(0.12, 0.48),
      glow: soft ? 0.85 : 0,
      close: closeSparks,
      each: clipToDeck,
    });

    // Buoyant cue motes rising softly off illuminated lanes (negative scalar gravity lifts upward).
    fx.sprites({
      name: 'clipSparks',
      sprite: 'mote',
      rate: moteRate,
      life: [0.5, 1.0],
      from: { shape: 'box', w: spanX * 1.85, h: halfH * 1.15, at: [0, -halfH * 0.12] },
      depthOffset: sparkDepth,
      dir: Math.PI * 0.5,
      spread: 0.75,
      speed: [0.2, 0.55],
      drag: 1.4,
      gravity: -1.65,
      size: coarse ? [0.06, 0.095] : [0.055, 0.10],
      sizeOver: keys([0, 0.4], [0.3, 1], [1, 0.12]),
      color: ['accent', 'primary', 'secondary'],
      alpha: flat ? 0.95 : 0.78,
      alphaOver: fade(0.18, 0.46),
      glow: soft ? 0.80 : 0,
      wobble: calm ? undefined : { amp: 0.12, freq: 2.2 },
      close: closeSparks,
      each: clipToDeck,
    });

    // Subtle startup cue sparkle burst when playback starts.
    fx.sprites({
      name: 'clipSparks',
      loop: false,
      at: 0.04,
      emit: 0.14,
      sprite: 'spark',
      count: Math.max(3, Math.round(sparkRate * 0.22 * k)),
      life: [0.22, 0.42],
      from: { shape: 'line', from: [-spanX, -halfH * 0.65], to: [-spanX, halfH * 0.55] },
      depthOffset: sparkDepth,
      dir: 0,
      spread: 0.7,
      speed: [0.45, 1.2],
      drag: 2.4,
      gravity: 1.8,
      size: [0.055, 0.09],
      aspect: coarse ? [1, 1.4] : [1.5, 2.5],
      sizeOver: fall(0.3),
      color: ['core', 'accent'],
      alpha: flat ? 0.95 : 0.88,
      alphaOver: fall(0.4),
      glow: soft ? 0.9 : 0,
      each: clipToDeck,
    });
  }

  // ---- Audio: crisp UI tick on start/stop and subtle steady sweep hum while scrubbing.
  fx.sound('pop', { volume: 0.35, pitch: 1.35 });
  fx.sound('sweep', { loop: true, volume: Math.min(0.75, 0.25 + 0.18 * glowStr), pitch: 0.85 + 0.12 * sweeps });
  fx.sound('pop', { when: 'stop', volume: 0.30, pitch: 0.95 });
}

export default defineEffect({
  id: 'ui.timeline-scrub-playhead',
  title: 'Timeline scrub playhead',
  category: 'ui',
  source: 'timeline-scrub-playhead/playhead-hairline-glide-across-lanes',
  use: 'Play for an editing timeline, replay scrubber, or sequence preview where a bright hairline playhead glides steadily across stacked lanes with a passing lane wake.',
  find: {
    en: [
      'timeline playhead',
      'scrub playhead',
      'timeline scrubber',
      'replay bar',
      'video editor ui',
      'track lanes',
      'keyframe timeline',
      'playhead hairline',
    ],
    zh: ['时间轴播放头', '进度条指针', '回放拖动', '剪辑轨道', '关键帧时间轴', 'UI时间线'],
  },
  events: ['ui.target', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.24,
  release: 0.5,
  extent: 3.0,
  extentMax: 4.1,
  elemental: true,
  params: {
    glideSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Left-to-right passes the playhead glides across the timeline every 2 s cycle; rounded to a whole number.',
    },
    hairlineWidth: {
      default: 1,
      min: 0.4,
      max: 2.2,
      about: 'Thickness of the vertical playhead hairline needle and its top chevron scrubber cap.',
    },
    glowStrength: {
      default: 1,
      min: 0.2,
      max: 2.0,
      about: 'Strength and spread of the luminous glow around the playhead hairline and the trailing lane wake.',
    },
    laneCount: {
      default: 4,
      min: 3,
      max: 6,
      about: 'Number of stacked horizontal track lanes shown in the timeline deck; rounded to a whole number.',
    },
    deckWidth: {
      default: 4.8,
      min: 2.8,
      max: 6.4,
      about: 'Horizontal width of the timeline track stack and ruler bar, in units.',
    },
    deckHeight: {
      default: 2.2,
      min: 1.3,
      max: 3.1,
      about: 'Vertical height of the stacked timeline track lanes and top ruler, in units.',
    },
    wakeLength: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'Length of the brightening afterglow wake trailing behind the gliding playhead across each lane.',
    },
    sparkRate: {
      default: 22,
      min: 0,
      max: 52,
      about: 'Crisp cue sparks and buoyant timeline motes emitted along the scrubbed lanes per second; 0 for none.',
    },
  },
  variants: {
    studioCyan: {
      about: 'A sleek darkroom editing deck with a bright cyan hairline gliding smoothly over deep slate track lanes.',
      colors: ['#2ce0ff', '#2f4c6e', '#bcf5ff'],
      params: { glowStrength: 1.3, wakeLength: 1.25 },
    },
    cinemaAmber: {
      about: 'A warm film-suite replay timeline with a golden amber hairline sweeping slowly across five sepia-bronze lanes.',
      colors: ['#ffb638', '#734527', '#fff0b3'],
      params: { glideSpeed: 1, laneCount: 5, hairlineWidth: 1.35, wakeLength: 1.45 },
    },
    fastScrub: {
      about: 'A rapid crimson shuttle scrub racing across six dense track lanes with bold hairline glow and lively cue sparks.',
      colors: ['#ff3b6b', '#4d2b57', '#ffd166'],
      params: { glideSpeed: 4, laneCount: 6, hairlineWidth: 1.6, glowStrength: 1.55, sparkRate: 44 },
      volume: 1.2,
    },
    minimalDeck: {
      about: 'A clean three-lane utility scrubber with a fine hairline, short subtle wake, no cue sparks, and keyframe diamonds off.',
      colors: ['#90f0a8', '#3c5c52', '#e0ffea'],
      params: { laneCount: 3, hairlineWidth: 0.6, glowStrength: 0.55, wakeLength: 0.45, sparkRate: 0 },
      parts: { keyframeNodes: { off: true } },
      volume: 0.45,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
