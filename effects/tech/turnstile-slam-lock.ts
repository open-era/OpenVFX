import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { beaconLens, turnstilePost, turnstileRotor } from '../../shapes/turnstile-slam.ts';

type Param =
  | 'arms'
  | 'armLength'
  | 'armWidth'
  | 'columnHeight'
  | 'snapArc'
  | 'snapTime'
  | 'recoil'
  | 'flashes'
  | 'warningReach'
  | 'lampSize'
  | 'sparks';

/** Total play length in seconds (once): 2 s is whole drawings at both stepped themes (30 at 15 fps, 24 at 12 fps). */
const DURATION = 2;
/** Quiet lead-in: the rotor idles slightly open, drifting toward the lock before it snaps. */
const LEAD = 0.3;
/** Seconds one red warning pulse lasts: a short rise, a held peak, then a decay to zero. */
const PULSE = 0.41;
const RISE = 0.05;
const HOLD = 0.08;
/** Latest moment the last warning pulse starts, so every layer has faded before the final stepped drawing. */
const LAST_FLASH = 1.42;
/** The prop folds away over these seconds so the play ends empty, like a snap back into the hub. */
const EXIT_START = 1.68;
const EXIT_END = 1.9;
/** The warning pool and glare dim out over these seconds before the last stepped drawing. */
const FADE_START = 1.8;
const FADE_END = 1.9;

/** Append a box with local axes U, V, W (orthonormal, right-handed) to a custom mesh. */
function addBox(pos: number[], idx: number[], c: Vec3, U: Vec3, V: Vec3, W: Vec3, hu: number, hv: number, hw: number): void {
  const base = pos.length / 3;
  for (let i = 0; i < 8; i += 1) {
    const su = i & 1 ? 1 : -1;
    const sv = i & 2 ? 1 : -1;
    const sw = i & 4 ? 1 : -1;
    pos.push(
      c[0] + U[0] * hu * su + V[0] * hv * sv + W[0] * hw * sw,
      c[1] + U[1] * hu * su + V[1] * hv * sv + W[1] * hw * sw,
      c[2] + U[2] * hu * su + V[2] * hv * sv + W[2] * hw * sw,
    );
  }
  const v = (su: number, sv: number, sw: number): number => (su > 0 ? 1 : 0) | (sv > 0 ? 2 : 0) | (sw > 0 ? 4 : 0);
  const quad = (a: number, b: number, cc: number, d: number): void => {
    idx.push(base + a, base + b, base + cc, base + a, base + cc, base + d);
  };
  quad(v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), v(1, -1, 1));
  quad(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1));
  quad(v(-1, 1, -1), v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1));
  quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1));
  quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1));
  quad(v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), v(1, -1, -1));
}

/**
 * Shared builder for the normal and reduced-motion versions. The calm version snaps the bars open-to-lock slowly
 * without recoil, gives one smooth red swell instead of flashes, and draws fewer, softer sparks with no shake.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;

  const armCount = Math.max(3, Math.round(p.arms));
  const armLen = p.armLength * k;
  const armW = p.armWidth * k;
  const H = p.columnHeight * k;
  const snapArc = p.snapArc;
  const snapTime = calm ? Math.min(0.5, p.snapTime * 2) : p.snapTime;
  const recoil = calm ? 0 : p.recoil;
  const flashCount = calm ? 1 : Math.max(1, Math.round(p.flashes));
  const reach = p.warningReach * k;
  const lampR = p.lampSize * k;

  // ---- Pedestal dimensions (world units, bottom at z = 0), shared by the solid lathe and its flat drawing.
  const baseR = 0.36 * k;
  const baseH = 0.062 * k;
  const colR = 0.14 * k;
  const hubR = 0.2 * k;
  const hubHalf = 0.075 * k;
  const hubZ0 = H - hubHalf;
  const hubZ1 = H + hubHalf;
  const capR = 0.17 * k;
  const capZ0 = hubZ1 + 0.075 * k;
  const capZ1 = capZ0 + 0.072 * k;
  const cupR = 0.13 * k;
  const postTop = capZ1 + 0.03 * k;
  const lensH = 0.106 * k;
  const beaconY = postTop + 0.05 * k;

  // ---- Timing: snap into lock, then a fixed rhythm of warning pulses.
  const tLock = LEAD + snapTime;
  const flashGap = flashCount <= 1 ? 0 : Math.min(0.48, Math.max(0.18, (LAST_FLASH - tLock) / (flashCount - 1)));
  const flashTimes: number[] = [];
  for (let i = 0; i < flashCount; i += 1) flashTimes.push(tLock + i * flashGap);

  // ---- Rotor angle: idles a little open, snaps into the locked pose, and rebounds off the stop.
  const drift = fx.rand.range(-0.1, 0.1);
  const poseOpen = -snapArc + drift;
  const poseStart = poseOpen * 0.82;
  const spinAt = (t: number): number => {
    if (t < LEAD) return poseOpen + (poseStart - poseOpen) * ease.inOut(t / LEAD);
    if (t < tLock) {
      const u = (t - LEAD) / snapTime;
      return poseStart * (1 - (calm ? ease.inOut(u) : ease.inCubic(u)));
    }
    if (calm) return 0;
    const dt = t - tLock;
    return recoil * 0.28 * Math.exp(-dt * 8.2) * Math.sin(dt * 23);
  };

  // ---- Red warning envelope: a pulse per flash (a slow single swell in reduced motion).
  const pulseAt = (u: number): number => {
    const t = u * DURATION;
    if (calm) {
      const up = ease.smooth(clamp01((t - tLock + 0.12) / 0.36));
      const down = ease.smooth(clamp01((FADE_START - t) / 0.6));
      return 0.5 * Math.min(up, down);
    }
    let v = 0;
    for (let i = 0; i < flashTimes.length; i += 1) {
      const dt = t - (flashTimes[i] ?? 0);
      if (dt >= 0 && dt <= PULSE) {
        const w = dt < RISE ? ease.outCubic(dt / RISE)
          : dt < RISE + HOLD ? 1
            : 1 - ease.out((dt - RISE - HOLD) / (PULSE - RISE - HOLD));
        v = Math.max(v, w);
      }
    }
    return v;
  };
  /** 1 until the prop folds away, then 0 before the play's last stepped drawing. */
  const foldAt = (u: number): number => 1 - ease.inCubic(clamp01((u * DURATION - EXIT_START) / (EXIT_END - EXIT_START)));
  /** 1 while the warning light is on, then 0 before the play ends. */
  const endFade = (u: number): number => 1 - ease.smooth(clamp01((u * DURATION - FADE_START) / (FADE_END - FADE_START)));

  // ---- Colours: unrecoloured, the whole warning light is the danger-red `bad` role, so it reads pure red in every
  // theme; a recolour reaches primary/secondary/accent/core on every part.
  const seen = (part: string): boolean => fx.recoloured(part);
  const warnOf = (part: string, role: Role): Role => (seen(part) ? role : 'bad');

  const flashCol = warnOf('flash', 'primary');
  const flashCore = seen('flash') ? 'core' : 'bad';
  const burstCore = seen('flash') ? 'core' : 'gold';
  const poolCol = warnOf('ring', 'secondary');
  const poolCore = seen('ring') ? 'accent' : 'bad';
  const lampCol = warnOf('beacon', 'primary');
  const lampShade = warnOf('beacon', 'secondary');
  const lampHot = seen('beacon') ? 'core' : 'gold';
  const sparkPaint: readonly Role[] = seen('sparks') ? ['core', 'secondary', 'accent'] : ['core', 'bad', 'bad'];

  // ---- 1. Red warning pool on the floor around the pedestal, pulsing with the flashes (under the prop).
  if (flat) {
    fx.shape(disc, {
      name: 'ring', space: 'ground', dur: DURATION, pos: [0, 0, 0.01],
      size: (u: number) => reach * (0.55 + 0.2 * pulseAt(u)) * endFade(u),
      color: poolCol, color2: poolCore, alpha: 1, glow: 0,
      p: { radius: 0.9, hole: -0.1, bloom: 0.35 },
    });
  } else {
    fx.shape(glow, {
      name: 'ring', space: 'ground', dur: DURATION, pos: [0, 0, 0.01],
      size: (u: number) => reach * (0.82 + 0.26 * pulseAt(u)),
      color: poolCol, color2: poolCore,
      alpha: (u: number) => clamp01(0.18 + 0.62 * pulseAt(u)) * endFade(u),
      glow: 0.42,
      p: { radius: 1, power: 2.3 },
    });
  }

  // ---- 2. Expanding warning rings on the floor, one per pulse (under the prop).
  for (let i = 0; i < flashTimes.length; i += 1) {
    const at = flashTimes[i] ?? tLock;
    const ringDur = Math.min(0.38, DURATION - at);
    const lean = 1 - 0.14 * i;
    if (flat) {
      fx.shape(solidRing, {
        name: 'ring', space: 'ground', at, dur: ringDur, pos: [0, 0, 0.016],
        size: reach * 1.06,
        color: poolCol, color2: poolCore, alpha: 1, glow: 0,
        p: {
          radius: ramp(0.18, 0.86, ease.outCubic),
          width: keys([0, 0], [0.06, 0.16 * lean], [0.5, 0.09 * lean], [0.72, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'ring', space: 'ground', at, dur: ringDur, pos: [0, 0, 0.016],
        size: reach * 1.08,
        color: poolCol, color2: poolCore,
        alpha: keys([0, 0], [0.08, 0.94], [0.5, 0.68], [0.9, 0], [1, 0]),
        glow: 0.45,
        p: {
          radius: ramp(0.16, 0.86, ease.outCubic),
          width: keys([0, 0.05], [0.12, 0.09 * lean], [0.7, 0.035], [0.95, 0.01]),
          bloom: 0.85,
        },
      });
    }
  }

  // ---- 3. Contact shadow on the floor beneath the pedestal.
  fx.shape(disc, {
    name: 'post', space: 'ground', dur: DURATION, pos: [0, 0, 0.012],
    size: (u: number) => 0.6 * k * foldAt(u),
    color: 'dark', color2: 'dark', alpha: flat ? 1 : 0.36, glow: 0,
    p: { radius: 0.82, hole: -0.1, bloom: 0.5 },
  });

  // ---- 2. The pedestal: solid turned plinth, column, hub collar, cap and lamp cup; flat drawing on 2D hosts.
  const postProfile: Vec2[] = [
    [baseR, 0],
    [baseR, baseH],
    [colR * 1.15, baseH + 0.035 * k],
    [colR, baseH + 0.06 * k],
    [colR, hubZ0 - 0.015 * k],
    [hubR, hubZ0],
    [hubR, hubZ1],
    [colR * 1.25, hubZ1 + 0.025 * k],
    [capR, capZ0],
    [capR, capZ1],
    [cupR, postTop],
  ];
  const hh = postTop / 2;
  const hw = baseR * 1.16;
  fx.mesh({
    name: 'post', size: (u: number) => foldAt(u), pos: [0, 0, 0], variation: 0,
    geometry: { kind: 'lathe', profile: postProfile, segments: 16 },
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.5, emissive: 0.06,
    fallback: {
      shape: turnstilePost,
      spec: {
        pos: (u: number): Vec2 => [0, hh * foldAt(u)],
        size: [(u: number) => hw * foldAt(u), (u: number) => hh * foldAt(u)],
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: {
          aspect: hw / hh,
          base: baseR / hh,
          baseY: baseH / hh - 1,
          col: colR / hh,
          hub: hubR / hh,
          hubY: H / hh - 1,
          hubH: hubHalf / hh,
          neckY: (hubZ1 + 0.035 * k) / hh - 1,
          cap: capR / hh,
          cupY: capZ1 / hh - 1,
          cup: cupR / hh,
        },
      },
    },
  });

  // ---- 3. The rotor: solid radial bars with raised grip lugs, turning about the pedestal; flat star on 2D hosts.
  const rotorPos: number[] = [];
  const rotorIdx: number[] = [];
  const r0 = hubR * 0.55;
  const ht = armW * 0.36;
  const hv = armW * 0.5;
  const tipLen = Math.min(0.14 * k, (armLen - r0) * 0.35);
  for (let i = 0; i < armCount; i += 1) {
    const a = (i / armCount) * TAU;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const U: Vec3 = [dx, dy, 0];
    const V: Vec3 = [-dy, dx, 0];
    const W: Vec3 = [0, 0, 1];
    const mid = (r0 + armLen) * 0.5;
    addBox(rotorPos, rotorIdx, [dx * mid, dy * mid, 0], U, V, W, (armLen - r0) * 0.5, ht, hv);
    const tipMid = armLen - tipLen * 0.5;
    addBox(rotorPos, rotorIdx, [dx * tipMid, dy * tipMid, 0], U, V, W, tipLen * 0.5, ht * 1.35, hv * 1.85);
  }
  const rotorHalf = armLen * 1.08;
  fx.mesh({
    name: 'arms', size: (u: number) => foldAt(u), pos: [0, 0, H], variation: 0,
    rot: (u: number) => spinAt(u * DURATION),
    geometry: { kind: 'custom', positions: rotorPos, indices: rotorIdx },
    color: 'accent', color2: 'accent', color3: 'core',
    rim: 0.55, emissive: 0.08,
    fallback: {
      shape: turnstileRotor,
      spec: {
        pos: (u: number): Vec2 => [0, H * foldAt(u)],
        size: [(u: number) => rotorHalf * foldAt(u), (u: number) => rotorHalf * foldAt(u)],
        color: 'accent', color2: 'accent', color3: 'core',
        p: {
          spin: (u: number) => spinAt(u * DURATION),
          arms: armCount,
          length: armLen / rotorHalf,
          thick: Math.max(ht, 0.048 * k) / rotorHalf,
          hub: hubR / rotorHalf,
          tip: tipLen / rotorHalf,
          glow: (u: number) => 0.4 * pulseAt(u),
        },
      },
    },
  });

  // ---- 4. The beacon lens: a glowing domed lamp on top of the cap; flat dome on 2D hosts.
  const lensProfile: Vec2[] = [
    [0.115 * k, 0],
    [0.126 * k, 0.032 * k],
    [0.108 * k, 0.07 * k],
    [0.062 * k, 0.096 * k],
    [0, lensH],
  ];
  fx.mesh({
    name: 'beacon', size: (u: number) => foldAt(u), pos: [0, 0, postTop], variation: 0,
    geometry: { kind: 'lathe', profile: lensProfile, segments: 12 },
    color: lampCol, color2: lampShade, color3: lampCol,
    rim: 0.9, emissive: 0.9,
    fallback: {
      shape: beaconLens,
      spec: {
        pos: (u: number): Vec2 => [0, (postTop + 0.05 * k) * foldAt(u)],
        size: [(u: number) => 0.15 * k * foldAt(u), (u: number) => 0.085 * k * foldAt(u)],
        color: lampCol, color2: lampShade, color3: lampHot,
        p: { hot: (u: number) => pulseAt(u) },
      },
    },
  });

  // ---- 5. The red warning glare at the beacon, pulsing with every flash.
  if (flat) {
    fx.shape(disc, {
      name: 'flash', dur: DURATION, pos: [0, beaconY, 0],
      size: (u: number) => lampR * (0.42 + 0.75 * pulseAt(u)) * endFade(u),
      color: flashCol, color2: flashCore, alpha: 1, glow: 0,
      p: { radius: 0.86, hole: -0.1, bloom: 0.55 },
    });
  } else {
    fx.shape(glow, {
      name: 'flash', dur: DURATION, pos: [0, beaconY, 0],
      size: (u: number) => lampR * (1.25 + 1.5 * pulseAt(u)),
      color: flashCol, color2: flashCore,
      alpha: (u: number) => clamp01(0.3 + 0.7 * pulseAt(u)) * endFade(u),
      glow: 0.5,
      p: { radius: 1, power: 2.1 },
    });
  }

  // ---- 6. A spiky pop of light at the beacon on the slam.
  fx.shape(burst, {
    name: 'flash', at: Math.max(0, tLock - 0.02), dur: calm ? 0.42 : 0.26, pos: [0, beaconY, 0],
    size: keys([0, lampR * 0.9], [0.22, lampR * 2.8], [0.62, lampR * 1.9], [1, 0]),
    color: flashCol, color2: burstCore, alpha: 1, glow: flat ? 0 : 0.45,
    p: { spikes: 8, sharp: 2.1, inner: 0.16, radius: 0.9, jitter: 0.4 },
  });

  // ---- 9. Lock sparks: a 3D cone of sparks thrown out of the hub and bars as they hit the stop.
  const sparkCount = Math.max(2, Math.round(p.sparks * fx.intensity * (calm ? 0.35 : 1)));
  fx.field({
    name: 'sparks', at: tLock, sprite: 'spark',
    count: sparkCount, emit: calm ? 0.1 : 0.05,
    life: calm ? [0.3, 0.55] : [0.22, 0.48],
    from: { shape: 'ring', at: [0, H], r: 0.2 * k },
    from3d: { shape: 'cone', at: [0, H, 0], r: 0.42 * k, h: 0.12 * k },
    speed: [1.2 * k, (calm ? 2.2 : 3.6) * k],
    gravity: 6.5, drag: 2.2,
    size: [0.036 * k, 0.07 * k], aspect: [1.5, 3.2],
    sizeOver: (u: number) => 1 - u * u,
    spin: [-4, 4],
    color: sparkPaint, glow: 0.75,
  });

  // ---- 10. Dust kicked up from the floor around the pedestal foot.
  const dustCount = Math.max(2, Math.round((calm ? 5 : 13) * fx.intensity));
  fx.field({
    name: 'dust', at: tLock + 0.01, sprite: 'puff',
    count: dustCount, emit: 0.1,
    life: [0.5, 0.85],
    from: { shape: 'box', at: [0, 0.06], w: 0.9 * k, h: 0.05 },
    from3d: { shape: 'box', at: [0, 0.06, 0], w: 0.9 * k, h: 0.08 * k, d: 0.7 * k },
    dir: Math.PI / 2, spread: 2.5,
    speed: [0.45 * k, (calm ? 0.8 : 1.25) * k],
    gravity: 0.5, drag: 2.6,
    size: [0.13 * k, 0.21 * k],
    sizeOver: keys([0, 0.35], [0.15, 1], [0.72, 0.8], [1, 0]),
    alphaOver: keys([0, 0.1], [0.14, 1], [0.6, 0.72], [1, 0]),
    spin: [-1.5, 1.5],
    color: ['secondary', 'primary', 'accent'],
    glow: 0.4,
  });

  // ---- 11. A red light at the beacon for hosts that light the scene.
  fx.light({
    name: 'flash', at: tLock, dur: 0.5, color: flashCol, pos: [0, beaconY, 0],
    intensity: keys([0, 0], [0.08, calm ? 1.1 : 2], [0.5, 0.6], [1, 0]),
    radius: (1.5 + 0.5 * p.lampSize) * k,
  });

  fx.signal('locked', tLock);
  if (!calm) fx.feel({ at: tLock, shake: 0.2 + 0.1 * p.recoil, hitstop: 22 });
  fx.sound('whoosh', { at: LEAD, pitch: 1.15, volume: 0.34 });
  fx.sound('heavy', { at: tLock, pitch: 0.95, volume: 0.78 });
  fx.sound('click', { at: tLock + 0.01, pitch: 0.8, volume: 0.58 });
  for (let i = 0; i < flashCount; i += 1) fx.sound('tick', { at: flashTimes[i] ?? tLock, pitch: 1.25 + 0.1 * (i % 2), volume: 0.35 });
}

export default defineEffect({
  id: 'tech.turnstile-slam-lock',
  title: 'Turnstile slams shut, flashing red',
  category: 'tech',
  use: 'Place on a checkpoint turnstile or access gate: its bars snap from the open pose into a locked barrier as a red warning beacon and floor rings flash together.',
  find: {
    en: ['turnstile slams shut flashing red', 'turnstile bars slam locked', 'access gate slams shut', 'red warning light turnstile', 'tripod turnstile lock', 'barrier bars snapping shut'],
    zh: ['闸机合拢闪红灯', '旋转闸杆锁死', '门禁闸机警告红灯', '闸机刷红报警'],
  },
  events: ['ui.error', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.42,
  center: [0, 0.3],
  kind: 'jolt',
  objects: ['post', 'arms', 'beacon'],
  params: {
    arms: { default: 3, min: 3, max: 4, about: 'Number of turnstile bars radiating from the hub.' },
    armLength: { default: 0.95, min: 0.7, max: 1.18, about: 'Reach of each bar from the hub to its tip, in units.' },
    armWidth: { default: 0.085, min: 0.055, max: 0.12, about: 'Thickness of the bars, in units.' },
    columnHeight: { default: 0.92, min: 0.76, max: 1.1, about: 'Height of the pedestal up to the rotor hub, in units.' },
    snapArc: { default: 1.15, min: 0.6, max: 1.8, about: 'Radians the rotor has to turn to snap from its open pose into the lock.' },
    snapTime: { default: 0.13, min: 0.07, max: 0.24, about: 'Seconds the bars take to slam into the locked position.' },
    recoil: { default: 0.55, min: 0.15, max: 1, about: 'How hard the locked bars kick back and rattle off the stop.' },
    flashes: { default: 2, min: 1, max: 3, about: 'Number of red warning pulses after the bars lock.' },
    warningReach: { default: 1.45, min: 1.1, max: 1.85, about: 'Reach of the red warning pool and rings on the floor, in units.' },
    lampSize: { default: 0.34, min: 0.22, max: 0.46, about: 'Radius of the red beacon glare at the top of the pedestal, in units.' },
    sparks: { default: 16, min: 6, max: 30, about: 'How many metal sparks fly off the hub as the bars lock.' },
  },
  variants: {
    lockdown: {
      about: 'A four-bar lockdown: long crimson bars, a slower heavier slam and three wide warning pulses with a full shower of sparks.',
      colors: ['#ff3030', '#7a1620', '#ffd166'],
      params: { arms: 4, armLength: 1.12, armWidth: 0.11, columnHeight: 1.06, snapArc: 1.5, snapTime: 0.2, recoil: 0.9, flashes: 3, warningReach: 1.7, lampSize: 0.42, sparks: 28 },
    },
    rapid: {
      about: 'A quick compact snap: short hard bars lock in a blink with a single sharp red pulse and only a few sparks.',
      params: { arms: 3, armLength: 0.72, armWidth: 0.1, columnHeight: 0.82, snapArc: 0.65, snapTime: 0.07, recoil: 0.4, flashes: 1, warningReach: 1.15, lampSize: 0.26, sparks: 8 },
      speed: 1.15,
    },
    amber: {
      about: 'An amber caution version: the same tripod lock with a warm amber-orange beacon and wide soft pulses.',
      colors: ['#ffb400', '#a35a00', '#fff2b0'],
      params: { lampSize: 0.4, warningReach: 1.62, flashes: 2, sparks: 12, snapTime: 0.16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
