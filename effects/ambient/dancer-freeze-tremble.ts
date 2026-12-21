import { defineEffect, keys } from '../../core/index.ts';
import { freezeGlint, pointeMark, poseFigure, tremorTicks } from '../../shapes/dancer-freeze-tremble.ts';

type V3 = readonly [number, number, number];

const DUR = 2.8;
const SNAP = 0.26;
const THAW = DUR - 0.52;
const TAU = Math.PI * 2;

const unit = (x: number, y: number, z: number): V3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const along = (a: V3, d: V3, len: number): V3 => [a[0] + d[0] * len, a[1] + d[1] * len, a[2] + d[2] * len];
const times = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];

/** A solid mesh part standing on `a` with its height axis pointing to `b`. */
function aim(a: V3, b: V3) {
  const dx = b[0] - a[0]; const dy = b[1] - a[1]; const dz = b[2] - a[2];
  const l = Math.hypot(dx, dy, dz) || 1e-4;
  return { pos: a, size: l, tilt: Math.acos(Math.max(-1, Math.min(1, dz / l))), rot: Math.atan2(dy, dx) };
}

function freezePose(calm: boolean): NonNullable<Parameters<typeof defineEffect>[0]['build']> {
  return function build(fx) {
    const { tremble, shake, lift, skirt, frost, stature, arms } = fx.p as Record<
      'tremble' | 'shake' | 'lift' | 'skirt' | 'frost' | 'stature' | 'arms', number>;
    const k = Math.sqrt(fx.intensity) * stature;
    const amp = tremble * (calm ? 0.3 : 1);
    const rate = shake * (calm ? 0.32 : 1);
    const wob = (t: number) => Math.sin(TAU * rate * t) + 0.42 * Math.sin(TAU * rate * 1.63 * t + 1.2);

    // The whole figure condenses into the frozen pose, holds it, then thaws away.
    const erode = (u: number) => {
      const t = u * DUR;
      const a = 1 - Math.min(1, t / SNAP);
      const b = Math.min(1, Math.max(0, (t - THAW) / (DUR - 0.12 - THAW)));
      return Math.max(a * a * (3 - 2 * a), b * b * (3 - 2 * b));
    };

    // ---- pose, in ground space: right (E), away (N), up (U) ----
    const hip: V3 = [0.03, 0.0, 1.00];
    const ankle: V3 = [-0.07, 0.0, 0.20];
    const pointe: V3 = [0.0, 0.0, 0.0];
    const waist: V3 = [0.02, 0.005, 1.00];
    const torsoDir = unit(0.13, 0.05, 0.99);
    const torsoTop = along(waist, torsoDir, 0.52);
    const shoulderMid = along(waist, torsoDir, 0.44);
    const shoulderAxis = unit(0.99, 0.0, -0.13);
    const shoulderL = along(shoulderMid, shoulderAxis, -0.105);
    const shoulderR = along(shoulderMid, shoulderAxis, 0.105);
    const headBase: V3 = [torsoTop[0] - 0.002, torsoTop[1], torsoTop[2] - 0.02];
    const thighDir = unit(0.88, 0.28, 0.20 + 0.18 * lift);
    const knee = along(hip, thighDir, 0.46);
    const shinDir = unit(0.42, 0.66, -0.72 + 0.10 * lift);
    const raisedToe = along(knee, shinDir, 0.44);
    const upperLDir = unit(-0.62, 0.16, 0.77);
    const foreLDir = unit(0.15, 0.26, 0.95);
    const elbowL = along(shoulderL, upperLDir, 0.34 * arms);
    const handL = along(elbowL, foreLDir, 0.30 * arms);
    const armRDir = unit(0.56, 0.28, 0.78);
    const handR = along(shoulderR, armRDir, 0.58 * arms);

    const S = (v: V3): V3 => times(v, k);
    const body = { color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const, erode, emissive: 0.14, rim: 0.62, variation: 0 };
    const leg = { color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const, erode, emissive: 0.12, rim: 0.62, variation: 0 };

    // Supporting leg: a straight taper from the hip to the trembling ankle.
    const legAim = aim(S(hip), S(ankle));
    fx.mesh({
      name: 'dancer', geometry: 'spikes', count: 1, pos: legAim.pos, size: legAim.size, tilt: legAim.tilt, rot: legAim.rot,
      ...leg, fallback: 'none',
    });

    // Pointe foot: pivots at the ankle and quivers; the rest of the pose never moves.
    const footAim = aim(S(ankle), S(pointe));
    fx.mesh({
      name: 'dancer', geometry: 'spikes', count: 1, pos: footAim.pos, size: footAim.size,
      tilt: u => footAim.tilt + 0.20 * amp * wob(u * DUR),
      rot: u => footAim.rot + 0.20 * amp * wob(u * DUR * 0.83 + 0.37),
      ...body, color: 'core', color2: 'accent', color3: 'primary', emissive: 0.2, fallback: 'none',
    });

    // Raised leg: the knee opens to the side and the pointed shin folds back and down in a held attitude.
    const thigh = aim(S(hip), S(knee));
    fx.mesh({
      name: 'dancer', geometry: 'spikes', count: 1, pos: thigh.pos, size: thigh.size, tilt: thigh.tilt, rot: thigh.rot,
      ...leg, fallback: 'none',
    });
    const shin = aim(S(knee), S(raisedToe));
    fx.mesh({
      name: 'dancer', geometry: 'spikes', count: 1, pos: shin.pos, size: shin.size, tilt: shin.tilt, rot: shin.rot,
      ...leg, fallback: 'none',
    });

    // Torso column and head dome. The torso layer also carries the flat 2D fallback for Canvas 2D hosts.
    const torso = aim(S(waist), S(torsoTop));
    fx.mesh({
      name: 'dancer', geometry: 'column', count: 1, pos: torso.pos, size: torso.size, tilt: torso.tilt, rot: torso.rot,
      ...body,
      fallback: {
        shape: poseFigure,
        spec: {
          pos: [0.22 * k, 1.02 * k], size: [1.15 * k, 1.10 * k], color: 'primary', color2: 'secondary', color3: 'accent',
          glow: 0.16, alpha: keys([0, 0], [0.08, 1], [0.86, 1], [0.94, 0], [1, 0]),
          p: { tremble: amp, shake: rate, lift, arms, skirt },
        },
      },
    });
    fx.mesh({
      name: 'dancer', geometry: 'dome', count: 1, pos: S(headBase), size: 0.16 * k,
      ...body, fallback: 'none',
    });

    // Layered tutu hoops around the hips, tilted apart so they read as a disc in space.
    fx.mesh({
      name: 'dancer', geometry: 'ring3', count: 1, pos: [0.02 * k, 0.005 * k, 0.985 * k], size: skirt * k,
      rot: 0.25, tilt: 0.09, color: 'accent', color2: 'primary', color3: 'core', erode, emissive: 0.24, rim: 0.7, variation: 0,
      fallback: 'none',
    });
    fx.mesh({
      name: 'dancer', geometry: 'ring3', count: 1, pos: [0.02 * k, 0.005 * k, 0.955 * k], size: skirt * 0.78 * k,
      rot: 0.6, tilt: -0.13, color: 'accent', color2: 'primary', color3: 'core', erode, emissive: 0.24, rim: 0.7, variation: 0,
      fallback: 'none',
    });

    // Left arm curves overhead; right arm extends in one line along the arabesque.
    const upperL = aim(S(shoulderL), S(elbowL));
    fx.mesh({
      name: 'dancer', geometry: 'spikes', count: 1, pos: upperL.pos, size: upperL.size, tilt: upperL.tilt, rot: upperL.rot,
      ...body, fallback: 'none',
    });
    const foreL = aim(S(elbowL), S(handL));
    fx.mesh({
      name: 'dancer', geometry: 'spikes', count: 1, pos: foreL.pos, size: foreL.size, tilt: foreL.tilt, rot: foreL.rot,
      ...body, fallback: 'none',
    });
    const armR = aim(S(shoulderR), S(handR));
    fx.mesh({
      name: 'dancer', geometry: 'spikes', count: 1, pos: armR.pos, size: armR.size, tilt: armR.tilt, rot: armR.rot,
      ...body, fallback: 'none',
    });

    // ---- floor contact: the pointe's ring and shade stay on the ground while the ankle quivers ----
    const lock = (u: number) => {
      const t = Math.min(1, Math.max(0, (u * DUR - 0.02) / 0.24));
      return 1 - (1 - t) * (1 - t) * (1 - t);
    };
    fx.shape(pointeMark, {
      name: 'pointe', space: 'ground', pos: [0, 0], size: 0.42 * k, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0.45, alpha: keys([0, 0], [0.06, 1], [0.84, 1], [0.94, 0], [1, 0]),
      p: { ring: u => 0.52 + 0.33 * lock(u), width: 0.10, bloom: u => 0.16 + 0.08 * lock(u) },
    });

    // ---- the localized tremor marks at the ankle ----
    fx.shape(tremorTicks, {
      name: 'quiver', pos: [ankle[0] * k, ankle[2] * k], size: [0.46 * k, 0.34 * k],
      at: SNAP - 0.02, dur: THAW - SNAP + 0.14, loop: false,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.5,
      alpha: keys([0, 0], [0.07, 1], [0.9, 1], [1, 0]),
      p: { amp, shake: rate },
    });

    // ---- the freeze glint on the bodice as the pose locks ----
    fx.shape(freezeGlint, {
      name: 'glint', pos: [0.06 * k, 1.28 * k], at: 0.17, dur: 0.42, loop: false,
      size: u => 0.34 * k * (0.5 + 0.9 * Math.min(1, u * 2.4)),
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.7,
      alpha: keys([0, 0], [0.16, 1], [0.45, 0.8], [1, 0]),
      p: { radius: 0.72, waist: 0.06, glow: 0.55 },
    });

    // ---- frost flakes shaken loose when the pose locks, drifting and falling around the body ----
    fx.field({
      name: 'frost', sprite: 'mote', at: 0.05, emit: 0.42, count: Math.round(frost * fx.intensity), life: [0.55, 1.05],
      from3d: { shape: 'box', at: [0.26 * k, 0.98 * k, 0], w: 1.2 * k, h: 1.12 * k, d: 0.55 * k },
      dir: Math.PI / 2, spread: 1.9, speed: [0.1, 0.5], gravity: 0.75, drag: 0.9, spin: [-1.8, 1.8],
      size: [0.026 * k, 0.07 * k], sizeOver: keys([0, 0.5], [0.25, 1], [1, 0.3]),
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.9,
    });

    fx.sound('click', { at: 0.04, volume: 0.5, pitch: 1.3 });
    fx.sound('chime', { at: 0.19, volume: 0.3, pitch: 1.6 });
    fx.sound('hiss', { at: THAW, volume: 0.24, pitch: 1.1 });
  };
}

export default defineEffect({
  id: 'ambient.dancer-freeze-tremble',
  title: 'Freeze pose with trembling ankle',
  category: 'ambient',
  use: 'Play at a dancer\'s supporting foot when they snap into a held arabesque and freeze: the statuette holds perfectly still except for a small localized quiver at the balancing ankle, then thaws.',
  find: {
    en: ['dancer freezes with trembling ankle', 'freeze pose with a shaking ankle', 'ballerina holding still with quivering ankle', 'frozen dancer statuette pose', 'performer holds a pose ankle trembles'],
    zh: ['舞者定格姿势脚踝颤抖', '摆好姿势僵住脚踝发抖', '芭蕾舞者保持姿势脚踝颤动', '舞者定格脚踝抖动', '定格的舞者脚踝发颤'],
  },
  events: ['victory', 'level.complete'],
  timing: 'once',
  duration: DUR,
  extent: 1.3,
  center: [0.3, 0.8],
  extentMax: 1.7,
  kind: 'figure',
  objects: ['dancer'],
  params: {
    tremble: { default: 1.25, min: 0.35, max: 2, about: 'How far the balancing ankle swings and how wide the tremor marks push out.' },
    shake: { default: 6.5, min: 2.5, max: 10, about: 'Shakes of the ankle per second.' },
    lift: { default: 1, min: 0.55, max: 1.4, about: 'Height of the raised leg\'s arabesque extension.' },
    skirt: { default: 0.43, min: 0.3, max: 0.58, about: 'Radius of the layered tutu hoops at the hips.' },
    frost: { default: 28, min: 6, max: 60, about: 'Frost flakes shaken loose when the pose locks.' },
    stature: { default: 1, min: 0.82, max: 1.15, about: 'Overall height of the dancer.' },
    arms: { default: 1, min: 0.7, max: 1.25, about: 'Reach of the curved overhead arm and the extended line of the other.' },
  },
  variants: {
    twitch: {
      about: 'A frantic, high-frequency ankle shake throws extra frost off the pose.',
      params: { tremble: 1.85, shake: 9.5, frost: 46 },
    },
    marble: {
      about: 'A cool, slow stone freeze: pale colours, a broad skirt and a heavy, slow ankle quiver.',
      colors: ['#dfe6f2', '#5d708f', '#b9cdf0', '#ffffff'], speed: 0.86,
      params: { shake: 3, tremble: 0.85, skirt: 0.55, stature: 1.09, lift: 0.9, frost: 20 },
    },
    arabesque: {
      about: 'A stretched, high-extension arabesque with long arms and a wide tutu.',
      colors: ['#ffd27a', '#b0442a', '#fff1c4', '#ffffff'],
      params: { stature: 1.14, lift: 1.36, arms: 1.25, skirt: 0.56, tremble: 0.7 },
    },
  },
  build: freezePose(false),
  reduced: freezePose(true),
});
