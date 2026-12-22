import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { billow, shockfront } from '../../shapes/matter.ts';
import { BRANCH_PARTS } from '../../shapes/thrown-branch.ts';

type Knob = 'reach' | 'arc' | 'flight' | 'length' | 'width' | 'linger' | 'count' | 'spread' | 'turns';

/** Seconds the whole effect lasts. */
const DURATION = 2;
/** Seconds the branch takes to settle flat after touching the ground. */
const SETTLE = 0.34;
/** Seconds of the little bounce after the first touch. */
const BOUNCE = 0.42;
/** Share of the throw's reach the branch skids after landing. */
const SKID = 0.14;
/** Stations along the arc that shed powder billows. */
const STATIONS = 6;
/** Flat views foreshorten a ground mesh's height by cos 30°: divide by it so the 2D arc matches the dust. */
const FLAT_RISE = 1 / Math.sqrt(0.75);

/** Shared builder for the full-motion and reduced-motion (calm) versions. */
function toss(fx: Fx<Knob>, calm: boolean): void {
  const { reach, arc, flight, length, width, linger, count, spread, turns } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const D = fx.duration;
  const [dx, dy] = fx.target ?? [reach, 0];
  const height = arc * (calm ? 0.62 : 1);
  const travel = flight;
  const settle = calm ? SETTLE * 1.35 : SETTLE;
  const drift = spread * (calm ? 0.36 : 1);
  const sizeK = length * k;
  const bw = width * k * (flat ? 1.38 : 1.52);
  const swell = keys([0, 0.46], [0.19, 0.93], [0.48, 1.22], [0.76, 1.02], [1, 0]);
  const landSwell = keys([0, 0.58], [0.16, 0.92], [0.48, 1.15], [0.78, 0.9], [1, 0]);
  const shrink = keys([0, 1], [0.8, 1], [0.9, 0.68], [0.97, 0.28], [1, 0]);
  const gritSize = keys([0, 0.7], [0.18, 1], [0.53, 0.87], [1, 0]);
  const roll = fx.rand.next() * TAU;
  const bow = fx.rand.range(-0.26, 0.26) * reach * 0.1;
  const yaw0 = fx.rand.range(-0.55, 0.55);
  const yawArc = (calm ? 0.22 : 0.8) * fx.rand.range(0.45, 1) * fx.rand.sign();
  const groundY = 0.084 * sizeK;
  const skidX = SKID * reach * (calm ? 0.4 : 1) * (dx < 0 ? -1 : 1);

  const flightPos = (s: number): [number, number] => [dx * s, dy * s + 4 * height * s * (1 - s)];
  const depthAt = (s: number): number => bow * Math.sin(Math.PI * Math.min(1, Math.max(0, s)));
  const slope = (s: number): number => Math.atan2(dy + 4 * height * (1 - 2 * s), dx);
  const b0 = -Math.PI / 2;
  const landedTilt = b0 + TAU * turns;
  const flatTilt = b0 + TAU * Math.round((landedTilt - b0) / TAU);

  const pose = (u: number): { x: number; y: number; z: number; tilt: number; s: number } => {
    const t = u * D;
    const s = Math.min(1, t / travel);
    const [px, py] = flightPos(s);
    let x = px;
    let y = py + groundY;
    let tilt: number;
    if (t <= travel) {
      tilt = b0 + TAU * turns * s;
    } else {
      tilt = landedTilt + (flatTilt - landedTilt) * ease.outCubic(Math.min(1, (t - travel) / settle));
      const skidT = Math.min(1, (t - travel) / (D - travel));
      x += skidX * (1 - (1 - skidT) * (1 - skidT));
      y = dy + groundY;
      const hop = Math.min(1, (t - travel) / BOUNCE);
      y += 0.15 * sizeK * 4 * hop * (1 - hop) * (calm ? 0.35 : 1);
    }
    return { x, y, z: depthAt(s), tilt, s };
  };

  // The branch is five solid parts of one small model that share the same flight, tumble and settle curves:
  // one crooked tapered stem, a long side fork, a counter twig, a forked tip and one depth twig.
  const branchBase = {
    name: 'branch', dur: D, size: (u: number): number => sizeK * shrink(u), variation: 0,
    pos: (u: number): [number, number, number] => {
      const p = pose(u);
      return [p.x, -p.z, p.y * FLAT_RISE];
    },
    tilt: (u: number): number => pose(u).tilt,
    rot: (u: number): number => yaw0 + yawArc * Math.min(1, (u * D) / travel),
    color: 'primary' as Role, color2: 'secondary' as Role, color3: 'accent' as Role,
    rim: 0.42, emissive: 0.16, fallback: 'none' as const,
  };
  for (const geometry of BRANCH_PARTS) fx.mesh({ ...branchBase, geometry });

  // Dust shed along the arc: a rolling billow at each station, then loose puffs and bark grit around it.
  const loose: Array<() => void> = [];
  for (let i = 0; i < STATIONS; i += 1) {
    const s = Math.min(0.96, (i + 0.24 + 0.5 * fx.rand.next()) / STATIONS);
    const at = travel * s;
    const [sx, sy] = flightPos(s);
    const sd = depthAt(s);
    const tangent = slope(s);
    const side = i % 2 ? -1 : 1;
    const life = linger * (0.78 + 0.22 * fx.rand.next());
    const r = bw * (0.92 + 0.46 * fx.rand.next()) * (1 - 0.3 * s ** 5);
    const angle = roll + fx.rand.next() * 3;
    const zs = fx.rand.sign();
    const peel = drift * r * (0.28 + 0.37 * fx.rand.next());
    const px = -Math.sin(tangent) * side * 0.72;
    const py = Math.cos(tangent) * side * 0.72;
    const pz = zs * 0.68;
    fx.shape(billow, {
      name: 'powder', at, dur: life,
      pos: (u: number): [number, number, number] => [sx + px * peel * u, sy + py * peel * u, sd + pz * peel * u],
      rot: (u: number) => angle + side * u * (calm ? 0.15 : 0.86),
      size: (u: number) => r * swell(u),
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: (u: number) => (flat ? 1 : 0.87) * (1 - u * u),
      p: { age: (u: number) => 0.08 + 0.88 * u, light: (u: number) => 0.8 * (1 - u) },
    });
    loose.push(() => fx.sprites({
      name: 'curls', at, count: 4 * fx.intensity, life: [life * 0.64, life],
      from: { shape: 'point', at: [sx, sy] }, sprite: 'puff',
      flight: { from3d: { shape: 'sphere', at: [sx, sy, sd], r: 0.06 * k }, tilt: zs * 0.55, dragZ: 2.2, flowZ: 0.12 },
      dir: tangent + side * 1.76, spread: 1.45, speed: [drift * 0.35, drift], drag: 2.8, gravity: -0.35,
      size: [r * 0.27, r * 0.53], sizeOver: swell, spin: [-2, 2],
      color: ['secondary', 'primary', 'accent'], alphaOver: (u: number) => 0.8 * (1 - u * u),
    }));
    loose.push(() => fx.sprites({
      name: 'grit', at, count: count * fx.intensity / STATIONS, life: [0.26, 0.54],
      from: { shape: 'disc', at: [sx, sy], r: 0.035 * sizeK }, sprite: 'shard',
      flight: { from3d: { shape: 'sphere', at: [sx, sy, sd], r: 0.045 * k }, tilt: zs * 0.4, dragZ: 1.35 },
      dir: tangent + side * 1.42, spread: 2.1, speed: [0.85 * drift, 1.85 * drift], drag: 1.35,
      gravity: calm ? 2.5 : 7.5, spin: [-8, 8], aspect: [1.2, 2.3],
      size: [sizeK * 0.035, sizeK * 0.07], sizeOver: gritSize,
      color: ['core', 'accent', 'secondary'],
    }));
  }

  // The landing: two billows rolling off the touch point, a ground dust ring on the floor, and a low skirt of
  // puffs and skittering grit. Only the ring and the foot of the billows touch the floor.
  const landLife = Math.min(0.93, linger * 1.15, D - travel - 0.02);
  const landR = (0.72 + width * 1.1) * k;
  const ringDur = Math.min(0.62, D - travel - 0.02);
  for (const side of [-1, 1]) {
    const lr = bw * (0.95 + 0.32 * fx.rand.next());
    const lz = fx.rand.sign();
    const lean = fx.rand.range(-0.4, 0.4);
    fx.shape(billow, {
      name: 'landing', at: travel, dur: landLife,
      pos: (u: number): [number, number, number] => [
        dx + side * 0.42 * lr * u * Math.cos(lean),
        dy + lr * (0.26 + 0.5 * u),
        lz * 0.46 * lr * u + side * Math.sin(lean) * lr * 0.4 * u,
      ],
      rot: (u: number) => roll + side * 0.6 + side * u * (calm ? 0.12 : 0.7),
      size: (u: number) => lr * landSwell(u),
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: (u: number) => (flat ? 1 : 0.88) * (1 - u * u),
      p: { age: (u: number) => 0.06 + 0.9 * u, light: (u: number) => 0.85 * (1 - u) },
    });
  }
  fx.shape(shockfront, {
    name: 'landing', space: 'ground', at: travel, dur: Math.max(0.3, ringDur),
    pos: [dx, 0], size: [landR * 1.25, landR * 0.62], rot: fx.rand.range(-0.2, 0.2),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: (u: number) => (flat ? 1 : 0.9) * (1 - u * u),
    p: { radius: ramp(0.2, 0.88, ease.out), width: ramp(0.1, 0.02), breakup: ramp(0.36, 1) },
  });
  loose.push(() => fx.sprites({
    name: 'landing', at: travel, count: 11 * fx.intensity, life: [0.36, 0.74],
    from: { shape: 'ring', r: 0.2 * k, at: [dx, dy] }, sprite: 'puff',
    flight: { from3d: { shape: 'sphere', at: [dx, dy, 0], r: 0.1 * k }, tilt: 0.5, dragZ: 2.4, flowZ: 0.14 },
    speed: [0.55 * k, 1.55 * k], drag: 2.7, gravity: -0.25,
    size: [bw * 0.26, bw * 0.5], sizeOver: swell, spin: [-2, 2],
    color: ['secondary', 'primary', 'accent'], alphaOver: (u: number) => 0.85 * (1 - u * u),
  }));
  loose.push(() => fx.sprites({
    name: 'grit', at: travel, count: Math.max(3, Math.round(count * 0.3)) * fx.intensity, life: [0.3, 0.6],
    from: { shape: 'disc', at: [dx, dy], r: 0.14 * k }, sprite: 'shard',
    flight: { from3d: { shape: 'sphere', at: [dx, dy, 0], r: 0.07 * k }, tilt: 0.45, dragZ: 1.3 },
    dir: Math.PI / 2, spread: 2.4, speed: [0.9 * k, 2.6 * k], drag: 1.3,
    gravity: calm ? 2.5 : 7.5, spin: [-8, 8], aspect: [1.2, 2.3],
    size: [sizeK * 0.035, sizeK * 0.07], sizeOver: gritSize,
    color: ['core', 'accent', 'secondary'],
  }));
  for (const emit of loose) emit();

  fx.sound('whoosh', { volume: 0.5, pitch: 0.76 });
  fx.sound('hit', { at: travel, volume: 0.32, pitch: 0.7 });
  fx.signal('land', travel);
  fx.feel({ at: travel, shake: 0.14 });
}

export default defineEffect({
  id: 'trail.thrown-branch-dust',
  title: 'Thrown branch trailing dust',
  category: 'trail',
  use: 'Play at release, aimed along the throw or at a target, to watch a forked branch tumble on an arc shedding powder, bark grit and landing dust.',
  find: {
    en: ['thrown branch trailing dust', 'tumbling stick dust wake', 'forked branch throw powder trail', 'thrown twig dust arc', 'flying branch dust burst'],
    zh: ['扔树枝拖尾尘土', '抛树枝扬尘', '飞舞枝条带尘土', '树枝抛物线尘迹', '掷木枝尘土尾迹'],
  },
  events: ['projectile.fire', 'attack.melee'],
  timing: 'once', duration: DURATION, elemental: true,
  center: [2.5, 0.9], extent: 3.6, extentMax: 5.6,
  kind: 'vapour', objects: ['branch'],
  params: {
    reach: { default: 4.4, min: 3.2, max: 5.6, about: 'Distance from release to landing when no target is given.' },
    arc: { default: 1.45, min: 0.6, max: 2.2, about: 'Height of the crest above the direct line to the landing point.' },
    flight: { default: 0.9, min: 0.65, max: 1, about: 'Seconds the branch takes to reach the ground.' },
    length: { default: 1.2, min: 0.85, max: 1.6, about: 'Length of the tumbling branch and its loose bark.' },
    width: { default: 0.46, min: 0.28, max: 0.62, about: 'Width of the powder billows along the wake and at the landing.' },
    linger: { default: 0.78, min: 0.45, max: 0.9, about: 'Seconds for the oldest dust to disperse.' },
    count: { default: 44, min: 20, max: 80, about: 'Number of loose bark chips and grit shed along the arc and on landing.' },
    spread: { default: 1.25, min: 0.6, max: 1.9, about: 'Speed at which powder and grit peel off the flight path.' },
    turns: { default: 1.5, min: 0.75, max: 2.25, about: 'Tumbles the branch makes before it lands.' },
  },
  variants: {
    sapling: {
      about: 'A light young twig spins quickly and kicks up only a thin, pale trail of dust.',
      colors: ['#a6d96a', '#3f6b2a', '#eaf7c4'],
      params: { length: 0.9, arc: 1.05, width: 0.34, count: 26, turns: 2, spread: 0.95, flight: 0.78 },
    },
    charred: {
      about: 'A charred black bough tumbles with a heavy shower of grit and a wide, lingering cloud.',
      colors: ['#8a5a3c', '#3a2620', '#ff9a3e'],
      params: { length: 1.35, arc: 1.7, width: 0.56, count: 74, turns: 2.25, spread: 1.6, linger: 0.86, flight: 0.95 },
    },
    timber: {
      about: 'A thick slow log of a branch lobs high and lands with a heavy dusty crash.',
      colors: ['#c48a4f', '#6b4426', '#ffe3a8'], scale: 1.08, speed: 0.82,
      params: { length: 1.55, arc: 2, flight: 0.98, width: 0.6, count: 58, spread: 1.75, turns: 1.25 },
    },
    skim: {
      about: 'A fast flat throw skims low and leaves a long streak of dust.',
      colors: ['#7fd9e8', '#26657a', '#e8fbff'], speed: 1.25,
      params: { flight: 0.68, arc: 0.7, reach: 5.4, length: 1.05, turns: 2, spread: 1.5, width: 0.38, count: 50 },
    },
  },
  build(fx) { toss(fx, false); },
  reduced(fx) { toss(fx, true); },
});
