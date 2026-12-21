import { bump, clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { blisterBloom, blisterBread, blisterContour } from '../../shapes/blister-contours.ts';

type Knob = 'radius' | 'blisters' | 'thickness' | 'glow' | 'wobble' | 'traceSpeed' | 'hold' | 'pulse' | 'toast' | 'motes';

const DURATION = 2.4;
const UV_RADIUS = 0.36;
const BREAD_DEPTH = 0.56;
const BREAD_WIDE = 1.06;

/** Where the bubble sits in the bread's round space, matching blisterAt() in the shape shader. */
function blisterSpot(i: number, count: number, phase: number): [number, number] {
  const th = phase + i * 2.39996323;
  const rr = 0.62 * Math.sqrt((i + 0.5) / count);
  return [Math.cos(th) * rr, Math.sin(th) * rr];
}

/** Its radius in the bread's round space, matching blisterA() in the shape shader. */
function blisterSize(i: number, count: number, grain: number): number {
  return 0.165 * Math.pow(6 / Math.max(count, 1), 0.25) * (1 + 0.22 * Math.sin(i * 1.9 + grain));
}

/** Shared builder for normal and reduced-motion plays so parts, parameters and sounds stay aligned. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const { radius, blisters, thickness, glow, wobble, traceSpeed, hold, pulse, toast, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const n = Math.max(3, Math.min(6, Math.round(blisters)));
  const grain = fx.rand.next();
  const phase = fx.rand.range(0, TAU);
  const soft = fx.look.edge > 0.2;
  const glowSoft = soft ? 0.95 : 0.4;

  // The flatbread itself: a round griddled bread with raised toasted blisters, shrinking in and out cleanly.
  const recolBread = fx.recoloured('flatbread');
  const breadC0 = recolBread ? 'primary' : 'gold';
  const breadC1 = recolBread ? 'secondary' : 'gold';
  const breadC2 = recolBread ? 'accent' : 'gold';
  const breadSize = (u: number): number => {
    const appear = ease.outCubic(clamp01(u / 0.055));
    const leave = 1 - ease.smooth(clamp01((u - 0.865) / 0.125));
    return R * appear * leave;
  };
  fx.shape(blisterBread, {
    name: 'flatbread',
    dur: DURATION,
    size: breadSize,
    color: breadC0,
    color2: breadC1,
    color3: breadC2,
    glow: 0,
    p: { depth: BREAD_DEPTH, wide: BREAD_WIDE, grain, toast, count: n, phase, wobble },
  });

  // One glowing contour and one accent halo around each blister, staggered from the centre outward.
  const stagger = calm ? 0.025 : 0.085;
  const first = calm ? 0.09 : 0.10;
  const halos: { at: number; dur: number; pos: [number, number]; size: [number, number]; p: Record<string, number | ((u: number) => number)> }[] = [];
  for (let i = 0; i < n; i += 1) {
    const [cx, cy] = blisterSpot(i, n, phase);
    const aQ = blisterSize(i, n, grain);
    const rimPhase = phase * 1.7 + i * 1.31;
    const at = first + stagger * i;
    const dur = DURATION - 0.08 - at;
    const sweep = calm ? 0.16 : 0.62 / traceSpeed;
    const uSweep = Math.max(0.05, Math.min(0.55, sweep / dur));
    const uCool0 = Math.min(0.86, uSweep + Math.max(0.05, Math.min(0.9, hold)) * (0.87 - uSweep));
    const uEnd = Math.min(0.955, uCool0 + 0.19);
    const heat = (u: number): number => {
      const rise = ease.outCubic(clamp01(u / Math.max(0.03, uSweep * 0.55)));
      const cool = 1 - ease.smooth(clamp01((u - uCool0) / Math.max(0.05, uEnd - uCool0)));
      const span = Math.max(0.08, uCool0 - uSweep);
      const wave = 0.5 + 0.5 * Math.cos(TAU * 2 * clamp01((u - uSweep) / span));
      const plateau = clamp01((u - uSweep * 0.5) / Math.max(0.07, (uCool0 - uSweep) * 0.3));
      const throb = 1 - Math.min(0.55, pulse * 0.38) * wave * plateau;
      return clamp01(rise * cool * throb);
    };
    const trace = (u: number): number => ease.outCubic(clamp01(u / uSweep));
    const width = (u: number): number => thickness * (0.58 + 0.42 * heat(u));
    const startAngle = phase * 1.3 + i * 0.9;
    const pos: [number, number] = [R * BREAD_WIDE * cx, R * (cy * BREAD_DEPTH + 0.04)];
    const halfW = (aQ * R * BREAD_WIDE) / UV_RADIUS;
    const size: [number, number] = [halfW, (aQ * R * BREAD_DEPTH) / UV_RADIUS];
    const p = { radius: UV_RADIUS, phase: rimPhase, wobble, width, trace, start: startAngle, heat, glow };
    halos.push({ at, dur, pos, size, p });
  }

  // Accent halo (soft) or crisp outer rim (flat) drawn first, under the main contour band.
  for (const layer of halos) {
    fx.shape(blisterBloom, {
      name: 'bloom',
      at: layer.at,
      dur: layer.dur,
      pos: layer.pos,
      size: layer.size,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: soft ? 0.95 : 0.4,
      p: layer.p,
    });
  }
  for (const layer of halos) {
    fx.shape(blisterContour, {
      name: 'contours',
      at: layer.at,
      dur: layer.dur,
      pos: layer.pos,
      size: layer.size,
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: glowSoft,
      p: layer.p,
    });
  }

  // Warm glowing motes lifting off the hot bread like toasted steam; buoyant through real negative gravity.
  fx.sprites({
    name: 'motes',
    at: 0.22,
    emit: calm ? 0.85 : 1.15,
    sprite: 'mote',
    count: Math.max(1, Math.round(motes * fx.intensity)),
    life: [0.42, 0.82],
    from: { shape: 'disc', r: 0.52 * R, at: [0, 0.02 * R] },
    speed: [0.08 * R, 0.35 * R],
    gravity: -0.55,
    drag: 1.5,
    size: [0.035 * R, 0.075 * R],
    sizeOver: bump(0.3),
    alphaOver: fade(0.12, 0.55),
    rot: [0, TAU],
    spin: calm ? [0, 0] : [-1.2, 1.2],
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  // Griddle sizzle, a soft bubble as the blisters puff, and a warm shimmer as the contours light.
  fx.sound('hiss', { at: 0.08, volume: 0.32, pitch: 1.16 });
  fx.sound('bubble', { at: 0.26, volume: 0.3, pitch: 1.12 });
  fx.sound('shimmer', { at: calm ? 0.38 : 0.52, volume: 0.26, pitch: 1.1 });
}

export default defineEffect({
  id: 'ambient.blister-contour-glow',
  title: 'Glowing contours on flatbread blisters',
  category: 'ambient',
  use: 'Play over a round of hot flatbread on a griddle when its blisters puff and catch the light, for a cooking mini-game or a warm ambient beat.',
  find: {
    en: [
      'glowing contours around flatbread blisters',
      'light rings around puffed naan bubbles',
      'glowing rim around pita blisters',
      'hot flatbread blister glow',
      'contours of light tracing bread bubbles',
    ],
    zh: ['烤饼气泡周围的光晕轮廓', '馕饼鼓泡发光边线', '烙饼气泡轮廓光', '面包气泡发光描边'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.02,
  extentMax: 2.52,
  kind: 'rim',
  objects: ['flatbread'],
  params: {
    radius: { default: 1.6, min: 1.15, max: 2.0, about: 'Half-width of the flatbread and its glowing blisters in units.' },
    blisters: { default: 5, min: 3, max: 6, about: 'Number of raised blisters, each ringed by a glowing contour.' },
    thickness: { default: 1.0, min: 0.55, max: 1.6, about: 'Thickness of the glowing contour band around each blister.' },
    glow: { default: 1.0, min: 0.2, max: 1.4, about: 'Strength and reach of the halo bloom around the contours.' },
    wobble: { default: 0.18, min: 0.05, max: 0.36, about: 'How lopsided each blister rim and its contour are.' },
    traceSpeed: { default: 1.0, min: 0.5, max: 1.8, about: 'How fast each contour sweeps around its blister.' },
    hold: { default: 0.6, min: 0.2, max: 0.85, about: 'Share of the play the contours hold lit before cooling.' },
    pulse: { default: 0.6, min: 0.0, max: 1.0, about: 'Depth of the throb in contour light and thickness; 0 for a steady glow.' },
    toast: { default: 1.0, min: 0.4, max: 1.5, about: 'How deeply the bread and the blister rims are toasted.' },
    motes: { default: 14, min: 4, max: 28, about: 'Number of glowing motes lifting off the hot bread.' },
  },
  variants: {
    charGrill: {
      about: 'Deeply toasted, charred flatbread with thick orange-gold contours that burn bright and hold longer.',
      colors: ['#ff7a1f', '#8a1c0c', '#ffd166', '#fff8e2'],
      params: { toast: 1.45, thickness: 1.25, glow: 1.2, hold: 0.72, pulse: 0.8 },
    },
    paleRoti: {
      about: 'A lightly toasted pale roti with broad blisters and cool, delicate glow lines.',
      colors: ['#ffe2a8', '#a86a32', '#9be7ff', '#fffdf2'],
      params: { toast: 0.45, blisters: 4, wobble: 0.36, thickness: 0.82, glow: 0.7, traceSpeed: 1.3, hold: 0.42, pulse: 0.3, motes: 8 },
    },
    mini: {
      about: 'A small snack-sized flatbread with three quick, tidy blisters for compact UI spots.',
      scale: 0.68,
      speed: 1.25,
      params: { blisters: 3, thickness: 1.15, glow: 0.9, hold: 0.35, motes: 6 },
    },
    wildPulse: {
      about: 'A crowded, lopsided griddle bread whose thick gold contours throb hard in a white-hot pulse.',
      colors: ['#ffe066', '#9b4d12', '#ff8a2a', '#fffdf0'],
      params: { blisters: 6, wobble: 0.35, thickness: 1.4, glow: 1.32, pulse: 1.0, hold: 0.72, motes: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
