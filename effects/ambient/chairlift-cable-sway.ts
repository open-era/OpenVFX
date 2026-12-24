import { bump, clamp01, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { chairliftSeat, snowChairShadow, snowPisteBed } from '../../shapes/ambient-chairlift-cable-sway.ts';

type Params =
  | 'swingAmplitude'
  | 'chairSpacing'
  | 'haulSpeed'
  | 'swingRate'
  | 'chairSize'
  | 'cableSlope'
  | 'snowFlurries'
  | 'cableGlints';

/** Seamless loop duration: 2.0 s is an exact integer frame count at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2.0;
/** Clean release duration after stop(). */
const RELEASE = 0.48;
const TAU = Math.PI * 2;
/** Phase lag (radians) by which each chair's snow shadow trails behind the chair's swing turnaround. */
const SHADOW_LAG = 0.72;

/**
 * Closing size envelope over release (0 at stop, 1 at end).
 * Stays solid on flat themes until snapping cleanly to zero so pixel themes show no dither ghosts.
 */
function closeScale(e: number): number {
  return 1 - ease.in(clamp01(e / 0.72));
}

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * In `calm`, chairs glide gently along the haul rope with soft, small sway and calm snow drift.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const swingAmp = fx.p.swingAmplitude * (calm ? 0.35 : 1);
  const spacing = fx.p.chairSpacing;
  const cycles = Math.round(fx.p.haulSpeed);
  const swingCycles = Math.round(fx.p.swingRate);
  const cSize = fx.p.chairSize;
  const slope = fx.p.cableSlope;
  const flurryRate = fx.p.snowFlurries;
  const glintRate = fx.p.cableGlints;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hotCore: Role = fx.look.backdrop === 'light' && !fx.recoloured() ? 'gold' : 'core';

  // Layout geometry (world units)
  const cableHalfW = 2.05 * k;
  const cableBaseY = 0.92 * k;
  const groundBaseY = -0.90 * k;
  const slopeDy = slope * 0.76 * k;

  // Cable height at horizontal x (uphill/downhill incline + subtle catenary sag + tiny haul vibration)
  const cableYAt = (x: number, u: number): number => {
    const t = clamp01((x + cableHalfW) / (2 * cableHalfW));
    const sag = -Math.sin(Math.PI * t) * 0.12 * k;
    const hum = Math.sin(TAU * (swingCycles * u) - x * 0.6) * (calm ? 0.008 : 0.024) * k;
    return cableBaseY + (t - 0.5) * 2 * slopeDy + sag + hum;
  };

  // Snow piste height at horizontal x (follows mountain slope beneath the haul line)
  const snowYAt = (x: number): number => {
    const t = clamp01((x + cableHalfW) / (2 * cableHalfW));
    return groundBaseY + (t - 0.5) * 2 * slopeDy;
  };

  // Seamless conveyor slot position: 4 chairs spaced by `spacing` wrap at ±2 * spacing (strictly outside ±cableHalfW)
  const SLOTS = 4;
  const slotX = (slot: number, u: number): number => {
    const frac = (((slot + 0.5 + u * cycles) % SLOTS) + SLOTS) % SLOTS; // 0..4
    return (frac - 2.0) * spacing * k;
  };

  // Smooth entry/exit scale near cable ends so chairs wrap invisibly outside the haul line
  const edgeOpen = (x: number): number => {
    const distIn = cableHalfW - Math.abs(x);
    return ease.smooth(clamp01(distIn / (0.42 * k)));
  };

  // Pendulum swing angle (pure function of x and u -> 100% seamless at u = 0 and u = 1!)
  const swingAt = (x: number, u: number): number =>
    swingAmp * Math.sin(TAU * swingCycles * u - x * 0.85);

  // Lagging shadow swing angle (trails behind the chair's turnaround by SHADOW_LAG radians)
  const shadowSwingAt = (x: number, u: number): number =>
    swingAmp * Math.sin(TAU * swingCycles * u - x * 0.85 - SHADOW_LAG);

  // Close envelopes (clean shrink & hard alpha cutoff before release end so pixel/toon show zero stray dots)
  const shapeClose = flat
    ? { size: (e: number) => (closeScale(e) < 0.14 ? 0 : closeScale(e)), alpha: keys([0, 1], [0.70, 1], [0.76, 0]) }
    : { size: closeScale, alpha: keys([0, 1], [0.65, 0.3], [0.85, 0]) };
  const ribbonClose = {
    size: closeScale,
    alpha: flat ? keys([0, 1], [0.70, 1], [0.76, 0]) : keys([0, 1], [0.65, 0.3], [0.85, 0]),
  };
  const particleClose = {
    size: closeScale,
    alpha: flat ? keys([0, 1], [0.68, 1], [0.74, 0]) : keys([0, 1], [0.62, 0.3], [0.82, 0]),
  };

  // ---- 1. Groomed alpine snow piste bed beneath the lift (space: 'ground')
  fx.shape(snowPisteBed, {
    name: 'snowSlope',
    space: 'ground',
    dur: PERIOD,
    pos: [0, groundBaseY],
    size: [cableHalfW * 1.32, 0.66 * k],
    rot: Math.atan2(slopeDy, cableHalfW),
    color: own('snowSlope') ? 'primary' : 'accent',
    color2: 'secondary',
    glow: soft ? 0.52 : 0.05,
    alpha: flat ? 1 : 0.92,
    p: {
      phase: (u) => u * Math.max(1, cycles),
      open: 1,
    },
    close: shapeClose,
  });

  // ---- 2. Lagging cast shadows sliding across the snow beneath each swinging chair (space: 'ground')
  const chairHalfW = 0.64 * cSize * k;
  const chairHalfH = 0.84 * cSize * k;
  // Grip sits at uv.y = +0.70 inside chairliftSeat -> quad centre is 0.70 * chairHalfH below the cable grip!
  const gripCenterOffsetY = chairHalfH * 0.70;
  const shadowHalfW = 0.62 * cSize * k;
  const shadowHalfH = 0.30 * cSize * k;

  for (let i = 0; i < SLOTS; i++) {
    fx.shape(snowChairShadow, {
      name: 'chairShadows',
      space: 'ground',
      dur: PERIOD,
      pos: (u): Vec2 => {
        const cx = slotX(i, u);
        const lagAng = shadowSwingAt(cx, u);
        // Horizontal swing projection onto snow + slight alpine sun cast offset
        const sx = cx + Math.sin(lagAng) * 0.85 * cSize * k + 0.14 * k;
        return [sx, snowYAt(cx) - 0.02 * k];
      },
      size: [
        (u) => (edgeOpen(slotX(i, u)) > 0.01 ? shadowHalfW : 0),
        (u) => (edgeOpen(slotX(i, u)) > 0.01 ? shadowHalfH : 0),
      ],
      rot: Math.atan2(slopeDy, cableHalfW),
      color: own('chairShadows') ? 'primary' : 'secondary',
      color2: own('chairShadows') ? 'secondary' : 'accent',
      glow: soft ? 0.58 : 0.05,
      alpha: (u) => {
        const op = edgeOpen(slotX(i, u));
        return flat ? (op > 0.05 ? 1 : 0) : op * 0.92;
      },
      p: {
        stretch: (u) => {
          const cx = slotX(i, u);
          return 0.92 + 0.45 * Math.abs(Math.sin(shadowSwingAt(cx, u)));
        },
        open: (u) => edgeOpen(slotX(i, u)),
      },
      close: shapeClose,
    });
  }

  // ---- 3. Overhead steel haul rope (continuous gentle catenary ribbon running across top)
  const cablePaint: readonly Role[] = own('haulCable')
    ? ['primary', 'secondary']
    : ['secondary'];
  fx.ribbon({
    name: 'haulCable',
    dur: PERIOD,
    segments: 28,
    head: 1,
    tail: 0,
    width: (pix ? 0.115 : 0.078) * k,
    taper: () => 1,
    path: (s, u) => {
      const x = lerp(-cableHalfW, cableHalfW, s);
      return [x, cableYAt(x, u)];
    },
    color: cablePaint,
    alpha: flat ? 1 : 0.95,
    glow: soft ? 0.72 : 0.08,
    close: ribbonClose,
  });

  // ---- 4. Swinging empty chairlift chairs hanging from their steel grips on the haul rope
  for (let i = 0; i < SLOTS; i++) {
    fx.shape(chairliftSeat, {
      name: 'chairs',
      dur: PERIOD,
      pos: (u): Vec2 => {
        const cx = slotX(i, u);
        return [cx, cableYAt(cx, u) - gripCenterOffsetY];
      },
      size: [
        (u) => (edgeOpen(slotX(i, u)) > 0.01 ? chairHalfW : 0),
        (u) => (edgeOpen(slotX(i, u)) > 0.01 ? chairHalfH : 0),
      ],
      color: 'primary',
      color2: 'secondary',
      color3: own('chairs') ? 'primary' : 'accent',
      glow: soft ? 0.74 : 0.08,
      alpha: (u) => {
        const op = edgeOpen(slotX(i, u));
        return flat ? (op > 0.05 ? 1 : 0) : op * 0.96;
      },
      p: {
        swing: (u) => swingAt(slotX(i, u), u),
        open: (u) => edgeOpen(slotX(i, u)),
        gleam: (u) => {
          const cx = slotX(i, u);
          return 0.35 + 0.75 * Math.abs(Math.cos(TAU * swingCycles * u - cx * 0.85));
        },
      },
      close: shapeClose,
    });
  }

  // Subtle rhythmic overhead lift light attached to haulCable
  fx.light({
    name: 'haulCable',
    dur: PERIOD,
    pos: [0, cableBaseY * 0.35],
    color: 'accent',
    intensity: (u) => 0.55 + 0.25 * Math.sin(TAU * Math.max(1, cycles) * u),
    radius: cableHalfW * 1.4,
    close: { alpha: ramp(1, 0) },
  });

  // ---- 5. Drifting alpine snow flurries falling across the swaying chairlift (real downward gravity!)
  if (flurryRate >= 1) {
    const snowPaint: readonly Role[] = own('snowFlurries') ? ['primary', 'secondary'] : ['accent', hotCore, 'secondary'];
    const puffUnit = 1 / Math.pow(chunk, 0.35);
    fx.sprites({
      name: 'snowFlurries',
      sprite: 'mote',
      rate: flurryRate * 0.7 * fx.intensity,
      life: [0.65, 0.95],
      from: { shape: 'box', w: cableHalfW * 1.85, h: 0.85 * k, at: [0, cableBaseY * 0.55] },
      dir: -Math.PI * 0.56,
      spread: 0.45,
      speed: calm ? [0.22, 0.48] : [0.42, 0.92],
      gravity: calm ? 1.15 : 2.15,
      drag: 0.75,
      size: pix ? [0.055, 0.09] : [0.055 * puffUnit, 0.095 * puffUnit],
      sizeOver: flat ? keys([0, 0.35], [0.18, 1], [0.76, 0.78], [0.95, 0]) : bump(0.28),
      wobble: { amp: calm ? 0.05 : 0.14, freq: 1.4 },
      alpha: soft ? 0.82 : 1,
      alphaOver: flat ? undefined : fade(0.14, 0.36),
      color: snowPaint,
      glow: soft ? 0.62 : 0.08,
      close: particleClose,
    });
  }

  // ---- 6. Cold alpine sun glints flashing off the moving steel haul rope and chair grips
  if (glintRate >= 1) {
    const glintPaint: readonly Role[] = own('cableGlints')
      ? ['primary', 'secondary']
      : soft
        ? [hotCore, 'primary', 'accent']
        : ['primary', 'accent'];
    fx.sprites({
      name: 'cableGlints',
      sprite: 'flare',
      rate: glintRate * fx.intensity,
      life: [0.35, 0.62],
      from: {
        shape: 'line',
        from: [-cableHalfW * 0.8, cableBaseY - slopeDy],
        to: [cableHalfW * 0.8, cableBaseY + slopeDy],
      },
      dir: -Math.PI / 2,
      spread: 1.4,
      speed: calm ? [0.18, 0.42] : [0.35, 0.85],
      gravity: calm ? 0.8 : 1.5,
      drag: 1.2,
      size: pix ? [0.065, 0.11] : [0.08, 0.14],
      sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.72, 0.65], [0.94, 0]) : bump(0.25),
      alphaOver: flat ? undefined : fade(0.1, 0.35),
      color: glintPaint,
      glow: 0.96,
      close: particleClose,
    });
  }

  // ---- Gentle rhythmic chairlift hum & pulley ticks
  fx.sound('whoosh', { at: 0.15, pitch: 0.72, volume: 0.22 });
  fx.sound('pop', { at: 0.55, pitch: 1.38, volume: 0.20 });
  fx.sound('whoosh', { at: 1.15, pitch: 0.68, volume: 0.22 });
  fx.sound('sparkle', { at: 1.55, pitch: 1.25, volume: 0.18 });
}

export default defineEffect({
  id: 'ambient.chairlift-cable-sway',
  title: 'Chairlift Cable Sway',
  category: 'ambient',
  kind: 'cord',
  objects: ['snowSlope', 'chairs'],
  use: 'Empty alpine chairlift chairs hang from their steel grips and swing along a moving haul rope while their shadows lag across the snow below.',
  find: {
    en: ['chairlift', 'ski lift', 'cable sway', 'chair swing', 'haul rope', 'alpine lift', 'snow shadow', 'mountain cable'],
    zh: ['吊椅缆车', '缆车摇晃', '空吊椅', '雪地影子', '钢索缆车', '高山索道'],
  },
  events: ['weather.snow', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 2.85,
  center: [0, 0],
  // At chairSize 1.4, cableSlope 0.55 and snowFlurries 36 the haul rope, sloped snow bed, chairs and drifting flakes reach ~3.9 units.
  extentMax: 4.3,
  elemental: true,
  source: 'chairlift-cable-sway/empty-chairlift-chair-swing',
  params: {
    swingAmplitude: {
      default: 0.36, min: 0.1, max: 0.68,
      about: 'Peak pendulum swing angle of each empty chairlift chair on its grip clamp, in radians.',
    },
    chairSpacing: {
      default: 1.75, min: 1.25, max: 2.55,
      about: 'Spacing between adjacent chairs riding along the haul rope, in units.',
    },
    haulSpeed: {
      default: 1, min: 0, max: 3,
      about: 'Chairs advancing along the haul rope per 2 s loop (0 holds chairs swaying in place); rounded to a whole number.',
    },
    swingRate: {
      default: 2, min: 1, max: 3,
      about: 'Full back-and-forth pendulum swings each chair completes per 2 s loop; rounded to a whole number.',
    },
    chairSize: {
      default: 1.0, min: 0.65, max: 1.4,
      about: 'Scale of the hanging chairlift chairs, steel hanger arms and cast snow shadows.',
    },
    cableSlope: {
      default: 0.22, min: -0.45, max: 0.55,
      about: 'Uphill or downhill incline of the overhead haul cable and snow piste beneath it.',
    },
    snowFlurries: {
      default: 16, min: 0, max: 36,
      about: 'Drifting alpine snowflakes falling across the chairlift line per second; 0 for none.',
    },
    cableGlints: {
      default: 10, min: 0, max: 26,
      about: 'Cold sun glints flashing off the moving steel haul cable and grips per second; 0 for none.',
    },
  },
  variants: {
    alpineMorning: {
      about: 'Sunny alpine morning lift: cobalt chairs climbing an uphill steel haul rope over crisp icy snow with light flurries.',
      colors: ['#2b7fff', '#3d5a80', '#98e2ff', '#ffffff'],
      params: { cableSlope: 0.35, chairSpacing: 1.6, swingAmplitude: 0.3, snowFlurries: 22, cableGlints: 18 },
    },
    galeSway: {
      about: 'Ridge-top wind gust: crimson rescue chairs rocking wildly on a fast haul cable through dense mountain snow.',
      colors: ['#e63946', '#457b9d', '#a8dadc', '#f1faee'],
      speed: 1.2,
      params: { swingAmplitude: 0.64, haulSpeed: 2, swingRate: 3, snowFlurries: 34, chairSize: 1.15 },
    },
    duskDescent: {
      about: 'Floodlit twilight downhill return: amber-gold chairs gliding downslope with deep violet snow shadows.',
      colors: ['#ffb703', '#5a189a', '#fb8500', '#fff3b0'],
      speed: 0.85,
      params: { cableSlope: -0.36, chairSpacing: 1.45, chairSize: 1.25, cableGlints: 20, snowFlurries: 10 },
    },
    calmLodge: {
      about: 'Wind-stopped station lift: widely spaced teal chairs swaying softly in place with no snow flurries or glints.',
      scale: 0.9,
      params: { haulSpeed: 0, chairSpacing: 2.35, swingAmplitude: 0.22, swingRate: 1, snowFlurries: 0, cableGlints: 0 },
      parts: { snowSlope: { off: true } },
    },
    cableShimmerPulse: {
      about: 'Bare taut steel cable humming and swaying gently with bright pulsing glints shimmering along the line.',
      colors: ['#38ccff', '#3a6899', '#20a8ff', '#f2fcff'],
      speed: 1.2,
      scale: 1.15,
      intensity: 1.25,
      glow: 1.85,
      density: 2.2,
      gravity: 0,
      params: { cableSlope: 0.06, haulSpeed: 3, swingRate: 3, cableGlints: 26, snowFlurries: 0 },
      parts: {
        chairs: { off: true },
        chairShadows: { off: true },
        snowSlope: { off: true },
        snowFlurries: { off: true },
        haulCable: { offset: [0, -0.92], colors: ['#2f6299', '#7ee0ff', '#28aeff'], size: 1.3 },
        cableGlints: { offset: [0, -0.94], size: 1.75 },
      },
    },
    frostyCableSparkle: {
      about: 'Frost-coated cable: a thick ice-white haul rope swaying through drifting frost crystals with dense glinting ice sparkles.',
      colors: ['#f4fcff', '#8fd8f2', '#bff0ff', '#ffffff'],
      speed: 1.15,
      scale: 1.15,
      intensity: 1.2,
      glow: 1.85,
      density: 2.5,
      params: { cableSlope: 0.12, haulSpeed: 2, swingRate: 3, cableGlints: 26, snowFlurries: 22 },
      parts: {
        chairs: { off: true },
        chairShadows: { off: true },
        snowSlope: { off: true },
        snowFlurries: { colors: ['#ffffff', '#d8f5ff'], size: 1.1, offset: [0, 0.05] },
        haulCable: { offset: [0, -0.95], colors: ['#eafcff', '#a6e6fa', '#6fc9e8'], size: 2.05 },
        cableGlints: { offset: [0, -0.97], colors: ['#ffffff', '#c8f5ff', '#7fdcff'], size: 2.1 },
      },
    },
    ropeShadowOnSnow: {
      about: 'A bowed rope shadow sways gently across a strip of sunlit snow.',
      colors: ['#8099ba', '#b4d3ee', '#f4fbff', '#ffffff'],
      speed: 0.85,
      glow: 0,
      params: { cableSlope: 0.28, haulSpeed: 0, swingRate: 1, snowFlurries: 14, cableGlints: 0 },
      parts: {
        chairs: { off: true },
        chairShadows: { off: true },
        snowSlope: { offset: [0, 0.9], colors: ['#f2f8ff', '#c3d5e8'], size: 1.35 },
        haulCable: { offset: [0, -0.84], colors: ['#506e96', '#36567d'], size: 1.35 },
        snowFlurries: { colors: ['#ffffff', '#dbefff'], size: 1.05 },
      },
    },
    slackPierLine: {
      about: 'Slack hemp mooring line hanging in a gentle catenary and swaying softly between pier pilings.',
      colors: ['#b88c52', '#5a3d20', '#d9b578', '#f5e6c8'],
      speed: 0.75,
      scale: 1.25,
      intensity: 1.25,
      glow: 0.35,
      params: { cableSlope: 0, haulSpeed: 0, swingRate: 1, snowFlurries: 0, cableGlints: 0 },
      parts: {
        chairs: { off: true },
        chairShadows: { off: true },
        snowSlope: { off: true },
        snowFlurries: { off: true },
        cableGlints: { off: true },
        haulCable: { offset: [0, -0.92], colors: ['#b88c52', '#5a3d20', '#d9b578'], size: 2.0 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
