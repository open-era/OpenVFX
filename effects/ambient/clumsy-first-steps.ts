import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { learnerBoot, learnerCab, learnerStrut } from '../../shapes/clumsy-first-steps.ts';

type Controls = 'stride' | 'lift' | 'wobble' | 'hesitation' | 'boots' | 'height' | 'scuffs';

/** An upright plate normal in effect axes: right, up, toward the viewer. */
function face(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

function walk(fx: Fx<Controls>, calm: boolean) {
  const { stride, lift, wobble, hesitation, boots, height, scuffs } = fx.p;
  const dur = fx.duration;
  const reach = stride * (calm ? 0.55 : 1);
  const effort = calm ? 0.25 : Math.sqrt(fx.intensity);
  const shake = effort * wobble * fx.rand.range(0.88, 1.12);
  const start = 0.32 - hesitation;
  const steps = [0.36, 0.576, 0.775];
  const scale = (u: number) => smooth(u / 0.095) * (1 - smooth((u - 0.83) / 0.115));
  const smooth = (x: number) => {
    const t = Math.max(0, Math.min(1, x));
    return t * t * (3 - 2 * t);
  };
  const progression = (u: number) => reach * (-0.96 + 0.61 * smooth((u - 0.16) / 0.26)
    + 0.72 * smooth((u - 0.41) / 0.21) + 0.62 * smooth((u - 0.62) / 0.19));
  const balance = keys([0, 0], [start, -0.14], [0.262, 0.16], [0.31, -0.08], [0.388, 0.23],
    [0.46, -0.12], [0.59, 0.09], [0.69, -0.04], [0.79, 0.04], [0.84, 0]);
  const buckle = keys([0, 0], [start, -0.11], [0.27, 0.08], [0.345, 0], [0.397, -0.43],
    [0.474, 0.06], [0.56, 0], [0.596, -0.19], [0.685, 0.06], [0.796, -0.08], [0.84, 0]);
  const hipX = (u: number) => progression(u) + shake * balance(u);
  const hipY = (u: number) => height + buckle(u) * Math.min(shake, 1.2);
  // Scale the whole pose about its floor contact rather than dissolving the joints separately.
  // Depth rides the same pop-in: the legs stand on either side of the pod in space.
  const place = (u: number, x: number, y: number, z = 0): Vec3 => [
    progression(u) + (x - progression(u)) * scale(u), y * scale(u), z * scale(u),
  ];
  const shoe = 0.365 * boots;
  const ankle = (u: number, near: boolean) => {
    const first = Math.max(0, Math.min(1, (u - start) / (steps[0]! - start)));
    const second = Math.max(0, Math.min(1, (u - 0.435) / (steps[1]! - 0.435)));
    const last = Math.max(0, Math.min(1, (u - 0.63) / (steps[2]! - 0.63)));
    const arc = (t: number) => Math.sin(Math.PI * t);
    const kick = near ? arc(first) * (1.13 + 0.28 * Math.sin(first * 3 * Math.PI)) + 0.7 * arc(last) : 0.91 * arc(second);
    const x = near ? -1.27 + 1.25 * smooth(first) + 1.3 * smooth(last) + 0.16 * shake * Math.sin(2 * Math.PI * first) * arc(first)
      : -0.65 + 1.28 * smooth(second);
    const pitch = (t: number) => arc(t) * (1.4 * t - 0.58);
    const angle = effort * (near ? 1.6 * pitch(first) + 0.64 * pitch(last) : pitch(second));
    return { x: x * reach, y: 0.57 * shoe + lift * Math.min(effort, 1.25) * kick, angle };
  };

  for (let i = 0; i < steps.length; i++) {
    const at = dur * steps[i]!;
    const x = reach * [-0.02, 0.63, 1.28][i]! + 0.1 * shoe;
    const weight = [1.2, 0.91, 0.74][i]! * Math.sqrt(boots);
    const spread = weight * (calm ? 0.48 : 0.77) * Math.sqrt(fx.intensity);
    fx.shape(ring, {
      name: 'footfalls', at, dur: 0.33, pos: [x, 0], space: 'ground', size: [spread, spread * 0.24],
      color: 'accent', color2: 'primary', glow: 0.12, alpha: fall(0.56),
      p: { radius: ramp(0.18, 0.89, ease.outCubic), width: ramp(0.29, 0.025, ease.out), bloom: 0 },
    });
    fx.sprites({
      name: 'scuffs', at, sprite: 'puff', from: { shape: 'point', at: [x - 0.52 * shoe, 0.075] },
      count: Math.round(scuffs * weight * fx.intensity), life: [0.22, 0.36], dir: 2.35, spread: 0.42,
      speed: [1.15, 3.4 * weight], gravity: 5.4, drag: 2.4, size: [0.063, 0.125], sizeOver: fall(0.23),
      color: ['core', 'accent', 'secondary'], glow: 0.1,
      depthOffset: p => (i === 1 ? -0.28 : 0.28) + (p.r[3] - 0.5) * 0.48 * (0.35 + 0.65 * p.u),
    });
    fx.sound('hit', { at, pitch: 0.86 + 0.23 * i, volume: 0.25 * weight });
  }

  for (const near of [false, true]) {
    const pose = (u: number) => {
      const foot = ankle(u, near);
      const hx = hipX(u) + (near ? -0.155 : 0.155);
      const hy = hipY(u);
      const dx = foot.x - hx, dy = hy - foot.y;
      const span = Math.max(0.001, Math.hypot(dx, dy));
      // The nearer knee leads the swing, while the trailing piston retracts.
      const bend = (near ? 1.12 : 0.63) * Math.sqrt(Math.max(0.012, ((height - 0.055) ** 2 - span ** 2) * 0.25));
      const kx = (hx + foot.x) / 2 + dy / span * bend;
      const ky = (hy + foot.y) / 2 + dx / span * bend;
      return [{ x: hx, y: hy }, { x: kx, y: ky }, foot];
    };
    const shell = near ? 'primary' : 'secondary';
    // Near and far legs stand on opposite sides of the pod, their joints and boots following their own depth lane.
    const legZ = near ? 0.28 : -0.28;
    const legFace = near ? face(0.08, 0.04) : face(0.11, 0.03);
    const jointZ = near ? 0.32 : -0.32;
    const jointFace = near ? face(0.05, 0.01) : face(0.07, 0.01);
    const bootZ = near ? 0.30 : -0.30;
    const bootFace = near ? face(0.14, -0.02) : face(0.12, -0.03);
    for (const i of [0, 1]) {
      fx.shape(learnerStrut, {
        name: 'legs', dur, color: shell, color2: near ? 'secondary' : 'accent', color3: 'core', glow: 0,
        facing: legFace,
        pos: u => {
          const p = pose(u);
          return place(u, (p[i]!.x + p[i + 1]!.x) / 2, (p[i]!.y + p[i + 1]!.y) / 2, legZ);
        },
        size: [u => {
          const p = pose(u);
          return scale(u) * 0.61 * Math.hypot(p[i + 1]!.x - p[i]!.x, p[i + 1]!.y - p[i]!.y);
        }, u => scale(u) * (i ? 0.142 : 0.17)],
        rot: u => {
          const p = pose(u);
          return Math.atan2(p[i + 1]!.y - p[i]!.y, p[i + 1]!.x - p[i]!.x);
        },
      });
    }
    fx.shape(disc, {
      name: 'legs', dur, facing: jointFace,
      pos: u => { const knee = pose(u)[1]!; return place(u, knee.x, knee.y, jointZ); },
      size: u => scale(u) * 0.191, color: 'secondary', color2: near ? 'accent' : 'primary', glow: 0,
      p: { radius: 0.85, hole: -0.12, bloom: 0 },
    });
    fx.shape(learnerBoot, {
      name: 'boots', dur, color: near ? 'accent' : 'primary', color2: 'secondary', color3: near ? 'core' : 'accent', glow: 0,
      facing: bootFace,
      pos: u => {
        const f = ankle(u, near);
        return place(u, f.x + 0.39 * shoe * Math.cos(f.angle), f.y + 0.39 * shoe * Math.sin(f.angle) - shoe * 0.07, bootZ);
      },
      size: [u => shoe * scale(u), u => 0.64 * shoe * scale(u)], rot: u => ankle(u, near).angle,
    });
  }
  fx.shape(learnerCab, {
    name: 'pod', dur, pos: u => place(u, hipX(u), hipY(u) + 0.275, 0), facing: face(0.18, 0.06),
    size: [u => 0.62 * scale(u), u => 0.49 * scale(u)], rot: u => -1.65 * balance(u) * shake,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { gaze: u => u < 0.58 ? -0.11 : 0.025, blink: keys([0.355, 1], [0.391, 0], [0.425, 1]) },
  });
}

export default defineEffect({
  id: 'ambient.clumsy-first-steps',
  title: 'Clumsy first steps',
  category: 'ambient',
  use: 'Place on the ground halfway along a little robot’s first walk as it tests one leg, stumbles and finds its balance.',
  find: {
    en: ['clumsy limb learning walk', 'robot learning to walk', 'wobbly first steps', 'stumbling mechanical legs', 'knees buckle', 'unsteady gait'],
    zh: ['笨拙学步', '机器人蹒跚学步', '机械腿试走', '膝盖打软', '摇晃着站稳'],
  },
  events: ['footstep'], timing: 'once', duration: 3, center: [0, 1.06], extent: 2.02, extentMax: 2.55,
  kind: 'figure', objects: ['pod', 'legs', 'boots'],
  params: {
    stride: { default: 1, min: 0.72, max: 1.25, about: 'Spacing between the three planted steps.' },
    lift: { default: 0.41, min: 0.21, max: 0.57, about: 'Height of the awkward toe lift before each landing.' },
    wobble: { default: 1, min: 0.32, max: 1.35, about: 'Weight shift, tilt and knee collapse on the first stumble.' },
    hesitation: { default: 0.19, min: 0.085, max: 0.25, about: 'Fraction of the walk spent testing the first step before committing.' },
    boots: { default: 1, min: 0.72, max: 1.28, about: 'Size of the padded shoes and the width of their landing marks.' },
    height: { default: 1.45, min: 1.18, max: 1.76, about: 'Height of the hip joint above the ground when standing straight.' },
    scuffs: { default: 7, min: 3, max: 16, about: 'Number of dust flecks kicked back by a footfall.' },
  },
  variants: {
    tiptoe: { about: 'A little mint walker takes short cautious steps in small shoes.', colors: ['#47d6ba', '#23435e', '#f6d076'], params: { stride: 0.74, boots: 0.76, wobble: 0.42, scuffs: 3 }, speed: 0.84 },
    stomp: { about: 'A squat orange walker brings heavy boots down in a spray of dust.', colors: ['#fb9838', '#663448', '#fbdf80'], params: { boots: 1.27, height: 1.22, lift: 0.54, scuffs: 15 }, speed: 1.13 },
    stilts: { about: 'A tall violet walker lurches forward on widely spaced, uncertain legs.', colors: ['#bb93ff', '#40348b', '#63e0ff'], params: { height: 1.76, stride: 1.23, wobble: 1.34, hesitation: 0.24 } },
  },
  build(fx) { walk(fx, false); },
  reduced(fx) { walk(fx, true); },
});
