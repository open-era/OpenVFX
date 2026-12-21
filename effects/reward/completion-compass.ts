import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { compassDial, compassNeedle } from '../../shapes/completion-compass.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param =
  | 'radius'
  | 'ticks'
  | 'points'
  | 'needleSwing'
  | 'sweep'
  | 'glowSize'
  | 'rays'
  | 'rayLength'
  | 'sparks'
  | 'sparkSpeed';

const DURATION = 1.8;
const LAYER_DUR = 1.75;
const SWEEP_START = 0.1;
const RIM_ROOM = 1.28;
const DIAL_OUTER = 0.82;
// Global exit windows so every part leaves together in every theme.
const FLAT_OUT0 = 1.42;
const FLAT_OUT1 = 1.62;
const SOFT_OUT0 = 1.44;
const SOFT_OUT1 = 1.74;

/** Shared builder for the normal and reduced-motion builds so both tell the same story. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  const R = fx.p.radius * k;
  const quad = R / DIAL_OUTER;
  const glowSize = fx.p.glowSize;
  const sweep = fx.p.sweep;
  const ticks = Math.max(8, Math.min(16, Math.round(fx.p.ticks)));
  const points = Math.max(4, Math.min(10, 2 * Math.round(fx.p.points / 2)));
  const rays = Math.max(6, Math.min(16, Math.round(fx.p.rays)));
  const rayCount = calm ? Math.max(5, Math.round(rays * 0.75)) : rays;
  const sparkCount = Math.max(1, Math.round(fx.p.sparks * fx.intensity));
  const sparkSpeed = fx.p.sparkSpeed;
  const rayLen = fx.p.rayLength;

  const sweepEnd = SWEEP_START + sweep;
  const burstAt = sweepEnd + 0.02;
  const rimAt = Math.max(0.05, sweepEnd - 0.05);
  const rimDur = LAYER_DUR - rimAt;
  const sparksAt = SWEEP_START + sweep * 0.7;
  const uSweep0 = SWEEP_START / LAYER_DUR;
  const uSweep1 = sweepEnd / LAYER_DUR;
  const uBurst = burstAt / LAYER_DUR;
  const uHold = Math.min(0.86, (burstAt + 0.3) / LAYER_DUR);

  // Layer-relative curves for the shared global exit windows.
  const flatShrink = (at: number, dur: number) => keys(
    [0, 1],
    [(FLAT_OUT0 - at) / dur, 1],
    [(FLAT_OUT1 - at) / dur, 0],
    [1, 0],
  );
  const softFade = (at: number, dur: number, fadeIn = 0.06, hold = 1) => keys(
    [0, 0],
    [fadeIn, hold],
    [(SOFT_OUT0 - at) / dur, hold],
    [(SOFT_OUT1 - at) / dur, 0],
    [1, 0],
  );

  // Seeded swing direction and start angle so plays differ.
  const startAngle = (fx.p.needleSwing + fx.rand.range(-0.3, 0.3)) * fx.rand.sign();

  // Needle angle over the play: damped swing that settles on north (0).
  const needleAngle = (u: number): number => {
    const t = u * LAYER_DUR - 0.05;
    if (t <= 0) return startAngle;
    if (calm) return startAngle * Math.exp(-5.5 * t);
    return startAngle * Math.exp(-4.2 * t) * Math.cos(10 * t);
  };

  // ---- 1. Soft halo behind the dial, or a solid backing plate in flat themes.
  if (soft) {
    fx.shape(glow, {
      name: 'glow', dur: LAYER_DUR, size: R * glowSize * 1.5,
      color: 'core', color2: 'accent', glow: 0.85,
      alpha: keys(
        [0, 0], [0.06, 0.32], [uSweep1, 0.72], [uBurst, 1], [uHold, 0.78],
        [SOFT_OUT0 / LAYER_DUR, 0.7], [SOFT_OUT1 / LAYER_DUR, 0], [1, 0],
      ),
      p: { radius: 1, power: 2.3 },
    });
  } else {
    const backQuad = (R * (0.9 + 0.3 * glowSize)) / 0.8;
    const backGrow = flatShrink(0, LAYER_DUR);
    fx.shape(disc, {
      name: 'glow', dur: LAYER_DUR,
      size: (u) => backQuad * keys(
        [0, 0.4], [uSweep1, 0.82], [uBurst, 1], [uHold, 0.9],
      )(u) * backGrow(u),
      color: 'core', color2: 'accent', glow: 0,
      p: { radius: 0.8, hole: -0.1, bloom: 0.6 },
    });
  }

  // ---- 2. Completion burst of rays behind the dial, so their inner ends are hidden by the compass.
  const rayQuad = R * rayLen * 1.7;
  fx.shape(burst, {
    name: 'rays', at: burstAt, dur: 0.48,
    size: flat
      ? (u) => rayQuad * keys([0, 0.42], [0.18, 0.94], [0.68, 1.04], [0.88, 0], [1, 0])(u)
      : ramp(rayQuad * 0.55, rayQuad, ease.outExpo),
    color: 'primary', color2: 'core', glow: soft ? 0.95 : 0,
    alpha: flat ? 1 : keys([0, 0.8], [0.14, 1], [0.5, 0.45], [1, 0]),
    p: { spikes: rayCount, sharp: 2.0, inner: 0.16, jitter: calm ? 0.06 : 0.2, radius: 0.92 },
  });

  // ---- 3. The compass dial: pops in, then lights up behind the sweeping rim light.
  const dialGrow = (u: number): number => ease.outBack(clamp01(u / 0.22));
  const dialScale = flat
    ? (u: number): number => (0.3 + 0.7 * dialGrow(u)) * flatShrink(0, LAYER_DUR)(u)
    : (u: number): number => 0.82 + 0.18 * dialGrow(u);
  const dialSize = (u: number): number => quad * dialScale(u);
  const dialAlpha = flat ? 1 : softFade(0, LAYER_DUR, 0.06, 1);
  const litCurve = keys([0, 0.42], [uSweep0, 0.42], [uSweep1, 1], [1, 1]);
  const wipeCurve = keys([0, 0], [uSweep0, 0], [uSweep1, 1], [1, 1]);
  fx.shape(compassDial, {
    name: 'dial', dur: LAYER_DUR, size: dialSize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: dialAlpha, glow: soft ? 0.35 : 0,
    p: { lit: litCurve, wipe: wipeCurve, ticks, points },
  });

  // ---- 4. Rim light sweeping once around the bezel like a clock hand lighting the dial.
  const rimR = R * 0.96;
  const rimW = 0.13 * R * (1 + 0.22 * chunk);
  fx.ribbon({
    name: 'rim', at: SWEEP_START, dur: sweep, segments: 28,
    path: (s) => {
      const a = TAU * s;
      return [Math.sin(a) * rimR, Math.cos(a) * rimR];
    },
    head: (u) => clamp01(u),
    tail: 0,
    width: keys([0, rimW], [0.72, rimW], [1, 0]),
    taper: (s) => 0.18 + 0.82 * s,
    color: ['accent', 'primary', 'core'],
    alpha: flat ? 1 : 0.95,
    glow: soft ? 0.95 : 0,
  });

  // ---- 5. Standing lit rim ring once the sweep has come round, holding until the shared exit.
  const rimQuad = R * RIM_ROOM;
  if (flat) {
    const rimSize = flatShrink(rimAt, rimDur);
    fx.shape(solidRing, {
      name: 'rim', at: rimAt, dur: rimDur,
      size: (u) => rimQuad * keys([0, 0.72], [0.1, 1])(u) * rimSize(u),
      color: 'core', color2: 'primary', glow: 0,
      p: { radius: 0.77, width: 0.08 },
    });
  } else {
    fx.shape(ring, {
      name: 'rim', at: rimAt, dur: rimDur, size: rimQuad,
      color: 'core', color2: 'primary', glow: 0.95,
      alpha: softFade(rimAt, rimDur, 0.09, 0.92),
      p: { radius: 0.77, width: 0.08, bloom: 0.8 },
    });
  }

  // ---- 6. Two-tone needle swinging from its kicked angle and settling on north.
  fx.shape(compassNeedle, {
    name: 'needle', dur: LAYER_DUR, size: dialSize,
    color: 'core', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : softFade(0, LAYER_DUR, 0.05, 1),
    glow: soft ? 0.4 : 0,
    p: { angle: needleAngle, lit: litCurve },
  });

  // ---- 7. Sparks flung outward from the rim as it lights up, drifting up as they fade.
  fx.sprites({
    name: 'sparks', at: sparksAt, dur: Math.max(0.2, LAYER_DUR - sparksAt),
    sprite: 'spark', count: sparkCount, emit: 0.12,
    life: [0.42, 0.78],
    from: { shape: 'ring', r: R * 0.98 },
    speed: [sparkSpeed * 0.55, sparkSpeed * 1.05],
    drag: 3.2, gravity: -0.9,
    size: [0.055 * k, 0.1 * k],
    aspect: [1.4, 2.6],
    rot: 'radial',
    sizeOver: keys([0, 0.55], [0.16, 1], [1, 0]),
    alphaOver: fade(0.06, 0.32),
    color: ['core', 'primary', 'accent'],
    glow: 0.9,
  });

  // ---- 8. Brief light on the completion pulse, camera feel and audio.
  fx.light({
    name: 'glow', color: 'core', at: burstAt, dur: 0.5,
    intensity: keys([0, 0], [0.16, 1], [0.6, 0.5], [1, 0]),
    radius: R * 4.5,
  });
  if (!calm) fx.feel({ at: burstAt, shake: 0.14, zoom: 0.04 });
  fx.sound('sweep', { at: SWEEP_START, volume: 0.45, pitch: 1.1 });
  fx.sound('chime', { at: burstAt, volume: 0.7, pitch: 1.15 });
}

export default defineEffect({
  id: 'reward.completion-compass',
  title: 'Completion Compass',
  category: 'reward',
  use: 'Play over the level-clear banner or HUD centre when a level is finished and the navigation compass lights up to mark the way on.',
  find: {
    en: ['level complete compass', 'completion compass', 'compass lights up', 'navigation compass glow', 'level clear compass'],
    zh: ['关卡完成指南针', '指南针亮起', '通关罗盘', '完成航向标'],
  },
  events: ['level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 3.1,
  kind: 'hud',
  objects: ['dial', 'needle'],
  params: {
    radius: { default: 1, min: 0.75, max: 1.35, about: 'Radius of the compass dial in units.' },
    ticks: { default: 12, min: 8, max: 16, about: 'Graduation ticks around the rim of the dial.' },
    points: { default: 8, min: 4, max: 10, about: 'Points of the compass rose; even numbers give the classic rose.' },
    needleSwing: { default: 2.4, min: 1.2, max: 5, about: 'How far the needle is kicked off north before it settles, in radians.' },
    sweep: { default: 0.6, min: 0.35, max: 0.9, about: 'Seconds the rim light takes to run once around the dial.' },
    glowSize: { default: 1.1, min: 0.8, max: 1.5, about: 'Size of the light halo behind and around the compass.' },
    rays: { default: 12, min: 6, max: 16, about: 'Rays in the completion burst.' },
    rayLength: { default: 1.1, min: 0.8, max: 1.4, about: 'Reach of the completion burst in dial radii.' },
    sparks: { default: 22, min: 6, max: 36, about: 'Motes that fly off the lit rim.' },
    sparkSpeed: { default: 2.2, min: 1.2, max: 3.4, about: 'Speed of the motes in units per second.' },
  },
  variants: {
    gold: {
      about: 'A warm brass-and-gold celebration for a polished level-clear screen.',
      colors: ['#ffd24a', '#ff9a1f', '#fff3c4'],
      params: { sweep: 0.5, rays: 14, sparkSpeed: 2.4 },
    },
    quick: {
      about: 'A brisk small pop for fast retries where the reveal is over in a moment.',
      params: { sweep: 0.35, needleSwing: 1.4, rays: 8, rayLength: 0.85, sparks: 10 },
    },
    grand: {
      about: 'A slower, larger ceremony for the final level clear of a run.',
      params: {
        radius: 1.25, sweep: 0.85, glowSize: 1.4, rays: 16, rayLength: 1.35,
        needleSwing: 4.4, sparks: 32, sparkSpeed: 3,
      },
    },
    quiet: {
      about: 'A restrained glint with only the dial, needle and rim light for calmer interfaces.',
      colors: '#8fd8ff',
      parts: { sparks: { off: true }, rays: { off: true } },
      params: { glowSize: 0.85, sweep: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
