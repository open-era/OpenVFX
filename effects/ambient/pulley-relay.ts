import { defineEffect, TAU } from '../../core/index.ts';
import {
  pulleyRelay, rimGeometry, spokeGeometry, axleGeometry, beltGeometry, arcGeometry,
} from '../../shapes/pulley-relay.ts';

const duration = 2.4;
// A flat 2D host looks down 30 degrees on ground meshes, so vertical extent projects by cos 30°. Dividing the
// travelling bend's height by this factor keeps its projected wave in the same place as the drawn one.
const FLAT_Y = Math.sqrt(3) / 2;

function train(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const count = Math.round(fx.p.count!);
  const bend = fx.p.bend! * (calm ? 0.22 : 1);
  const reach = fx.p.pitch! * ((count - 1) / 2 + 0.72 + bend * 0.9) * Math.sqrt(fx.intensity);
  const close = (u: number) => Math.min(1, Math.max(0, (0.956 - u) / 0.121)) ** 2;
  const grow = (u: number) => {
    const t = Math.min(1, Math.max(0, u / 0.09));
    return t * t * (3 - 2 * t);
  };
  const size = (u: number) => reach * close(u);
  const k = Math.sqrt(fx.intensity);
  const scale = (u: number) => fx.p.pitch! * k * close(u) * grow(u);
  const motion = {
    count, bend, arms: Math.round(fx.p.spokes!), radius: fx.p.radius!,
    travel: fx.p.turns! * (calm ? 0.08 : 1), lag: fx.p.stagger!,
  };
  const phase = fx.rand.next() * TAU;
  const half = (count - 1) / 2;
  // Axle centres in pitch units. The travelling bend is baked at its mid-run phase and the run itself still
  // slides along x with the belt through the layer radius curve.
  const wheels = Array.from({ length: count }, (_, i) => ({
    x: i - half,
    z: -(bend * Math.sin(1.14 * i - 4 + phase)) / FLAT_Y,
  }));
  const shear = (u: number) => fx.p.pitch! * k * close(u) * bend * (u - 0.5) * 1.7;
  const radius = fx.p.radius!;
  const lift = 1.126 * radius * fx.p.pitch! * k + (Math.abs(bend) * fx.p.pitch! * k) / FLAT_Y + 0.05 * k;
  const AWAY = -Math.sqrt(3);
  const depth = Math.sqrt(3) * lift;
  const rise = depth / (fx.p.pitch! * k);
  const frame = (count - 1) / 2 + 0.72 + 0.9 * bend;
  const aspect = Math.max(0.05, Math.min(1, (((Math.abs(bend) + 1.19 * radius) * 1.08 + rise) / frame), (7.9 - depth) / reach));
  const rimSpec = rimGeometry(wheels, radius);
  const spokeSpec = spokeGeometry(motion.arms, radius);
  const axleSpec = axleGeometry(wheels, radius);
  const beltSpec = beltGeometry(wheels, radius);
  const arcSpec = arcGeometry(radius);

  // ---- The drive belt: one extruded band wrapping the grooved rims, in the plane of the wheels.
  fx.mesh({
    name: 'belt', dur: duration, geometry: beltSpec,
    size: scale, radius: shear, variation: 0, pos: [0, AWAY * lift, lift],
    color: 'secondary', color2: 'core', color3: 'accent', rim: 0.45, emissive: 0.16,
    fallback: 'none',
  });

  // ---- One solid spoked plate per pulley, each turning on its own schedule through its tilt.
  for (let i = 0; i < count; i++) {
    const lag = fx.p.stagger!;
    const local = (u: number) => Math.min(1, Math.max(0, (u - 0.085 - i * lag / (count - 1)) / (0.83 - lag)));
    const spin = (u: number) => {
      const t = local(u);
      return t * t * (3 - 2 * t);
    };
    const turn = (u: number) => TAU * motion.travel * spin(u) + phase + 0.38 * i;
    const wx = wheels[i]!.x;
    const wz = wheels[i]!.z;
    fx.mesh({
      name: 'spokes', dur: duration, geometry: spokeSpec,
      size: scale, radius: (u: number) => wx * scale(u) + shear(u), variation: 0,
      pos: [0, AWAY * (lift + wz * fx.p.pitch! * k), lift + wz * fx.p.pitch! * k],
      tilt: (u: number) => turn(u),
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.14,
      fallback: 'none',
    });
  }

  // ---- The grooved rims of the whole row as one solid plate.
  fx.mesh({
    name: 'rims', dur: duration, geometry: rimSpec,
    size: scale, radius: shear, variation: 0, pos: [0, AWAY * lift, lift],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.18,
    fallback: 'none',
  });

  // ---- Axle caps and bosses standing proud of each wheel face.
  fx.mesh({
    name: 'axles', dur: duration, geometry: axleSpec,
    size: scale, radius: shear, variation: 0, pos: [0, AWAY * lift, lift],
    color: 'core', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.22,
    fallback: 'none',
  });

  // ---- The painted sweep arc overlay, held upright in the wheel plane at the lift height. It carries the
  // soft leading glow in 2D and aligns with the solid arcs' phase.
  fx.shape(pulleyRelay, {
    name: 'spinArc', dur: duration, size: [size, (u: number) => size(u) * aspect], color: 'accent', color2: 'core', glow: 0.45,
    space: 'ground', facing: 'upright', pos: [0, -depth, lift - depth],
    p: { ...motion, part: 3, phase, rise, aspect },
  });

  // ---- The leading sweep arc of each wheel while it turns: a solid glowing band that sweeps on the wheel's
  // own rotation and fades as the wheel locks.
  for (let i = 0; i < count; i++) {
    const lag = fx.p.stagger!;
    const local = (u: number) => Math.min(1, Math.max(0, (u - 0.085 - i * lag / (count - 1)) / (0.83 - lag)));
    const drive = (u: number) => {
      const t = local(u);
      return Math.sin(Math.PI * t);
    };
    const turn = (u: number) => TAU * motion.travel * (() => { const t = local(u); return t * t * (3 - 2 * t); })() + phase + 0.38 * i;
    const wz = wheels[i]!.z;
    fx.mesh({
      name: 'spinArc', dur: duration, geometry: arcSpec,
      size: scale, radius: (u: number) => wheels[i]!.x * scale(u) + shear(u), variation: 0,
      pos: [0, AWAY * (lift + wz * fx.p.pitch! * k), lift + wz * fx.p.pitch! * k],
      tilt: (u: number) => turn(u),
      alpha: (u: number) => drive(u),
      color: 'core', color2: 'accent', color3: 'accent', rim: 0.85, emissive: 0.45,
      fallback: 'none',
    });
  }
  for (let i = 0; i < count; i++) {
    fx.sound('click' as Parameters<typeof fx.sound>[0], { at: duration * (0.085 + i * fx.p.stagger! / (count - 1)), pitch: 0.78 + 0.1 * i });
  }
}

export default defineEffect({
  id: 'ambient.pulley-relay',
  title: 'Pulley relay',
  category: 'ambient',
  use: 'Center on a machine or puzzle lock to show its belt driving one pulley after another from left to right.',
  find: {
    en: ['sequentially turning row of pulleys', 'belt drive starting up', 'spoked wheels turning in sequence', 'pulley train'],
    zh: ['滑轮依次转动', '传动带启动', '一排皮带轮', '机械连动'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration,
  extent: 3.2, extentMax: 6.1,
  kind: 'orbit', objects: ['belt', 'rims', 'axles', 'spokes'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of pulleys threaded onto the belt.' },
    pitch: { default: 1.24, min: 0.92, max: 1.45, about: 'Distance between adjacent axles in world units.' },
    radius: { default: 0.405, min: 0.29, max: 0.44, about: 'Wheel radius as a fraction of axle spacing.' },
    spokes: { default: 3, min: 3, max: 6, about: 'Number of radial spokes on each pulley.' },
    stagger: { default: 0.55, min: 0.28, max: 0.66, about: 'Share of the cue between the first and last wheel engaging.' },
    turns: { default: 0.85, min: 0.32, max: 1.45, about: 'Revolutions of each wheel before it locks.' },
    bend: { default: 0, min: 0, max: 0.62, about: 'Depth of the travelling bend in axle spacings, 0 for a straight run.' },
  },
  variants: {
    trailingRow: {
      about: 'A long line of rollers follows the leader around successive bends in a flexible track.',
      params: { bend: 0.62, count: 7, pitch: 1.08, radius: 0.35, stagger: 0.62 },
      colors: ['#47edcf', '#256495', '#ffe280'],
    },
    hoist: {
      about: 'Three broad brass pulleys turn slowly for a heavy lift.',
      params: { count: 3, pitch: 1.45, spokes: 6, radius: 0.44, turns: 0.42 },
      speed: 0.78, colors: ['#edaa41', '#87473c', '#ffeab7'],
    },
    quickLatch: {
      about: 'Four narrow wheels snap into place in a quick succession for a small lock.',
      params: { count: 4, spokes: 4, turns: 0.5, stagger: 0.64, radius: 0.33 },
      speed: 1.36, parts: { belt: { off: true } },
    },
  },
  build(fx) { train(fx, false); },
  reduced(fx) { train(fx, true); },
});
