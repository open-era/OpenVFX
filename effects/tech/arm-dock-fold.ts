import { defineEffect, fall } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { armBearing, armCradle, armPincer, armPlate } from '../../shapes/tech-arm-dock-fold.ts';

type Control = 'reach' | 'lift' | 'gauge' | 'jaw' | 'foldTime' | 'vents' | 'sparks';

/** An upright plate normal in effect axes: right, up, toward the viewer. */
function face(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

function step(u: number, a: number, b: number) {
  const v = Math.min(1, Math.max(0, (u - a) / (b - a)));
  return v * v * (3 - 2 * v);
}

function cycle(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { reach, lift, gauge, jaw, foldTime, vents, sparks } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const span = 0.5 * reach;
    const socket = span + 0.72;
    const lock = foldTime + 0.105;
    const click = fx.duration * lock;
    // The machine stands in space: the base plate sits behind the arm, the links step forward from boom to
    // forearm and gripper, the bearings sit proud on their joints and the dock cover and latch close in front.
    // Each plate is also turned a little, so the folding arm reads at a glance as it turns on the floor.
    const D = {
      dock: -0.20, lift: -0.08, boom: 0, fore: 0.08, grip: 0.13,
      pinShoulder: 0.11, pinElbow: 0.15, pinWrist: 0.19, cradle: 0.20, latch: 0.26,
    };
    const F = {
      dock: face(0.06, -0.05), lift: face(-0.08, 0.06), boom: face(0.20, 0.05), fore: face(0.13, -0.06),
      grip: face(-0.18, 0.07), pinShoulder: face(0.13, 0.09), pinElbow: face(0.19, 0.06), pinWrist: face(0.25, 0.11),
      cradle: face(-0.06, 0.03), latch: face(0.10, -0.04),
    };
    const scale = (u: number) => k * (1 - step(u, 0.81, 0.95));
    const padded = (u: number) => 1.25 * scale(u);
    const time = (u: number) => u / foldTime;
    const slide = (u: number) => step(time(u), 0.76, 1);
    const cover = (u: number) => step(u, foldTime - 0.01, lock);
    const shoulder = (u: number) => (calm ? 0.64 : 1) * lift * (1 - step(time(u), 0.31, 0.95));
    const forearm = (u: number) => {
      const start = calm ? -1.98 : -0.19;
      return start + (-2.96 - start) * step(time(u), 0.16, 0.74);
    };
    const wrist = (u: number) => -Math.PI + (calm ? 0.54 : 2.13) * (1 - step(time(u), 0.04, 0.61));

    // Each local offset is measured from a pin, so no joint can come apart during the fold.
    const point = (u: number, first: number, second: number, tip = 0, z = 0): Vec3 => {
      const a = shoulder(u), b = forearm(u), c = wrist(u);
      const x = -span + reach * (first * Math.cos(a) + 0.66 * second * Math.cos(b)) + tip * Math.cos(c);
      const y = 0.55 - 0.5 * slide(u) + reach * (first * Math.sin(a) + 0.66 * second * Math.sin(b)) + tip * Math.sin(c);
      return [scale(u) * x, scale(u) * y, scale(u) * z];
    };

    fx.shape(armPlate, {
      name: 'dock', size: [u => socket * 0.94 * padded(u), u => 0.37 * padded(u)],
      pos: (u): Vec3 => [0, 0.05 * scale(u), D.dock * scale(u)], facing: F.dock,
      color: 'secondary', color2: 'primary', color3: 'accent', p: { taper: 0 },
    });
    fx.shape(armPlate, {
      name: 'lift', size: [u => (0.47 - 0.26 * slide(u)) * padded(u), u => 0.31 * gauge * padded(u)], rot: Math.PI / 2,
      pos: (u): Vec3 => [-span * scale(u), (0.22 - 0.27 * slide(u)) * scale(u), D.lift * scale(u)], facing: F.lift,
      color: 'accent', color2: 'secondary', glow: 0, color3: 'core', p: { taper: 0.08 },
    });
    fx.shape(armPlate, {
      name: 'boom', size: [u => span * padded(u), u => 0.25 * gauge * padded(u)],
      pos: u => point(u, 0.5, 0, 0, D.boom), rot: shoulder, facing: F.boom,
      color: 'primary', color2: 'secondary', glow: 0, color3: 'core',
    });
    fx.shape(armPlate, {
      name: 'forearm', size: [u => span * 0.66 * padded(u), u => 0.19 * gauge * padded(u)],
      pos: u => point(u, 1, 0.5, 0, D.fore), rot: forearm, facing: F.fore,
      color: 'accent', color2: 'secondary', glow: 0, color3: 'core',
    });
    fx.shape(armPincer, {
      name: 'gripper', size: u => jaw * padded(u), pos: u => point(u, 1, 1, jaw * 0.78, D.grip), rot: wrist, facing: F.grip,
      color: 'primary', color2: 'accent', glow: 0, color3: 'core', p: { gap: u => 0.13 + 0.37 * (1 - step(time(u), 0.06, 0.32)) },
    });
    for (const [first, second, radius, turn, z, facing] of [
      [0, 0, 0.33, shoulder, D.pinShoulder, F.pinShoulder],
      [1, 0, 0.285, forearm, D.pinElbow, F.pinElbow],
      [1, 1, 0.19, wrist, D.pinWrist, F.pinWrist],
    ] as const) {
      fx.shape(armBearing, {
        name: 'bearings', size: u => radius * gauge * padded(u), pos: u => point(u, first, second, 0, z), rot: turn, facing,
        color: 'secondary', color2: 'primary', glow: 0, color3: 'core',
      });
    }
    fx.shape(armCradle, {
      name: 'dock', size: [u => socket * padded(u), u => 0.67 * padded(u)],
      pos: (u): Vec3 => [0, 0, D.cradle * scale(u)], facing: F.cradle,
      color: 'primary', color2: 'secondary', glow: 0, color3: 'core', p: { close: cover, bars: Math.round(vents) },
    });
    // The clasp runs out from the middle as the cover seats.
    fx.shape(armPlate, {
      name: 'latch', pos: (u): Vec3 => [0, (-0.34 + 0.52 * cover(u)) * scale(u), D.latch * scale(u)], facing: F.latch,
      size: [u => (0.34 + 0.6 * cover(u)) * padded(u), u => 0.145 * padded(u)],
      color: 'accent', color2: 'secondary', glow: 0, color3: 'core', p: { taper: 0 },
    });
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'contacts', sprite: 'spark', count: Math.round(sparks * fx.intensity), at: click, emit: 0.035,
        from: { shape: 'point', at: [side * 0.68 * socket * k, 0.42 * k] }, dir: side > 0 ? 1.12 : Math.PI - 1.12,
        spread: 0.73, speed: [2.1 * k, 4.4 * k], gravity: 6, drag: 3, life: [0.16, 0.29],
        size: [0.055 * k, 0.09 * k], aspect: [1.7, 3.7], sizeOver: fall(0.22), color: ['core', 'accent', 'primary'], glow: 0.65,
        depthOffset: p => D.latch * k + (p.r[3] - 0.5) * 0.24 * k * (0.25 + 0.75 * p.u),
      });
    }
    fx.sound('sweep', { at: foldTime * fx.duration * 0.22, volume: 0.35, pitch: 0.76 });
    fx.sound('hit', { at: click, volume: 0.44, pitch: 1.3 });
    fx.feel({ at: click, shake: 0.07 });
    fx.signal('docked', click);
  };
}

export default defineEffect({
  id: 'tech.arm-dock-fold',
  title: 'Mechanical arm folding into dock',
  category: 'tech',
  use: 'Place at the centre of a machine bay when its gripper closes, folds under the boom and locks inside the dock.',
  find: {
    en: ['mechanical arm folding into dock', 'robot arm stowing', 'retract articulated gripper', 'folding crane arm', 'robotic claw shutdown'],
    zh: ['机械臂折叠入坞', '机械手收回底座', '机器人手臂收纳', '机械爪合拢', '折叠吊臂归位'],
  },
  timing: 'once', duration: 1.8, extent: 1.83, extentMax: 2.18, center: [0, 0.93],
  events: ['level.complete'], kind: 'figure', objects: ['dock', 'lift', 'boom', 'forearm', 'gripper', 'bearings', 'latch'],
  params: {
    reach: { default: 1.74, min: 1.38, max: 2.04, about: 'Length of the upper boom and its matching cradle.' },
    lift: { default: 1.29, min: 1.08, max: 1.58, about: 'Starting angle of the raised boom in radians.' },
    gauge: { default: 1, min: 0.76, max: 1.18, about: 'Thickness of the housings and diameter of the bearings.' },
    jaw: { default: 0.38, min: 0.28, max: 0.48, about: 'Size of the two closing fingers.' },
    foldTime: { default: 0.58, min: 0.44, max: 0.66, about: 'Share of the cycle spent retracting before the cover slides up.' },
    vents: { default: 4, min: 2, max: 7, about: 'Number of vent slots on each side of the front plate.' },
    sparks: { default: 6, min: 2, max: 12, about: 'Contact sparks on each end of the latch.' },
  },
  variants: {
    freight: { about: 'A heavy amber loader parks slowly after a cargo transfer.', colors: ['#f8ac33', '#553b55', '#ef5128'], speed: 0.8, params: { gauge: 1.18, jaw: 0.48, foldTime: 0.65, sparks: 11 } },
    surgical: { about: 'A slim mint precision tool folds quickly with a quiet contact.', colors: ['#65eacd', '#254982', '#e5ffef'], params: { reach: 1.44, gauge: 0.77, jaw: 0.28, sparks: 2, foldTime: 0.46 }, speed: 1.26 },
    highReach: { about: 'A tall violet arm stows after servicing a high shelf.', colors: ['#b193ff', '#453785', '#f675bc'], params: { reach: 2, lift: 1.5, vents: 6 } },
  },
  build: cycle(false),
  reduced: cycle(true),
});
