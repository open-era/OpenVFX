import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { floodlightCone, floodlightMast } from '../../shapes/light-floodlit-night-ski-run.ts';

type Params =
  | 'warmUpTime'
  | 'lampCount'
  | 'flickerDepth'
  | 'rowSpan'
  | 'coneSpread'
  | 'mastHeight'
  | 'snowDensity'
  | 'ignitionSparks';

const DUR = 2.2;
const END = 1.94;

/**
 * Lamp illumination over total time t (seconds): dark before strikeAt, flickers twice over wDur
 * (or rises monotonically when calm), holds steady across the snow, then dims cleanly by END.
 */
function lampLit(
  t: number,
  strikeAt: number,
  wDur: number,
  flicker: number,
  fadeAt: number,
  calm: boolean,
): number {
  if (t < strikeAt || t >= END) return 0;
  let val = 1;
  const elapsed = t - strikeAt;
  if (elapsed < wDur) {
    const p = elapsed / Math.max(wDur, 0.05);
    if (calm) {
      val = ease.out(p);
    } else if (p < 0.16) {
      // First ballast strike.
      val = 0.72 * ease.out(p / 0.16);
    } else if (p < 0.30) {
      // First dip.
      const q = (p - 0.16) / 0.14;
      const dip = 0.72 * (1 - 0.82 * flicker);
      val = 0.72 - (0.72 - dip) * Math.sin(q * Math.PI);
    } else if (p < 0.48) {
      // Second brighter surge.
      const q = (p - 0.30) / 0.18;
      val = 0.72 + 0.24 * ease.out(q);
    } else if (p < 0.64) {
      // Second dip before settling.
      const q = (p - 0.48) / 0.16;
      const dip = 0.96 * (1 - 0.68 * flicker);
      val = 0.96 - (0.96 - dip) * Math.sin(q * Math.PI);
    } else {
      // Settles steady across the snow.
      const q = (p - 0.64) / 0.36;
      val = 0.96 + 0.04 * ease.out(q);
    }
  }
  if (t > fadeAt) {
    const out = Math.min(1, (t - fadeAt) / Math.max(END - fadeAt, 0.08));
    val *= 1 - ease.in(out);
  }
  return Math.max(0, val);
}

/** Envelope for standing mast & cone structure: rises cleanly, holds, and shrinks out cleanly before END. */
function structScale(t: number, fadeAt: number, flat: boolean): number {
  if (t >= END) return 0;
  let s = 1;
  if (t < 0.14) {
    s = 0.2 + 0.8 * ease.outBack(t / 0.14);
  } else if (t > fadeAt) {
    const out = Math.min(1, (t - fadeAt) / Math.max(END - fadeAt, 0.08));
    s = 1 - ease.in(out);
  }
  if (flat && s < 0.28) return 0;
  return Math.max(0, s);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const count = Math.round(fx.p.lampCount);
  const warmT = fx.p.warmUpTime;
  const flicker = fx.p.flickerDepth;
  const span = fx.p.rowSpan;
  const spread = fx.p.coneSpread;
  const mastH = fx.p.mastHeight * (0.92 + 0.08 * k);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const hot: Role = lightBg ? 'accent' : 'core';

  // Sequential strike-up stagger and per-lamp warm-up duration.
  const staggerSpan = 0.36 * warmT;
  const wDur = 0.42 * warmT;
  const fadeAt = 1.54;
  const mastHalfW = mastH * 0.35;
  const mastHalfH = mastH * 0.84;
  const coneHalfW = mastH * (0.72 + 0.32 * spread);
  const coneHalfH = mastH * 0.94;
  // Gentle alpine ski slope rising left to right.
  const slopeRise = 0.22 * mastH;

  const mastX = (i: number): number => (count <= 1 ? 0 : (-0.5 + i / (count - 1)) * span);
  const mastY = (i: number): number => (count <= 1 ? 0 : (-0.5 + i / (count - 1)) * slopeRise);

  // ---- 1. Downward angled floodlight cones & illuminated corduroy snow pools (drawn behind the masts) ----
  for (let i = 0; i < count; i++) {
    const x = mastX(i);
    const y = mastY(i);
    const strikeAt = 0.04 + (count <= 1 ? 0 : (i / (count - 1)) * staggerSpan);
    // Keep cone locked to the cantilevered lamp lenses as both scale during entry/exit.
    const coneOffX = mastHalfW * 0.16 + coneHalfW * 0.18;
    const coneOffY = -mastHalfH * 0.14;
    const litCurve = (u: number): number => lampLit(u * END, strikeAt, wDur, flicker, fadeAt, calm);

    fx.shape(floodlightCone, {
      name: 'lightCones', dur: END,
      pos: (u) => {
        const s = structScale(u * END, fadeAt, flat);
        return [x + coneOffX * s, y + coneOffY * s];
      },
      size: [
        (u) => coneHalfW * structScale(u * END, fadeAt, flat),
        (u) => coneHalfH * structScale(u * END, fadeAt, flat),
      ],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.62,
      alpha: flat ? (u) => (structScale(u * END, fadeAt, flat) > 0 ? 1 : 0) : 1,
      p: {
        lit: litCurve,
        spread,
        glow: 0.92 + 0.25 * flicker,
        tilt: 0.26,
      },
    });
  }

  // ---- 2. Catenary lift haul cable sagging between the mast heads ----
  const cableW = Math.max(0.036 * fx.look.chunk, 0.034);
  const leftX = mastX(0) - mastHalfW * 0.14;
  const rightX = mastX(count - 1) - mastHalfW * 0.14;
  const leftTopY = mastY(0) + mastHalfH * 0.64;
  const rightTopY = mastY(count - 1) + mastHalfH * 0.64;
  const sag = 0.18 * mastH;
  fx.ribbon({
    name: 'haulCable', dur: END, segments: 18,
    path: (s) => {
      const x = leftX + (rightX - leftX) * s;
      const y = leftTopY + (rightTopY - leftTopY) * s - sag * 4 * s * (1 - s);
      return [x, y];
    },
    width: (u) => {
      const t = u * END;
      const s = structScale(t, fadeAt - 0.04, flat);
      return cableW * s;
    },
    taper: (s) => 0.72 + 0.28 * Math.sin(s * Math.PI),
    color: ['secondary', 'accent', hot],
    alpha: flat ? keys([0, 1], [0.92, 1], [0.95, 0]) : keys([0, 0], [0.08, 0.85], [0.78, 0.85], [0.96, 0]),
    glow: 0.75,
  });

  // ---- 3. Steel lattice floodlight masts standing along the slope ----
  for (let i = 0; i < count; i++) {
    const x = mastX(i);
    const y = mastY(i);
    const strikeAt = 0.04 + (count <= 1 ? 0 : (i / (count - 1)) * staggerSpan);
    const mastLit = (u: number): number => 0.08 + 0.92 * lampLit(u * END, strikeAt, wDur, flicker, fadeAt, calm);

    fx.shape(floodlightMast, {
      name: 'masts', dur: END, pos: [x, y],
      size: [
        (u) => mastHalfW * structScale(u * END, fadeAt, flat),
        (u) => mastHalfH * structScale(u * END, fadeAt, flat),
      ],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.72,
      alpha: flat ? (u) => (structScale(u * END, fadeAt, flat) > 0 ? 1 : 0) : 1,
      p: {
        lit: mastLit,
        width: 0.95 + 0.12 * k,
        glow: 0.95 + 0.22 * flicker,
      },
    });

    // Dynamic light per mast following its exact double-flicker warm-up.
    fx.light({
      name: 'light', dur: END, pos: [x, y + mastHalfH * 0.52],
      color: i % 2 === 0 ? 'primary' : 'accent',
      radius: mastH * 2.4,
      intensity: (u) => 0.95 * lampLit(u * END, strikeAt, wDur, flicker, fadeAt, calm),
    });

    // Electrical ballast ignition sparks popping from each lamp hood as it strikes up.
    const sparkCount = Math.round(fx.p.ignitionSparks * (0.75 + 0.25 * flicker) * (calm ? 0.35 : 1) * k / Math.max(1, count * 0.55));
    if (sparkCount > 0) {
      fx.sprites({
        name: 'arcSparks', sprite: 'spark', at: strikeAt, count: sparkCount, emit: 0.16,
        life: [0.22, 0.42], from: { shape: 'point', at: [x + mastHalfW * 0.16, y + mastHalfH * 0.56] },
        dir: -Math.PI / 2, spread: 1.5, speed: [0.65, 1.55], gravity: 4.8, drag: 1.4,
        rot: 'velocity', size: [0.036, 0.065], aspect: [2.2, 3.8],
        sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.7], [1, 0]) : ramp(1, 0),
        alphaOver: flat ? undefined : fade(0.08, 0.45),
        color: [hot, 'accent', 'primary'], glow: 1,
      });
    }

    // Subtle sequential ballast strike click for each mast.
    fx.sound('pop', { at: strikeAt, volume: 0.26, pitch: 0.92 + 0.09 * i });
  }

  // ---- 4. Falling alpine snowflakes glittering inside the newly lit cones ----
  const snowCount = Math.round(fx.p.snowDensity * (calm ? 0.45 : 1) * fx.intensity);
  if (snowCount > 0) {
    fx.sprites({
      name: 'snowFlakes', sprite: 'mote', at: 0.06, emit: 1.15, count: snowCount,
      life: [0.45, 0.75],
      from: { shape: 'box', w: span + coneHalfW * 0.85, h: mastHalfH * 1.1, at: [coneHalfW * 0.15, mastHalfH * 0.35] },
      dir: -Math.PI / 2 + 0.18, spread: 0.32, speed: [0.24, 0.58], gravity: 1.55, drag: 0.5,
      wobble: calm ? undefined : { amp: 0.14, freq: 1.6 },
      size: [0.048, 0.095],
      sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.2], [0.2, 1], [0.75, 0.85], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.34),
      color: [hot, 'accent', 'primary', 'secondary'], glow: 0.92,
    });
  }

  // Warm-up electrical hum swell and crisp settle chime.
  fx.feel({ shake: 0.05 * k, at: 0.04 });
  fx.sound('charge', { at: 0.04, volume: 0.28, pitch: 0.85 });
  fx.sound('sparkle', { at: Math.min(1.45, 0.04 + staggerSpan + wDur * 0.7), volume: 0.35, pitch: 1.08 });
}

export default defineEffect({
  id: 'light.floodlit-night-ski-run',
  title: 'Floodlit Night Ski Run',
  category: 'light',
  kind: 'lamprow',
  objects: ['masts', 'haulCable'],
  source: 'floodlit-night-ski-run/lift-tower-lamp-warmup',
  use: 'A row of steel ski-run floodlight masts strikes up one at a time at dusk, each lamp flickering twice before settling its light cone across the snow; play for night-run openings, stage lights, or slope checkpoints.',
  find: {
    en: ['floodlight', 'ski run', 'night ski', 'lamp warmup', 'light mast', 'stadium light', 'snow slope', 'lift tower', 'flicker on'],
    zh: ['夜场滑雪', '探照灯', '雪道灯光', '灯塔预热', '滑雪场照明', '灯光闪烁'],
  },
  events: ['level.start', 'checkpoint', 'ui.ready'],
  timing: 'once',
  duration: DUR,
  attack: 0.2,
  extent: 2.1,
  extentMax: 3.2,
  elemental: true,
  params: {
    warmUpTime: {
      default: 1, min: 0.45, max: 1.6,
      about: 'Pacing of the sequential mast strike-up and double-flicker warm-up; 0.45 snaps the row on quickly, 1.6 warms slowly.',
    },
    lampCount: {
      default: 3, min: 2, max: 5,
      about: 'Number of steel floodlight masts standing in a row along the slope; rounded to a whole number.',
    },
    flickerDepth: {
      default: 0.72, min: 0.1, max: 1,
      about: 'How deeply each lamp dips during its two warm-up flickers before settling steady across the snow.',
    },
    rowSpan: {
      default: 2.2, min: 1.2, max: 3.1,
      about: 'Horizontal span across the row of floodlight masts along the lower ski run, in world units.',
    },
    coneSpread: {
      default: 0.85, min: 0.48, max: 1.2,
      about: 'Width of each lamp cone and illuminated corduroy snow pool across the piste.',
    },
    mastHeight: {
      default: 1.05, min: 0.65, max: 1.45,
      about: 'Height of the steel lattice floodlight masts and their downward light reach, in world units.',
    },
    snowDensity: {
      default: 26, min: 0, max: 60,
      about: 'Falling alpine snowflakes glittering inside the floodlight cones; 0 for none.',
    },
    ignitionSparks: {
      default: 10, min: 0, max: 24,
      about: 'Electrical ballast sparks popping from each lamp hood as it strikes up; 0 for none.',
    },
  },
  variants: {
    alpineDusk: {
      about: 'Crisp ice-white and twilight-cobalt ski-run floodlights warming up slowly over fresh evening snowfall.',
      colors: ['#dceeff', '#3a6be8', '#fff4b8'],
      params: { lampCount: 3, warmUpTime: 1.15, flickerDepth: 0.75, snowDensity: 34 },
    },
    sodiumSlope: {
      about: 'Vintage warm-amber sodium piste floodlights with deep industrial double-flicker and heavy snowfall.',
      colors: ['#ffae34', '#9e3e14', '#ffe98a'],
      params: { lampCount: 4, flickerDepth: 0.95, coneSpread: 1.05, snowDensity: 46, ignitionSparks: 16 },
    },
    slalomStart: {
      about: 'Rapid five-mast race-course lighting strike-up in crisp cyan-blue with minimal flicker and clear air.',
      colors: ['#38d4ff', '#1646b8', '#e6fbff'],
      speed: 1.25,
      params: { lampCount: 5, warmUpTime: 0.55, flickerDepth: 0.25, rowSpan: 2.8, snowDensity: 0 },
    },
    summitPair: {
      about: 'Two towering wide-beam alpine masts cutting through thick aurora-tinted snowfall with no haul cable.',
      colors: ['#4af2b8', '#1a5a6e', '#d6ffea'],
      params: { lampCount: 2, mastHeight: 1.4, coneSpread: 1.15, rowSpan: 1.7, snowDensity: 54 },
      parts: { haulCable: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
