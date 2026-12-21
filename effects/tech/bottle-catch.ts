import { defineEffect, ease, fall } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { catchBottle, catchJaw, catchLink, catchPin } from '../../shapes/tech-bottle-catch.ts';

function phase(u: number, a: number, b: number) {
  return ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));
}

/** An upright plate normal in effect axes: right, up, toward the viewer. */
function face(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

export default defineEffect({
  id: 'tech.bottle-catch', title: 'Mechanical arm pausing to catch a bottle', category: 'tech',
  use: 'Place at the bottle neck when a robot intercepts a rising bottle, pauses with its jaws locked and lifts it away.',
  find: {
    en: ['mechanical arm pauses catching bottle', 'robot arm catches a bottle', 'gripper closes on bottle neck', 'bottling line catch and hold', 'robotic claw snatches flask'],
    zh: ['机械臂接住瓶子后停顿', '机械爪夹住瓶颈', '灌装线抓瓶', '机器人接瓶悬停'],
  },
  events: ['level.complete'], timing: 'once', duration: 2.2, kind: 'figure',
  objects: ['stand', 'arm', 'joints', 'gripper', 'bottle'],
  extent: 2.12, extentMax: 2.55, center: [-0.91, -0.31],
  params: {
    bottleSize: { default: 1.02, min: 0.78, max: 1.22, about: 'Size of the bottle and matching neck clamp.' },
    gauge: { default: 1, min: 0.76, max: 1.2, about: 'Thickness of the actuator housings and bearings.' },
    opening: { default: 0.32, min: 0.18, max: 0.5, about: 'Extra clearance on each side before the jaws close.' },
    travel: { default: 0.81, min: 0.46, max: 1.06, about: 'Distance the bottle travels up into the clamp.' },
    pause: { default: 0.24, min: 0.12, max: 0.34, about: 'Fraction of the play held still after closing the jaws.' },
    lift: { default: 0.66, min: 0.34, max: 0.92, about: 'Height the arm lifts its load after the pause.' },
    count: { default: 5, min: 2, max: 9, about: 'Number of short contact strokes at each jaw.' },
  },
  variants: {
    apothecary: { about: 'A slim brass gripper delicately lifts a small green vial.', colors: ['#ecad58', '#3a2851', '#49e0a2'], speed: 0.86, params: { bottleSize: 0.8, gauge: 0.78, pause: 0.33, count: 2 } },
    bottlingLine: { about: 'A quick steel clamp snatches a blue bottle high off the line.', colors: ['#d7eaff', '#293e7e', '#18acf5'], speed: 1.31, params: { pause: 0.13, opening: 0.45, travel: 1, lift: 0.9 } },
    heavyGlass: { about: 'A reinforced loader braces a large rose flask before a low lift.', colors: ['#ff892b', '#42244e', '#ff5c8c'], params: { gauge: 1.19, bottleSize: 1.21, lift: 0.35, count: 8 }, speed: 0.8 },
  },
  build(fx) {
    const { bottleSize: b, gauge, opening, travel, pause, lift, count } = fx.p as Record<
      'bottleSize' | 'gauge' | 'opening' | 'travel' | 'pause' | 'lift' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.35 : 1;
    const level = fx.rand.range(0.015, 0.25);
    const drift = fx.rand.range(0.19, 0.44) * motion;
    const catchAt = 0.36;
    const resume = catchAt + pause;
    const size = (u: number) => k * phase(u, 0, 0.09) * (1 - phase(u, 0.82, 0.97));
    const reach = (u: number) => motion * (1 - phase(u, 0.04, 0.245));
    const carry = (u: number) => motion * phase(u, resume, 0.82);
    const gap = (u: number) => b * (0.24 + opening * (1 - phase(u, 0.265, catchAt)));
    const gripX = (u: number) => -0.88 * reach(u) - 0.68 * carry(u);
    const gripY = (u: number) => 0.39 * reach(u) + lift * carry(u);
    const wristY = (u: number) => gripY(u) + 0.48 * b;
    const baseX = -2.28, baseY = -1.12;
    // Intersect the two fixed-length links above the line from the base to the wrist.
    const shoulder = (u: number) => {
      const x = gripX(u) - baseX, y = wristY(u) - baseY;
      return Math.atan2(y, x) + Math.acos(Math.min(1, Math.hypot(x, y) / 3.44));
    };
    const elbowX = (u: number) => baseX + 1.72 * Math.cos(shoulder(u));
    const elbowY = (u: number) => baseY + 1.72 * Math.sin(shoulder(u));
    const forearm = (u: number) => Math.atan2(wristY(u) - elbowY(u), gripX(u) - elbowX(u));
    const point = (u: number, x: number, y: number, z = 0): Vec3 => [x * size(u), y * size(u), z * size(u)];
    // Upright plates fixed in space: the arm swings in a plane just off the camera's, the bottle stands in
    // front of the links and the jaws turn inward around it, so every part sits at its own depth and facing.
    const D = { stand: -0.2, upper: -0.06, fore: 0.04, bottle: 0.1, jaw: 0.17, bar: 0.12, pinBase: 0.03, pinElbow: 0.08, pinWrist: 0.26 };
    const F = {
      stand: face(-0.12, -0.04), upper: face(0.24, 0.06), fore: face(0.16, -0.05), bottle: face(0.28, 0.03),
      bar: face(0.09, 0.05), pinBase: face(0.18, 0.1), pinElbow: face(0.12, 0.06), pinWrist: face(0.3, 0.12),
    };
    fx.shape(catchLink, {
      name: 'stand', pos: u => point(u, baseX, baseY - 0.29, D.stand), facing: F.stand,
      size: [u => 0.58 * size(u), u => 0.24 * gauge * size(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { slots: 5 },
    });
    fx.shape(catchLink, {
      name: 'arm', pos: u => point(u, (baseX + elbowX(u)) / 2, (baseY + elbowY(u)) / 2, D.upper), rot: shoulder, facing: F.upper,
      size: [u => 0.93 * size(u), u => 0.31 * gauge * size(u)], color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    });
    fx.shape(catchLink, {
      name: 'arm', pos: u => point(u, (gripX(u) + elbowX(u)) / 2, (wristY(u) + elbowY(u)) / 2, D.fore), rot: forearm, facing: F.fore,
      size: [u => 0.93 * size(u), u => 0.235 * gauge * size(u)], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    });
    const incoming = (u: number) => 1 - phase(u, 0.14, 0.335);
    const align = (u: number) => 1 - phase(u, 0.09, 0.26);
    fx.shape(catchBottle, {
      name: 'bottle', size: [u => 0.46 * b * size(u), u => b * size(u)],
      pos: u => point(u, drift * align(u) - 0.68 * carry(u), lift * carry(u) - travel * motion * incoming(u) - 0.55 * b, D.bottle),
      rot: u => -0.46 * drift * align(u), facing: F.bottle, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { level, lean: u => 0.35 * drift * align(u) + 0.19 * motion * Math.sin(Math.PI * carry(u)) },
    });
    for (const side of [-1, 1]) {
      fx.shape(catchJaw, {
        name: 'gripper', pos: u => point(u, gripX(u) + side * gap(u), gripY(u) + 0.16 * b, D.jaw + 0.05 * (side < 0 ? 1 : -1)),
        facing: face(-0.44 * side, 0.02),
        size: [u => 0.18 * b * size(u), u => 0.42 * b * size(u)], color: 'primary', color2: 'secondary', color3: 'core', p: { side }, glow: 0,
      });
    }
    fx.shape(catchLink, {
      name: 'gripper', pos: u => point(u, gripX(u), wristY(u), D.bar), facing: F.bar,
      size: [u => (gap(u) + 0.16 * b) * 1.09 * size(u), u => 0.15 * b * size(u)],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    });
    for (const [x, y, r, angle, z, facing] of [[() => baseX, () => baseY, 0.405 * gauge, shoulder, D.pinBase, F.pinBase],
      [elbowX, elbowY, 0.35 * gauge, forearm, D.pinElbow, F.pinElbow],
      [gripX, wristY, 0.23 * b, forearm, D.pinWrist, F.pinWrist]] as const) {
      fx.shape(catchPin, {
        name: 'joints', pos: u => point(u, x(u), y(u), z), facing, size: u => r * size(u), rot: angle,
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      });
    }
    const click = catchAt * fx.duration;
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'contact', at: click, count: Math.round(count * fx.intensity), sprite: 'spark',
        from: { shape: 'point', at: [side * 0.32 * b * k, 0] }, dir: side > 0 ? -0.25 : Math.PI + 0.25, spread: 1.62,
        speed: [2.1 * k, 4.2 * k], gravity: 3, drag: 3.7, life: [0.15, 0.3], size: [0.045 * k, 0.075 * k],
        sizeOver: fall(0.32), aspect: [1.6, 3.5], color: ['core', 'accent', 'primary'], glow: 0.55,
        depthOffset: (p) => (D.jaw + 0.05 * (side < 0 ? 1 : -1)) * k + (p.r[3] - 0.5) * 0.4 * k * (0.25 + 0.75 * p.u) });
    }
    fx.signal('caught', click);
    fx.sound('sweep', { at: 0.08 * fx.duration, volume: 0.28, pitch: 1.26 });
    fx.sound('hit', { at: click, volume: 0.35, pitch: 1.65 });
    fx.sound('sweep', { at: resume * fx.duration, volume: 0.23, pitch: 0.86 });
  },
});
