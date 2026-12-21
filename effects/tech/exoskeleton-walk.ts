import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { driveBoot, driveHarness, driveLink } from '../../shapes/tech-exoskeleton-walk.ts';

type Controls = 'stride' | 'clearance' | 'swing' | 'lean' | 'gauge' | 'bearing' | 'pack' | 'vents' | 'stance';
type Point = (u: number) => Vec2;

/** An upright plate normal in effect axes: right, up, toward the viewer. */
function face(yaw: number, pitch = 0): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

// The suit stands in space: the far side sits behind the torso and the near side in front of it,
// and each side's plates turn slightly around the body so the figure has volume off the profile.
const DEPTH = { leg: 0.21, arm: 0.29 };
const TURN = { leg: 0.20, arm: 0.27, body: 0.10 };

// One cycle per leg. Through stance the boot tracks backwards at a steady
// ground speed. The swing runs heel first into the next planted position.
function step(t: number, stance: number, stride: number, clearance: number) {
  const phase = t - Math.floor(t);
  const swing = Math.max(0, (phase - stance) / (1 - stance));
  const lift = Math.sin(Math.PI * swing);
  const reach = phase < stance ? 1 - 2 * phase / stance : -Math.cos(Math.PI * swing);
  const pitch = -0.48 * Math.sin(TAU * swing) * clearance * lift;
  return { x: stride * reach, y: 0.19 + clearance * lift * lift, pitch };
}

// Intersect the two equal-length links, choosing the forward-facing knee.
function hinge([x, y]: Vec2, [a, b]: Vec2): Vec2 {
  const dx = a - x, dy = b - y;
  const reach = Math.hypot(dx, dy);
  const bend = Math.sqrt(Math.max(0, 1.095 ** 2 - reach * reach * 0.25)) / reach;
  return [(x + a) * 0.5 - dy * bend, (y + b) * 0.5 + dx * bend];
}

function walk(fx: Fx<Controls>) {
  const { stride, clearance, swing, lean, gauge, bearing, pack, vents, stance } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const reach = stride * (calm ? 0.39 : 1);
  const lift = clearance * (calm ? 0.22 : 1);
  const drive = fx.rand.range(0.91, 1.08);
  const tilt = lean + fx.rand.range(-0.024, 0.024);
  const power = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.26, 0.74], [0.66, 0]) };
  // Lowest just after contact, highest at mid-stance. Keep the pelvis
  // independent of the free boot so the passing leg cannot pull it down.
  const hip: Point = u => {
    const compression = 0.5 + 0.5 * Math.cos(2 * TAU * (u - (stance - 0.5) / 2));
    return [0, 2.30 - (2.12 - Math.sqrt(2.12 ** 2 - reach ** 2)) * compression];
  };
  const shoulder: Point = u => [tilt * 0.99 - 0.058, hip(u)[1] + 1.13];

  for (const front of [false, true]) {
    const offset = front ? 0 : 0.5;
    const sideZ = front ? DEPTH.leg : -DEPTH.leg;
    const armZ = front ? DEPTH.arm : -DEPTH.arm;
    const legFace = face(front ? TURN.leg : -TURN.leg);
    const armFace = face(front ? TURN.arm : -TURN.arm);
    const foot = (u: number) => step(u + offset, stance, reach, lift);
    const ankle: Point = u => [foot(u).x, foot(u).y];
    const knee: Point = u => hinge(hip(u), ankle(u));
    const angle = (u: number) => -0.22 - swing * (calm ? 0.27 : 1) * Math.cos(TAU * (u + offset - 0.035));
    const elbow: Point = u => [shoulder(u)[0] + 0.70 * Math.sin(angle(u)), shoulder(u)[1] - 0.70 * Math.cos(angle(u))];
    const forearm = (u: number) => angle(u) + 0.65 * drive + 0.14 * (calm ? 0 : 1) * Math.sin(TAU * (u + offset));
    const hand: Point = u => [elbow(u)[0] + 0.64 * Math.sin(forearm(u)), elbow(u)[1] - 0.64 * Math.cos(forearm(u))];
    const size = (front ? 1.12 : 0.90) * gauge;
    const shell = front ? 'primary' : 'secondary';
    const trim = front ? 'accent' : 'primary';
    const link = (name: string, a: Point, b: Point, width: number, start: number, end: number, z: number, facing: Vec3) => {
      const radius = bearing * (front ? 0.92 : 0.83);
      const cap = Math.max(start, end) * radius + 0.055;
      const height = Math.max(width * size * 1.14, cap);
      const half = (u: number) => 0.5 * Math.hypot(b(u)[0] - a(u)[0], b(u)[1] - a(u)[1]);
      fx.shape(driveLink, {
        name, close, color: 'secondary', color2: shell, color3: trim, glow: 0, facing,
        pos: u => [(a(u)[0] + b(u)[0]) / 2, (a(u)[1] + b(u)[1]) / 2, z],
        size: [u => half(u) + cap, height],
        rot: u => Math.atan2(b(u)[1] - a(u)[1], b(u)[0] - a(u)[0]),
        p: {
          bore: drive, travel: u => 0.48 + 0.47 * Math.cos(TAU * (u + offset)),
          lengthRatio: u => 1 + cap / half(u), crossRatio: height / (width * size),
          aspect: u => (half(u) + cap) / height, startHub: start * radius / height, endHub: end * radius / height,
        },
      });
    };
    // Load runs from heel to toe during the planted half of each step.
    const load = (u: number) => Math.min(1, ((u + offset) % 1) / stance);
    const pressure = (u: number) => Math.sin(Math.PI * load(u)) ** 0.65;
    fx.ribbon({
      name: 'pressure', close: { size: close.size, alpha: keys([0, 1], [0.46, 0]) },
      segments: 10, color: ['accent', 'core', 'accent'], glow: 0.48 * power,
      path: (s, u) => [foot(u).x + 0.38 * load(u) - 0.06 + (s - 0.5) * 0.92, 0.012, sideZ],
      width: u => 0.135 * pressure(u), taper: s => Math.sin(Math.PI * s),
    });
    link('thighs', hip, knee, 0.258, 0.235, 0.19, sideZ, legFace);
    fx.shape(driveBoot, {
      name: 'boots', close, pos: u => {
        const { x, y, pitch } = foot(u);
        return [x + 0.16 * Math.cos(pitch) + 0.04 * Math.sin(pitch), y + 0.16 * Math.sin(pitch) - 0.04 * Math.cos(pitch), sideZ];
      },
      facing: face(front ? TURN.leg * 0.85 : -TURN.leg * 0.85), size: [0.35, 0.20], rot: u => foot(u).pitch,
      color: 'secondary', color2: shell, color3: trim, glow: 0,
    });
    link('shins', knee, ankle, 0.22, 0.19, 0.126, sideZ, legFace);
    link('arms', shoulder, elbow, 0.19, 0.221, 0.143, armZ, armFace);
    link('arms', elbow, hand, 0.17, 0.143, 0.141, armZ, armFace);
    if (!front) {
      fx.shape(driveHarness, {
        name: 'harness', close, pos: u => [0, hip(u)[1] + 0.86, 0], facing: face(TURN.body, 0.02), size: 1.04,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: { lean: tilt, pack, slots: Math.round(vents) },
      });
    }
  }
  fx.sound('hit', { volume: 0.18, pitch: 0.78 });
  fx.sound('hit', { at: fx.duration * 0.5, volume: 0.16, pitch: 0.85 });
}

export default defineEffect({
  id: 'tech.exoskeleton-walk', category: 'tech', title: 'Powered exoskeleton walk',
  use: 'Anchor at the floor between the boots and move forward with the wearer to show a powered suit mirroring their steps.',
  find: {
    en: ['exoskeleton mimics walking motion', 'powered leg braces', 'exosuit walk cycle', 'articulated hydraulic legs', 'walking servo armour'],
    zh: ['外骨骼模仿行走动作', '动力装甲步行循环', '机械助力腿', '液压关节迈步'],
  },
  events: ['footstep'], timing: 'loop', duration: 4 / 3, release: 0.42,
  extent: 2.25, center: [0, 2.02], kind: 'figure', objects: ['harness', 'boots', 'arms', 'thighs', 'shins'],
  params: {
    stride: { default: 0.88, min: 0.42, max: 1.14, about: 'Forward reach of the heel from the hip at contact.' },
    clearance: { default: 0.42, min: 0.16, max: 0.68, about: 'Height the boot clears the floor on its return.' },
    swing: { default: 0.64, min: 0.24, max: 0.92, about: 'Shoulder travel in radians opposite the stepping leg.' },
    lean: { default: 0.16, min: 0.02, max: 0.30, about: 'Forward slope of the back frame and helmet.' },
    gauge: { default: 1, min: 0.70, max: 1.32, about: 'Thickness of the limb plates and their sliding rams.' },
    bearing: { default: 1, min: 0.78, max: 1.3, about: 'Diameter multiplier for the ringed motor housings.' },
    pack: { default: 0.26, min: 0.16, max: 0.45, about: 'Depth of the vented power pack behind the spine.' },
    vents: { default: 4, min: 2, max: 6, about: 'Number of open cooling slots in the pack.' },
    stance: { default: 0.56, min: 0.5, max: 0.68, about: 'Fraction of each cycle spent with a boot on the ground.' },
  },
  variants: {
    freight: { about: 'A broad load-bearing suit takes short deliberate steps.', speed: 0.72, params: { gauge: 1.32, pack: 0.45, stride: 0.58, bearing: 1.26, stance: 0.65 } },
    scout: { about: 'A light frame leans forward into a quick long stride.', speed: 1.28, params: { lean: 0.29, stride: 1.12, gauge: 0.73, swing: 0.89, pack: 0.16 } },
    highStep: { about: 'A nearly upright rig lifts its knees over rough ground.', params: { lean: 0.03, clearance: 0.67, stride: 0.64, swing: 0.34 }, colors: ['#ff9136', '#493256', '#ffe78b'] },
  },
  build: walk, reduced: walk,
});
