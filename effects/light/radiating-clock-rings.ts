import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clockBezel, clockFace, clockHalo, clockHands, clockWave } from '../../shapes/radiating-clock-rings.ts';

type Controls =
  | 'radius' | 'reach' | 'ticks' | 'waves' | 'waveWidth' | 'softness' | 'brightness' | 'handLength' | 'weight';

/** One looping pulse of the clock, a whole number of drawings at 12 and 15 a second. */
const DURATION = 2;
const RELEASE = 0.45;
const CLOSE_CUT = 0.36;
const CLOCK_FIT = 0.9;
const WAVE_FIT = 0.96;
const STAGGER = 0.14;
/** Height of the clock's centre above the floor in the lit floor view. */
const LIFT = 2.7;
// 3D staging: the clock is a solid barrel with a raised axle standing upright in space, the painted dial, bezel,
// hands and the soft halo and waves stacked in its plane at separate depths. The barrel radius stays inside the
// opaque heart of the painted dial so the flat 2D view draws exactly the same clock face as before.
const BODY_FRAC = 0.71;
const BODY_DEPTH = 0.44;
const BODY_BEVEL = 0.06;
const HUB_FRAC = 0.088;
const HUB_DEPTH = 2;

function circleOutline(n: number, r: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

const CLOCK_BODY = { kind: 'extrude' as const, outline: circleOutline(40, 1), depth: BODY_DEPTH, bevel: BODY_BEVEL };
const CLOCK_AXLE = { kind: 'extrude' as const, outline: circleOutline(20, 1), depth: HUB_DEPTH, bevel: 0.08 };

/** Both versions share one builder; `calm` is the reduced-motion one: short soft rings and a gentler glow. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const nTicks = Math.max(1, Math.min(4, Math.round(p.ticks)));
  const interval = DURATION / nTicks;
  const nWaves = Math.max(1, Math.min(3, Math.round(p.waves)));
  const reachK = calm ? 0.45 : 1;
  const span = R + p.reach * k * reachK;
  const waveK = p.waveWidth * k;
  const tailUnits = waveK * p.softness * 2;
  const waveFit = (span + Math.max(tailUnits, waveK * 0.5)) / WAVE_FIT;
  const closeK = (e: number): number => 1 - ease.in(clamp01(e / CLOSE_CUT));
  const close = { size: closeK };
  // Seeded details: a different time on the dial and a slightly different glow on every play.
  const hourAngle = fx.rand.range(-1.42, -0.45);
  const minuteAngle = fx.rand.range(0.55, 1.95);
  const seedGlow = fx.rand.range(0.86, 1.14);
  const pulse = (u: number): number => Math.pow(1 - clamp01(u), 1.7);
  const calmK = calm ? 0.78 : 1;
  const beat = (u: number): number => clamp01((0.1 + p.brightness * pulse(u) * seedGlow) * calmK);
  const haloStrength = (u: number): number => (0.22 + p.brightness * 0.72 * pulse(u) * seedGlow) * calmK;
  const clockSize = R / CLOCK_FIT;
  const haloSize = R / 0.78;
  // Depths toward the viewer in effect units. The painted face sits on the barrel's front face; halo and waves
  // hang in parallel planes behind it.
  const bodyR = BODY_FRAC * clockSize;
  const bodyHalf = 0.5 * BODY_DEPTH * bodyR;
  const hubR = HUB_FRAC * p.weight * clockSize;
  const hubHalf = 0.5 * HUB_DEPTH * hubR;
  const faceZ = bodyHalf + 0.003;
  const bezelZ = bodyHalf + 0.006;
  const handsZ = bodyHalf + 0.016;
  const hubZ = handsZ - 0.002 - hubHalf;
  const waveZ = -bodyHalf - 0.012;
  const haloZ = -bodyHalf - 0.03;

  // 0. The clock body: a solid extruded barrel upright in space, with the raised axle the hands are pinned to.
  fx.mesh({
    name: 'body', dur: interval, size: bodyR, pos: [0, 0, LIFT], geometry: CLOCK_BODY,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.5, emissive: 0.28, close, fallback: 'none',
  });
  fx.mesh({
    name: 'axle', dur: interval, size: hubR, pos: [0, -hubZ, LIFT], geometry: CLOCK_AXLE,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.62, emissive: 0.42, close, fallback: 'none',
  });

  // 1. Soft glow spilling out from behind the dial, swelling on every tick.
  fx.shape(clockHalo, {
    name: 'glow', dur: interval, size: haloSize, pos: [0, LIFT, haloZ] as [number, number, number], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.60, close,
    p: { radius: 0.98, strength: haloStrength },
  });

  // 2. Soft concentric waves rising past the bezel on each tick, drawn behind the clock so they emerge at the rim.
  const waveStart = R * 0.8;
  for (let j = 0; j < nWaves; j++) {
    const startAt = j * STAGGER * interval;
    const active = 0.94 * (1 - j * STAGGER);
    const travel = 1 - 0.11 * j;
    const waveEnd = R + (span - R) * travel;
    fx.shape(clockWave, {
      name: 'rings', at: startAt, dur: interval, size: waveFit, pos: [0, LIFT, waveZ] as [number, number, number], facing: 'upright',
      color: 'accent', color2: 'core', color3: 'primary',
      glow: fx.look.solid > 0 ? 0.25 : 0.72, close,
      p: {
        radius: (u: number): number => (waveStart + (waveEnd - waveStart) * ease.outCubic(clamp01(u / active))) / waveFit,
        width: (waveK * 0.5) / waveFit,
        tail: tailUnits / waveFit,
        fade: (u: number): number => Math.pow(1 - clamp01(u / active), 1.5),
      },
    });
  }

  // 3. The dial, its bezel and the hands: the clock face the waves radiate from.
  fx.shape(clockFace, {
    name: 'dial', dur: interval, size: clockSize, pos: [0, LIFT, faceZ] as [number, number, number], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.06, close,
    p: { beat, weight: p.weight },
  });
  fx.shape(clockBezel, {
    name: 'bezel', dur: interval, size: clockSize, pos: [0, LIFT, bezelZ] as [number, number, number], facing: 'upright',
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0.12, close,
    p: { weight: p.weight, beat },
  });
  fx.shape(clockHands, {
    name: 'hands', dur: interval, size: clockSize, pos: [0, LIFT, handsZ] as [number, number, number], facing: 'upright',
    color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.06, close,
    p: { hour: hourAngle, minute: minuteAngle, length: p.handLength, weight: p.weight, beat },
  });

  // 4. A soft tick on each beat.
  for (let i = 0; i < nTicks; i++) {
    fx.sound('tick', { at: i * interval, pitch: i % 2 ? 1.12 : 0.94, volume: i === 0 ? 0.24 : 0.19 });
  }
}

export default defineEffect({
  id: 'light.radiating-clock-rings',
  title: 'Radiating clock rings',
  category: 'light',
  use: 'Centre on a wall clock or timer face to light the dial on every tick and send soft concentric rings out past the rim.',
  find: {
    en: ['clock face radiating soft rings', 'pulsing clock face with soft rings', 'clock dial glowing rings', 'ticking wall clock ripples', 'soft concentric rings from a clock face'],
    zh: ['钟面放射柔和光环', '时钟表盘散发柔和波纹', '滴答钟面柔和光波', '时钟柔和同心环', '发光的表盘扩散软波纹'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: 0.02,
  elemental: true,
  extent: 2.5,
  extentMax: 3.7,
  center: [0, LIFT],
  kind: 'rings',
  objects: ['bezel', 'dial', 'hands'],
  source: 'bow-stave-tillering/pegboard-clock-tick-pulse',
  params: {
    radius: { default: 1.15, min: 0.85, max: 1.45, about: 'Radius of the clock face and bezel in units.' },
    reach: { default: 1.05, min: 0.55, max: 1.65, about: 'Distance the soft rings travel beyond the rim in units.' },
    ticks: { default: 2, min: 1, max: 3, about: 'Pulses and ticks in each two-second loop.' },
    waves: { default: 2, min: 1, max: 3, about: 'Concentric rings launched on each tick.' },
    waveWidth: { default: 0.075, min: 0.045, max: 0.12, about: 'Thickness of each ring crest in units.' },
    softness: { default: 1, min: 0.6, max: 1.5, about: 'Width of the soft fade trailing each ring.' },
    brightness: { default: 0.85, min: 0.35, max: 1.3, about: 'Strength of the dial and halo brightening on each tick.' },
    handLength: { default: 0.86, min: 0.55, max: 1, about: 'Length of the hands relative to the face.' },
    weight: { default: 1, min: 0.7, max: 1.4, about: 'Thickness of the bezel, hour marks and hands.' },
  },
  variants: {
    midnight: {
      about: 'A slow deep-violet clock whose three faint rings drift far across the dark.',
      colors: ['#8f9cff', '#3a2f80', '#69f6ff', '#f2f6ff'],
      params: { ticks: 1, waves: 3, reach: 1.45, waveWidth: 0.09, softness: 1.25, brightness: 0.7, handLength: 0.8 },
    },
    alarm: {
      about: 'A bright amber alarm clock with quick, thick warning rings and heavy hands.',
      colors: ['#ffc24a', '#b93c1e', '#ff6a3d', '#fff3c4'],
      params: { ticks: 3, waves: 3, waveWidth: 0.105, brightness: 1.2, weight: 1.25, handLength: 0.92, reach: 0.95 },
    },
    pocket: {
      about: 'A compact teal pocket watch with one fine ring and slender hands for a small timer.',
      scale: 0.72,
      colors: ['#7fe8c8', '#1f5d6b', '#ffe08a', '#f6fffb'],
      params: { radius: 1.3, reach: 0.85, waves: 1, waveWidth: 0.055, softness: 0.8, weight: 0.82, handLength: 0.65, brightness: 0.75 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
