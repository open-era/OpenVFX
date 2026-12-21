import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { fingerJoint, fingerMount, fingerPlate, fingerTip } from '../../shapes/tech-robot-finger-vent-curl.ts';

type Params = 'reach' | 'gauge' | 'curl' | 'curlTime' | 'mist' | 'spread' | 'jet' | 'rise' | 'wisps';

const DURATION = 1.45;
const UP = Math.PI / 2;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number): number => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** Both the full and reduced-motion versions share one builder; `calm` softens swing force and removes wobble. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, gauge, curl, curlTime, mist, spread, jet, rise, wisps } = fx.p as Record<Params, number>;
  const s = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();
  const seedTurn = (phase - 0.5) * 0.14;

  const T = Math.max(0.24, curlTime * DURATION);
  const force = calm ? 0.86 : 1;
  const rest = 0.07 + seedTurn * 0.5;

  const L1 = reach * 0.68 * s;
  const L2 = reach * 0.5 * s;
  const L3 = reach * 0.38 * s;
  const G = gauge * s;

  // Clean shrink-out envelope so the metal assembly is gone before the clip ends in stepped themes too.
  const env = (u: number): number => 1 - smooth((u - 0.84) / 0.12);

  const bend = (t: number, start: number, len: number): number => smooth((t - start * T) / (len * T));

  const angles = (u: number): [number, number, number] => {
    const t = u * DURATION;
    const a1 = rest - 0.55 * curl * force * bend(t, 0.02, 0.62);
    const a2 = -0.98 * curl * force * bend(t, 0.18, 0.64);
    const a3 = -0.90 * curl * force * bend(t, 0.38, 0.6);
    return [a1, a2, a3];
  };

  const pivots = (u: number): [Vec2, Vec2, Vec2, Vec2] => {
    const [a1, a2, a3] = angles(u);
    const a12 = a1 + a2;
    const a123 = a12 + a3;
    const k = env(u);
    const p0: Vec2 = [0, 0];
    const p1: Vec2 = [k * L1 * Math.cos(a1), k * L1 * Math.sin(a1)];
    const p2: Vec2 = [p1[0] + k * L2 * Math.cos(a12), p1[1] + k * L2 * Math.sin(a12)];
    const p3: Vec2 = [p2[0] + k * L3 * Math.cos(a123), p2[1] + k * L3 * Math.sin(a123)];
    return [p0, p1, p2, p3];
  };

  const segAngle = (u: number, seg: number): number => {
    const [a1, a2, a3] = angles(u);
    return seg === 0 ? a1 : seg === 1 ? a1 + a2 : a1 + a2 + a3;
  };

  const mid = (u: number, seg: number): Vec2 => {
    const p = pivots(u)[seg]!;
    const ang = segAngle(u, seg);
    const len = (seg === 0 ? L1 : seg === 1 ? L2 : L3) * env(u);
    return [p[0] + 0.5 * len * Math.cos(ang), p[1] + 0.5 * len * Math.sin(ang)];
  };

  const tipPos = (u: number): Vec2 => {
    const p = pivots(u)[3]!;
    const ang = segAngle(u, 2);
    const k = env(u);
    return [p[0] + 0.16 * G * k * Math.cos(ang), p[1] + 0.16 * G * k * Math.sin(ang)];
  };

  // ---- 1. Socket bracket behind the knuckle (joints part).
  fx.shape(fingerMount, {
    name: 'joints',
    pos: (u) => [-0.22 * G * env(u), 0],
    size: [(u) => 0.52 * G * env(u), (u) => 0.6 * G * env(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
  });

  // ---- 2. Three metal phalanx plates and the rounded tip cap (finger part).
  const plate = (seg: number, thick: number, taper: number): void => {
    const len = seg === 0 ? L1 : seg === 1 ? L2 : L3;
    fx.shape(fingerPlate, {
      name: 'finger',
      pos: (u) => mid(u, seg),
      rot: (u) => segAngle(u, seg),
      size: [(u) => len * 0.56 * env(u), (u) => thick * G * env(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { taper },
    });
  };
  plate(0, 0.3, 0.1);
  plate(1, 0.26, 0.09);
  plate(2, 0.22, 0.08);

  fx.shape(fingerTip, {
    name: 'finger',
    pos: tipPos,
    rot: (u) => segAngle(u, 2),
    size: [(u) => 0.36 * G * env(u), (u) => 0.32 * G * env(u)],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0,
  });

  // ---- 3. Bearing hubs at the knuckle, two finger joints and the fingertip (joints part).
  const hub = (which: number, radius: number): void => {
    fx.shape(fingerJoint, {
      name: 'joints',
      pos: (u) => pivots(u)[which]!,
      rot: (u) => segAngle(u, which === 0 ? 0 : which === 1 ? 1 : 2),
      size: (u) => radius * G * 1.09 * env(u),
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0,
    });
  };
  hub(0, 0.35);
  hub(1, 0.3);
  hub(2, 0.25);
  hub(3, 0.2);

  // ---- 4. Mist bursts venting from each joint as it bends (mist part).
  const ventAt = (which: number, start: number, lean: number): void => {
    const at = Math.min(DURATION - 0.3, start * T);
    const uAt = at / DURATION;
    const p = pivots(uAt)[which];
    const dir = segAngle(uAt, which === 0 ? 0 : which === 1 ? 1 : 2) + UP + lean + seedTurn;
    fx.sprites({
      name: 'mist',
      sprite: 'puff',
      at,
      emit: 0.1,
      count: Math.max(1, Math.round(mist * s)),
      life: [0.42, 0.74],
      from: { shape: 'disc', r: 0.075 * G, at: p },
      dir,
      spread,
      speed: [jet * 0.55 * s, jet * 1.35 * s],
      gravity: -rise,
      drag: 2.6,
      size: soft ? [0.3 * s, 0.52 * s] : [0.17 * s, 0.29 * s],
      sizeOver: keys([0, 0.55], [0.18, 1], [0.62, 1.55], [0.9, 0], [1, 0]),
      alpha: soft ? 0.85 : 0.95,
      alphaOver: fade(0.08, 0.44),
      rot: [-3.14, 3.14],
      spin: [-2, 2],
      color: ['core', 'accent', 'primary'],
      glow: 0.12,
    });
  };
  ventAt(0, 0.04, -0.12);
  ventAt(1, 0.2, 0.18);
  ventAt(2, 0.4, 0.1);
  ventAt(3, 0.53, -0.04);

  // ---- 5. Fine vapour wisps leaking up from the knuckle exhaust grille (wisps part).
  const wispDur = Math.max(0.25, DURATION - 1.0);
  fx.sprites({
    name: 'wisps',
    sprite: 'puff',
    rate: wisps * s,
    dur: wispDur,
    life: [0.5, 0.9],
    from: { shape: 'disc', r: 0.09 * G, at: [-0.16 * G, 0.36 * G] },
    dir: UP + 0.12 + seedTurn,
    spread: 0.55,
    speed: [0.45 * s, 1.25 * s],
    gravity: -rise * 0.85,
    drag: 1.5,
    wobble: calm ? undefined : { amp: 0.18, freq: 1.6 },
    size: soft ? [0.16 * s, 0.28 * s] : [0.1 * s, 0.17 * s],
    sizeOver: keys([0, 0.5], [0.25, 1], [0.7, 1.4], [0.92, 0], [1, 0]),
    alpha: soft ? 0.72 : 0.92,
    alphaOver: fade(0.12, 0.45),
    rot: [-3.14, 3.14],
    spin: calm ? [-0.5, 0.5] : [-1.2, 1.2],
    color: ['accent', 'primary', 'secondary'],
    glow: 0.1,
  });

  // ---- 6. Mechanical hiss, servo sweep and lock click.
  const lock = Math.min(DURATION - 0.15, 0.98 * T);
  fx.sound('hiss', { at: 0.03 * T, volume: 0.5, pitch: 1.25 });
  fx.sound('sweep', { at: 0.12 * T, volume: 0.38, pitch: 0.85 });
  fx.sound('click', { at: lock, volume: 0.32, pitch: 1.12 });
  fx.feel({ at: lock, shake: 0.05 });
  fx.signal('curled', lock);
}

export default defineEffect({
  id: 'tech.robot-finger-vent-curl',
  title: 'Robot finger curl',
  category: 'tech',
  use: 'Place at the knuckle of a robot hand when one articulated metal finger curls shut and hisses mist from every joint.',
  find: {
    en: ['robot finger curls venting mist', 'mechanical finger curl', 'articulated finger venting steam', 'servo finger hiss', 'robot knuckle mist', 'venting metal finger'],
    zh: ['机械手指弯曲喷气', '机器人手指卷曲蒸汽', '关节喷气', '机械关节漏气', '金属手指卷曲', '机器人手指冒烟'],
  },
  events: ['attack.warning'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  center: [0.9, -0.05],
  extentMax: 4.0,
  kind: 'figure',
  objects: ['finger', 'joints'],
  params: {
    reach: { default: 1.45, min: 1.1, max: 1.8, about: 'Length of the three finger segments, in units before intensity.' },
    gauge: { default: 1, min: 0.72, max: 1.28, about: 'Thickness of the metal plates and diameter of the joint hubs.' },
    curl: { default: 1, min: 0.55, max: 1.25, about: 'How tightly each joint bends, as a multiplier on the curl angle.' },
    curlTime: { default: 0.62, min: 0.34, max: 0.7, about: 'Share of the clip spent bending before the finger locks.' },
    mist: { default: 8, min: 2, max: 10, about: 'Mist puffs vented from each joint when it bends.' },
    spread: { default: 0.55, min: 0.2, max: 0.95, about: 'Fan width of each joint vent burst, in radians.' },
    jet: { default: 2.6, min: 1.4, max: 4.2, about: 'Speed of the vented mist leaving each joint, in units per second.' },
    rise: { default: 1.1, min: 0.2, max: 2.4, about: 'Buoyant lift pulling the vented mist upward, in units per second squared.' },
    wisps: { default: 10, min: 2, max: 16, about: 'Fine vapour wisps leaking per second from the knuckle mount.' },
  },
  variants: {
    hydraulic: {
      about: 'A heavy industrial finger from a loader: thick plates, a slow tight curl and a wide amber cloud of steam.',
      colors: ['#ffb14e', '#5a3b2e', '#fff0d0'],
      params: { reach: 1.6, gauge: 1.26, curl: 1.15, curlTime: 0.66, mist: 9, spread: 0.88, jet: 2.1, rise: 1.7, wisps: 14 },
    },
    steamJet: {
      about: 'A high-pressure servo: a quick sharp curl that blasts narrow icy jets of mist from every joint.',
      colors: ['#9fe8ff', '#285a86', '#f2ffff'],
      params: { curl: 0.95, curlTime: 0.36, mist: 9, spread: 0.22, jet: 4, rise: 0.8, wisps: 13 },
    },
    coldMist: {
      about: 'A slow chilled finger whose heavy pale vapour hangs and pools around the joints instead of rising.',
      colors: ['#c3e8ff', '#3a6ea8', '#f4fcff'],
      params: { curl: 0.85, curlTime: 0.65, mist: 10, spread: 0.85, jet: 1.6, rise: 0.2, wisps: 12 },
    },
    twitch: {
      about: 'A slim minimal finger that barely curls with a quick twitch and vents only a couple of small wisps.',
      colors: ['#c9d4dc', '#4a5560', '#ffffff'],
      params: { reach: 1.12, gauge: 0.74, curl: 0.62, curlTime: 0.35, mist: 2, spread: 0.38, jet: 1.8, rise: 0.75, wisps: 3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
