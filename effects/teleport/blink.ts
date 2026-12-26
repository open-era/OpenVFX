import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'motes' | 'lines' | 'distance' | 'ringSize' | 'lineWidth' | 'lineSpread' | 'streakTime' | 'scatter';

const DURATION = 0.52;

/** Shared builder for full and reduced-motion versions. `calm` keeps streaks tighter, slows scatter and removes shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.ringSize;
  const streakTime = fx.p.streakTime;
  const scatter = fx.p.scatter;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  /** Live target point (or [distance, 0] when no target was passed). */
  const endPos = (): Vec2 => (fx.target ? [fx.target[0], fx.target[1]] : [fx.p.distance, 0]);
  const [tx0, ty0] = endPos();

  // ---- 1. Departure at start point (0, 0): snappy contracting 3D ring hoop + brief flash + organic 3D cloud of drifting motes.
  const departRingDur = 0.13;
  const hoopTilt = 0.82;
  const hoopZ = Math.sqrt(1 - hoopTilt * hoopTilt);
  const departRad = ramp(0.84 * R, 0.08 * R, ease.inCubic);
  const departW = flat
    ? keys([0, 0.18 * R], [0.22, 0.22 * R], [0.74, 0.12 * R], [0.9, 0], [1, 0])
    : ramp(0.16 * R, 0.045 * R);
  const departAlpha = flat ? keys([0, 1], [0.88, 1], [0.92, 0]) : keys([0, 0.55], [0.22, 1], [0.72, 0.8], [1, 0]);
  const departLoop = (s: number, u: number): Vec3 => {
    const a = TAU * s;
    const r = departRad(u);
    const across = r * Math.cos(a);
    return [across * hoopTilt, r * Math.sin(a), -across * hoopZ];
  };
  // Brief inner compression pop right at departure, paired with the contracting 3D hoop.
  if (flat) {
    fx.shape(solidRing, {
      name: 'departRing', facing: 'upright', dur: 0.055, size: R * 0.48, color: 'secondary', color2: 'primary', glow: 0,
      p: { radius: ramp(0.76, 0.14, ease.inCubic), width: keys([0, 0.2], [0.65, 0.12], [0.85, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'departRing', facing: 'upright', dur: 0.055, size: R * 0.52, color: 'primary', color2: 'secondary', glow: 0.85,
      alpha: ramp(0.42, 0, ease.out),
      p: { radius: ramp(0.76, 0.14, ease.inCubic), width: ramp(0.14, 0.03) },
    });
  }
  if (soft) {
    fx.shape(glow, {
      name: 'departRing', dur: 0.1, size: R * 0.9, color: 'secondary', color2: 'primary', glow: 1,
      alpha: keys([0, 0.85], [0.3, 0.55], [1, 0]), p: { power: 1.5 },
    });
    fx.ribbon({
      name: 'departRing', dur: departRingDur, segments: 32, path: departLoop,
      width: (u) => departW(u) * 2.2, taper: () => 1,
      color: ['secondary', 'primary', 'secondary'], alpha: (u) => 0.45 * departAlpha(u), glow: 0.95,
    });
  }
  fx.ribbon({
    name: 'departRing', dur: departRingDur, segments: 32, path: departLoop,
    width: departW, taper: () => 1,
    color: ['secondary', 'primary', 'secondary'], alpha: departAlpha, glow: soft ? 0.95 : 0,
  });

  // Organic burst of small motes left behind at the start point, drifting in 3D and fading cleanly by 0.5 s.
  fx.sprites({
    name: 'departMotes', at: 0, sprite: 'mote', count: Math.round(fx.p.motes * k), emit: 0.03,
    life: [0.22, 0.45], from: { shape: 'disc', r: 0.52 * R },
    speed: calm ? [0.25 * scatter, 0.85 * scatter] : [0.35 * scatter, 1.55 * scatter],
    drag: 3.8, gravity: 1.15, wobble: calm ? undefined : { amp: 0.1, freq: 2.8 },
    size: [0.055 * Math.sqrt(R), 0.11 * Math.sqrt(R)],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.7, 0.8], [1, 0]), alphaOver: fade(0.06, 0.42),
    depthOffset: (p) => (p.r[3]! - 0.5) * (0.9 * R + 0.55 * scatter * p.u),
    color: ['primary', 'secondary', 'secondary'], glow: soft ? 0.95 : 0.25,
  });

  // ---- 2. Thin lines of light streaking from start (0, 0) to target in `streakTime` and narrowing to points there.
  const lineCount = Math.max(1, Math.round(fx.p.lines));
  const ribbonDur = Math.min(0.28, Math.max(0.14, streakTime * 2));
  const hitU = clamp01(streakTime / ribbonDur);
  const spread = fx.p.lineSpread * (calm ? 0.55 : 1);
  // Crisp thin streaks that stay luminous at 96 px and unbroken on pixel themes.
  const baseW = (soft ? 0.125 : 0.105) * fx.p.lineWidth * chunk;

  for (let i = 0; i < lineCount; i += 1) {
    const slot = lineCount === 1 ? 0 : (i / (lineCount - 1)) * 2 - 1;
    const jit = fx.rand.range(-0.14, 0.14);
    const lat = (slot + jit) * spread;
    const bow = fx.rand.range(-0.22, 0.22) * (calm ? 0.3 : 1);
    const delay = i === Math.floor(lineCount / 2) ? 0 : fx.rand.range(0, 0.014);
    const dur = Math.max(0.12, ribbonDur - delay);
    const arriveU = clamp01((streakTime - delay) / dur);

    const zLat = Math.cos(slot * Math.PI * 0.5) * spread * 0.72 * (i % 2 === 0 ? 1 : -1);
    fx.ribbon({
      name: 'streaks', at: delay, dur, segments: 18,
      path: (s): Vec3 => {
        const [tx, ty] = endPos();
        const len = Math.max(0.2, Math.hypot(tx, ty));
        const px = -ty / len;
        const py = tx / len;
        // Leave spaced laterally across the 3D departure cylinder and converge to a sharp point at the target (s = 1).
        const off = lat * (1 - ease.in(s)) + bow * spread * Math.sin(s * Math.PI) * (1 - s);
        const z = zLat * (1 - ease.in(s)) + bow * 0.55 * spread * Math.sin(s * Math.PI) * (1 - s);
        return [tx * s + px * off, ty * s + py * off, z];
      },
      head: (u) => ease.outCubic(clamp01(u / Math.max(0.15, arriveU))),
      tail: (u) => ease.in(clamp01((u - hitU * 0.34) / Math.max(0.15, 1 - hitU * 0.34))),
      width: (u) => baseW * (1 - 0.15 * Math.abs(slot)) * keys([0, 0.72], [0.22, 1], [0.8, 0.75], [1, 0])(u),
      // Narrows cleanly to a point at the target end (s -> 1) and tapers neatly at the tail (s -> 0).
      taper: (s) => Math.sin(s * Math.PI) ** 0.38 * (1 - 0.56 * s * s),
      color: ['secondary', 'primary', 'core'], alpha: 1, glow: soft ? 1 : 0.2,
    });
  }

  // ---- 3. Arrival at target [tx, ty]: snappy 3D ring hoop pop + 3D scattered motes & directional sparks.
  const arriveRingDur = Math.max(0.14, Math.min(0.19, 0.48 - streakTime));
  const arriveRad = ramp(0.12 * R, 0.86 * R, ease.outExpo);
  const arriveW = flat
    ? keys([0, 0.24 * R], [0.35, 0.18 * R], [0.74, 0.09 * R], [0.84, 0], [1, 0])
    : ramp(0.19 * R, 0.048 * R, ease.out);
  const arriveAlpha = flat ? keys([0, 1], [0.82, 1], [0.86, 0]) : keys([0, 1], [0.35, 0.85], [1, 0]);
  const arriveLoop = (s: number, u: number): Vec3 => {
    const [tx, ty] = endPos();
    const a = TAU * s;
    const r = arriveRad(u);
    const across = r * Math.cos(a);
    return [tx + across * hoopTilt, ty + r * Math.sin(a), -across * hoopZ];
  };
  if (soft) {
    fx.shape(glow, {
      name: 'arriveRing', at: streakTime, dur: Math.min(0.12, arriveRingDur * 0.68), pos: () => endPos(), size: R * 1.05,
      color: 'primary', color2: 'core', glow: 1, alpha: keys([0, 0.95], [0.28, 0.68], [1, 0]), p: { power: 1.4 },
    });
    fx.ribbon({
      name: 'arriveRing', at: streakTime, dur: arriveRingDur, segments: 32, path: arriveLoop,
      width: (u) => arriveW(u) * 2.2, taper: () => 1,
      color: ['primary', 'core', 'primary'], alpha: (u) => 0.45 * arriveAlpha(u), glow: 1,
    });
  }
  fx.ribbon({
    name: 'arriveRing', at: streakTime, dur: arriveRingDur, segments: 32, path: arriveLoop,
    width: arriveW, taper: () => 1,
    color: ['primary', 'core', 'primary'], alpha: arriveAlpha, glow: soft ? 1 : 0,
  });

  // Scattered arrival motes bursting outward in 3D space from a compact disc with varied speeds.
  const arriveLifeMax = Math.max(0.18, Math.min(0.34, 0.47 - streakTime));
  const arriveLifeMin = Math.max(0.12, arriveLifeMax * 0.58);
  fx.sprites({
    name: 'arriveMotes', at: streakTime, sprite: 'mote', count: Math.round(fx.p.motes * k), emit: 0.02,
    life: [arriveLifeMin, arriveLifeMax], from: { shape: 'disc', r: 0.24 * R, at: [tx0, ty0] },
    speed: calm ? [0.8 * scatter, 2.4 * scatter] : [1.3 * scatter, 5.4 * scatter],
    drag: 4.8, gravity: 1.8,
    size: [0.055 * Math.sqrt(R), 0.11 * Math.sqrt(R)],
    sizeOver: keys([0, 0.45], [0.16, 1], [0.7, 0.8], [1, 0]), alphaOver: fade(0.04, 0.4),
    depthOffset: (p) => (p.r[3]! - 0.5) * (0.45 * R + 1.25 * scatter * p.u),
    color: ['core', 'secondary', 'secondary'], glow: soft ? 0.95 : 0.25,
  });
  fx.sprites({
    name: 'arriveMotes', at: streakTime, sprite: 'spark', count: Math.max(4, Math.round(fx.p.motes * 0.55 * k)), emit: 0.015,
    life: [arriveLifeMin * 0.72, arriveLifeMax * 0.78], from: { shape: 'disc', r: 0.16 * R, at: [tx0, ty0] },
    speed: calm ? [1.4 * scatter, 3.2 * scatter] : [2.8 * scatter, 6.4 * scatter],
    drag: 5.6, gravity: 1.4,
    size: [0.045 * Math.sqrt(R), 0.078 * Math.sqrt(R)], aspect: [2.2, 3.8],
    sizeOver: fall(0.3), alphaOver: fade(0.04, 0.35),
    depthOffset: (p) => (p.r[3]! - 0.5) * (0.35 * R + 1.45 * scatter * p.u),
    color: ['core', 'primary'], glow: soft ? 1 : 0.25,
  });

  // ---- 4. Point lights at both ends, snappy teleport sounds & crisp arrival feel.
  fx.light({ name: 'light', dur: 0.16, pos: [0, 0], color: 'primary', intensity: ramp(1.4, 0, ease.out), radius: 2.5 * R + 0.8 });
  fx.light({ name: 'light', at: streakTime, dur: arriveRingDur, pos: [tx0, ty0], color: 'primary', intensity: ramp(1.8, 0, ease.out), radius: 3 * R + 0.8 });

  fx.sound('whoosh', { pitch: 1.65, volume: 0.62 });
  fx.sound('zap', { at: 0.01, pitch: 1.45, volume: 0.44 });
  fx.sound('pop', { at: streakTime, pitch: 1.35, volume: 0.75 });

  if (!calm) {
    fx.feel({ at: streakTime, shake: 0.06, zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'teleport.blink',
  title: 'Blink',
  category: 'teleport',
  kind: 'rings',
  objects: [],
  use: 'A character blinks instantly from one spot to another: play it at the start point with target set to the destination.',
  find: {
    en: ['blink', 'short teleport', 'flash step', 'instant dash', 'warp hop', 'phase step', 'teleport streak', 'shadow step'],
    zh: ['闪现', '瞬移', '短距传送', '闪烁', '瞬步', '相位移动'],
  },
  events: ['teleport.out', 'teleport.in', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  // Start is at (0, 0) and default target is at (3.2, 0), so framing sits midway between the two ends.
  center: [1.6, 0],
  // At distance 5.5, ringSize 1.7 and scatter 1.8, the arrival ring and motes reach about 6.1 units from center.
  extentMax: 6.2,
  elemental: true,
  params: {
    motes: { default: 16, min: 4, max: 36, about: 'Small motes bursting at departure and scattering outward at the target.' },
    lines: { default: 3, min: 1, max: 7, about: 'Thin lines of light streaking from start to target; rounded to a whole number.' },
    distance: { default: 3.2, min: 1.4, max: 5.5, about: 'Default hop distance along +x in units when the game passes no target.' },
    ringSize: { default: 0.95, min: 0.45, max: 1.7, about: 'Radius of the contracting departure ring and popping arrival ring, in units.' },
    lineWidth: { default: 1, min: 0.4, max: 2.4, about: 'Width of the light streaks linking start and target; 0.4 is hairline, 2.4 bold bands.' },
    lineSpread: { default: 0.42, min: 0.1, max: 0.95, about: 'Sideways spacing of the streaks leaving the start point before converging to a point at the target, in units.' },
    streakTime: { default: 0.08, min: 0.04, max: 0.18, about: 'Seconds the streaks take to reach the target and trigger the arrival pop.' },
    scatter: { default: 1, min: 0.4, max: 1.8, about: 'How briskly and wide the arrival motes and sparks scatter outward at the target.' },
  },
  variants: {
    shadowStep: {
      about: 'A stealthy shadow blink: five tight deep-violet streaks and lingering dark-indigo motes with a subtle arrival.',
      colors: ['#7a3dff', '#1e0b45', '#d4b8ff'],
      params: { lines: 5, lineSpread: 0.28, lineWidth: 0.8, motes: 24, scatter: 0.75 },
      pitch: 0.8,
    },
    lightningJump: {
      about: 'A crackling electric zip: five bright yellow-white streaks crossing fast with wide diamond scatter.',
      colors: ['#ffe84a', '#5b6eff', '#ffffff'],
      shapes: { mote: 'diamond' },
      params: { lines: 5, streakTime: 0.05, lineSpread: 0.72, lineWidth: 1.3, scatter: 1.5, motes: 26 },
      jitter: 0.5,
      pitch: 1.3,
    },
    arcaneHop: {
      about: 'A grand mage blink: wide cyan-gold rings, a single bold ribbon beam and a starry burst of motes.',
      colors: ['#45e8ff', '#2552ff', '#fff3a8'],
      shapes: { mote: 'star' },
      params: { lines: 1, lineWidth: 2.1, ringSize: 1.45, motes: 30, streakTime: 0.12 },
      pitch: 1.15,
    },
    flameFlash: {
      about: 'A fiery ember blink: warm orange-gold streaks leaving rising glowing embers at both ends.',
      colors: ['#ff7a1f', '#b51c00', '#fff0a6'],
      params: { lines: 4, lineSpread: 0.55, lineWidth: 1.4, motes: 28, scatter: 1.3 },
      lift: 1.4,
      pitch: 0.9,
    },
    microHop: {
      about: 'A crisp nimble sidestep: short reach, compact emerald rings, two snappy streaks and light motes for rapid dodging.',
      colors: ['#0ea86d', '#0d5e70', '#4ae0b0'],
      blend: 'normal',
      params: { distance: 1.8, ringSize: 0.78, lines: 2, lineWidth: 1.2, lineSpread: 0.26, motes: 20, streakTime: 0.06, scatter: 0.75 },
      volume: 0.65,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
