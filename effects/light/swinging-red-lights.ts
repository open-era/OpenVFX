import { defineEffect, type Fx, type Vec3 } from '../../core/index.ts';
import { pendantCage, pendantGlass, pendantPool, pendantShaft } from '../../shapes/swinging-red-lights.ts';

const turn = 2 * Math.PI;
const close = { size: (u: number) => Math.max(0, 1 - u * 1.45) ** 2 };
// Default reach (the floor line sits this far below the effect origin in 2D). Shifting the whole rig up by
// FLOOR and declaring the same centre keeps the 2D framing pixel-identical, while in three.js the grounded
// origin puts the floor at world height zero so the light pools lie on it and nothing dips below it.
const FLOOR = 1.15;

/** Normal in effect axes [right, up, toward the viewer] for an upright plate turned by yaw and pitch. */
function facing(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

function hang(fx: Fx, calm: boolean) {
  const p = fx.p;
  const count = Math.round(p.count!);
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, turn);
  const warning = (part: string) => fx.recoloured(part) ? 'primary' : 'bad';
  const r = p.radius! * k;
  const arc = p.swing! * (calm ? 0.12 : 1);
  const yAnchor = 1.55 * k;
  const y = yAnchor + FLOOR;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * p.spacing! * k;
    // 3D-first: the pendants hang in a receding row, each on its own upright plane turned about the vertical
    // (outer lamps face inward) and staggered a little in depth. Within a lamp the cage stands in front, the
    // glass lens sits just behind it and the light shaft falls a little further back; the pool is a floor
    // contact mark laid on the ground. 2D hosts ignore z, facing and ground height, so their projection keeps
    // every position, size, colour and timing it had.
    const lane = i - (count - 1) / 2;
    const yaw = -lane * 0.34;
    const plane = facing(yaw, 0);
    const rack = lane * 0.18;
    const drop = (p.cable! + 0.23 * (i % 2)) * k;
    const offset = phase + i * 0.81;
    const fault = fx.rand.range(0, turn);
    const angle = (u: number) => arc * Math.sin(turn * u + offset);
    const along = (u: number, length: number): [number, number] =>
      [x + length * Math.sin(angle(u)), y - length * Math.cos(angle(u))];
    const at = (u: number, length: number, depth: number): [number, number, number] => {
      const [px, py] = along(u, length);
      return [px, py, rack + depth];
    };
    const bulb = (u: number) => at(u, drop + 0.23 * r, -0.05);
    const reach = (u: number) => (yAnchor + p.reach! * k) / Math.cos(angle(u));
    const aim = (u: number) => along(u, reach(u));
    const start = drop + 0.38 * r;
    const width = p.spread! * k;
    // A loose contact drops out in short pairs. The slower envelope staggers faults along the row.
    const power = (u: number) => {
      const cycle = turn * u;
      const dip = (0.5 + 0.5 * Math.cos(6 * cycle + fault + 0.65 * Math.sin(2 * cycle))) ** 5;
      const depth = 0.69 + 0.3 * Math.sin(2 * cycle + offset);
      return calm ? 0.9 + 0.05 * Math.sin(cycle + offset) : 1 - p.flicker! * dip * depth;
    };
    const sweep = (u: number) => 0.67 * Math.sin(turn * u + offset + 0.75);
    const foot = (u: number) => width * (0.38 + 0.62 * power(u));
    fx.shape(pendantPool, {
      name: 'pool', space: 'ground', pos: aim, color: warning('pool'), color2: 'secondary', color3: 'dark', glow: 0.25,
      size: [u => 1.4 * foot(u), u => 0.29 * foot(u)], close,
      p: { shade: p.shadow!, sweep },
    });
    fx.shape(pendantShaft, {
      name: 'beam', pos: u => at(u, (reach(u) + start) / 2, -0.12), rot: angle, facing: plane,
      size: [width, u => (reach(u) - start) / 1.8], color: warning('beam'),
      color2: fx.recoloured('beam') ? 'secondary' : 'bad', color3: 'core', glow: 0.18, close,
      p: { spread: 0.84, power, shade: p.shadow!, sweep },
    });
    fx.shape(pendantGlass, {
      name: 'bulbs', pos: bulb, size: r * 2.35, rot: angle, facing: plane, color: warning('bulbs'),
      color2: fx.recoloured('bulbs') ? 'accent' : 'bad', color3: 'core', glow: 0.21, close,
      p: { power },
    });
    fx.shape(pendantCage, {
      name: 'shades', pos: u => at(u, (drop + 0.85 * r) / 2, 0), rot: angle, facing: plane,
      size: [r, (drop + 1.15 * r) / 2], color: 'secondary', color2: 'accent',
      color3: warning('shades'), glow: 0, close, p: { length: drop / r },
    });
  }
  fx.sound('charge', { loop: true, pitch: 0.61, volume: 0.13 });
}

export default defineEffect({
  id: 'light.swinging-red-lights',
  title: 'Flickering red pendants',
  category: 'light',
  use: 'Place at the middle of a corridor to swing a row of faulty warning lights over the floor.',
  find: {
    en: ['swinging red lights flicker', 'failing emergency lighting', 'swaying hanging lamps', 'pendulum warning lights'],
    zh: ['摇摆的红灯闪烁', '故障警示灯', '晃动吊灯', '走廊应急灯'],
  },
  events: ['enemy.alert'],
  timing: 'loop', duration: 3, release: 0.36,
  center: [0, FLOOR],
  extent: 2.84, extentMax: 4.35,
  kind: 'lightcast', objects: ['shades'],
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of independently flickering pendants.' },
    spacing: { default: 1.23, min: 1.05, max: 1.52, about: 'Distance between ceiling anchors.' },
    cable: { default: 1.19, min: 0.78, max: 1.53, about: 'Drop from the anchor to the lamp socket.' },
    radius: { default: 0.49, min: 0.34, max: 0.59, about: 'Scale of the cage, lens and luminous haze.' },
    swing: { default: 0.32, min: 0.08, max: 0.43, about: 'Peak deflection from vertical in radians.' },
    reach: { default: 1.15, min: 0.88, max: 1.6, about: 'Depth of the illuminated floor below the origin.' },
    spread: { default: 0.49, min: 0.12, max: 0.69, about: 'Width of each projected cone and its footprint.' },
    flicker: { default: 0.96, min: 0.18, max: 1, about: 'Strength of the intermittent power cuts.' },
    shadow: { default: 0.54, min: 0.25, max: 1, about: 'Width of the dark interruption projected on the floor.' },
  },
  variants: {
    sensorBeam: {
      about: 'A single red sensor beam flickers as a moving shadow cuts through the scan.',
      colors: ['#ff142d', '#8a1129', '#ff6551', '#ffddd3'],
      params: { count: 1, spread: 0.24, shadow: 1, reach: 1.58, cable: 0.8, swing: 0.4, radius: 0.47 },
    },
    station: {
      about: 'A bank of four cool inspection lights swings gently on short leads.',
      colors: ['#54dcff', '#383868', '#809efa'],
      params: { count: 4, swing: 0.13, cable: 0.86, radius: 0.38, flicker: 0.36 },
    },
    blackout: {
      about: 'Two amber lamps rock low over a dark passage with wide pools of failing light.',
      colors: ['#ff8b1e', '#752327', '#ffc347'], speed: 0.76,
      params: { count: 2, radius: 0.59, cable: 1.49, spread: 0.68, swing: 0.41, spacing: 1.51 },
    },
  },
  build(fx) { hang(fx, false); },
  reduced(fx) { hang(fx, true); },
});
