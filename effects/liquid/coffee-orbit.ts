import { defineEffect, keys, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, RngLike, SimIo } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { coffeeOrb, coffeePot, coffeeRipple, coffeeStream } from '../../shapes/coffee-orbit.ts';

type Params =
  | 'brewSize'
  | 'radius'
  | 'count'
  | 'speed'
  | 'tilt'
  | 'dropSize'
  | 'pour'
  | 'pourHeight'
  | 'streamWidth'
  | 'potSize'
  | 'shine';

/** Height of the floating sphere's centre above the floor, in units. */
const ORB_Y = 1.2;
/** Gravity of the falling coffee drops, in units per second squared. */
const FALL = 3.1;

interface Drop {
  lane: number;
  theta0: number;
  dir: number;
  speedK: number;
  sizeK: number;
  radK: number;
  tiltK: number;
  yaw: number;
  aspect: number;
  rand: number;
  role: Role;
}

interface OrbitState {
  drops: Drop[];
  /** Sideways offset the game's wind pushes the orbiting drops to. */
  wx: number;
}

const shrinkClose = { size: keys([0, 1], [0.72, 0], [1, 0]) };
const dropClose = { size: keys([0, 1], [0.45, 0], [1, 0]) };

/** Shared builder for the full and reduced-motion plays; `calm` slows and calms the orbits. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { brewSize, radius, count, speed, tilt, dropSize, pour, pourHeight, streamWidth, potSize, shine } = fx.p as Record<
    Params, number
  >;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const flat = fx.look.solid > 0.2 ? 1 : 0;
  const bobAmp = 0.026 * (calm ? 0.35 : 1);
  const bob = (u: number): number => bobAmp * Math.sin(TAU * u);
  const crownY = ORB_Y + brewSize;
  const P = 0.62 * potSize;

  // ---- pot: ceramic vessel on the floor, with a soft ground shadow and a floor ring under its foot
  fx.shape(disc, {
    name: 'pot', space: 'ground', pos: [0, 0.02 * potSize], size: [1.0 * P, 0.34 * P],
    color: 'dark', color2: 'dark', alpha: 0.42, glow: 0, p: { radius: 0.86, hole: -0.1, bloom: 0 }, close: shrinkClose,
  });
  fx.shape(ring, {
    name: 'pot', space: 'ground', pos: [0, 0.02 * potSize], size: [1.06 * P, 0.38 * P],
    color: 'secondary', color2: 'accent', alpha: 0.75, glow: 0.12, p: { radius: 0.86, width: 0.06, bloom: 0.35 }, close: shrinkClose,
  });
  fx.shape(coffeePot, {
    name: 'pot', pos: [0, 0.92 * P], size: P, color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0.08, close: shrinkClose,
  });

  // ---- pour: a column of coffee drops falling from above the sphere into the pot (3D emission, real gravity)
  const tLand = (v: number): number => (-v + Math.sqrt(v * v + 2 * FALL * pourHeight)) / FALL;
  const pourCount = Math.max(1, Math.round(pour * dur * fx.intensity));
  fx.field({
    name: 'pour', sprite: 'mote', count: pourCount, emit: dur,
    life: [tLand(0.35) * 0.93, tLand(0.15) * 1.02],
    from3d: { shape: 'box', at: [0, crownY + pourHeight, 0], w: streamWidth, h: 0.06, d: streamWidth * 0.8 },
    dir: -Math.PI / 2, spread: 0.075, speed: [0.15, 0.35], gravity: FALL, drag: 0,
    size: [dropSize * k * 0.8, dropSize * k * 1.2],
    sizeOver: flat ? keys([0, 0], [0.12, 1], [0.82, 1], [1, 0]) : keys([0, 0.6], [0.12, 1], [0.82, 1], [1, 0.35]),
    alphaOver: flat ? 1 : keys([0, 0], [0.12, 1], [0.82, 1], [1, 0]),
    color: ['accent', 'primary', 'core'], glow: 0.4, close: dropClose,
  });
  fx.shape(coffeeStream, {
    name: 'pour', pos: [0, crownY + pourHeight * 0.5], size: [0.09, pourHeight * 0.5 + 0.12],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.25, close: dropClose,
  });

  // ---- orbitDrops: tiny coffee drops circling the sphere on tilted 3D lanes, split behind and in front of it
  const totalDrops = Math.max(1, Math.round(count * fx.intensity));
  const simSeed = fx.rand.int(0x7fffffff);
  const lanes = [
    { rK: 1.0, tK: 1.0, dir: 1 },
    { rK: 0.9, tK: 0.78, dir: -1 },
    { rK: 0.84, tK: 1.18, dir: 1 },
  ] as const;
  const buildDrops = (): Drop[] => {
    const rng: RngLike = new Rng(simSeed);
    const drops: Drop[] = [];
    const perLane = Math.max(1, Math.ceil(totalDrops / 3));
    for (let i = 0; i < totalDrops; i += 1) {
      const lane = i % 3;
      const l = lanes[lane]!;
      const laneIdx = Math.floor(i / 3);
      const theta0 = (laneIdx / perLane) * TAU + rng.range(-0.24, 0.24) + lane * 0.72;
      const role: Role = lane === 0
        ? 'accent'
        : lane === 1
          ? (i % 2 === 0 ? 'core' : 'accent')
          : (i % 2 === 0 ? 'accent' : 'core');
      drops.push({
        lane, theta0, dir: l.dir, speedK: rng.range(0.86, 1.14), sizeK: rng.range(0.82, 1.2),
        radK: l.rK * rng.range(0.955, 1.045), tiltK: l.tK, yaw: rng.range(-0.5, 0.5),
        aspect: rng.range(1.0, 1.38), rand: rng.next(), role,
      });
    }
    return drops;
  };
  const orbitSim = (frontOnly: boolean): void => {
    fx.sim<OrbitState>({
      name: 'orbitDrops',
      init: () => ({ drops: buildDrops(), wx: 0 }),
      step: (s: OrbitState, dt: number, _t: number, _rng: RngLike, io: SimIo) => {
        s.wx += (io.wind * 0.012 - s.wx) * (1 - Math.exp(-3 * dt));
      },
      draw: (s: OrbitState, pen: Pen, t: number, io: SimIo) => {
        const n = Math.min(s.drops.length, Math.round(s.drops.length * io.density));
        if (n <= 0) return;
        // Top-down games (gravity 0) see the lanes more face-on; a side view tilts them into flatter ellipses.
        const gs = Math.min(1, Math.abs(io.gravity));
        const speedNow = speed * (calm ? 0.45 : 1);
        const fadeIn = Math.min(1, Math.max(0, t / 0.35));
        const bobNow = bobAmp * Math.sin((TAU * t) / dur);
        const sizeBase = dropSize * k;
        for (let i = 0; i < n; i += 1) {
          const d = s.drops[i]!;
          const a = d.theta0 + d.dir * speedNow * d.speedK * t;
          const R = radius * d.radK;
          const ang = tilt * d.tiltK;
          const sq = 1 - (1 - Math.cos(ang)) * gs;
          const sa = Math.sin(a);
          const ca = Math.cos(a);
          const z = R * sa * Math.sin(ang) * gs;
          if (frontOnly ? z >= 0 : z < 0) {
            const lx = R * ca;
            const ly = R * sa * sq;
            const dx = -R * sa;
            const dy = R * ca * sq;
            const cy = Math.cos(d.yaw);
            const sy = Math.sin(d.yaw);
            const x = lx * cy - ly * sy + s.wx;
            const y = ORB_Y + bobNow + lx * sy + ly * cy;
            const rot = Math.atan2(dx * sy + dy * cy, dx * cy - dy * sy);
            const dropSizeNow = sizeBase * d.sizeK * (flat ? fadeIn : 1);
            if (dropSizeNow >= 0.004) {
              pen.mark({
                x, y, z, size: dropSizeNow, aspect: d.aspect, rot, sprite: 'mote', color: d.role,
                alpha: flat ? 1 : fadeIn, glow: 0.45, rand: d.rand,
              });
            }
          }
        }
      },
    });
  };
  orbitSim(false);

  // ---- orb: the single floating sphere of coffee, bobbing gently in the pot's mouth
  const orbQuad = brewSize / 0.8;
  fx.shape(coffeeOrb, {
    name: 'orb', pos: (u) => [0, ORB_Y + bob(u)], size: orbQuad, color: 'primary', color2: 'core', color3: 'secondary',
    glow: 0.22,
    p: { radius: 0.8, wobble: calm ? 0.1 : 0.35, phase: (u) => u, shade: 1, solid: flat, shine },
    close: shrinkClose,
  });

  orbitSim(true);

  // ---- ripple: elliptical rings spreading over the sphere's crown where the pour keeps landing
  fx.shape(coffeeRipple, {
    name: 'ripple', dur: 2 / 3, pos: [0, ORB_Y + 0.52 * brewSize], size: brewSize, color: 'accent', color2: 'core',
    glow: 0.3,
    p: {
      front: (u) => 0.1 + 0.88 * u, width: (u) => 0.15 * (1 - 0.56 * u), gap: 0.23, rings: 2, squash: 0.42,
      centerY: 0.46, clipY: -0.52, clipR: 0.99,
    },
    alpha: keys([0, 0], [0.07, 1], [0.78, 1], [1, 0]), close: shrinkClose,
  });

  // ---- splash: tiny droplets thrown up off the crown where each falling drop meets the liquid
  const splashCount = Math.max(1, Math.round(pour * 0.55 * dur * fx.intensity));
  fx.field({
    name: 'splash', sprite: 'mote', count: splashCount, emit: dur, life: [0.25, 0.5],
    from3d: { shape: 'sphere', at: [0, crownY - 0.01, 0], r: 0.045 },
    dir: Math.PI / 2, spread: 1.5, speed: [0.45 * k, 1.35 * k], gravity: 4.2, drag: 0.35,
    size: [dropSize * k * 0.5, dropSize * k * 0.8],
    sizeOver: flat ? keys([0, 0], [0.15, 1], [0.75, 1], [1, 0]) : keys([0, 0.55], [0.15, 1], [0.75, 1], [1, 0.3]),
    alphaOver: flat ? 1 : keys([0, 0], [0.1, 1], [0.72, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.45, close: dropClose,
  });

  fx.sound('drip', { loop: true, pitch: 0.76, volume: 0.32 });
  fx.sound('pop', { when: 'stop', pitch: 0.8, volume: 0.28 });
}

export default defineEffect({
  id: 'liquid.coffee-orbit',
  title: 'Coffee drops orbiting a pot',
  category: 'liquid',
  use: 'Place at a coffee pot or brewing station for a quiet looping scene of coffee falling into the pot while tiny drops slowly circle the single floating brew sphere.',
  find: {
    en: ['tiny coffee drops orbiting slowly', 'coffee drops circling a floating sphere', 'coffee falling into a pot', 'floating coffee sphere with orbiting drops', 'slow orbiting coffee drops'],
    zh: ['小咖啡滴缓慢环绕', '咖啡滴落进壶里', '悬浮的咖啡球', '咖啡滴绕圈慢转', '咖啡壶里漂浮的液球'],
  },
  events: ['ambient.fireflies', 'charge.gather'],
  kind: 'orbit', objects: ['pot'],
  timing: 'loop', duration: 3, release: 0.6, attack: 0.25,
  extent: 1.55, extentMax: 1.85, center: [0, 1.35],
  params: {
    brewSize: { default: 0.42, min: 0.34, max: 0.48, about: 'Radius of the single floating coffee sphere.' },
    radius: { default: 0.82, min: 0.64, max: 1.12, about: 'Radius of the outer orbit the tiny drops circle on.' },
    count: { default: 28, min: 6, max: 56, about: 'Number of tiny coffee drops slowly circling the sphere.' },
    speed: { default: 0.85, min: -1.8, max: 1.8, about: 'Orbit pace in radians per second; negative turns the drops the other way.' },
    tilt: { default: 0.55, min: 0.15, max: 0.95, about: 'Tilt of the orbit lanes away from a round ring: 0.15 is a near-circle, 0.95 a flat ellipse.' },
    dropSize: { default: 0.075, min: 0.05, max: 0.11, about: 'Size of the tiny coffee drops in orbit and in the pour.' },
    pour: { default: 24, min: 6, max: 44, about: 'Coffee drops falling into the pot per second.' },
    pourHeight: { default: 0.95, min: 0.68, max: 1.32, about: 'Height the falling coffee pours from above the floating sphere.' },
    streamWidth: { default: 0.18, min: 0.08, max: 0.3, about: 'Width of the falling coffee stream.' },
    potSize: { default: 1, min: 0.86, max: 1.12, about: 'Size of the ceramic pot under the floating sphere.' },
    shine: { default: 1, min: 0.35, max: 1.75, about: 'Strength of the window highlight and gloss on the sphere.' },
  },
  variants: {
    espresso: {
      about: 'A rich dark espresso: fewer, larger drops circle a tight fast ring above a thick steady pour.',
      colors: ['#e0a05c', '#4a2617', '#fff0d2'],
      params: { brewSize: 0.46, radius: 0.74, count: 18, speed: 1.35, tilt: 0.45, dropSize: 0.095, pour: 34, pourHeight: 0.82, streamWidth: 0.24, potSize: 1.02, shine: 1.25 },
    },
    decaf: {
      about: 'A calm wide decaf orbit: many tiny drops drift slowly in a broad high ring with a gentle thin pour.',
      params: { brewSize: 0.38, radius: 1.04, count: 44, speed: 0.42, tilt: 0.82, dropSize: 0.058, pour: 12, pourHeight: 1.18, streamWidth: 0.12, potSize: 0.94, shine: 0.75 },
    },
    reverse: {
      about: 'The drops circle the other way round on a steeper higher orbit with a brisk thin pour.',
      params: { speed: -1.05, tilt: 0.74, radius: 0.94, count: 32, pour: 30, pourHeight: 1.05, streamWidth: 0.14, dropSize: 0.068 },
    },
    mini: {
      about: 'A small tabletop pot with a brisk little orbit of drops for a countertop prop.',
      scale: 0.72,
      params: { brewSize: 0.36, radius: 0.72, count: 20, speed: 1.1, dropSize: 0.064, pour: 20, pourHeight: 0.78, potSize: 0.88, tilt: 0.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
