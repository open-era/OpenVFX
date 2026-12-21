import { clamp01, defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { rideBase, ridePool, rideTower } from '../../shapes/ride-light-trails.ts';

type Params = 'spin' | 'arms' | 'reach' | 'tilt' | 'trail' | 'bulb' | 'trailWidth' | 'motes';

/** One loop: a whole number of 1/3 s drawings in every stepped theme (45 at 15 fps, 36 at 12 fps). */
const PERIOD = 3;
/** Seconds the ride winds down after stop(). */
const RELEASE = 0.6;
/** Ray samples along each glowing arm, from hub to outer lamp. */
const ARM_SAMPLES = 26;

interface Rotor {
  cy: number;
  dir: number;
  omega: number;
  base: number;
  radii: readonly [number, number];
  ax: number;
  ay: number;
  bx: number;
  by: number;
  bz: number;
}

/** One point on a tilted circular orbit: a cos(theta) + b sin(theta) around the hub at height cy. */
function pointAt(rot: Rotor, r: number, theta: number): [number, number, number] {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return [r * (c * rot.ax + s * rot.bx), rot.cy + r * (c * rot.ay + s * rot.by), r * s * rot.bz];
}

/** Shared builder for the full motion and the calm reduced-motion ride. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, tilt: tiltIn, arms: armsIn, trail: trailIn, bulb, trailWidth, motes } = fx.p as Record<Params, number>;
  const spinIn = calm ? 1 : fx.p.spin;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const turns = Math.max(1, Math.round(spinIn));
  const arms = Math.max(2, Math.min(5, Math.round(armsIn)));
  const trailArc = trailIn;
  const trailW = 0.098 * trailWidth * k;

  // Per-play roll: two tilted double-deck rotors whose orbits cross in the projection.
  const phaseA = fx.rand.next() * TAU;
  const phaseB = phaseA + 1.3 + fx.rand.range(-0.4, 0.4);
  const skew = fx.rand.range(-0.14, 0.14);
  const alphaA = Math.max(0.5, Math.min(1.26, tiltIn * (1 + skew)));
  const alphaB = Math.max(0.5, Math.min(1.26, tiltIn * (1 - skew)));
  const gammaA = 0.38 + skew * 1.6;
  const gammaB = -0.72 - skew * 1.4;

  const mkRotor = (cy: number, alpha: number, gamma: number, dir: number, base: number,
    radii: readonly [number, number]): Rotor => {
    const sa = Math.sin(alpha);
    const ca = Math.cos(alpha);
    const cg = Math.cos(gamma);
    const sg = Math.sin(gamma);
    return { cy, dir, omega: (dir * TAU * turns) / PERIOD, base, radii, ax: cg, ay: sg, bx: -sa * sg, by: sa * cg, bz: ca };
  };

  const rA: readonly [number, number] = [1.5 * reach * k, 0.92 * reach * k];
  const rB: readonly [number, number] = [1.82 * reach * k, 1.12 * reach * k];
  // Vertical semi-axis of each outer ring, so the lower deck clears the floor and the upper one clears it.
  const verticalSpan = (alpha: number, gamma: number): number => {
    const sa = Math.sin(alpha);
    const sg = Math.sin(gamma);
    const cg = Math.cos(gamma);
    return Math.sqrt(sg * sg + sa * sa * cg * cg);
  };
  const vaA = rA[0] * verticalSpan(alphaA, gammaA);
  const vaB = rB[0] * verticalSpan(alphaB, gammaB);
  const cyB = 0.14 * k + vaB;
  const cyA = vaA + 0.62 * k;
  const rotA = mkRotor(cyA, alphaA, gammaA, 1, phaseA, rA);
  const rotB = mkRotor(cyB, alphaB, gammaB, -1, phaseB, rB);
  const rotors: readonly Rotor[] = [rotA, rotB];

  const towerH = Math.max(cyA, cyB) + 0.44 * k;
  const Rplat = 1.05 * reach * k;
  const motorRate = Math.round(motes * fx.intensity * 0.78);
  const closeShrink = (e: number): number => Math.max(0, 1 - e * e);

  /** Arms drawn at lower density: the ride keeps whole arms instead of breaking its trails into dots. */
  const armCount = (io: SimIo): number => {
    const d = clamp01(io.density);
    if (d <= 0.01) return 0;
    return d >= 0.999 ? arms : Math.max(1, Math.round(arms * d));
  };

  // ---- 4. Pool of spun lamp light on the floor, with beams turning with the upper rotor.
  fx.shape(ridePool, {
    name: 'floorGlow',
    space: 'ground',
    size: (Rplat * 1.22) / 0.86,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.55 : 0.12,
    p: { radius: 0.86, wedges: arms, turn: (u: number) => TAU * turns * u, beam: 0.4 },
    close: { size: closeShrink },
  });

  // ---- 1. The ride itself (object part `ride`): 3D spire, crown lantern and rim, with 2D fallbacks.
  fx.mesh({
    name: 'ride',
    geometry: 'spikes',
    pos: [0, 0, 0],
    size: towerH,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.55,
    emissive: 0.14,
    close: { size: closeShrink },
    fallback: {
      shape: rideTower,
      spec: {
        pos: [0, towerH * 0.5],
        size: [0.482 * towerH, towerH * 0.5],
        color: 'secondary',
        color2: 'accent',
        color3: 'core',
        glow: 0.12,
        p: { widen: 1 },
        close: { size: closeShrink },
      },
    },
  });
  fx.mesh({
    name: 'ride',
    geometry: 'dome',
    pos: [0, 0, towerH * 0.8225],
    size: 0.155 * 0.482 * towerH,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    rim: 0.75,
    emissive: 0.85,
    close: { size: closeShrink },
    fallback: 'none',
  });
  for (const [hubY, hubSize] of [[cyA, 0.3], [cyB, 0.26]] as const) {
    fx.mesh({
      name: 'ride',
      geometry: 'ring3',
      pos: [0, 0, hubY - 0.03 * k],
      size: hubSize * k,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      rim: 0.7,
      emissive: 0.8,
      close: { size: closeShrink },
      fallback: 'none',
    });
  }
  fx.mesh({
    name: 'ride',
    geometry: 'ring3',
    pos: [0, 0, 0.075 * (Rplat / 0.96)],
    size: Rplat / 0.96,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    rim: 0.65,
    emissive: 0.38,
    close: { size: closeShrink },
    fallback: {
      shape: rideBase,
      spec: {
        space: 'ground',
        size: [Rplat / 0.95, Rplat / 0.95],
        color: 'secondary',
        color2: 'primary',
        color3: 'core',
        glow: flat ? 0.1 : 0.4,
        p: { bulbs: Math.max(8, Math.round(arms * 5)), turn: (u: number) => -TAU * turns * u, radius: 0.8, stud: 0.055 },
        close: { size: closeShrink },
      },
    },
  });

  // ---- 3. Glowing arms from each hub to its outer lamp, and the sweeping light trails behind every lamp.
  const drawArms = (pen: Pen, t: number, io: SimIo): void => {
    const n = armCount(io);
    if (n <= 0) return;
    for (const rot of rotors) {
      for (let a = 0; a < n; a += 1) {
        const armAng = rot.base + (a / n) * TAU + rot.omega * t;
        const [ex, ey, ez] = pointAt(rot, rot.radii[0], armAng);
        for (let j = 0; j < ARM_SAMPLES; j += 1) {
          const f = (j + 0.6) / ARM_SAMPLES;
          const size = (0.046 - 0.016 * f) * k;
          const role: Role = f < 0.45 ? 'secondary' : 'primary';
          pen.mark({
            x: ex * f,
            y: rot.cy + (ey - rot.cy) * f,
            z: ez * f,
            size,
            sprite: 'mote',
            color: role,
            alpha: soft ? 0.7 : 1,
            glow: 0.65,
          });
        }
      }
    }
  };

  const drawTrails = (pen: Pen, t: number, io: SimIo): void => {
    const n = armCount(io);
    if (n <= 0) return;
    for (const rot of rotors) {
      for (let a = 0; a < n; a += 1) {
        const armAng = rot.base + (a / n) * TAU + rot.omega * t;
        for (let ri = 0; ri < 2; ri += 1) {
          const r = rot.radii[ri] as number;
          const samples = Math.max(12, Math.min(44, Math.ceil((r * trailArc) / (0.062 * k)) + 1));
          for (let j = 0; j < samples; j += 1) {
            const s = j / (samples - 1);
            const theta = armAng - rot.dir * trailArc * s;
            const [x, y, z] = pointAt(rot, r, theta);
            const size = trailW * (flat ? 1 - 0.72 * s : 1 - 0.3 * s);
            if (size >= 0.006 * k) {
              const alpha = flat ? 1 : Math.pow(1 - s, 1.15);
              const role: Role = s < 0.17 ? 'core' : s < 0.45 ? 'primary' : s < 0.73 ? 'accent' : 'secondary';
              pen.mark({ x, y, z, size, sprite: 'mote', color: role, alpha, glow: 0.95 });
            }
          }
        }
      }
    }
  };

  // ---- 4. Bright lamp heads: a soft halo and a hot flare at the end of every arm.
  const drawLamps = (pen: Pen, t: number, io: SimIo): void => {
    const n = armCount(io);
    if (n <= 0) return;
    for (const rot of rotors) {
      // On multi-turn rides the lamp halos pulse once per loop, independently of the rotor speed.
      const pulse = turns === 1 ? 1 : 1 + 0.12 * Math.sin(TAU * t / PERIOD + rot.base);
      for (let a = 0; a < n; a += 1) {
        const armAng = rot.base + (a / n) * TAU + rot.omega * t;
        for (let ri = 0; ri < 2; ri += 1) {
          const r = rot.radii[ri] as number;
          const [x, y, z] = pointAt(rot, r, armAng);
          const big = ri === 0;
          pen.mark({
            x, y, z,
            size: (big ? 0.22 : 0.16) * bulb * k * pulse,
            sprite: 'mote',
            color: 'accent',
            alpha: soft ? 0.55 : 1,
            glow: 1,
          });
          pen.mark({
            x, y, z,
            size: (big ? 0.09 : 0.065) * bulb * k,
            sprite: 'flare',
            color: 'core',
            alpha: 1,
            glow: 1,
          });
        }
      }
    }
  };

  fx.sim<null>({
    name: 'ride',
    init: () => null,
    step: () => undefined,
    draw: (_s, pen, t, io) => drawArms(pen, t, io),
  });
  fx.sim<null>({
    name: 'trails',
    init: () => null,
    step: () => undefined,
    draw: (_s, pen, t, io) => drawTrails(pen, t, io),
  });
  fx.sim<null>({
    name: 'lamps',
    init: () => null,
    step: () => undefined,
    draw: (_s, pen, t, io) => drawLamps(pen, t, io),
  });

  // ---- 6. Lit dust motes drifting through the air around the ride, spread through its volume.
  fx.field({
    name: 'motes',
    sprite: 'mote',
    rate: motorRate,
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: 2.4 * reach * k, h: 2.2 * k, d: 2.2 * reach * k, at: [0, 1.35 * k, 0] },
    speed: [0.04, 0.32],
    drag: 0.9,
    gravity: -0.14,
    gravityZ: -0.05,
    size: [0.022 * k, 0.042 * k],
    sizeOver: fade(0.18, 0.5),
    alphaOver: fade(0.12, 0.4),
    color: ['core', 'primary', 'accent'],
    glow: 0.9,
    flow: { strength: 0.14, scale: 0.9, scroll: 0.5, z: 0.12 },
  });

  fx.sound('hum', { loop: true, pitch: 0.62, volume: 0.15 });
}

export default defineEffect({
  id: 'ambient.ride-light-trails',
  title: 'Spinning ride light trails',
  category: 'ambient',
  use: 'Place on a fairground spot to show a spinning ride at night, its swinging lamps trailing long arcs of light around the tower.',
  find: {
    en: ['spinning ride light trails', 'fairground ride lights', 'amusement ride long exposure', 'carnival spinner at night', 'rotating ride light streaks'],
    zh: ['旋转游乐设施光轨', '游乐园旋转灯光拖尾', '嘉年华旋转木马灯光', '夜间旋转飞椅光迹'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.55,
  extentMax: 3.5,
  center: [0, 1.17],
  kind: 'trail',
  objects: ['ride'],
  params: {
    spin: { default: 1, min: 1, max: 3, about: 'Whole turns each rotor makes in one three-second loop; rounded to a whole number.' },
    arms: { default: 3, min: 2, max: 5, about: 'Spokes on each rotor, each carrying an inner and an outer lamp; rounded to a whole number.' },
    reach: { default: 1, min: 0.65, max: 1.25, about: 'How far the lamp orbits spread from the tower.' },
    tilt: { default: 0.85, min: 0.55, max: 1.1, about: 'How steeply the lamp orbits tilt out of the floor, in radians.' },
    trail: { default: 2.4, min: 1, max: 3.6, about: 'Length of the glowing light trail behind each lamp, in radians of arc.' },
    bulb: { default: 1, min: 0.6, max: 1.6, about: 'Size of the lamps and their glow.' },
    trailWidth: { default: 1, min: 0.55, max: 1.6, about: 'Thickness of the light trails.' },
    motes: { default: 14, min: 6, max: 26, about: 'How many lit dust motes drift in the air around the ride.' },
  },
  variants: {
    carnival: {
      about: 'A bold warm midway ride with four bright arms, long thick trails and a slow turn.',
      colors: ['#ffa23a', '#ff4f9a', '#ffe680'],
      speed: 0.85,
      params: { arms: 4, trail: 3.2, trailWidth: 1.35, bulb: 1.3, motes: 26, tilt: 0.95 },
    },
    midnight: {
      about: 'A cool blue night ride spinning twice as fast with sleek thin trails and fewer motes.',
      colors: ['#7fd4ff', '#3a4b9e', '#ffffff'],
      params: { spin: 2, arms: 2, trail: 1.5, trailWidth: 0.7, bulb: 0.85, tilt: 0.72, reach: 1.15, motes: 12 },
      parts: { floorGlow: { opacity: 0.7 } },
    },
    compact: {
      about: 'A small quiet ride for tight spaces: short arms, short trails and little glow.',
      scale: 0.72,
      params: { arms: 2, reach: 0.7, trail: 1.4, bulb: 0.8, trailWidth: 0.85, motes: 10, tilt: 0.75 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
