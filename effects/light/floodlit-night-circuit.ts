import { defineEffect, ease, fade, fall, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { floodBeam, floodMast, trackSheet } from '../../shapes/light-floodlit-night-circuit.ts';

type Params =
  | 'lampCount'
  | 'warmUpTime'
  | 'lampTint'
  | 'trackWidth'
  | 'mastHeight'
  | 'beamWidth'
  | 'sheetGlow'
  | 'dust';

// Total duration in seconds. All visual layers close cleanly to 0 by CLOSE_END so the tail is completely empty.
const DURATION = 1.75;
const CLOSE_START = 1.26;
const CLOSE_END = 1.54;
const TRACK_Y = -0.54;

/** Clamped 0..1 linear progress between `a` and `b`. */
function span01(t: number, a: number, b: number): number {
  if (b <= a) return t >= b ? 1 : 0;
  return Math.max(0, Math.min(1, (t - a) / (b - a)));
}

/** Smooth closing multiplier (1 until CLOSE_START, eased down to 0 by CLOSE_END) in absolute effect seconds. */
function closeFactor(t: number): number {
  if (t <= CLOSE_START) return 1;
  return 1 - ease.inCubic(span01(t, CLOSE_START, CLOSE_END));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(2, Math.min(4, Math.round(fx.p.lampCount)));
  const cascade = fx.p.warmUpTime;
  const tint = fx.p.lampTint;
  const trackW = fx.p.trackWidth;
  const mastH = fx.p.mastHeight;
  const beamW = fx.p.beamWidth;
  const sheetG = fx.p.sheetGlow;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Panoramic circuit mast spacing. Every dimension scales linearly with its own parameter so maxing all
  // parameters simultaneously stays strictly inside extentMax.
  const trackSpan = trackW * 0.78;
  const mastHalfH = mastH * 0.54;
  const mastHalfW = 0.36 + 0.08 * mastH;
  const mastBaseY = TRACK_Y + 0.18;
  const mastCenterY = mastBaseY + 0.82 * mastHalfH;
  const lampY = mastCenterY + 0.59 * mastHalfH;

  // Beam quad maps uv.y = +0.82 exactly to lampY and uv.y = -0.82 exactly to TRACK_Y.
  const drop = Math.max(0.42, lampY - TRACK_Y);
  const beamHalfH = drop / 1.64;
  const beamCenterY = (lampY + TRACK_Y) * 0.5;
  const beamHalfW = 0.66 + 0.46 * beamW;
  const beamSpread = 0.46 + 0.15 * Math.min(beamW, 1.75);

  // Sequential warm-up timing across the masts from left to right so each lamp warms visibly in turn.
  const lampRamp = Math.min(0.44, 0.2 + cascade * 0.22);
  const staggerSpan = Math.min(0.76, cascade * 0.68);
  const startOf = (i: number): number => 0.04 + (count > 1 ? (i / (count - 1)) * staggerSpan : 0);
  const firstHit = startOf(0) + lampRamp * 0.26;
  const lastHit = startOf(count - 1) + lampRamp * 0.72;

  // 1. Curved merged asphalt track light sheet — starts as the first beam touches down and fills left-to-right
  // into one bright continuous sheet of light as each mast joins in, followed by a travelling specular sheen.
  const sheetDur = Math.max(0.24, CLOSE_END - firstHit);
  const sheetHalfW = trackW * 0.56;
  const sheetHalfH = 0.36 + 0.18 * sheetG;
  const sheetGrow = (t: number): number => 0.28 + 0.72 * ease.outCubic(span01(t, firstHit, firstHit + 0.2));
  fx.shape(trackSheet, {
    name: 'trackSheet',
    at: firstHit,
    dur: sheetDur,
    pos: [0, TRACK_Y],
    size: [
      (u) => {
        const t = firstHit + u * sheetDur;
        return sheetHalfW * sheetGrow(t) * closeFactor(t);
      },
      (u) => {
        const t = firstHit + u * sheetDur;
        const c = closeFactor(t);
        return sheetHalfH * sheetGrow(t) * c * (0.45 + 0.55 * c);
      },
    ],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: flat
      ? 1
      : (u) => {
          const t = firstHit + u * sheetDur;
          return ease.out(span01(t, firstHit, firstHit + 0.12)) * closeFactor(t);
        },
    glow: soft ? 0.88 : 0.25,
    p: {
      fillAmt: (u) => {
        const t = firstHit + u * sheetDur;
        return 0.18 + 0.82 * ease.inOut(span01(t, firstHit, Math.max(firstHit + 0.18, lastHit)));
      },
      scale: 1,
      bright: (u) => {
        const t = firstHit + u * sheetDur;
        const rise = ease.inOut(span01(t, firstHit, Math.max(firstHit + 0.2, lastHit + 0.12)));
        return (0.45 + rise * (0.45 + 0.55 * sheetG)) * closeFactor(t);
      },
      sweep: (u) => {
        if (calm) return 0.5;
        const t = firstHit + u * sheetDur;
        return ease.inOut(span01(t, Math.max(firstHit + 0.2, lastHit - 0.12), CLOSE_START));
      },
    },
  });

  // Shared grounded mast scale curve (0..CLOSE_END) so towers rise from and retract into their track-edge plinths.
  const mastScaleAt = (t: number): number => {
    const pop = 0.25 + 0.75 * ease.outBack(span01(t, 0, 0.1));
    return pop * closeFactor(t);
  };
  const liveLampYAt = (t: number): number => mastBaseY + 1.41 * mastHalfH * mastScaleAt(t);

  // 2. Wide sweeping downward floodlight beams — one per mast, anchored to each mast's lamp head and warming
  // from dull orange/amber (c1/c0) to hard white (c2) while sweeping down onto the asphalt.
  for (let i = 0; i < count; i++) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const x = (frac - 0.5) * trackSpan;
    const tStart = startOf(i);
    const beamDur = Math.max(0.24, CLOSE_END - tStart);
    const aimEnd = (0.5 - frac) * 0.14;
    const aimStart = calm ? aimEnd : aimEnd + (i % 2 === 0 ? -0.22 : 0.22);

    fx.shape(floodBeam, {
      name: 'beams',
      at: tStart,
      dur: beamDur,
      pos: (u) => {
        const t = tStart + u * beamDur;
        const topY = liveLampYAt(t);
        const h = beamHalfH * closeFactor(t);
        return [x, topY - 0.82 * h];
      },
      size: [
        (u) => beamHalfW * closeFactor(tStart + u * beamDur),
        (u) => beamHalfH * closeFactor(tStart + u * beamDur),
      ],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: flat
        ? 1
        : (u) => {
            const t = tStart + u * beamDur;
            const inA = ease.out(span01(t, tStart, tStart + lampRamp * 0.35));
            return (0.34 + 0.64 * inA) * closeFactor(t);
          },
      glow: soft ? 0.92 : 0.2,
      p: {
        warm: (u) => {
          const t = tStart + u * beamDur;
          const w = 0.14 + 0.86 * ease.inOut(span01(t, tStart, tStart + lampRamp));
          return w * closeFactor(t);
        },
        reach: (u) => {
          const t = tStart + u * beamDur;
          const r = calm ? 1 : ease.outCubic(span01(t, tStart, tStart + lampRamp * 0.52));
          const retract = 1 - ease.inCubic(span01(t, CLOSE_START, CLOSE_START + 0.2));
          return r * retract;
        },
        aim: (u) => {
          const t = tStart + u * beamDur;
          const sweep = ease.outCubic(span01(t, tStart, tStart + lampRamp * 0.95));
          return aimStart + (aimEnd - aimStart) * sweep;
        },
        spread: beamSpread,
        tint,
      },
    });
  }

  // 3. Tall steel lattice floodmasts lining the track — anchored to their ground plinths at mastBaseY.
  for (let i = 0; i < count; i++) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const x = (frac - 0.5) * trackSpan;
    const tStart = startOf(i);

    fx.shape(floodMast, {
      name: 'masts',
      at: 0,
      dur: CLOSE_END,
      pos: (u) => {
        const s = mastScaleAt(u * CLOSE_END);
        return [x, mastBaseY + 0.82 * mastHalfH * s];
      },
      size: [
        (u) => mastHalfW * mastScaleAt(u * CLOSE_END),
        (u) => mastHalfH * mastScaleAt(u * CLOSE_END),
      ],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: flat
        ? 1
        : (u) => {
            const t = u * CLOSE_END;
            return (0.45 + 0.55 * ease.out(span01(t, 0, 0.08))) * closeFactor(t);
          },
      glow: soft ? 0.72 : 0.15,
      p: {
        warm: (u) => {
          const t = u * CLOSE_END;
          const w = 0.12 + 0.88 * ease.inOut(span01(t, tStart, tStart + lampRamp));
          return w * closeFactor(t);
        },
        tint,
        scale: 1,
      },
    });
  }

  // 4. Hard-white lock-in starburst flares at each mast lamp bank as it reaches full stadium brightness.
  for (let i = 0; i < count; i++) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const x = (frac - 0.5) * trackSpan;
    const tFlare = Math.min(CLOSE_START - 0.2, startOf(i) + lampRamp * 0.72);
    const flareDur = Math.min(0.36, Math.max(0.18, CLOSE_END - tFlare - 0.04));
    const flareR = (0.22 + 0.14 * Math.min(tint, 2.0)) * (calm ? 0.72 : 1) * Math.min(1.25, k);

    fx.shape(burst, {
      name: 'flares',
      at: tFlare,
      dur: flareDur,
      pos: [x, lampY],
      size: (u) => {
        const up = ease.outBack(Math.min(1, u / 0.28));
        const down = u < 0.28 ? 1 : 1 - ease.inCubic((u - 0.28) / 0.72);
        return flareR * up * down;
      },
      rot: calm ? 0 : ramp(0, 0.45, ease.out),
      color: 'accent',
      color2: 'core',
      alpha: flat ? 1 : fall(0.25, ease.out),
      glow: soft ? 1 : 0.35,
      p: { spikes: 6, inner: 0.24, sharp: 2.0 },
    });
  }

  // 5. Illuminated dust motes drifting through the floodlight cones with real gravity and wind response.
  if (fx.p.dust > 0) {
    const dustCount = Math.max(2, Math.round(fx.p.dust * fx.intensity));
    const dustDur = Math.max(0.22, CLOSE_START - firstHit - 0.32);
    fx.sprites({
      name: 'dust',
      at: firstHit,
      dur: dustDur,
      sprite: 'mote',
      count: dustCount,
      from: { shape: 'box', w: trackSpan * 1.02, h: drop * 0.72, at: [0, beamCenterY - 0.06] },
      speed: calm ? [0.08, 0.2] : [0.22, 0.62],
      drag: 1.4,
      gravity: 1.15,
      life: [0.24, 0.38],
      size: [0.045, 0.085],
      sizeOver: fall(0.25),
      alphaOver: pix ? 1 : fade(0.15, 0.3),
      color: ['accent', 'secondary', 'core', 'primary'],
      glow: soft ? 0.9 : 0.25,
    });
  }

  // 6. Scene light blooming across the night circuit as the floodmasts join into one bright sheet.
  const lightDur = Math.max(0.24, CLOSE_END - firstHit);
  fx.light({
    name: 'light',
    at: firstHit,
    dur: lightDur,
    pos: [0, TRACK_Y * 0.35],
    color: 'primary',
    radius: 2.4 + 1.4 * sheetG,
    intensity: (u) => {
      const t = firstHit + u * lightDur;
      const climb = ease.inOut(span01(t, firstHit, Math.max(firstHit + 0.18, lastHit + 0.1)));
      return (0.35 + climb * (1.25 + 0.75 * sheetG)) * k * closeFactor(t);
    },
  });

  // 7. Timed relay ignition clicks, beam sweep whoosh, and subtle camera feel when the circuit locks full white.
  for (let i = 0; i < count; i++) {
    fx.sound('pop', { at: startOf(i), pitch: 0.85 + i * 0.11, volume: 0.55 });
  }
  fx.sound('whoosh', { at: firstHit, pitch: 0.92, volume: 0.65 });
  fx.sound('sparkle', { at: Math.min(CLOSE_START - 0.08, lastHit), pitch: 1.12, volume: 0.7 });
  if (!calm) {
    fx.feel({ at: Math.min(CLOSE_START - 0.08, lastHit), shake: 0.08 * k, zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'light.floodlit-night-circuit',
  title: 'Floodlit Night Circuit',
  category: 'light',
  source: 'floodlit-night-circuit/floodmast-lamp-warm-up',
  use: 'Play across a race track, stadium pit lane or night arena when tall floodlights warm up one by one and sweep down into a bright sheet of light.',
  find: {
    en: [
      'floodlights',
      'night circuit',
      'stadium lights',
      'race track lights',
      'lamp warm up',
      'floodmast',
      'beam sweep',
      'asphalt spotlight',
      'night race start',
    ],
    zh: ['夜赛泛光灯', '赛道照明', '体育场灯光', '灯塔预热', '光束扫射', '夜间赛道'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  elemental: true,
  extent: 2.35,
  center: [0, 0],
  extentMax: 3.35,
  params: {
    lampCount: {
      default: 3,
      min: 2,
      max: 4,
      about: 'Number of tall floodmasts lining the track; rounded to a whole number.',
    },
    warmUpTime: {
      default: 0.95,
      min: 0.35,
      max: 1.25,
      about: 'Seconds the masts take to warm up one by one from dull glow to hard white.',
    },
    lampTint: {
      default: 1.0,
      min: 0.3,
      max: 2.0,
      about: 'Warm-up glow richness and hard-white core punch of the stadium lamps and beams.',
    },
    trackWidth: {
      default: 3.0,
      min: 1.8,
      max: 4.0,
      about: 'Width of the lit track section and horizontal spacing of the floodmasts, in units.',
    },
    mastHeight: {
      default: 1.55,
      min: 0.95,
      max: 2.15,
      about: 'Height of the tall steel floodlight masts above the track edge, in units.',
    },
    beamWidth: {
      default: 1.0,
      min: 0.5,
      max: 1.75,
      about: 'Width of each downward floodlight beam cone as it sweeps the asphalt.',
    },
    sheetGlow: {
      default: 1.0,
      min: 0.4,
      max: 1.9,
      about: 'Depth and brightness of the joined sheet of light across the asphalt track.',
    },
    dust: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Illuminated dust motes drifting through the floodlight beams; 0 for none.',
    },
  },
  variants: {
    sodiumWarmup: {
      about: 'Slow sodium-vapour warm-up: four amber masts easing into a broad golden sheet over the track.',
      colors: ['#ff9e2c', '#d9480f', '#ffe066'],
      params: { lampCount: 4, warmUpTime: 1.18, lampTint: 1.35, sheetGlow: 1.35 },
    },
    stadiumLed: {
      about: 'Crisp LED floodlights: four wide cool-white towers snapping fast across a broad night circuit.',
      colors: ['#74c0fc', '#3b5bdb', '#e7f5ff'],
      params: { lampCount: 4, warmUpTime: 0.38, trackWidth: 3.8, beamWidth: 1.35, lampTint: 1.7 },
      parts: { dust: { off: true } },
    },
    pitLanePair: {
      about: 'Compact two-mast pit-lane rig with narrow focused beams and tight track lighting.',
      colors: ['#63e6be', '#12b886', '#c3fae8'],
      params: { lampCount: 2, trackWidth: 2.0, mastHeight: 1.15, beamWidth: 0.65, sheetGlow: 0.65, dust: 8 },
      parts: { flares: { size: 0.7 } },
    },
    foggyNight: {
      about: 'Humid misty circuit: wide overlapping violet-blue cones and thick clouds of drifting beam dust.',
      colors: ['#b197fc', '#5f3dc4', '#f3d9fa'],
      params: { lampCount: 3, beamWidth: 1.65, sheetGlow: 1.6, dust: 38, lampTint: 0.75 },
      parts: { dust: { size: 1.35 } },
    },
    cleanGrid: {
      about: 'Spare starting-grid cue: short masts sweeping crisp emerald beams onto the track with no flares or dust.',
      colors: ['#94d82d', '#2b8a3e', '#d8f5a2'],
      params: { lampCount: 3, mastHeight: 1.05, warmUpTime: 0.48, dust: 0, beamWidth: 0.85 },
      parts: { flares: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
