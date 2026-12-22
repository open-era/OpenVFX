import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { floorPool, socketRows } from '../../shapes/doorway-laser-rearm.ts';

type Params = 'beams' | 'stepTime' | 'ignite' | 'thickness' | 'doorSize' | 'frameWidth' | 'pulse' | 'motes' | 'sparks';

// Three seconds: 45 drawings at 15 fps (toon) and 36 at 12 fps (pixel), so the held state loops cleanly.
const DURATION = 3;
const RELEASE = 0.9;

// Doorway frame in base units, before doorSize scales the whole effect.
const OUTER_HALF = 1.0;
const FOOT_HALF = 1.14;
const FOOT_H = 0.16;
const DOOR_H = 2.55;
const DEPTH = 0.26;
const BEAM_LOW = 0.52;
// First bar fires this long after the play starts; the sockets settle this long after the last bar lands.
const START = 0.12;
const SETTLE = 0.15;

/** The doorway surround as one closed upright outline: stepped feet, two posts and the header, open in the middle. */
function frameOutline(pw: number): Vec2[] {
  const inner = OUTER_HALF - pw;
  const under = DOOR_H - pw * 1.15;
  return [
    [-FOOT_HALF, 0], [-FOOT_HALF, FOOT_H], [-OUTER_HALF, FOOT_H], [-OUTER_HALF, DOOR_H],
    [OUTER_HALF, DOOR_H], [OUTER_HALF, FOOT_H], [FOOT_HALF, FOOT_H], [FOOT_HALF, 0],
    [inner, 0], [inner, under], [-inner, under], [-inner, 0],
  ];
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { beams, stepTime, ignite, thickness, doorSize, frameWidth, pulse, motes, sparks } = fx.p as Record<Params, number>;
  const count = Math.max(2, Math.round(beams));
  // The seed reaches the drawing: each play sizes the doorway and its beat a little differently.
  const S = doorSize * (1 + 0.014 * fx.rand.range(-1, 1));
  const pw = frameWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // ---- Frame and opening geometry (base units, scaled by S).
  const lintel = pw * 1.15;
  const under = DOOR_H - lintel;
  const flatUnder = under * Math.sqrt(0.75);
  // The flat 2D view draws the upright solid 0.866 short: keep the whole row of sockets inside that silhouette too.
  const spanB = Math.max(0.5, Math.min(under - BEAM_LOW - 0.24, flatUnder - BEAM_LOW - 0.16));
  const spacingB = spanB / (count - 1);
  const socketOuterB = Math.min(spacingB * 0.46, (0.055 + pw * 0.26) * (flat ? 1.15 : 1));
  const lensB = socketOuterB / 1.42;
  const yHighB = BEAM_LOW + spanB;
  const midYB = (BEAM_LOW + yHighB) / 2;
  const openHalfB = OUTER_HALF - pw;
  const socketXB = openHalfB + 0.02;
  const quadB = OUTER_HALF + 0.12;
  const rowUV = spacingB / quadB;
  const lensUV = lensB / quadB;
  const fitUV = socketXB / quadB;
  const Q = quadB * S;

  const frontZ = (DEPTH / 2 + 0.004) * S;
  const lampZ = (DEPTH / 2 + 0.014) * S;
  const beamHalf = socketXB * S;

  // ---- Timing: the bars fire from the bottom up.
  const step = Math.max(0.06, stepTime * (1 + 0.03 * fx.rand.range(-1, 1)));
  const t0 = START;
  const ig = ignite;
  const lastAt = t0 + (count - 1) * step;
  const seqEnd = Math.min(DURATION - 0.1, lastAt + ig + SETTLE);
  const sweepK = ig / step;
  const seqSpan = Math.max(0.05, lastAt - t0 + ig);
  const armed = (u: number): number => clamp01((u * seqEnd - t0) / seqSpan);
  const yAt = (i: number): number => (BEAM_LOW + i * spacingB) * S;
  const atOf = (i: number): number => t0 + i * step;

  // ---- Look: soft themes glow, flat themes stay solid.
  const wave = (u: number): number => 0.5 - 0.5 * Math.cos(u * TAU);
  const pulseAmp = calm ? 0 : pulse;
  const glowK = soft ? 1 : 0;
  const markGlow = soft ? 0.9 : 0;
  const baseW = thickness * S * k;
  const coreW = Math.max(baseW * 0.36, flat ? 0.045 * S : 0);
  const beamPaint: Role[] = ['secondary', 'primary', 'core', 'primary', 'secondary'];
  const auraPaint: Role[] = ['secondary', 'accent', 'secondary'];
  const auraW = soft ? 3.0 : 1.75;

  // ---- 1. Floor spill: a pool of laser light on the floor in front of the threshold, growing as the bars arm.
  const poolX = 0;
  const poolY = -0.18 * S;
  const poolZ = 0.006 * S;
  // Flat styles draw the pool as a solid ellipse with an ink rim: keep it lighter than the soft glow.
  const poolK = flat ? 0.72 : 1;
  const poolW = (openHalfB + 0.42) * S * poolK;
  const poolH = 0.4 * S * poolK;
  fx.shape(floorPool, {
    name: 'spill', loop: false, dur: seqEnd, space: 'ground', pos: [poolX, poolY, poolZ],
    size: [
      (u) => poolW * (0.32 + 0.68 * armed(u)),
      (u) => poolH * (0.32 + 0.68 * armed(u)),
    ],
    color: 'primary', color2: 'accent', glow: 0.85, p: { power: 2.2, bloom: 1 },
    close: { size: keys([0, 1], [0.1, 1], [0.42, 0], [1, 0]) },
  });
  fx.shape(floorPool, {
    name: 'spill', at: seqEnd, space: 'ground', pos: [poolX, poolY, poolZ],
    size: [
      (u) => poolW * (1 + 0.05 * pulseAmp * wave(u)),
      (u) => poolH * (1 + 0.05 * pulseAmp * wave(u)),
    ],
    color: 'primary', color2: 'accent', glow: 0.85, p: { power: 2.2, bloom: 1 },
    close: { size: keys([0, 1], [0.1, 1], [0.46, 0], [1, 0]) },
  });

  // ---- 2. The doorway prop: one solid extruded frame standing on the floor.
  fx.mesh({
    name: 'frame',
    geometry: { kind: 'extrude', outline: frameOutline(pw), depth: DEPTH, bevel: 0.02 },
    size: S, pos: [0, 0, 0], variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.6, emissive: 0.1,
    close: { size: keys([0, 1], [0.22, 1], [0.82, 0], [1, 0]) },
    fallback: 'none',
  });

  // ---- 3. Laser bars: each fires across the opening from left post to right, then holds armed with a slow breath.
  for (let i = 0; i < count; i += 1) {
    const y = yAt(i);
    const atI = atOf(i);
    const path = (s: number): Vec3 => [-beamHalf + 2 * beamHalf * s, y, frontZ];
    const rel = 0.04 + 0.03 * (count - 1 - i);
    const cut = keys([0, 1], [rel, 1], [rel + 0.05, 0], [1, 0]);
    const introCut = keys([0, 1], [0.05, 1], [0.2, 0], [1, 0]);
    const introClose = { size: introCut, alpha: introCut };
    // Outer aura: a soft halo in soft themes, a solid accent edge band in flat ones.
    fx.ribbon({
      name: 'beams', loop: false, at: atI, dur: ig, path, head: (u) => ease.outCubic(u), tail: 0,
      width: (u) => auraW * baseW * (0.6 + 0.4 * ease.outCubic(u)), taper: () => 1,
      color: soft ? auraPaint : 'accent', alpha: soft ? 0.3 : 1, glow: soft ? 1 : 0, segments: 2, close: introClose,
    });
    fx.ribbon({
      name: 'beams', at: atI + ig, path, head: 1, tail: 0,
      width: (u) => auraW * baseW * (1 + 0.18 * pulseAmp * wave(u)), taper: () => 1,
      color: soft ? auraPaint : 'accent', alpha: soft ? 0.3 : 1, glow: soft ? 1 : 0, segments: 2, close: { size: cut, alpha: cut },
    });
    fx.ribbon({
      name: 'beams', loop: false, at: atI, dur: ig, path, head: (u) => ease.outCubic(u), tail: 0,
      width: (u) => baseW * (0.55 + 0.45 * ease.outCubic(u)), taper: () => 1,
      color: beamPaint, alpha: 1, glow: glowK, segments: 2, close: introClose,
    });
    fx.ribbon({
      name: 'beams', at: atI + ig, path, head: 1, tail: 0,
      width: (u) => baseW * (1 + 0.22 * pulseAmp * wave(u)), taper: () => 1,
      color: beamPaint, alpha: 1, glow: glowK, segments: 2, close: { size: cut, alpha: cut },
    });
    // Hot inner filament on dark and mid backdrops.
    if (fx.look.backdrop !== 'light') {
      fx.ribbon({
        name: 'beams', loop: false, at: atI, dur: ig, path, head: (u) => ease.outCubic(u), tail: 0,
        width: (u) => coreW * (0.55 + 0.45 * ease.outCubic(u)), taper: () => 1,
        color: 'core', alpha: 0.95, glow: soft ? 1 : 0.1, segments: 2, close: introClose,
      });
      fx.ribbon({
        name: 'beams', at: atI + ig, path, head: 1, tail: 0,
        width: (u) => coreW * (1 + 0.22 * pulseAmp * wave(u)), taper: () => 1,
        color: 'core', alpha: 0.95, glow: soft ? 1 : 0.1, segments: 2, close: { size: cut, alpha: cut },
      });
    }
  }

  // ---- 4. Emitter sockets on both posts: a single vertical card for all rows, lighting row by row.
  const socketBase = { count, fit: fitUV, row: rowUV, lens: lensUV, sweep: sweepK };
  const socketPos: Vec3 = [0, midYB * S, lampZ];
  fx.shape(socketRows, {
    name: 'emitters', loop: false, dur: seqEnd, pos: socketPos, facing: 'upright', size: Q,
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.75 : 0,
    p: { ...socketBase, progress: (u) => (u * seqEnd - t0) / step, pulse: 0, glow: 1 },
    close: { size: keys([0, 1], [0.12, 1], [0.34, 0], [1, 0]) },
  });
  fx.shape(socketRows, {
    name: 'emitters', at: seqEnd, pos: socketPos, facing: 'upright', size: Q,
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.75 : 0,
    p: { ...socketBase, progress: 99, pulse: (u) => pulseAmp * wave(u), glow: 1 },
    close: { size: keys([0, 1], [0.28, 1], [0.5, 0], [1, 0]) },
  });

  // ---- 5. Dust motes drifting through the doorway volume, catching the laser light.
  const moteRate = motes * fx.intensity;
  if (moteRate > 0) {
    const boxH = spanB + 0.55;
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: moteRate, life: [1.0, 1.5],
      from: { shape: 'box', at: [0, midYB * S], w: 2 * openHalfB * S, h: boxH * S },
      flight: { from3d: { shape: 'sphere', at: [0, midYB * S, 0.08 * S], r: 0.72 * S }, tilt: 0.35, dragZ: 0.6, flowZ: 0.015 },
      dir: Math.PI / 2, spread: 2.4, speed: [0.02, 0.09 * S], drag: 0.7,
      gravity: -0.025,
      wobble: calm ? undefined : { amp: 0.05, freq: 0.9 },
      size: flat ? [0.036 * S, 0.066 * S] : [0.03 * S, 0.062 * S],
      sizeOver: keys([0, 0.2], [0.22, 1], [0.76, 0.85], [1, 0]),
      ...(flat ? {} : { alphaOver: fade(0.12, 0.34) }),
      color: ['accent', 'core', 'primary'], glow: soft ? 0.85 : 0,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // ---- 6. Ignition sparks: each socket throws a burst when its bar leaves and when it lands.
  const sparkCount = Math.max(0, Math.round(sparks));
  if (sparkCount > 0) {
    for (let i = 0; i < count; i += 1) {
      const y = yAt(i);
      const atI = atOf(i);
      for (const side of [-1, 1] as const) {
        const right = side === 1;
        const xS = side * socketXB * S;
        const burst = Math.max(1, Math.round((right ? sparkCount : sparkCount * 0.5) * fx.intensity * (calm ? 0.4 : 1)));
        fx.sprites({
          name: 'sparks', loop: false, at: right ? atI + ig : atI, dur: Math.max(0.04, ig * 0.22),
          sprite: 'spark', count: burst, emit: 0.03, life: calm ? [0.16, 0.28] : [0.18, 0.4],
          from: { shape: 'point', at: [xS, y] },
          flight: { from3d: { shape: 'sphere', at: [xS, y, frontZ], r: 0.04 * S }, tilt: 0.55, dragZ: 2.4 },
          dir: right ? Math.PI : 0, spread: 1.5,
          speed: [0.45 * S, (calm ? 1.2 : 2.1) * S], drag: 2.6, gravity: calm ? 1.2 : 2.4,
          size: [0.03 * S, 0.06 * S], aspect: pix ? 1 : [1.6, 2.8],
          sizeOver: keys([0, 0.3], [0.55, 1], [1, 0]),
          color: ['core', 'accent', 'primary'], glow: markGlow,
          close: { size: keys([0, 1], [0.3, 0]) },
        });
      }
    }
  }

  // ---- 7. Dynamic light from the doorway: ramps up with the bars, breathes while armed, dies as they cut out.
  const lampPos: Vec3 = [0, (midYB + 0.1) * S, lampZ + 0.15 * S];
  const lampRadius = (openHalfB + 1.3) * S;
  fx.light({
    name: 'spill', loop: false, dur: seqEnd, color: 'primary', pos: lampPos,
    intensity: (u) => 0.15 + 0.85 * armed(u), radius: lampRadius,
    close: { alpha: keys([0, 1], [0.12, 1], [0.42, 0], [1, 0]) },
  });
  fx.light({
    name: 'spill', at: seqEnd, color: 'primary', pos: lampPos,
    intensity: (u) => 0.9 + 0.22 * pulseAmp * wave(u), radius: lampRadius,
    close: { alpha: keys([0, 1], [0.1, 1], [0.46, 0], [1, 0]) },
  });

  // ---- 8. Sounds and a small settle at the last bar.
  for (let i = 0; i < count; i += 1) {
    const atI = atOf(i);
    fx.sound('zap', { at: atI, volume: 0.32, pitch: 0.92 + 0.08 * i });
    fx.sound('click', { at: atI + ig, volume: 0.2, pitch: 1.05 + 0.07 * i });
  }
  fx.sound('hum', { loop: true, at: seqEnd, volume: 0.22, pitch: 1.1 });
  fx.sound('hiss', { when: 'stop', at: RELEASE * 0.08, volume: 0.3, pitch: 1.0 });
  fx.sound('pop', { when: 'stop', at: RELEASE * 0.3, volume: 0.3, pitch: 0.9 });
  if (!calm) fx.feel({ at: lastAt + ig, shake: 0.035 });
}

export default defineEffect({
  id: 'tech.doorway-laser-rearm',
  title: 'Doorway lasers rearm',
  category: 'tech',
  use: 'Place at a doorway when its security lasers power back up one bar at a time from the threshold upward and stay armed until the game stops the effect.',
  find: {
    en: ['doorway lasers reactivate in sequence', 'laser barrier powering up', 'security door lasers rearm', 'laser gate ignition sequence', 'laser bars switching on one by one'],
    zh: ['门洞激光依次重启', '安全门激光逐个亮起', '激光门启动', '激光屏障依次激活', '门框激光重新通电'],
  },
  events: ['portal.open', 'teleport.gate'],
  timing: 'sustained',
  duration: DURATION,
  release: RELEASE,
  attack: 0,
  center: [0, 1.05],
  extent: 1.7,
  extentMax: 2.45,
  kind: 'lamprow',
  objects: ['frame'],
  params: {
    beams: { default: 5, min: 2, max: 7, about: 'Number of laser bars across the doorway; rounded to a whole number.' },
    stepTime: { default: 0.2, min: 0.1, max: 0.36, about: 'Seconds between one bar igniting and the next.' },
    ignite: { default: 0.24, min: 0.12, max: 0.45, about: 'Seconds each laser bar takes to shoot across the opening.' },
    thickness: { default: 0.075, min: 0.045, max: 0.14, about: 'Thickness of each laser bar in units.' },
    doorSize: { default: 1, min: 0.75, max: 1.3, about: 'Size of the whole doorway in the scene.' },
    frameWidth: { default: 0.18, min: 0.11, max: 0.24, about: 'Width of the doorway posts and header.' },
    pulse: { default: 0.35, min: 0, max: 0.7, about: 'Strength of the slow armed glow breathing; 0 holds the bars steady.' },
    motes: { default: 36, min: 0, max: 84, about: 'Dust motes per second drifting inside the doorway; 0 for none.' },
    sparks: { default: 8, min: 0, max: 18, about: 'Sparks each emitter throws as a bar ignites; 0 for none.' },
  },
  variants: {
    lockdown: {
      about: 'A slow amber lockdown: four thick bars fire heavily with strong breathing and a shower of sparks.',
      colors: ['#ffab1f', '#8a3c00', '#fff0a8'],
      params: { beams: 4, stepTime: 0.3, ignite: 0.36, thickness: 0.115, pulse: 0.6, sparks: 15, motes: 48 },
    },
    rapid: {
      about: 'Seven thin bars snap on in quick succession with short sharp sweeps and only a few sparks.',
      colors: ['#2ee6ff', '#0a5c8f', '#e0ffff'],
      params: { beams: 7, stepTime: 0.1, ignite: 0.13, thickness: 0.052, pulse: 0.15, motes: 24, sparks: 4 },
    },
    bare: {
      about: 'Lasers only: the doorway frame is hidden so the bars rearm over your own doorway, in green.',
      colors: ['#2ed47a', '#0a5a32', '#d8ffe8'],
      parts: { frame: { off: true } },
      params: { beams: 5, thickness: 0.085, stepTime: 0.17 },
    },
    compact: {
      about: 'A small quiet doorway with three short bars and sparse dust, for tight spaces.',
      scale: 0.82,
      params: { beams: 3, doorSize: 0.8, thickness: 0.062, stepTime: 0.16, ignite: 0.2, motes: 16, sparks: 5, pulse: 0.25 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
