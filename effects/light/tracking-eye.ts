import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { eyeAura, eyeLens, gazeBeam, trackReticle } from '../../shapes/tracking-eye.ts';

type Param = 'size' | 'gaze' | 'reach' | 'beam' | 'reticle' | 'motes' | 'pace' | 'pulse';

// Whole seconds so stepped themes (15 fps toon, 12 fps pixel) land on whole drawings across the cycle.
const DURATION = 4;
// Height of the hovering eye above the floor, in effect units.
const EYE_HEIGHT = 1.42;
// Depth of the point the eye faces when looking straight ahead, in effect units.
const FORWARD = 2.2;

function make(fx: Fx<Param>, calm: boolean): void {
  const { size, gaze, reach, beam, reticle, motes, pace, pulse } = fx.p as Record<Param, number>;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const R = 0.78 * size * k;
  const turns = calm ? 1 : Math.max(1, Math.round(pace));
  const sweep = calm ? 0.34 : 1;
  // Seeded phase of the breathing glow; the default scan runs a whole number of passes from the centre.
  const breathPhase = fx.rand.angle();
  const spin = calm ? 0.5 : 1;
  const eye: Vec2 = [0, EYE_HEIGHT];
  const closed = { size: keys([0, 1], [0.8, 0]) };

  // Live target: the game's aim point (for example the player) when set, else a watcher scanning a moving point on the floor.
  const targetAt = (u: number): Vec2 => {
    if (fx.target) return fx.target;
    const a = TAU * turns * u;
    return [reach * sweep * Math.sin(a), 0.05 + 0.03 * sweep * Math.sin(a * 2)];
  };
  // Gaze direction in ground-local 3D axes: right, away (negative toward the viewer), up.
  const lookDir = (u: number, swing: number): Vec3 => {
    const t = targetAt(u);
    const dx = (t[0] - eye[0]) * gaze * swing;
    const dy = (t[1] - eye[1]) * gaze * swing;
    const len = Math.hypot(dx, FORWARD, dy);
    return [dx / len, -FORWARD / len, dy / len];
  };
  const aimRot = (u: number, swing: number): number => {
    const d = lookDir(u, swing);
    return Math.atan2(d[1], d[0]);
  };
  const aimTilt = (u: number, swing: number): number => {
    const d = lookDir(u, swing);
    return Math.acos(Math.max(-1, Math.min(1, d[2])));
  };
  const pupilAt = (u: number): Vec2 => {
    const t = targetAt(u);
    const dx = Math.max(-1, Math.min(1, (t[0] - eye[0]) / 1.9));
    const dy = Math.max(-1, Math.min(1, (t[1] - eye[1]) / 1.9));
    const off = 0.24 * gaze;
    return [dx * off, dy * off];
  };
  const breath = (u: number): number => 0.5 + 0.5 * Math.sin(TAU * u + breathPhase);
  const level = (u: number): number => clamp01(0.42 + 0.44 * pulse * (0.5 + 0.5 * breath(u)));
  const swell = (u: number): number => 1 + 0.035 * pulse * (breath(u) - 0.5);

  // ---- 1. Soft pool of the eye's own light on the floor (soft themes).
  if (soft) {
    fx.shape(glow, {
      name: 'halo', space: 'ground', pos: [0, 0], size: R * 2.5,
      color: 'primary', color2: 'accent', glow: 0.72,
      alpha: (u) => 0.58 * level(u),
      p: { radius: 1, power: 2 },
      close: closed,
    });
  }

  // ---- 2. Lock-on reticle lying on the floor at the tracked point.
  fx.shape(trackReticle, {
    name: 'reticle', space: 'ground',
    pos: (u) => [targetAt(u)[0], 0],
    size: reticle,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.78 : 0.12,
    alpha: flat ? 1 : (u) => 0.72 + 0.28 * level(u),
    p: { spin, flat: flat ? 1 : 0 },
    close: closed,
  });

  // ---- 3. Corona of light and lashes around the eye.
  fx.shape(eyeAura, {
    name: 'halo', pos: eye, size: R * 1.7,
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: soft ? 0.85 : 0.12,
    alpha: flat ? 1 : (u) => 0.9 * level(u),
    p: { spin, rays: calm ? 10 : 16, flat: flat ? 1 : 0 },
    close: closed,
  });

  // ---- 4. Gaze beam from the eye down to the tracked point.
  const beamHalf = R * 1.2;
  const beamBack = R * 0.15;
  const beamOver = R * 0.7;
  fx.shape(gazeBeam, {
    name: 'gaze',
    pos: (u): Vec2 => {
      const t = targetAt(u);
      const dx = t[0] - eye[0];
      const dy = t[1] - eye[1];
      const len = Math.hypot(dx, dy) || 1e-4;
      return [(eye[0] + t[0]) * 0.5 + (dx / len) * (beamOver - beamBack) * 0.5, (eye[1] + t[1]) * 0.5 + (dy / len) * (beamOver - beamBack) * 0.5];
    },
    rot: (u) => {
      const t = targetAt(u);
      return Math.atan2(t[1] - eye[1], t[0] - eye[0]);
    },
    size: [
      (u: number): number => {
        const t = targetAt(u);
        return (Math.hypot(t[0] - eye[0], t[1] - eye[1]) + beamBack + beamOver) * 0.5;
      },
      beamHalf,
    ],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.8 : 0.12,
    alpha: flat ? beam : (u) => beam * (0.9 + 0.1 * level(u)),
    p: { spread: 0.78, flow: calm ? 0.5 : 1, flat: flat ? 1 : 0 },
    close: closed,
  });

  // ---- 5. Socket ring: a solid torus that swivels partway toward the target (3D).
  fx.mesh({
    name: 'socket', geometry: 'ring3', pos: [0, 0, EYE_HEIGHT],
    size: (u) => R * 1.14 * swell(u),
    rot: (u) => aimRot(u, 0.45), tilt: (u) => aimTilt(u, 0.45),
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.75, emissive: 0.22,
    fallback: {
      shape: ring,
      spec: {
        pos: eye, size: (u) => R * 1.14 * swell(u), color: 'secondary', color2: 'primary',
        glow: soft ? 0.45 : 0.1, p: { radius: 0.8, width: 0.13, bloom: 0.7 }, close: closed,
      },
    },
    close: closed,
  });

  // ---- 6. Eyeball shell: a dome behind the lens that gives the eye volume (3D).
  fx.mesh({
    name: 'eyeball', geometry: 'dome', pos: [0, R * 0.60, EYE_HEIGHT],
    size: (u) => R * 0.78 * swell(u),
    rot: (u) => aimRot(u, 0.34), tilt: (u) => aimTilt(u, 0.34),
    color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.08,
    fallback: {
      shape: disc,
      spec: {
        pos: eye, size: (u) => R * 0.78 * swell(u), color: 'secondary', color2: 'secondary',
        glow: soft ? 0.35 : 0.08, p: { radius: 0.86, hole: -0.1 }, close: closed,
      },
    },
    close: closed,
  });

  // ---- 7. Glowing lens with the dark pupil sliding toward the target.
  fx.shape(eyeLens, {
    name: 'lens', pos: eye, size: (u) => R * 1.06 * swell(u),
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: soft ? 0.6 : 0.12, alpha: 1,
    p: { gx: (u) => pupilAt(u)[0], gy: (u) => pupilAt(u)[1], pulse: (u) => clamp01(0.3 + 0.7 * level(u)), flat: flat ? 1 : 0 },
    close: closed,
  });

  // ---- 8. Motes drifting up around the eye in 3D.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: motes * fx.intensity * (calm ? 0.55 : 1),
    life: [0.5, 1],
    from3d: { shape: 'sphere', at: [0, EYE_HEIGHT + R * 0.06, 0], r: R * 1.05 },
    speed: [0.18, 0.5],
    gravity: -0.28,
    drag: 1.1,
    flow: calm ? { strength: 0.04, scale: 0.6, scroll: 0.4 } : { strength: 0.1, scale: 0.55, scroll: 1, z: 0.14 },
    size: [R * 0.10 * k, R * 0.20 * k],
    sizeOver: flat ? keys([0, 0.3], [0.2, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.25], [0.22, 1], [1, 0.12]),
    alpha: flat ? 1 : 0.9,
    ...(flat ? {} : { alphaOver: fade(0.14, 0.42) }),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.92 : 0.14,
    close: { size: keys([0, 1], [0.32, 0]) },
  });

  // ---- 9. Light cast by the eye, paired with the visible pools.
  fx.light({
    name: 'halo', pos: eye, radius: 2.2 * R + 0.7, color: 'primary',
    intensity: (u) => 0.35 + 0.65 * level(u),
    close: { alpha: keys([0, 1], [0.35, 1], [1, 0]) },
  });

  fx.sound('hum', { loop: true, pitch: 1.05, volume: 0.16 });
  fx.sound('sparkle', { pitch: 0.72, volume: 0.12 });
  fx.sound('sweep', { when: 'stop', pitch: 0.9, volume: 0.28 });
}

export default defineEffect({
  id: 'light.tracking-eye',
  title: 'Glowing eye tracking the player',
  category: 'light',
  use: 'Place at a fixed watch post, statue face or sentry orb while its single glowing eye and beam follow the player as they move.',
  find: {
    en: ['glowing eye tracking player', 'single glowing eye tracks the player', 'watchful eye follows a moving target', 'sentry eye locks onto the player', 'eye beam follows the player'],
    zh: ['发光的眼睛追踪玩家', '独眼注视并跟随玩家', '守卫之眼追瞄玩家', '光束锁定玩家的眼睛'],
  },
  events: ['objective', 'ui.target'],
  timing: 'sustained',
  duration: DURATION,
  release: 0.5,
  attack: 0.22,
  extent: 2.7,
  center: [0, 0.85],
  extentMax: 3.4,
  kind: 'glow',
  objects: ['socket', 'eyeball', 'lens'],
  elemental: true,
  params: {
    size: { default: 0.85, min: 0.55, max: 0.98, about: 'Radius of the glowing eye and its socket in effect units.' },
    gaze: { default: 1, min: 0.35, max: 1.45, about: 'How far the pupil, lens and socket swing toward the tracked point.' },
    reach: { default: 1.35, min: 0.6, max: 1.8, about: 'Half-width of the floor the default scan sweeps left and right.' },
    beam: { default: 0.9, min: 0, max: 1, about: 'Strength of the tracking beam; 0 for none.' },
    reticle: { default: 1, min: 0.62, max: 1.28, about: 'Half-size of the lock-on reticle lying on the floor at the target.' },
    motes: { default: 40, min: 10, max: 70, about: 'Glowing motes released around the eye each second.' },
    pace: { default: 1, min: 1, max: 3, about: 'Whole left-right scans the default target makes in one cycle.' },
    pulse: { default: 1, min: 0.4, max: 1.6, about: 'Depth of the glow breathing over the cycle.' },
  },
  variants: {
    sentry: {
      about: 'A large cold blue eye sweeps slowly with a wide bright beam and a tight reticle.',
      colors: ['#4fd2ff', '#123a6b', '#a9f4ff', '#f2fdff'],
      params: { size: 0.95, reach: 1.6, beam: 1, reticle: 0.72, pace: 1, pulse: 0.7 },
      speed: 0.8,
    },
    hunter: {
      about: 'A fierce red eye darts fast across the floor with a hot beam and swarms of sparks.',
      colors: ['#ff3a2f', '#6b1118', '#ff8a3d', '#fff0c2'],
      params: { size: 0.78, reach: 1.7, pace: 3, beam: 0.9, reticle: 1.05, motes: 54, pulse: 1.4 },
      speed: 1.3,
    },
    warden: {
      about: 'A huge amber guardian eye scans a wide arc with a soft glowing pool and lazy motes.',
      colors: ['#ffb347', '#7a3d12', '#ffe08a', '#fffbe6'],
      params: { size: 0.98, reach: 1.8, pace: 1, beam: 0.55, reticle: 1.12, motes: 12, pulse: 1.1, gaze: 1.2 },
      speed: 0.7,
    },
    scout: {
      about: 'A small green eye hops quickly between points with a thin reticle and few motes.',
      colors: ['#7dffb0', '#164d3a', '#c8ffe2', '#f4fff9'],
      params: { size: 0.58, reach: 1.1, pace: 2, beam: 0.7, reticle: 0.62, motes: 18, pulse: 0.8 },
      speed: 1.15,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
