import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { radarPlate, radarSweep, shipMarker } from '../../shapes/radar-ship-trails.ts';

type Param = 'radius' | 'ships' | 'wake' | 'wakeWidth' | 'sweepTrail' | 'turns' | 'arm' | 'ranges' | 'mast' | 'bow';

const DURATION = 6;
/** The pulse ring repeats three times a period: a whole number of drawings at 12 and 15 a second. */
const PING_DUR = 2;
const MAST_PROFILE: readonly Vec2[] = [
  [0.42, 0], [0.36, 0.045], [0.15, 0.075], [0.08, 0.6], [0.115, 0.67],
  [0.17, 0.71], [0.13, 0.83], [0.045, 0.92], [0, 1],
];
const MAST = { kind: 'lathe' as const, profile: MAST_PROFILE, segments: 14 };

function turn(x: number, y: number, a: number): Vec2 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
}

type Course = { at: (t: number) => Vec2; heading: (t: number) => number; rest: Vec2; restHead: number };

function courseAt(fx: Fx<Param>, i: number, n: number, U: number, bow: number): Course {
  const kind = i % 3;
  const phase = fx.rand.range(0, 1);
  let at: (t: number) => Vec2;
  if (kind === 0) {
    // A gently bowing shipping lane sweeping past one side of the centre.
    const lane = (i * Math.PI) / n + fx.rand.range(-0.25, 0.25);
    const side = U * fx.rand.range(-0.2, 0.2);
    const a = U * fx.rand.range(0.68, 0.8);
    const b = U * (0.06 + 0.2 * bow) * fx.rand.range(0.8, 1.2);
    const start = fx.rand.range(0, TAU);
    at = (t) => {
      const th = TAU * t + start;
      const [x, y] = turn(a * Math.cos(th), b * Math.sin(th), lane);
      return [x - Math.sin(lane) * side, y + Math.cos(lane) * side];
    };
  } else if (kind === 1) {
    // A patrol loop around a point off the centre.
    const baseA = (i * TAU) / n + fx.rand.range(-0.3, 0.3);
    const baseR = U * fx.rand.range(0.32, 0.46);
    const bx = baseR * Math.cos(baseA);
    const by = baseR * Math.sin(baseA);
    const ra = U * fx.rand.range(0.26, 0.36);
    const rb = ra * (0.42 + 0.48 * bow);
    const lane = fx.rand.range(0, Math.PI);
    const start = fx.rand.range(0, TAU);
    at = (t) => {
      const th = TAU * t + start;
      const [x, y] = turn(ra * Math.cos(th), rb * Math.sin(th), lane);
      return [bx + x, by + y];
    };
  } else {
    // A figure-eight that crosses the middle of the scope.
    const ra = U * fx.rand.range(0.66, 0.8);
    const rb = U * fx.rand.range(0.24, 0.34) * (0.65 + 0.5 * bow);
    const lane = fx.rand.range(0, Math.PI);
    const start = fx.rand.range(0, TAU);
    at = (t) => {
      const th = TAU * t + start;
      return turn(ra * Math.sin(th), rb * Math.sin(2 * th), lane);
    };
  }
  const heading = (t: number): number => {
    const eps = 0.0015;
    const p0 = at(t - eps);
    const p1 = at(t + eps);
    return Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
  };
  return { at, heading, rest: at(phase), restHead: heading(phase) };
}

function build(fx: Fx<Param>): void {
  const { radius, ships, wake, wakeWidth, sweepTrail, turns, arm, ranges, mast, bow } = fx.p as Record<Param, number>;
  const calm = fx.reduced === true;
  const R = radius;
  const k = R / 1.6;
  const strength = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;
  const chunk = Math.sqrt(fx.look.chunk);
  const plateSize = R / 0.92;
  const turnsN = Math.max(1, Math.round(turns));
  const rangeN = Math.max(1, Math.round(ranges));
  const mastH = mast * k * strength;
  const phase = fx.rand.range(0, 1);
  const armTurns = calm ? 0 : turnsN;
  const countScale = Math.min(1.25, Math.max(0.75, fx.intensity));
  const n = Math.max(2, Math.min(5, Math.round(ships * countScale)));
  const U = R * 0.8;
  const shut = keys([0, 1], [0.8, 0]);
  const wakeFrac = wake / DURATION;
  const trailW = wakeWidth * k * strength;

  // ---- The scope plate lying flat on the floor.
  fx.shape(radarPlate, {
    name: 'plate', space: 'ground', pos: [0, 0, 0.012], size: plateSize,
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.35, close: { size: shut },
    p: { radius: 0.92, rings: rangeN, ticks: 24, cross: 1, tint: 1, line: chunk, solid },
  });

  // ---- Rotating sweep wedge and leading arm line on the plate.
  fx.shape(radarSweep, {
    name: 'sweep', space: 'ground', pos: [0, 0, 0.02], size: plateSize,
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.8, close: { size: shut },
    p: { radius: 0.92, turns: armTurns, trail: sweepTrail, beam: 0.018 * chunk, glow: 1, gain: 1, phase, solid },
  });

  // ---- Pulse ring expanding across the scope, three times a period.
  if (calm) {
    fx.shape(ring, {
      name: 'ping', space: 'ground', pos: [0, 0, 0.026], size: plateSize,
      color: 'primary', color2: 'accent', glow: 0.7, close: { size: shut },
      alpha: flat ? 1 : 0.6,
      p: { radius: 0.52, width: 0.028 * chunk, bloom: 1 },
    });
  } else {
    fx.shape(ring, {
      name: 'ping', space: 'ground', pos: [0, 0, 0.026], size: plateSize, dur: PING_DUR,
      color: 'primary', color2: 'accent', glow: 0.75, close: { size: shut },
      alpha: flat ? 1 : keys([0, 0], [0.08, 0.7], [0.55, 0.32], [0.95, 0], [1, 0]),
      p: {
        radius: (u: number): number => 0.12 + 0.83 * ease.outCubic(Math.min(1, u * 1.04)),
        width: flat
          ? keys([0, 0], [0.06, 0.04 * chunk], [0.55, 0.024 * chunk], [0.88, 0])
          : keys([0, 0.04 * chunk], [0.4, 0.024 * chunk], [1, 0.003 * chunk]),
        bloom: 1,
      },
    });
  }

  // ---- Solid pedestal mast rising from the centre of the plate.
  fx.mesh({
    name: 'plate', geometry: MAST, size: mastH, pos: [0, 0, 0.01],
    color: 'secondary', color2: 'primary', color3: 'core',
    rim: 0.55, emissive: 0.32, alpha: flat ? 1 : 0.98, fallback: 'none',
    close: { size: shut },
  });

  // ---- The raised scanner arm turning above the plate, in step with the sweep wedge.
  fx.ribbon({
    name: 'sweep', space: 'ground', segments: 16, close: { size: shut, alpha: shut },
    path: (s: number, u: number): [number, number, number] => {
      const a = TAU * (armTurns * u + phase);
      const rr = R * arm * s;
      const z = 0.12 * k + (mastH - 0.12 * k) * Math.pow(1 - s, 1.3);
      return [Math.cos(a) * rr, Math.sin(a) * rr, z];
    },
    width: 0.085 * k * strength,
    taper: (s: number): number => (0.35 + 0.65 * Math.min(1, s * 4)) * (1 - 0.95 * Math.pow(s, 14)),
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: flat ? 1 : 0.92,
    glow: 0.85,
  });

  // ---- Ship contacts and the fading wakes they leave across the scope.
  for (let i = 0; i < n; i++) {
    const course = courseAt(fx, i, n, U, bow);
    const pos = calm
      ? (u: number): Vec2 => {
        const drift = 0.02 * k * Math.sin(TAU * u + course.rest[0] + course.rest[1]);
        return [course.rest[0] + drift, course.rest[1]];
      }
      : (u: number): Vec2 => course.at(u);
    const heading = calm ? (): number => course.restHead : (u: number): number => course.heading(u);
    const calmLen = Math.min(1.6 * k, 0.48 * wake * k * strength);
    const path = (s: number, u: number): [number, number, number] => {
      let x: number;
      let y: number;
      if (calm) {
        const [px, py] = pos(u);
        const back = (1 - s) * calmLen;
        x = px - Math.cos(course.restHead) * back;
        y = py - Math.sin(course.restHead) * back;
      } else {
        const [cx, cy] = course.at(u - (1 - s) * wakeFrac);
        x = cx;
        y = cy;
      }
      return [x, y, 0.032 + 0.048 * s * s];
    };
    const taper = (s: number): number => Math.pow(Math.min(1, s / 0.3), 0.75) * (1 - 0.12 * Math.pow(s, 20));
    fx.ribbon({
      name: 'trails', space: 'ground', segments: 32, path, close: { size: shut, alpha: shut },
      width: trailW, taper,
      color: ['secondary', 'secondary', 'primary', 'accent', 'core'],
      alpha: flat ? 1 : 0.95,
      glow: 0.65,
    });
    fx.shape(shipMarker, {
      name: 'contacts', space: 'ground',
      size: 0.2 * k * strength,
      pos: (u: number): [number, number, number] => {
        const [x, y] = pos(u);
        return [x, y, 0.085];
      },
      rot: heading,
      color: 'accent', color2: 'core', glow: 0.9,
      close: { size: shut },
    });
  }

  fx.sound('sweep', { loop: true, volume: 0.4 });
}

export default defineEffect({
  id: 'ui.radar-ship-trails',
  title: 'Fading ship trails on radar',
  category: 'ui',
  kind: 'trail',
  objects: ['plate'],
  use: 'Lay it on a radar scope or minimap in the world when several ship contacts are tracked over time, so each contact draws a fading wake across the dish.',
  find: {
    en: ['fading ship trails on radar', 'radar ship tracks', 'fading vessel wakes on a radar scope', 'radar contacts leaving fading trails', 'naval radar history trails'],
    zh: ['雷达上渐隐的船只拖尾', '雷达船只轨迹', '逐渐消失的舰船尾迹', '雷达目标航迹'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: DURATION,
  release: 0.7,
  extent: 1.8,
  extentMax: 2.6,
  params: {
    radius: { default: 1.6, min: 1.05, max: 2.35, about: 'Radius of the radar scope in units.' },
    ships: { default: 4, min: 2, max: 5, about: 'Number of ship contacts crossing the scope.' },
    wake: { default: 2.3, min: 0.7, max: 3.4, about: 'Seconds of travel each fading trail keeps behind its ship.' },
    wakeWidth: { default: 0.22, min: 0.1, max: 0.32, about: 'Width of each ship trail in units.' },
    sweepTrail: { default: 0.26, min: 0.1, max: 0.55, about: 'Length of the glowing wedge behind the radar arm, as a share of a full turn.' },
    turns: { default: 1, min: 1, max: 3, about: 'Times the radar arm turns round the scope each period, rounded to a whole number.' },
    arm: { default: 0.9, min: 0.55, max: 0.98, about: 'Reach of the raised scanner arm as a share of the scope radius.' },
    ranges: { default: 3, min: 2, max: 5, about: 'Number of range rings drawn on the scope, rounded to a whole number.' },
    mast: { default: 0.46, min: 0.2, max: 0.68, about: "Height of the pedestal mast at the scope's centre in units." },
    bow: { default: 0.55, min: 0.2, max: 1, about: 'How strongly the ship courses bow and curve across the scope.' },
  },
  variants: {
    amberHarbor: {
      about: 'A busy amber harbour: five ships drag long warm wakes under a faster double sweep.',
      colors: ['#ffb347', '#a84a12', '#ffe08a', '#fff6d8'],
      params: { ships: 5, wake: 2.8, wakeWidth: 0.21, sweepTrail: 0.45, turns: 2, bow: 0.85 },
      speed: 1.15, glow: 1.15,
    },
    coldWatch: {
      about: 'A quiet cyan watch: three ships draw thin long wakes with extra range rings and no pulse.',
      colors: ['#4fe9ff', '#1b5f9c', '#b8f6ff', '#effeff'],
      params: { ships: 3, wake: 3.2, wakeWidth: 0.1, sweepTrail: 0.16, arm: 0.98, ranges: 5, bow: 0.3 },
      speed: 0.85, glow: 1.2, parts: { ping: { off: true } },
    },
    hotPursuit: {
      about: 'Two bright crimson contacts race round tight bows under a quick triple sweep with few range rings.',
      colors: ['#ff4d7a', '#7a1030', '#ffb3c4', '#fff0f4'],
      params: { ships: 2, turns: 3, wake: 1.2, wakeWidth: 0.15, sweepTrail: 0.34, bow: 1, arm: 0.7, ranges: 2 },
      speed: 1.2, intensity: 1.15,
    },
    bareTracks: {
      about: 'Only the drifting green wakes and their contacts remain, with the radar plate and mast switched away.',
      colors: ['#8ad6a0', '#1f5f3a', '#d9ffe4', '#ffffff'],
      params: { ships: 5, wake: 3, wakeWidth: 0.14, sweepTrail: 0.2, bow: 0.7 },
      glow: 1.1, parts: { plate: { off: true } },
    },
  },
  build,
  reduced: build,
});
