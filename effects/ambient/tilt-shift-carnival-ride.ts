import { clamp01, defineEffect, fade, TAU } from '../../core/index.ts';
import type { Curve, Fx, Pen, SimIo } from '../../core/index.ts';
import { fairPlaza, ferrisCabin, ferrisRim, ferrisTrail, tiltVeil } from '../../shapes/tilt-shift-carnival-ride.ts';

type Params =
  | 'focus' | 'band' | 'tilt' | 'falloff' | 'spin' | 'cars' | 'reach' | 'trail' | 'trailWidth' | 'bulb' | 'haze' | 'motes';

/** One slow lap: 6 s, a whole number of drawings in the stepped themes (15 and 12 a second). */
const PERIOD = 6;
/** Seconds the ride winds down after stop(). */
const RELEASE = 0.5;
/** Half the distance between the two wheel rims along the view depth. */
const RIM_Z = 0.26;
/** Inner ring of spoke bulbs and the inner wheel ring, as a share of the wheel radius. */
const INNER = 0.58;
/** Half sizes of the fairground slab on the floor. */
const GROUND_HW = 1.65;
const GROUND_HD = 0.85;

const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Solid timber A-frames, cross ties, boarding deck and axle of the wheel. Local coords are right, away, up. */
function supportGeometry(hubH: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const sub = (a: readonly number[], b: readonly number[]): [number, number, number] =>
    [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!];
  const cross = (a: readonly number[], b: readonly number[]): [number, number, number] =>
    [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
  const dot = (a: readonly number[], b: readonly number[]): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const quad = (
    a: readonly [number, number, number], b: readonly [number, number, number],
    c: readonly [number, number, number], d: readonly [number, number, number],
    centre: readonly [number, number, number],
  ): void => {
    const base = positions.length / 3;
    const n = cross(sub(b, a), sub(c, a));
    const mid: [number, number, number] = [
      (a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4,
    ];
    const order = dot(n, sub(mid, centre)) >= 0 ? [a, b, c, d] : [a, d, c, b];
    for (const p of order) positions.push(p[0], p[1], p[2]);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    const c: [number, number, number] = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    const p000: [number, number, number] = [x0, y0, z0];
    const p100: [number, number, number] = [x1, y0, z0];
    const p110: [number, number, number] = [x1, y1, z0];
    const p010: [number, number, number] = [x0, y1, z0];
    const p001: [number, number, number] = [x0, y0, z1];
    const p101: [number, number, number] = [x1, y0, z1];
    const p111: [number, number, number] = [x1, y1, z1];
    const p011: [number, number, number] = [x0, y1, z1];
    quad(p000, p100, p110, p010, c);
    quad(p001, p101, p111, p011, c);
    quad(p000, p100, p101, p001, c);
    quad(p010, p110, p111, p011, c);
    quad(p000, p010, p011, p001, c);
    quad(p100, p110, p111, p101, c);
  };
  /** A beam in the wheel plane (x, z) at depth yc. */
  const beam = (x0: number, z0: number, x1: number, z1: number, w: number, d: number, yc: number): void => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const px = (-dz / len) * (w * 0.5);
    const pz = (dx / len) * (w * 0.5);
    const y0 = yc - d * 0.5;
    const y1 = yc + d * 0.5;
    const c: [number, number, number] = [(x0 + x1) / 2, yc, (z0 + z1) / 2];
    const corner = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
    const a0 = corner(x0 + px, 0, z0 + pz);
    const b0 = corner(x0 - px, 0, z0 - pz);
    const c0 = corner(x1 - px, 0, z1 - pz);
    const d0 = corner(x1 + px, 0, z1 + pz);
    const at = (p: readonly [number, number, number], y: number): [number, number, number] => [p[0], y, p[2]];
    quad(at(a0, y0), at(b0, y0), at(c0, y0), at(d0, y0), c);
    quad(at(a0, y1), at(b0, y1), at(c0, y1), at(d0, y1), c);
    quad(at(a0, y0), at(a0, y1), at(d0, y1), at(d0, y0), c);
    quad(at(b0, y0), at(b0, y1), at(c0, y1), at(c0, y0), c);
    quad(at(a0, y0), at(a0, y1), at(b0, y1), at(b0, y0), c);
    quad(at(d0, y0), at(d0, y1), at(c0, y1), at(c0, y0), c);
  };
  const deck = 0.075;
  box(-0.58, 0.58, -0.42, 0.42, 0, deck);
  for (const yd of [-RIM_Z, RIM_Z]) {
    beam(-0.76, deck, -0.03, hubH - 0.02, 0.078, 0.085, yd);
    beam(0.76, deck, 0.03, hubH - 0.02, 0.078, 0.085, yd);
    const zm = deck + (hubH - deck) * 0.42;
    const wm = 0.76 * (1 - 0.42) + 0.04;
    beam(-wm, zm, wm, zm, 0.052, 0.062, yd);
  }
  box(-0.76, -0.68, -RIM_Z - 0.02, RIM_Z + 0.02, deck, deck + 0.06);
  box(0.68, 0.76, -RIM_Z - 0.02, RIM_Z + 0.02, deck, deck + 0.06);
  box(-0.05, 0.05, -0.36, 0.36, hubH - 0.045, hubH + 0.045);
  return { kind: 'custom', positions, indices };
}

interface Band {
  fy: number;
  fh: number;
  tilt: number;
}

/** Both versions share one builder. `calm` is the reduced-motion one: the wheel holds still and nothing drifts. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const fall = p.falloff;

  // The game may set the band live: where it is (focus), how wide (band) and its turn in degrees (tilt).
  const band = (): Band => ({
    fy: fx.input('focus', p.focus),
    fh: Math.max(0.05, fx.input('band', p.band)),
    tilt: (Math.min(40, Math.max(-40, fx.input('tilt', p.tilt))) * Math.PI) / 180,
  });
  const bandIo = (io: SimIo): Band => ({
    fy: io.input('focus', p.focus),
    fh: Math.max(0.05, io.input('band', p.band)),
    tilt: (Math.min(40, Math.max(-40, io.input('tilt', p.tilt))) * Math.PI) / 180,
  });
  const blur = (x: number, y: number, b: Band): number => {
    const dist = y * Math.cos(b.tilt) - x * Math.sin(b.tilt) - b.fy;
    return smoothstep(b.fh, b.fh + fall, Math.abs(dist));
  };
  const focusP: Record<string, Curve> = {
    fy: () => band().fy, fh: () => band().fh, tilt: () => band().tilt, fall, haze: p.haze,
  };

  // Play roll: where the wheel starts, which rim bulb is the crown lamp and which cabin flies the pennant.
  const phase0 = fx.rand.next() * TAU;
  const turns = calm ? 0 : Math.max(1, Math.round(p.spin));
  const cars = Math.max(4, Math.min(10, Math.round(p.cars)));
  const crownIdx = fx.rand.int(cars);
  const markIdx = fx.rand.int(cars);

  const R = 1.0 * p.reach * k;
  const hubY = R + 0.48 * k;
  const carW = 0.19 * k;
  const carH = 0.125 * k;
  const drop = 0.31 * k;
  const turnCurve = (u: number): number => phase0 + TAU * turns * u;
  const closeShrink = (e: number): number => Math.max(0, 1 - e * e);
  const rimQuad = R + 0.3 * k;
  const trailW = 0.075 * p.trailWidth * k;
  // The soft-edged bokeh haze spans the picture behind and ahead of the band.
  const veilHW = 2.05;
  const veilTop = hubY + R + 0.3 * k + 0.25 * p.bulb;
  const veilBottom = -1.0;
  const veilHH = (veilTop - veilBottom) / 2;
  const veilCy = (veilTop + veilBottom) / 2;

  // ---- The fairground paving on the floor: planks, warm lamp pool, deck shadow and caught specks.
  fx.shape(fairPlaza, {
    name: 'ground', space: 'ground', size: [GROUND_HW, GROUND_HD],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: {
      ...focusP, hw: GROUND_HW, hh: GROUND_HD, poolR: 1.0 * p.reach * k, drift: calm ? 0 : 1,
    },
    close: { size: closeShrink },
  });

  // ---- The iron A-frame supports and boarding deck of the ride, standing on the floor in 3D.
  fx.mesh({
    name: 'ride', geometry: supportGeometry(hubY), pos: [0, 0, 0], size: 1,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.12,
    close: { size: closeShrink }, fallback: 'none',
  });

  // ---- The far rim and its light trails, the hanging cabins between the rims, then the near rim and its trails.
  fx.shape(ferrisRim, {
    name: 'ride', pos: [0, hubY, -RIM_Z], facing: 'upright', size: rimQuad,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      ...focusP, ox: 0, cy: hubY, R, turn: turnCurve, spokes: cars,
      rimW: 0.056 * k, spokeW: 0.026 * k, hubR: 0.105 * k, dim: 0.85,
    },
    close: { size: closeShrink },
  });
  fx.shape(ferrisTrail, {
    name: 'trails', pos: [0, hubY, -RIM_Z], facing: 'upright', size: rimQuad,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0,
    p: {
      ...focusP, ox: 0, cy: hubY, R, turn: turnCurve, spokes: cars, arc: p.trail,
      width: trailW, inner: INNER, dim: 0.72,
    },
    close: { size: closeShrink },
  });
  fx.shape(ferrisCabin, {
    name: 'ride', pos: [0, hubY, 0], facing: 'upright', size: R + 0.7 * k,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0,
    p: {
      ...focusP, ox: 0, cy: hubY, R, drop, carW, carH, turn: turnCurve, cars, mark: markIdx,
    },
    close: { size: closeShrink },
  });
  fx.shape(ferrisRim, {
    name: 'ride', pos: [0, hubY, RIM_Z], facing: 'upright', size: rimQuad,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0,
    p: {
      ...focusP, ox: 0, cy: hubY, R, turn: turnCurve, spokes: cars,
      rimW: 0.056 * k, spokeW: 0.026 * k, hubR: 0.105 * k, dim: 1,
    },
    close: { size: closeShrink },
  });
  fx.shape(ferrisTrail, {
    name: 'trails', pos: [0, hubY, RIM_Z], facing: 'upright', size: rimQuad,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0,
    p: {
      ...focusP, ox: 0, cy: hubY, R, turn: turnCurve, spokes: cars, arc: p.trail,
      width: trailW, inner: INNER, dim: 1,
    },
    close: { size: closeShrink },
  });

  // ---- The lamps themselves: soft halos and hot cores on every rim bulb, spoke bulb and cabin window.
  const drawLamps = (pen: Pen, t: number, io: SimIo): void => {
    const intro = smoothstep(0, 0.32, t);
    if (intro <= 0.001) return;
    const turn = phase0 + (TAU * turns * t) / PERIOD;
    const stp = TAU / cars;
    const bi = bandIo(io);
    const lamp = (x: number, y: number, z: number, base: number, crown: boolean): void => {
      const b = blur(x, y, bi);
      const blurred = b > 0.42;
      if (flat) {
        pen.mark({
          x, y, z, size: base * (blurred ? 0.5 : 0.42) * p.bulb * k * (crown ? 1.35 : 1) * intro,
          sprite: blurred ? 'mote' : 'flare', color: blurred ? 'primary' : 'core', alpha: 1, glow: 0.9,
        });
        return;
      }
      const halo = base * p.bulb * k * (1 + 1.1 * b) * (crown ? 1.4 : 1) * intro;
      const core = base * 0.42 * p.bulb * k * (1 + 0.5 * b) * (crown ? 1.3 : 1) * intro;
      pen.mark({
        x, y, z, size: halo, sprite: 'mote', color: blurred ? 'primary' : 'accent',
        alpha: blurred ? 0.34 : 0.6, glow: 1,
      });
      pen.mark({
        x, y, z, size: core, sprite: 'flare', color: 'core',
        alpha: blurred ? 0.55 : 1, glow: 1,
      });
    };
    if (flat) {
      for (let side = 0; side < 2; side += 1) {
        const z = side === 0 ? RIM_Z : -RIM_Z;
        for (let i = 0; i < cars; i += 1) {
          const outer = turn + (i + 0.5) * stp;
          lamp(R * Math.cos(outer), hubY + R * Math.sin(outer), z, 0.17, side === 0 && i === crownIdx);
        }
      }
      return;
    }
    for (let side = 0; side < 2; side += 1) {
      const z = side === 0 ? RIM_Z : -RIM_Z;
      for (let i = 0; i < cars; i += 1) {
        const outer = turn + (i + 0.5) * stp;
        lamp(R * Math.cos(outer), hubY + R * Math.sin(outer), z, 0.17, side === 0 && i === crownIdx);
        const inner = turn + i * stp;
        lamp(R * INNER * Math.cos(inner), hubY + R * INNER * Math.sin(inner), z, 0.12, false);
      }
    }
    for (let i = 0; i < cars; i += 1) {
      const th = turn + i * stp;
      lamp(R * Math.cos(th), hubY + R * Math.sin(th) - drop - 0.012 * k, 0, 0.1, false);
    }
  };

  fx.sim<null>({
    name: 'lamps', init: () => null, step: () => undefined,
    draw: (_s, pen, t, io) => drawLamps(pen, t, io),
  });

  // ---- Lit fairy motes drifting through the air around the fairground, spread through its volume in 3D.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: p.motes * 0.7 * fx.intensity,
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: 3.4, h: 2.0, d: 2.6, at: [0, 1.25, 0] },
    speed: [0.03, 0.2], drag: 0.8, gravity: -0.12, gravityZ: -0.04,
    size: [0.022 * k, 0.042 * k], sizeOver: fade(0.18, 0.5), alphaOver: fade(0.12, 0.42),
    color: ['core', 'primary', 'accent'], glow: 0.9,
    flow: { strength: 0.12, scale: 0.9, scroll: calm ? 0 : 0.45, z: 0.1 },
  });

  // ---- The tilt-shift haze: a soft pale wash and bokeh discs over the out-of-focus parts of the scene.
  fx.shape(tiltVeil, {
    name: 'haze', pos: [0, veilCy, 0.8], facing: 'camera', size: [veilHW, veilHH],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0,
    p: { ...focusP, ox: 0, oy: veilCy, hw: veilHW, hh: veilHH, drift: calm ? 0 : 1 },
    close: { size: closeShrink },
  });

  fx.sound('hum', { loop: true, pitch: 0.55, volume: 0.14 });
}

export default defineEffect({
  id: 'ambient.tilt-shift-carnival-ride',
  title: 'Tilt-shift carnival ride',
  category: 'ambient',
  kind: 'trail',
  objects: ['ride'],
  use: 'Place on a fairground spot for a miniature Ferris wheel at night: long-exposure light trails smear around its rims while a narrow tilt-shift band keeps only a strip of the scene sharp. Set the band live with focus, band and tilt.',
  find: {
    en: [
      'tilt shift carnival ride', 'tilt shift ferris wheel', 'miniature carnival', 'toy ferris wheel',
      'fairground long exposure', 'diorama carnival ride', 'focus band ride', 'tilt-shift midway', 'ferris wheel lights',
    ],
    zh: ['移轴嘉年华游乐设施', '移轴摩天轮', '微缩游乐园', '玩具摩天轮', '长曝光摩天轮灯光', '对焦带摩天轮'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.35,
  extent: 2.2,
  extentMax: 2.85,
  center: [0, 1],
  params: {
    focus: { default: 0.8, min: -0.8, max: 1.8, about: 'Height of the sharp focus band in effect units: 0.8 runs across the paving and the lower rim, negative drops it onto the near paving, 1.8 lifts it to the top of the wheel. Live: handle.set("focus").' },
    band: { default: 0.35, min: 0.08, max: 0.6, about: 'Half width of the sharp band: 0.08 a hairline strip, 0.6 a broad slice of the wheel in focus. Live: handle.set("band").' },
    tilt: { default: 7, min: -25, max: 25, about: 'How far the band is turned from level, in degrees; 0 runs it level, negative turns it the other way. Live: handle.set("tilt").' },
    falloff: { default: 0.6, min: 0.25, max: 1.6, about: 'How quickly the blur builds past the band: 0.25 a sudden edge, 1.6 a long gentle melt.' },
    spin: { default: 1, min: 1, max: 3, about: 'Whole turns the wheel makes in one cycle; 1 a slow lap, 3 a brisk spin.' },
    cars: { default: 8, min: 4, max: 10, about: 'How many spokes and hanging cabins are on the wheel (rounded).' },
    reach: { default: 1, min: 0.7, max: 1.3, about: 'Radius of the wheel and its lamps: 0.7 a small ride, 1.3 a towering one.' },
    trail: { default: 1.7, min: 0.6, max: 3.4, about: 'Length of the light trail behind each lamp, in radians of arc: 0.6 a short tail, 3.4 a long exposure.' },
    trailWidth: { default: 1, min: 0.5, max: 1.7, about: 'Thickness of the glowing light trails.' },
    bulb: { default: 1, min: 0.5, max: 1.6, about: 'Size of the rim bulbs, cabin windows and their halos.' },
    haze: { default: 0.7, min: 0, max: 1, about: 'How much pale haze softens the out-of-focus parts of the scene; 0 leaves them in plain colour.' },
    motes: { default: 14, min: 0, max: 28, about: 'How many lit fairy motes drift in the air around the ride; 0 for none.' },
  },
  variants: {
    dusk: {
      about: 'A purple and orange evening: a wider, softer band over a long hazy exposure.',
      colors: ['#ffb15c', '#7a3d8f', '#ff6f7d', '#ffe9c8'],
      params: { band: 0.5, falloff: 1.1, haze: 1, tilt: 12, trail: 2.3, bulb: 1.2, focus: 0.9 },
    },
    macro: {
      about: 'A hairline focus strip with everything else melted into pale bokeh, for a strong miniature look.',
      params: { band: 0.12, falloff: 0.45, haze: 0.9, tilt: 15, trail: 2.5, trailWidth: 1.3, focus: 0.85 },
    },
    express: {
      about: 'A crowded express wheel spinning fast with ten cabins and bright long trails.',
      speed: 1.5,
      params: { cars: 10, trail: 3.0, trailWidth: 0.85, bulb: 1.3, reach: 1.2, motes: 28, falloff: 0.8, focus: 0.95, band: 0.37 },
    },
    quiet: {
      about: 'A small quiet ride with four cabins, a short trail, a level band and no fairy motes.',
      params: { cars: 4, reach: 0.75, spin: 1, trail: 1.1, bulb: 0.75, tilt: 0, focus: 0.72, band: 0.4, motes: 0 },
      parts: { motes: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
