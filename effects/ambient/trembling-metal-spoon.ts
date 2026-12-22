import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { counterRipple, counterTop, spoonBowlTop, spoonHandleTop } from '../../shapes/trembling-spoon.ts';

type Params = 'board' | 'size' | 'tremble' | 'shiver' | 'rock' | 'glints' | 'glintSize' | 'ripples' | 'reach' | 'flecks';

/** Two seconds: 30 drawings at 15 fps toon and 24 at 12 fps pixel, so the loop closes cleanly. */
const PERIOD = 2;
/** Seconds the spoon and counter settle away after stop(). */
const RELEASE = 0.6;
/** Resting yaw of the spoon on the counter, radians. */
const BASE_YAW = 0.16;
/** Ground point the spoon turns about. */
const PIVOT: Vec2 = [0.05, 0];
/** Spoon-local x of the bowl centre, and the bowl's half-axes, in units at size 1. */
const BOWL_X = -0.48;
const BOWL_A = 0.36;
const BOWL_B = 0.27;
/** Spoon-local x where the handle joins the bowl, its length and its midpoint. */
const HANDLE_JOINT = -0.2;
const HANDLE_LEN = 1.26;
const HANDLE_MID = HANDLE_JOINT + HANDLE_LEN / 2;
/** Half-length and half-width of the handle's top-down fallback quad, in units at size 1. */
const HANDLE_QUAD_HALF = 0.64;
const HANDLE_QUAD_W = 0.175;
/** Half-size of the counter slab quad, and the share of it the painted slab fills. */
const COUNTER_HW = 1.95;
const COUNTER_HH = 1.58;
/** Vibration ring quad at reach 1, and how much smaller the handle's ring is. */
const RING_STRETCH = 0.78;
const HANDLE_RING = 0.62;

/** Glint spots in spoon-local units: [x, y, height, twinkles per period]. */
const GLINT_SPOTS: readonly (readonly [number, number, number, number])[] = [
  [-0.164, -0.129, 0.14, 2],
  [-0.72, 0.2, 0.14, 3],
  [0.02, 0, 0.11, 2],
  [0.44, 0, 0.078, 4],
  [0.84, 0.02, 0.072, 3],
];

/** Holds solid parts a moment, then shrinks them shut well before the release ends so flat themes show no ghost. */
function shut(e: number): number {
  if (e < 0.22) return 1;
  if (e >= 0.9) return 0;
  return 1 - ease.in((e - 0.22) / 0.68);
}

/** Particles still in flight shrink away within the first third of the release. */
const shrinkFlight = keys([0, 1], [0.32, 0]);

type V3 = readonly [number, number, number];
type Tri = readonly [number, number, number];
type SolidGeom = { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };

/** Custom solid: shared vertices with smooth normals accumulated from its triangles. */
function solid(points: readonly V3[], tris: readonly Tri[]): SolidGeom {
  const accX = new Array<number>(points.length).fill(0);
  const accY = new Array<number>(points.length).fill(0);
  const accZ = new Array<number>(points.length).fill(0);
  for (const [a, b, c] of tris) {
    const pa = points[a]!, pb = points[b]!, pc = points[c]!;
    const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2];
    const vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const i of [a, b, c]) {
      accX[i] = (accX[i] ?? 0) + nx; accY[i] = (accY[i] ?? 0) + ny; accZ[i] = (accZ[i] ?? 0) + nz;
    }
  }
  const positions: number[] = [];
  const normals: number[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i]!;
    const x = accX[i] ?? 0, y = accY[i] ?? 0, z = accZ[i] ?? 0;
    const d = Math.hypot(x, y, z) || 1;
    positions.push(p[0], p[1], p[2]);
    normals.push(x / d, y / d, z / d);
  }
  const indices: number[] = [];
  for (const [a, b, c] of tris) indices.push(a, b, c);
  return { kind: 'custom', positions, indices, normals };
}

/** Shallow oval bowl: underside rising from the centre, rim, and a concave dish back down to its middle. */
function bowlGeometry(): SolidGeom {
  const seg = 20;
  // [radial scale, height] from the bottom centre out, over the rim and back in along the dish.
  const rings: readonly (readonly [number, number])[] = [
    [0.34, 0.004], [0.64, 0.012], [0.88, 0.036], [1.0, 0.072], [1.0, 0.108],
    [0.92, 0.113], [0.72, 0.088], [0.44, 0.06],
  ];
  const pts: V3[] = [[0, 0, 0]];
  const start: number[] = [];
  for (const [s, z] of rings) {
    start.push(pts.length);
    for (let i = 0; i < seg; i += 1) {
      const t = (i / seg) * TAU;
      pts.push([Math.cos(t) * BOWL_A * s, Math.sin(t) * BOWL_B * s, z]);
    }
  }
  const top = pts.length;
  pts.push([0, 0, 0.044]);
  const tris: Tri[] = [];
  const last = rings.length - 1;
  for (let i = 0; i < seg; i += 1) {
    const j = (i + 1) % seg;
    tris.push([0, start[0]! + j, start[0]! + i]);
    for (let k = 0; k < last; k += 1) {
      const a = start[k]! + i, b = start[k]! + j, c = start[k + 1]! + j, d = start[k + 1]! + i;
      tris.push([a, b, c], [a, c, d]);
    }
    tris.push([start[last]! + i, start[last]! + j, top]);
  }
  return solid(pts, tris);
}

const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Half-width of the handle at s (0 at the bowl joint, 1 at the paddle tip, in units at size 1). */
function handleWidth(s: number): number {
  const w = 0.1 - 0.03 * smoothstep(0.05, 0.32, s) + 0.064 * smoothstep(0.44, 0.86, s);
  const cap = Math.max(0, (s - 0.88) / 0.12);
  return w * Math.sqrt(Math.max(0, 1 - cap * cap));
}

/** Flat tapered handle bar with a raised centre ridge, resting on the counter with a line of stations. */
function handleGeometry(): SolidGeom {
  const stations = 10;
  const pts: V3[] = [];
  const rows: number[][] = [];
  for (let k = 0; k < stations; k += 1) {
    const s = 0.01 + (0.975 * k) / (stations - 1);
    const x = 1.28 * s - 0.01;
    const w = Math.max(0.012, handleWidth(s));
    const zb = 0.032 - 0.018 * smoothstep(0, 0.5, s);
    const zt = 0.094 - 0.054 * smoothstep(0, 0.55, s) + 0.006 * smoothstep(0.7, 0.95, s);
    const ridge = 0.012 * (1 - smoothstep(0.84, 0.99, s));
    const mid = zb + (zt - zb) * 0.42;
    const row: V3[] = [
      [x, -w, mid], [x, -w * 0.66, zt], [x, 0, zt + ridge], [x, w * 0.66, zt], [x, w, mid], [x, 0, zb],
    ];
    const at = pts.length;
    pts.push(...row);
    rows.push(Array.from({ length: 6 }, (_, j) => at + j));
  }
  const tris: Tri[] = [];
  for (let k = 0; k < stations - 1; k += 1) {
    for (let j = 0; j < 6; j += 1) {
      const j2 = (j + 1) % 6;
      const a = rows[k]![j]!, b = rows[k + 1]![j]!, c = rows[k + 1]![j2]!, d = rows[k]![j2]!;
      tris.push([a, b, c], [a, c, d]);
    }
  }
  const firstRow = rows[0]!;
  const lastRow = rows[stations - 1]!;
  const c0 = pts.length;
  pts.push([0, 0, 0.06]);
  const c1 = pts.length;
  const lastX = 1.28 * (0.01 + 0.975) - 0.01;
  pts.push([lastX, 0, 0.045]);
  for (let j = 0; j < 6; j += 1) {
    const j2 = (j + 1) % 6;
    tris.push([c0, firstRow[j]!, firstRow[j2]!]);
    tris.push([c1, lastRow[j2]!, lastRow[j]!]);
  }
  return solid(pts, tris);
}

const BOWL_GEOM = bowlGeometry();
const HANDLE_GEOM = handleGeometry();

/** Shared builder for the plain play and the calm (reduced-motion) one. `calm` tempers the tremble. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { board, size, tremble, shiver, rock, glints, glintSize, ripples, reach, flecks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const soft = fx.look.edge > 0.2;
  const tr = tremble * k * (calm ? 0.34 : 1);
  const rk = rock * (calm ? 0.55 : 1);
  const cycles = Math.max(2, Math.round(shiver * PERIOD * (calm ? 0.62 : 1)));
  const phase0 = fx.rand.angle();
  const w = (u: number): number => phase0 + TAU * cycles * u;
  // Periodic jitter waves: the tremble is harsh (higher harmonics) so it reads as a rattle, not a sway.
  const waveA = (u: number): number => 0.74 * Math.sin(w(u)) + 0.36 * Math.sin(2 * w(u) + 0.8) + 0.18 * Math.sin(3 * w(u) + 2.3);
  const waveB = (u: number): number => 0.74 * Math.sin(w(u) + 1.7) + 0.36 * Math.sin(2 * w(u) + 2.5) + 0.18 * Math.sin(3 * w(u) + 0.4);
  const rockWave = (u: number): number => 0.5 + 0.5 * Math.sin(w(u) + 0.9);
  const hop = (u: number): number => 0.011 * S * tr * (0.5 + 0.5 * Math.sin(2 * w(u) + 1.4));
  const jitterAmp = 0.024 * S * tr;
  const jx = (u: number): number => jitterAmp * waveA(u);
  const jy = (u: number): number => 0.72 * jitterAmp * waveB(u);
  const yawAmp = 0.07 * tr;
  const yaw = (u: number): number =>
    BASE_YAW + 0.38 * yawAmp * Math.sin(TAU * u + phase0) + yawAmp * waveA(u + 0.25);
  const handleRot = (u: number): number => yaw(u) + 0.8 * yawAmp * Math.sin(w(u) + 0.6);
  const handleTilt = (u: number): number =>
    -rk * (0.32 + 0.68 * rockWave(u) + 0.16 * (0.5 + 0.5 * Math.sin(2 * w(u) + 0.3)));
  // A point of the spoon, in spoon-local units (x along its length, y across), moved onto the counter.
  const spoonPoint = (lx: number, ly: number, u: number): Vec2 => {
    const y = yaw(u);
    const c = Math.cos(y), sn = Math.sin(y);
    return [PIVOT[0] + S * (lx * c - ly * sn) + jx(u), PIVOT[1] + S * (lx * sn + ly * c) + jy(u)];
  };
  // Fixed resting contacts of bowl and handle tip on the counter, where the vibration rings start.
  const basePoint = (lx: number): Vec2 => [
    PIVOT[0] + S * lx * Math.cos(BASE_YAW), PIVOT[1] + S * lx * Math.sin(BASE_YAW),
  ];
  const bowlBase = basePoint(BOWL_X);
  const tipBase = basePoint(0.92);

  // ---- 1. The counter slab the spoon rests on (object), a rounded grain slab lying on the floor.
  fx.shape(counterTop, {
    name: 'counter', space: 'ground', dur: PERIOD, loop: true,
    pos: [0, 0, 0],
    size: [COUNTER_HW * board, COUNTER_HH * board],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.03 : 0.01,
    p: { corner: 0.2, band: 0.18, grain: 1, seams: 2, gloss: 0.55, turn: 0.05 },
    close: { size: shut },
  });

  // ---- 2. The spoon's soft contact shadow on the counter, lying under it and wobbling with it.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: PERIOD, loop: true,
    pos: (u): [number, number, number] => {
      const [sx, sy] = spoonPoint(0.14, 0, u);
      return [sx, sy, 0.004];
    },
    size: [0.86 * S, 0.23 * S],
    rot: (u) => yaw(u),
    color: 'dark', color2: 'dark', glow: 0, alpha: 0.56,
    p: { radius: 0.88, hole: -1, bloom: 0 },
    close: { size: shut },
  });

  // ---- 3. Vibration rings running across the counter from the bowl and from the chattering handle tip.
  const ripplePhase = fx.rand.next();
  const ringAlpha = keys([0, 0], [0.06, 1], [0.72, 1], [0.86, 0], [1, 0]);
  fx.shape(counterRipple, {
    name: 'ripples', space: 'ground', dur: PERIOD, loop: true,
    pos: [bowlBase[0], bowlBase[1], 0.008],
    size: [reach * k, reach * RING_STRETCH * k],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: soft ? 0.35 : 0.1,
    alpha: ringAlpha,
    p: { rings: Math.max(1, Math.round(ripples)), width: 0.062, wobble: 0.022, phase: ripplePhase, span: 0.92 },
    close: { size: shut },
  });
  fx.shape(counterRipple, {
    name: 'ripples', space: 'ground', dur: PERIOD, loop: true,
    pos: [tipBase[0], tipBase[1], 0.008],
    size: [reach * HANDLE_RING * k, reach * HANDLE_RING * RING_STRETCH * k],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: soft ? 0.35 : 0.1,
    alpha: ringAlpha,
    p: { rings: Math.max(1, Math.round(ripples) - 1), width: 0.072, wobble: 0.026, phase: (ripplePhase + 0.37) % 1, span: 0.92 },
    close: { size: shut },
  });

  // ---- 4. The metal spoon itself (object): a flat chattering handle running into a solid shallow bowl.
  // The handle is drawn first so the bowl rim covers the joint cleanly.
  fx.mesh({
    name: 'spoon', geometry: HANDLE_GEOM, dur: PERIOD, loop: true,
    pos: (u): [number, number, number] => {
      const [x, y] = spoonPoint(HANDLE_JOINT, 0, u);
      return [x, y, 0.012 * S + hop(u)];
    },
    size: S, variation: 0,
    rot: (u) => handleRot(u), tilt: handleTilt,
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.66, emissive: soft ? 0.1 : 0.045,
    close: { size: shut },
    fallback: {
      shape: spoonHandleTop,
      spec: {
        name: 'spoon', dur: PERIOD, loop: true, space: 'ground',
        pos: (u): [number, number, number] => {
          const [jx0, jy0] = spoonPoint(HANDLE_JOINT, 0, u);
          const r = handleRot(u);
          const cr = Math.cos(r), sr = Math.sin(r);
          const chatter = 0.55 * rk * (rockWave(u) - 0.35);
          return [jx0 + S * (HANDLE_QUAD_HALF * cr - chatter * sr), jy0 + S * (HANDLE_QUAD_HALF * sr + chatter * cr), 0.05];
        },
        size: [HANDLE_QUAD_HALF * S, HANDLE_QUAD_W * S],
        rot: (u) => handleRot(u),
        color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.08 : 0.04,
        p: { gloss: 0.85 },
        close: { size: shut },
      },
    },
  });
  fx.mesh({
    name: 'spoon', geometry: BOWL_GEOM, dur: PERIOD, loop: true,
    pos: (u): [number, number, number] => {
      const [x, y] = spoonPoint(BOWL_X, 0, u);
      return [x, y, 0.01 * S + hop(u)];
    },
    size: S, variation: 0,
    rot: (u) => yaw(u), tilt: (u) => -rk * 0.22 * rockWave(u),
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.72, emissive: soft ? 0.12 : 0.05,
    close: { size: shut },
    fallback: {
      shape: spoonBowlTop,
      spec: {
        name: 'spoon', dur: PERIOD, loop: true, space: 'ground',
        pos: (u): [number, number, number] => {
          const [x, y] = spoonPoint(BOWL_X, 0, u);
          return [x, y, 0.06];
        },
        size: [BOWL_A * 1.06 * S, BOWL_B * 1.06 * S],
        rot: (u) => yaw(u),
        color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.08 : 0.04,
        p: { gloss: 0.85 },
        close: { size: shut },
      },
    },
  });

  // ---- 5. Bright metal glints twinkling on the bowl rim and along the handle ridge.
  const glintCount = Math.max(1, Math.min(GLINT_SPOTS.length, Math.round(glints)));
  for (let i = 0; i < glintCount; i += 1) {
    const [sx, sy, sz, tw] = GLINT_SPOTS[i]!;
    const ph = fx.rand.range(0, TAU);
    const turn0 = fx.rand.range(-0.4, 0.4);
    const twinkle = (u: number): number => Math.pow(0.5 + 0.5 * Math.sin(TAU * tw * u + ph), 3);
    fx.shape(burst, {
      name: 'glints', dur: PERIOD, loop: true, space: 'ground', facing: 'camera',
      pos: (u): [number, number, number] => {
        const [gx, gy] = spoonPoint(sx, sy, u);
        return [gx, gy, sz * S + hop(u)];
      },
      size: (u) => glintSize * S * (0.36 + 0.64 * twinkle(u)) * (calm ? 0.9 : 1),
      rot: (u) => turn0 + 0.3 * Math.sin(w(u) + ph),
      color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.85 : 0.45,
      p: { radius: 0.62, spikes: 4, sharp: 2.2, inner: 0.2, jitter: 0.2 },
      close: { size: shut },
    });
  }

  // ---- 6. Tiny flecks shaken off the counter by the chattering spoon, hopping in three dimensions.
  const fleckRate = flecks * fx.intensity * (calm ? 0.5 : 1);
  if (fleckRate > 0) {
    fx.field({
      name: 'flecks', sprite: 'mote', space: 'ground', dur: PERIOD, loop: true,
      rate: fleckRate,
      life: [0.25, 0.5],
      from3d: { shape: 'box', at: [PIVOT[0], PIVOT[1], 0.03], w: 1.75 * S, h: 0.46 * S, d: 0.04 },
      spread: 0.9, tilt: 1.18,
      speed: [0.34 * S, 0.92 * S], gravityZ: -6.4 * S, drag: 0.8,
      size: [0.03 * S, 0.06 * S], aspect: [1, 1.8], rot: [0, TAU], spin: [-4, 4],
      sizeOver: keys([0, 0.5], [0.18, 1], [0.72, 0.82], [1, 0]),
      alphaOver: keys([0, 1], [0.66, 1], [0.95, 0]),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.85 : 0.4,
      close: { size: shrinkFlight },
    });
  }

  // ---- Sound: a faint metallic hum and rattle while it shivers, a click as it settles on stop.
  fx.sound('hum', { loop: true, volume: calm ? 0.1 : 0.16, pitch: 1.18 });
  fx.sound('tick', { loop: true, volume: calm ? 0.06 : 0.1, pitch: 1.35 });
  fx.sound('click', { when: 'stop', volume: 0.24, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.trembling-metal-spoon',
  title: 'Trembling metal spoon on counter',
  category: 'ambient',
  use: 'Place on a counter or tabletop when a resting metal spoon shivers in place, chattering on the surface with metal glints and vibration rings; stop it to let the spoon settle.',
  find: {
    en: ['trembling metal spoon on counter', 'shaking spoon on tabletop', 'vibrating silver spoon', 'chattering spoon on counter', 'spoon rattling on table', 'quivering metal spoon'],
    zh: ['柜台上颤抖的金属勺', '桌面震动的银勺', '勺子在桌上颤抖', '颤抖的饭勺'],
  },
  events: ['world.quake'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 1.95,
  extentMax: 2.2,
  kind: 'jolt',
  objects: ['counter', 'spoon'],
  elemental: true,
  params: {
    board: { default: 1, min: 0.85, max: 1.12, about: 'Size of the counter slab patch under the spoon.' },
    size: { default: 1, min: 0.75, max: 1.25, about: 'Overall size of the metal spoon.' },
    tremble: { default: 1, min: 0.35, max: 1.7, about: 'How hard the spoon shivers in place.' },
    shiver: { default: 8, min: 4, max: 12, about: 'Shivers per second, rounded to whole cycles across the two-second loop.' },
    rock: { default: 0.055, min: 0.02, max: 0.11, about: 'How far the spoon rocks and its handle chatters up and down, in radians.' },
    glints: { default: 4, min: 2, max: 5, about: 'Number of metal glints twinkling on the spoon.' },
    glintSize: { default: 0.13, min: 0.08, max: 0.2, about: 'Size of the largest metal glint in units.' },
    ripples: { default: 4, min: 2, max: 6, about: 'Number of vibration rings spreading across the counter.' },
    reach: { default: 1.25, min: 0.85, max: 1.55, about: 'How far the vibration rings spread from the spoon, in units.' },
    flecks: { default: 14, min: 0, max: 28, about: 'Tiny flecks shaken off the counter each second; 0 for none.' },
  },
  variants: {
    golden: {
      about: 'A warm gold-plated spoon shivering with bright warm glints and full vibration rings.',
      colors: ['#ffcf5a', '#a85c12', '#fff3b0', '#fffbe0'],
      params: { tremble: 1.15, glints: 5, glintSize: 0.16, flecks: 18 },
    },
    teaspoon: {
      about: 'A small light teaspoon buzzing fast on a smaller counter with quick little rings.',
      params: {
        size: 0.78, board: 0.88, tremble: 1.45, shiver: 12, rock: 0.045, reach: 1.0, ripples: 3,
        glints: 5, glintSize: 0.09, flecks: 22,
      },
      speed: 1.1,
    },
    heavyServing: {
      about: 'A big heavy serving spoon shivering slowly with deep chattering and broad slow rings.',
      colors: ['#a9c7e8', '#394b66', '#dff1ff', '#ffffff'],
      params: {
        size: 1.22, board: 1.1, shiver: 5, rock: 0.095, reach: 1.5, ripples: 5,
        glints: 3, glintSize: 0.18, flecks: 9,
      },
      speed: 0.85,
    },
    quiet: {
      about: 'A barely shivering spoon that gives only a faint hum, two thin rings and two small glints.',
      params: { tremble: 0.45, shiver: 4.5, rock: 0.028, ripples: 2, reach: 0.9, glints: 2, glintSize: 0.1, flecks: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
