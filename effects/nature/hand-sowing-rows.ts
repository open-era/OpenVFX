import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo } from '../../core/index.ts';
import { handFingers, handPalm, sowingBed, sowingCuff } from '../../shapes/sowing-hands.ts';

type Params = 'rows' | 'seedsPerRow' | 'rowWidth' | 'rowRise' | 'dropHeight' | 'handSize' | 'seedSize' | 'drift' | 'motes';

/** Whole play length: 50 drawings at 15 fps in toon and 40 drawings at 12 fps in pixel. */
const DURATION = 10 / 3;
/** Screen height and world height of the front terrace top. */
const BASE_Y = 0.18;
/** World depth between successive terraces, so the rows recede in the 3D floor view. */
const ROW_DEPTH = 0.68;
/** Fingertips at the bottom of the hand quad, in its local units. */
const HAND_BOTTOM = -0.80;
/** Where the seeds leave the hands, in hand quad units. */
const SPOUT_UV = -0.50;
/** Downward acceleration of a falling seed, units/s². */
const FALL_G = 16;
/** Downward acceleration of the little soil crumbs kicked up by a landing seed. */
const CRUMB_G = 6.5;
/** Seconds the hands take to arrive over the first row, and to leave after the last. */
const ENTER = 0.26;
const EXIT = 0.28;
/** Latest moment a seed leaves the hands. */
const SOW_END = 2.32;
/** Fraction of the play where the planted bed starts to vanish, and where everything is gone. */
const VANISH_A = 0.79;
const VANISH_B = 0.975;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (x: number): number => ease.smooth(clamp01(x));
/** Inverse of smoothstep S(p) = 3p² - 2p³ on [0, 1]. */
const invSmooth = (s: number): number => 0.5 - Math.sin(Math.asin(1 - 2 * clamp01(s)) / 3);

interface HandAt {
  x: number;
  y: number;
  z: number;
  rock: number;
  scale: number;
  active: number;
  row: number;
}

interface Motion {
  R: number;
  C: number;
  W: number;
  rise: number;
  H: number;
  hs: number;
  ss: number;
  drift: number;
  gap: number;
  xS: number;
  xE: number;
  perRow: number;
  tMove: number;
  sweepDur: number;
  rowY: (r: number) => number;
  rowZ: (r: number) => number;
  ts: (r: number) => number;
  te: (r: number) => number;
  handAt: (t: number) => HandAt;
  vanish: (u: number) => number;
}

/** Where the hands are at any moment, shared by the hand shape curves and the seed simulation. */
function makeMotion(fx: Fx<Params>, calm: boolean): Motion {
  const { rows, seedsPerRow, rowWidth, rowRise, dropHeight, handSize, seedSize, drift } = fx.p as Record<Params, number>;
  const R = Math.max(2, Math.min(4, Math.round(rows)));
  const C = Math.max(1, Math.round(seedsPerRow * fx.intensity));
  const W = rowWidth;
  const rise = rowRise;
  const H = dropHeight;
  const hs = handSize;
  const ss = seedSize;
  const gap = 0.60 * hs;
  const xS = -W - drift;
  const xE = W - drift;
  const perRow = (SOW_END - ENTER) / R;
  const tMove = Math.min(0.26, perRow * 0.34);
  const sweepDur = perRow - tMove;
  const rockPhase = fx.rand.range(0, TAU);
  const rowY = (r: number): number => BASE_Y + r * rise;
  const rowZ = (r: number): number => -r * ROW_DEPTH;
  const ts = (r: number): number => ENTER + r * perRow;
  const te = (r: number): number => ts(r) + sweepDur;
  const liftY = (r: number): number => rowY(r) + H - HAND_BOTTOM * hs;
  const vanish = (u: number): number => 1 - smooth((u - VANISH_A) / (VANISH_B - VANISH_A));

  function handAt(t: number): HandAt {
    if (t < ENTER) {
      const pe = smooth(t / ENTER);
      return {
        x: xS - 0.10 * (1 - pe),
        y: liftY(0) + (1 - pe) * 0.42,
        z: rowZ(0) + 0.10 + (1 - pe) * 0.20,
        rock: 0,
        scale: 1 - 0.35 * (1 - pe),
        active: 0,
        row: 0,
      };
    }
    for (let r = 0; r < R; r++) {
      const a = ts(r);
      const b = te(r);
      if (t <= b) {
        const p = clamp01((t - a) / sweepDur);
        const sm = p * p * (3 - 2 * p);
        const active = Math.sin(Math.PI * p);
        const bob = calm ? 0 : 0.030 * Math.sin(t * TAU * 5.0 + rockPhase) * active;
        const sway = calm ? 0 : 0.013 * Math.sin(t * TAU * 5.0 + 0.8 + rockPhase) * active;
        const rock = calm ? 0 : 0.060 * Math.sin(t * TAU * 5.0 + 1.2 + rockPhase) * active;
        return { x: xS + (xE - xS) * sm + sway, y: liftY(r) + bob, z: rowZ(r) + 0.10, rock, scale: 1, active, row: r };
      }
      const next = a + perRow;
      if (r < R - 1) {
        if (t <= next) {
          const tm = clamp01((t - b) / Math.max(1e-4, next - b));
          const sm = smooth(tm);
          const arc = Math.sin(Math.PI * tm);
          return {
            x: lerp(xE, xS, sm),
            y: lerp(liftY(r), liftY(r + 1), sm) + 0.13 * arc,
            z: lerp(rowZ(r), rowZ(r + 1), sm) + 0.10 + 0.07 * arc,
            rock: calm ? 0 : 0.09 * arc * (r % 2 === 0 ? 1 : -1),
            scale: 1,
            active: 0,
            row: tm < 0.5 ? r : r + 1,
          };
        }
      } else {
        const out = t - b;
        if (out <= EXIT) {
          const tm = clamp01(out / EXIT);
          const sm = smooth(tm);
          return {
            x: xE + 0.10 * sm,
            y: liftY(R - 1) + 0.30 * sm,
            z: rowZ(R - 1) + 0.10 + 0.18 * sm,
            rock: calm ? 0 : 0.10 * sm,
            scale: 1 - smooth((tm - 0.22) / 0.78),
            active: 0,
            row: R - 1,
          };
        }
      }
    }
    return { x: xE, y: liftY(R - 1) + 0.30, z: rowZ(R - 1) + 0.28, rock: 0, scale: 0, active: 0, row: R - 1 };
  }

  return { R, C, W, rise, H, hs, ss, drift, gap, xS, xE, perRow, tMove, sweepDur, rowY, rowZ, ts, te, handAt, vanish };
}

/** A solid terraced seedbed: its profile in (away, up) extruded across (right) from -halfW to +halfW. */
function terracedBed(rows: number, rise: number, halfW: number, salt: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const d = ROW_DEPTH;
  const h = d * 0.5;
  const prof: [number, number][] = [[-0.5 * d, 0]];
  for (let r = 0; r < rows; r++) {
    const y = BASE_Y + r * rise;
    const a0 = (r - 0.5) * d;
    const ac = r * d;
    const ridge = 0.062 + 0.012 * Math.sin(salt * 1.7 + r * 2.1);
    const dip = 0.072 + 0.010 * Math.cos(salt * 2.3 + r * 1.3);
    if (r === 0) prof.push([a0, y]);
    prof.push([ac - 0.72 * h, y + 0.020]);
    prof.push([ac - 0.42 * h, y + ridge]);
    prof.push([ac - 0.19 * h, y - dip * 0.55]);
    prof.push([ac - 0.06 * h, y - dip]);
    prof.push([ac + 0.06 * h, y - dip]);
    prof.push([ac + 0.19 * h, y - dip * 0.55]);
    prof.push([ac + 0.42 * h, y + ridge]);
    prof.push([ac + 0.72 * h, y + 0.020]);
    prof.push([a0 + d, y]);
    if (r < rows - 1) prof.push([a0 + d, BASE_Y + (r + 1) * rise]);
  }
  prof.push([(rows - 0.5) * d, 0]);
  let area = 0;
  for (let i = 0; i < prof.length; i++) {
    const a = prof[i]!;
    const b = prof[(i + 1) % prof.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  const ring = area < 0 ? prof.slice().reverse() : prof;
  const positions: number[] = [];
  const indices: number[] = [];
  const v = (x: number, q: [number, number]): number => {
    positions.push(x, q[0], q[1]);
    return positions.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number): void => { indices.push(a, b, c); };
  const f0 = v(halfW, ring[0]!);
  const b0 = v(-halfW, ring[0]!);
  for (let i = 1; i < ring.length - 1; i++) {
    tri(f0, v(halfW, ring[i]!), v(halfW, ring[i + 1]!));
    tri(b0, v(-halfW, ring[i + 1]!), v(-halfW, ring[i]!));
  }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const v1 = v(halfW, a), v2 = v(halfW, b), v3 = v(-halfW, b), v4 = v(-halfW, a);
    tri(v1, v3, v2);
    tri(v1, v4, v3);
  }
  return { kind: 'custom', positions, indices };
}

interface Seed {
  row: number;
  idx: number;
  tRel: number;
  xRel: number;
  yRel: number;
  zRel: number;
  vx0: number;
  vz0: number;
  landY: number;
  phase: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  tLand: number;
  spin: number;
  landRot: number;
  crumb: [number, number, number, number];
}

interface SeedSim {
  seeds: Seed[];
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const wgt = Math.pow(fx.intensity, 0.35);
  const motion = makeMotion(fx, calm);
  const { R, C, W, rise, H, hs, ss, drift, gap, xS, xE, rowY, rowZ, ts, te, sweepDur, handAt, vanish } = motion;
  const motes = (fx.p as Record<Params, number>).motes;
  const salt = fx.rand.range(0, 12);
  const halfW = W + 0.32;
  const topY = BASE_Y + (R - 1) * rise + 0.045;
  const bedCy = topY * 0.5;
  const bedHx = halfW + 0.18;
  const bedQy = topY * 0.5 + 0.16;
  const bedFade = (u: number): number => vanish(clamp01(u));

  // ---- 1. The terraced soil bed: a stepped solid on the floor in 3D, drawn as stacked soil shelves in 2D.
  fx.mesh({
    name: 'soilBed',
    geometry: terracedBed(R, rise, halfW, salt),
    size: 1,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.30,
    emissive: 0.08,
    alpha: bedFade,
    fallback: {
      shape: sowingBed,
      spec: {
        name: 'soilBed',
        dur: DURATION,
        pos: [0, bedCy],
        size: [bedHx, bedQy],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        alpha: bedFade,
        glow: 0.05,
        p: { qx: bedHx, qy: bedQy, cy: bedCy, rows: R, first: BASE_Y, step: rise, halfW, salt },
      },
    },
  });

  // ---- 2. The sowing hands: each hand is three upright parts at different depths (cuff behind, palm, fingers in
  // front), and the two hands sit at different depths again, so the pair stands in space above the terraces.
  const hands = [
    { side: 1, flip: 0, zOff: -0.08 },
    { side: -1, flip: 1, zOff: 0.08 },
  ];
  for (const hand of hands) {
    const { side, flip, zOff } = hand;
    const parts = [
      { shape: sowingCuff, z: zOff - 0.11, glow: 0.06 },
      { shape: handPalm, z: zOff, glow: 0.10 },
      { shape: handFingers, z: zOff + 0.07, glow: 0.10 },
    ];
    for (const part of parts) {
      const z = part.z;
      fx.shape(part.shape, {
        name: 'hands',
        dur: DURATION,
        facing: 'upright',
        pos: (u): [number, number, number] => {
          const h = handAt(clamp01(u) * DURATION);
          return [h.x + side * gap, h.y, h.z + z];
        },
        size: (u): number => hs * handAt(clamp01(u) * DURATION).scale,
        rot: (u): number => -side * (0.05 + handAt(clamp01(u) * DURATION).rock),
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        alpha: (u): number => vanish(clamp01(u)),
        glow: part.glow,
        p: { flip },
      });
    }
  }

  // ---- 3. Seeds: released from between the hands as they sweep each furrow, falling along real gravity into the
  // furrow groove and staying there. One simulation draws every falling seed, planted seed, landing glint and
  // soil crumb, so the whole sowing costs a single draw item.
  const initSeeds = (rng: RngLike): SeedSim => {
    const seeds: Seed[] = [];
    const L = W;
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        const xLand = Math.max(-L, Math.min(L, lerp(-L, L, (c + 0.5) / C) + rng.range(-0.035, 0.035)));
        const xTarget = Math.max(xS, Math.min(xE, xLand - drift));
        const s = (xTarget - xS) / Math.max(1e-4, xE - xS);
        const p = invSmooth(s);
        const tRel = Math.max(ts(r), Math.min(te(r), ts(r) + sweepDur * p + rng.range(-0.014, 0.014)));
        const h = handAt(tRel);
        const xRel = h.x + 0.015;
        const yRel = h.y + SPOUT_UV * hs + rng.range(-0.012, 0.012);
        const zRel = h.z + 0.015 + rng.range(-0.03, 0.03);
        const landY = rowY(r) - 0.050;
        const zLand = rowZ(r) + rng.range(-0.055, 0.055);
        const tFall = Math.sqrt((2 * Math.max(0.02, yRel - landY)) / FALL_G);
        seeds.push({
          row: r,
          idx: c,
          tRel,
          xRel,
          yRel,
          zRel,
          vx0: (xLand - xRel) / tFall,
          vz0: (zLand - zRel) / tFall,
          landY,
          phase: 0,
          x: xRel,
          y: yRel,
          z: zRel,
          vx: 0,
          vy: 0,
          vz: 0,
          tLand: 0,
          spin: rng.range(0, TAU),
          landRot: rng.range(0, TAU),
          crumb: [
            rng.range(Math.PI * 0.15, Math.PI * 0.55),
            rng.range(0.7, 1.2),
            rng.range(Math.PI * 0.45, Math.PI * 0.85),
            rng.range(0.7, 1.2),
          ],
        });
      }
    }
    return { seeds };
  };

  fx.sim<SeedSim>({
    name: 'seeds',
    init: (rng: RngLike): SeedSim => initSeeds(rng),
    step: (state: SeedSim, dt: number, t: number, _rng: RngLike, io: SimIo): void => {
      for (const s of state.seeds) {
        if (s.phase === 0) {
          if (t >= s.tRel) {
            const d0 = t - s.tRel;
            s.phase = 1;
            s.x = s.xRel + s.vx0 * d0;
            s.y = s.yRel;
            s.z = s.zRel + s.vz0 * d0;
            s.vx = s.vx0;
            s.vy = 0;
            s.vz = s.vz0;
          }
        } else if (s.phase === 1) {
          s.vx += io.wind * dt;
          s.vy -= FALL_G * io.gravity * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.z += s.vz * dt;
          if (s.vy <= 0 && s.y <= s.landY) {
            s.y = s.landY;
            s.vx = 0;
            s.vz = 0;
            s.phase = 2;
            s.tLand = t;
          }
        }
      }
    },
    draw: (state: SeedSim, pen: Pen, t: number, io: SimIo): void => {
      const v = vanish(clamp01(t / DURATION));
      if (v <= 0.004) return;
      const show = Math.max(1, Math.round(C * clamp01(io.density)));
      for (const s of state.seeds) {
        if (s.idx < show && s.phase === 1) {
          const age = Math.max(0, t - s.tRel);
          const grow = 0.72 + 0.28 * clamp01(age / 0.09);
          pen.mark({
            x: s.x, y: s.y, z: s.z, size: ss * wgt * grow * v, sprite: 'mote', color: 'core',
            rot: s.spin + age * 7, aspect: 1.22, glow: 0.8, alpha: 1,
          });
        } else if (s.idx < show && s.phase === 2) {
          const ageL = Math.max(0, t - s.tLand);
          const pop = Math.max(0, 1 - ageL / 0.09);
          pen.mark({
            x: s.x, y: s.y, z: s.z, size: ss * wgt * (0.96 + 0.18 * pop) * v, sprite: 'mote', color: 'accent',
            rot: s.landRot, aspect: 1.15, glow: 0.42, alpha: 1,
          });
          if (ageL < 0.15) {
            const a = ageL / 0.15;
            pen.mark({
              x: s.x, y: s.y + 0.025, z: s.z, size: ss * wgt * 1.35 * (1 - a) * v, sprite: 'spark', color: 'core',
              rot: s.landRot + 0.7, aspect: 2.2, glow: 0.9, alpha: 1,
            });
          }
          if (ageL < 0.34) {
            const a = Math.min(1, ageL / 0.34);
            const grow = Math.sin(Math.PI * Math.min(1, a * 1.1));
            pen.mark({
              x: s.x, y: s.y + 0.03 * grow, z: s.z + 0.02, size: ss * wgt * 1.05 * grow * v, sprite: 'puff',
              color: 'secondary', glow: 0.10, alpha: 1,
            });
            for (let j = 0; j < 2; j++) {
              if (ageL < 0.32) {
                const dir = s.crumb[j * 2]!;
                const sp = s.crumb[j * 2 + 1]!;
                const dx = Math.cos(dir) * sp * ageL;
                const dy = Math.sin(dir) * sp * ageL - 0.5 * CRUMB_G * ageL * ageL;
                const shrink = 1 - clamp01((ageL - 0.13) / 0.19);
                pen.mark({
                  x: s.x + dx, y: Math.max(s.landY, s.y + dy), z: s.z + (j === 0 ? 0.03 : -0.02),
                  size: ss * wgt * 0.50 * shrink * v, sprite: 'shard', color: j === 0 ? 'primary' : 'secondary',
                  rot: s.spin + ageL * (j === 0 ? 12 : -10), aspect: 1.05, glow: 0.14, alpha: 1,
                });
              }
            }
          }
        }
      }
    },
  });

  // ---- 4. Fine soil dust drifting through the volume over the bed (in 3D through from3d), small and quiet.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    count: Math.round(motes * fx.intensity),
    emit: 2.0,
    life: [0.55, 0.95],
    from: { shape: 'box', w: W * 2 + 0.2, h: (R - 1) * rise + 0.8, at: [0, BASE_Y + 0.4 + (R - 1) * rise * 0.45] },
    flight: {
      from3d: {
        shape: 'sphere',
        at: [0, BASE_Y + 0.42 + (R - 1) * rise * 0.45, -((R - 1) * ROW_DEPTH) * 0.5],
        r: Math.max(0.7, ((R - 1) * ROW_DEPTH) * 0.5 + 0.3),
      },
      tilt: 0.2, dragZ: 1, flowZ: 0.08,
    },
    dir: Math.PI / 2,
    spread: 0.9,
    speed: [0.22 * k, 0.55 * k],
    drag: 1.1,
    gravity: -0.32,
    wobble: { amp: 0.04, freq: 1.5 },
    size: [0.03 * k, 0.058 * k],
    sizeOver: keys([0, 0], [0.2, 1], [0.72, 0.85], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0], [0.15, 1], [0.7, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.55,
  });

  // ---- 5. Sounds: the hands sweep in, pass each row, and settle once the last seeds land.
  fx.sound('whoosh', { at: 0.02, volume: 0.24, pitch: 1.32 });
  for (let r = 0; r < R; r++) {
    fx.sound('sweep', { at: ts(r) + 0.03, volume: 0.15, pitch: 1.08 + 0.06 * r });
  }
  fx.sound('sparkle', { at: Math.min(DURATION - 0.5, te(R - 1) + 0.5), volume: 0.3, pitch: 1.12 });
}

export default defineEffect({
  id: 'nature.hand-sowing-rows',
  title: 'Hands sowing seeds in rows',
  category: 'nature',
  use: 'Play over a garden bed when a pair of hands sows seeds along furrowed rows, dropping a handful down each row in turn.',
  find: {
    en: [
      'hands planting seeds in rows',
      'hands sowing seeds',
      'sowing seeds in furrows',
      'planting seeds by hand',
      'seeding rows in a garden bed',
      'cupped hands dropping seeds',
    ],
    zh: ['双手播种', '按行播撒种子', '手工种种子', '菜畦播种', '手撒种子成行'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 2.7,
  center: [0, 1.25],
  kind: 'grains',
  objects: ['hands'],
  params: {
    rows: { default: 3, min: 2, max: 4, about: 'How many terraced furrow rows are sown, from the front row up the bed.' },
    seedsPerRow: { default: 5, min: 3, max: 8, about: 'How many seeds are dropped along each furrow.' },
    rowWidth: { default: 0.98, min: 0.82, max: 1.18, about: 'Half-width in units of the sown rows, from the middle of the bed to the end of a row.' },
    rowRise: { default: 0.42, min: 0.34, max: 0.48, about: 'Screen height between rows and the height of each terrace step.' },
    dropHeight: { default: 0.78, min: 0.55, max: 0.95, about: 'Height in units the hands hold the seeds above each furrow.' },
    handSize: { default: 0.56, min: 0.44, max: 0.68, about: 'Size of each sowing hand in units.' },
    seedSize: { default: 0.085, min: 0.06, max: 0.115, about: 'Half-size in units of each falling seed.' },
    drift: { default: 0.12, min: 0.04, max: 0.20, about: 'How far to the right in units each seed drifts as it falls.' },
    motes: { default: 12, min: 0, max: 24, about: 'Fine soil dust motes that drift above the bed; 0 for none.' },
  },
  variants: {
    quickSow: {
      about: 'A brisk pass scattering many small seeds along narrow furrows.',
      speed: 1.25,
      params: { seedsPerRow: 8, seedSize: 0.068, rowRise: 0.38, drift: 0.16, motes: 8 },
    },
    wideBed: {
      about: 'A broad golden market-garden bed with four wide furrows and chunky seeds.',
      colors: ['#ffb347', '#c26a2e', '#fff0a8', '#fff8e0'],
      params: { rows: 4, rowWidth: 1.16, rowRise: 0.48, seedSize: 0.108, handSize: 0.66, dropHeight: 0.92, seedsPerRow: 6 },
    },
    tinyPlot: {
      about: 'A small two-row plot with fewer, bigger seeds and a slow gentle pace.',
      scale: 0.85,
      speed: 0.85,
      params: { rows: 2, seedsPerRow: 4, rowWidth: 0.86, rowRise: 0.38, handSize: 0.46, seedSize: 0.108, dropHeight: 0.6, motes: 6 },
    },
    nightSow: {
      about: 'A cool moonlit sowing with bright silver seeds, more dust motes and a strong glow.',
      colors: ['#8fdcff', '#2a4b96', '#e6f6ff', '#f4fff8'],
      glow: 1.3,
      params: { seedsPerRow: 6, seedSize: 0.078, dropHeight: 0.7, drift: 0.09, motes: 24 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
