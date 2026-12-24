import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role, SimIo } from '../../core/index.ts';
import { dustPool, walkingFigure } from '../../shapes/dust-walkers.ts';

type Params = 'count' | 'height' | 'grain' | 'gather' | 'stride' | 'travel' | 'spread' | 'swirl';

const DURATION = 3.4;
/** Seconds before the end when the silhouettes start breaking back into drifting dust. */
const DISSOLVE = 0.82;
/** Share of the gather time before the walkers take their first step. */
const WALK_START = 0.62;
/** Thigh swing amplitude in radians at stride 1. */
const AMP = 0.32;
const L1 = 0.47;
const L2 = 0.44;
const LEG = L1 + L2;
const HIP_X = 0.02;
const S_BASE = 0.88;
const WALKER_X: readonly number[] = [-0.8, 0.02, 0.84];
const WALKER_Z: readonly number[] = [-0.62, 0.02, 0.66];
const WALKER_S: readonly number[] = [0.96, 1, 0.93];
const MAX_SLOTS = 900;
const PER = 12;
/** Seconds before the end at which the figures are completely gone. */
const CLEAR = 0.1;

type Uv = [number, number];
interface Part { a: Uv; b: Uv; r0: number; r1: number; w: number }
interface Gear { segs: Part[]; total: number }

/** Unit vector pointing along a limb swung by angle a from straight down. */
const ddir = (a: number): Uv => [Math.sin(a), -Math.cos(a)];
const addv = (p: Uv, q: Uv, sc = 1): Uv => [p[0] + q[0] * sc, p[1] + q[1] * sc];

/**
 * The same body segments the walking-figure shader draws, in figure-local uv, weighted by rough area so dust can pick
 * a point on any limb and ride it through the stride.
 */
function figureGear(ph: number, sw: number): Gear {
  const sp = Math.sin(ph);
  const amp = AMP * sw;
  const hipY = -0.94 + LEG * Math.cos(amp * Math.abs(sp));
  const hip: Uv = [HIP_X, hipY];
  const sh = addv(hip, [0.035, 0.475]);
  const segs: Part[] = [];
  const push = (a: Uv, b: Uv, r0: number, r1: number, wMul = 1): void => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const w = (len > 1e-4 ? ((r0 + r1) * 0.5 * len) : r0 * r0 * 1.5) * wMul;
    segs.push({ a, b, r0, r1, w: Math.max(0.0005, w) });
  };
  const leg = (h: Uv, a1: number, kb: number): void => {
    const a2 = a1 - kb;
    const knee = addv(h, ddir(a1), L1);
    const foot = addv(knee, ddir(a2), L2);
    const toe: Uv = [foot[0] + 0.16 * Math.cos(a2), foot[1] + 0.16 * Math.sin(a2)];
    push(h, knee, 0.094, 0.072);
    push(knee, foot, 0.07, 0.052);
    push(foot, toe, 0.05, 0.04);
  };
  const arm = (s: Uv, a0: number, bend: number): void => {
    const elbow = addv(s, ddir(a0), 0.29);
    const hand = addv(elbow, ddir(a0 + bend), 0.25);
    push(s, elbow, 0.064, 0.054);
    push(elbow, hand, 0.052, 0.043);
  };
  leg(hip, amp * sp, 0.6 * sw * Math.max(0, -sp));
  leg(addv(hip, [-0.015, 0]), -amp * sp, 0.6 * sw * Math.max(0, sp));
  push(addv(hip, [0, 0.02]), addv(hip, [0.015, 0.25]), 0.146, 0.126);
  push(addv(hip, [0.015, 0.24]), sh, 0.134, 0.152);
  const neckTop = addv(hip, [0.055, 0.575]);
  push(addv(sh, [0.005, 0.02]), neckTop, 0.052, 0.048);
  const head = addv(hip, [0.062, 0.635]);
  push(head, head, 0.142, 0.142, 1.7);
  push(addv(head, [0.055, -0.075]), addv(head, [0.055, -0.075]), 0.07, 0.07, 1.1);
  push(addv(head, [0.108, -0.012]), addv(head, [0.108, -0.012]), 0.036, 0.036, 0.5);
  const armA = -0.85 * amp * sp;
  const armB = 0.85 * amp * sp;
  arm(addv(sh, [-0.02, 0]), armA, 0.55);
  arm(addv(sh, [0.02, 0]), armB, 0.55);
  let total = 0;
  for (const s of segs) total += s.w;
  return { segs, total };
}

/** A point inside one of the figure's segments, picked by three random numbers. */
function sampleGear(g: Gear, r0: number, r1: number, r2: number): Uv {
  const pick = r0 * g.total;
  let acc = 0;
  let part = g.segs[g.segs.length - 1]!;
  for (const s of g.segs) {
    const prev = acc;
    acc += s.w;
    if (pick > prev && pick <= acc) part = s;
  }
  const { a, b, r0: ra, r1: rb } = part;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) {
    const ang = r1 * TAU;
    const rad = Math.sqrt(r2) * 0.82 * ra;
    return [a[0] + Math.cos(ang) * rad, a[1] + Math.sin(ang) * rad * 0.9];
  }
  const t = r1;
  const rx = ra + (rb - ra) * t;
  const off = (r2 * 2 - 1) * 0.86 * rx;
  const nx = -dy / len;
  const ny = dx / len;
  return [a[0] + dx * t + nx * off, a[1] + dy * t + ny * off];
}

const frac = (v: number): number => v - Math.floor(v);
const jitter = (a: number, b: number): number => frac(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453);

interface DustState { r: Float64Array }

/** Shared builder; calm is the reduced-motion version with gentler swirl and slower steps. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, height, grain, gather, stride, travel, spread, swirl } = fx.p as Record<Params, number>;
  const phaseSeed = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const D = DURATION;
  const tOf = (u: number): number => u * D;
  const S = height * k;
  const scaleK = S / S_BASE;
  const travelEff = travel * k;
  const motion = calm ? 0.38 : 1;
  const dissStart = D - DISSOLVE;
  const walkStart = gather * WALK_START;
  const walkDur = Math.max(0.1, dissStart - walkStart);
  const amp = AMP * stride;
  const cadBase = 0.62 * (0.68 + 0.32 * stride) * (calm ? 0.72 : 1);
  const phase0: number[] = [phaseSeed, phaseSeed + 2.1, phaseSeed + 4.3];
  const cad: number[] = [cadBase * 0.93, cadBase, cadBase * 1.07];
  const sizeOf = (i: number): number => S * WALKER_S[i]!;
  const depthOf = (i: number): number => WALKER_Z[i]! * scaleK;
  const startX = (i: number): number => WALKER_X[i]! * scaleK;
  const phaseAt = (i: number, t: number): number => phase0[i]! + TAU * cad[i]! * t;
  const walkAt = (i: number, t: number): number => startX(i) + travelEff * clamp01((t - walkStart) / walkDur);
  const formAt = (i: number): number => gather * (0.8 + 0.1 * i);
  const dissAt = (i: number): number => dissStart + i * 0.06;

  // ---- 1. A ragged dust patch on the floor under the procession, growing and shrinking with the walk.
  const poolSy = 0.34 * scaleK;
  const poolSx = 1.16 * scaleK + 0.5 * travelEff;
  const poolGrow = keys(
    [0, 0],
    [0.16, 0.28],
    [Math.min(0.92, gather / D), 1],
    [dissStart / D, 1],
    [(D - 0.14) / D, 0],
    [1, 0],
  );
  fx.shape(dustPool, {
    name: 'groundDust',
    space: 'ground',
    at: 0,
    dur: D,
    pos: (u) => [0.02 * scaleK + travelEff * clamp01((tOf(u) - walkStart) / walkDur), 0, 0.008],
    size: [
      (u) => {
        const g = poolGrow(u);
        return poolSx * (0.55 + 0.45 * g) * g;
      },
      (u) => poolSy * poolGrow(u),
    ],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.06 : 0,
    p: { seed: 0.23 + phaseSeed * 0.08, ragged: 0.2 },
  });

  // ---- 2. A loose 3D cloud of fine dust hanging in the air for the whole play.
  const lifeMax = 1.35;
  const emitWin = Math.max(0.2, D - lifeMax - 0.2);
  const hazeCount = Math.round(count * fx.intensity * (flat ? 0.7 : 1.3));
  fx.field({
    name: 'haze',
    sprite: 'mote',
    count: hazeCount,
    emit: emitWin,
    life: [0.75, lifeMax],
    from3d: {
      shape: 'box',
      w: 2.2 * spread * scaleK,
      h: 1.75 * scaleK,
      d: 1.9 * spread * scaleK,
      at: [0.16 * scaleK + 0.34 * travelEff, 0.93 * scaleK, 0.02],
    },
    speed: [0.04, 0.26],
    gravity: 0.16 * (calm ? 0.3 : 1),
    drag: 0.85,
    flow: { strength: 0.24 * motion, scale: 0.55, scroll: 0.65, z: 0.14 },
    size: [0.013 * k, 0.035 * k],
    sizeOver: keys([0, 0.3], [0.2, 1], [0.72, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 0.85], [0.68, 0.7], [1, 0]),
    color: ['primary', 'accent', 'core'],
    glow: soft ? 0.5 : 0.12,
  });

  // ---- 3. Three dust silhouettes striding forward at different depths, eroding with the dust that gathers on them.
  for (let i = 0; i < 3; i++) {
    const Si = sizeOf(i);
    const zi = depthOf(i);
    const xi = startX(i);
    const clearU = (D - CLEAR) / D;
    const solid = keys(
      [0, 0],
      [(formAt(i) * 0.42) / D, 0.15],
      [formAt(i) / D, 1],
      [dissAt(i) / D, 1],
      [clearU, 0],
      [1, 0],
    );
    const show = keys([0, 1], [dissAt(i) / D, 1], [clearU, 0], [1, 0]);
    fx.shape(walkingFigure, {
      name: 'walkers',
      at: 0,
      dur: D,
      pos: (u) => [xi + travelEff * clamp01((tOf(u) - walkStart) / walkDur), Si * 0.99, zi],
      size: Si,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: show,
      glow: soft ? 0.48 : 0,
      p: {
        phase: (u) => phaseAt(i, tOf(u)),
        swing: stride,
        gather: solid,
        seed: 0.13 + i * 0.29 + phaseSeed * 0.04,
      },
    });
  }

  // ---- 4. Gathering dust: motes swirl in through the 3D cloud, ride the striding figures, then scatter back out.
  fx.sim<DustState>({
    name: 'dust',
    init: (rng: RngLike): DustState => {
      const arr = new Float64Array(MAX_SLOTS * PER);
      for (let j = 0; j < arr.length; j++) arr[j] = rng.next();
      return { r: arr };
    },
    step() {},
    draw(s: DustState, pen: Pen, t: number, io: SimIo) {
      if (t >= D) return;
      const n = Math.min(MAX_SLOTS, Math.max(1, Math.round(count * io.intensity * io.density)));
      const floorY = io.floor ? io.floor.y : null;
      const windK = io.wind * 0.012 * scaleK;
      const gravK = io.gravity * 0.11 * scaleK;
      const cloudY = 0.9 * scaleK;
      const cloudX = 0.05 * scaleK;
      const figs = [0, 1, 2].map((i) => figureGear(phaseAt(i, t), stride));
      const figsDiss = [0, 1, 2].map((i) => figureGear(phaseAt(i, dissAt(i)), stride));
      for (let j = 0; j < n; j++) {
        const o = j * PER;
        const r = s.r;
        const r0 = r[o]!;
        const r1 = r[o + 1]!;
        const r2 = r[o + 2]!;
        const r3 = r[o + 3]!;
        const r4 = r[o + 4]!;
        const r5 = r[o + 5]!;
        const r6 = r[o + 6]!;
        const r7 = r[o + 7]!;
        const r8 = r[o + 8]!;
        const r9 = r[o + 9]!;
        const r10 = r[o + 10]!;
        const r11 = r[o + 11]!;
        const wi = Math.min(2, Math.floor((j * 3) / n));
        const Si = sizeOf(wi);
        const ziW = depthOf(wi);
        const wxT = walkAt(wi, t);
        const formT = formAt(wi);
        const dissT = dissAt(wi);
        const birth = r5 * Math.min(gather * 0.36, formT * 0.34);
        if (t >= birth) {
          const tg = sampleGear(figs[wi]!, r0, r1, r2);
          const tx = wxT + tg[0] * Si;
          const ty = Si * 0.99 + tg[1] * Si;
          const tz = ziW + (r3 - 0.5) * 0.16 * Si;
          const flightEnd = Math.min(dissT, Math.max(birth + 0.24, formT * (0.5 + 0.47 * r4)));
          let x = 0;
          let y = 0;
          let z = 0;
          let sizeMul = 1;
          let alpha = 1;
          let role: Role = 'primary';
          let live = true;
          if (t < flightEnd) {
            const u = clamp01((t - birth) / (flightEnd - birth));
            const e = 1 - Math.pow(1 - u, 2.3);
            const bx = cloudX + spread * scaleK * 0.95 * (r6 * 2 - 1);
            let by = cloudY + spread * scaleK * 0.62 * (r7 * 2 - 1);
            if (by < 0.06) by = 0.06;
            if (by > 1.65 * scaleK) by = 1.65 * scaleK;
            const bz = 0.02 + spread * 0.85 * scaleK * (r8 * 2 - 1);
            const th0 = Math.atan2(bz - ziW, bx - wxT);
            const rad0 = Math.hypot(bx - wxT, bz - ziW);
            const th1 = Math.atan2(tz - ziW, tx - wxT);
            const rad1 = Math.hypot(tx - wxT, tz - ziW);
            let dth = th1 - th0;
            if (dth > Math.PI) dth -= TAU;
            if (dth < -Math.PI) dth += TAU;
            const spinDir = r9 < 0.5 ? -1 : 1;
            const spin = swirl * motion * spinDir * (0.65 + 0.65 * r11) * (0.5 + 0.5 * u);
            const rw = rad0 + (rad1 - rad0) * e;
            const th = th0 + dth * e + spin * Math.pow(1 - e, 1.45);
            const bow = Math.sin(Math.PI * u);
            x = wxT + rw * Math.cos(th) + windK * bow;
            z = ziW + rw * Math.sin(th);
            y = by + (ty - by) * e + bow * (0.08 + 0.1 * swirl) * scaleK - gravK * bow;
            if (floorY !== null && y < floorY + 0.02) y = floorY + 0.02;
            sizeMul = 0.6 + 0.4 * e;
            alpha = flat ? 1 : 0.55 + 0.4 * e;
            role = r10 < 0.36 ? 'accent' : r10 < 0.78 ? 'primary' : r10 < 0.92 ? 'core' : 'secondary';
          } else if (t < dissT) {
            const rw = clamp01((t - flightEnd) / 0.25);
            x = tx + Math.sin(t * 2.4 + r0 * TAU) * 0.01 * Si * rw;
            y = ty + Math.cos(t * 2 + r1 * TAU) * 0.014 * Si * rw;
            z = tz + Math.sin(t * 2.2 + r2 * TAU) * 0.022 * Si * rw;
            if (floorY !== null && y < floorY + 0.02) y = floorY + 0.02;
            sizeMul = 0.58 + 0.12 * Math.sin(t * 3.1 + r0 * TAU);
            alpha = flat ? 1 : 0.78;
            role = r10 < 0.2 ? 'core' : r10 < 0.55 ? 'accent' : r10 < 0.9 ? 'primary' : 'secondary';
          } else {
            const e = clamp01((t - dissT) / (D - dissT));
            if (e >= 1 || (flat && e > 0.6 + 0.3 * r7)) {
              live = false;
            } else {
              const ee = ease.outCubic(e);
              const dtg = sampleGear(figsDiss[wi]!, r0, r1, r2);
              const dxT = walkAt(wi, dissT) + dtg[0] * Si;
              const dyT = Si * 0.99 + dtg[1] * Si;
              const dzT = ziW + (r3 - 0.5) * 0.16 * Si;
              const ox = dtg[0] + (r6 - 0.5) * 0.75 - 0.02;
              const oy = dtg[1] + (r7 - 0.5) * 0.7 + 0.18;
              const oz = (r8 - 0.5) * 1.3;
              const ol = Math.hypot(ox, oy, oz) || 1;
              const reach = (0.42 + 0.55 * r9) * scaleK * (0.75 + 0.35 * spread) * (0.55 + 0.45 * motion);
              const wob = Math.sin(e * 5.5 + r6 * TAU) * 0.1 * scaleK * e;
              x = dxT + (ox / ol) * reach * ee + windK * e + wob;
              y = dyT + (oy / ol) * reach * ee - gravK * e + Math.cos(e * 4.3 + r7 * TAU) * 0.07 * scaleK * e;
              z = dzT + (oz / ol) * reach * ee;
              if (floorY !== null && y < floorY + 0.01) y = floorY + 0.01;
              sizeMul = Math.pow(1 - e, flat ? 1.1 : 0.55) * 1.05;
              alpha = flat ? 1 : Math.pow(1 - e, 0.8);
              role = r10 < 0.24 ? 'core' : r10 < 0.58 ? 'primary' : r10 < 0.9 ? 'accent' : 'secondary';
            }
          }
          const sz = grain * k * (0.55 + 0.7 * r11) * sizeMul;
          if (live && sz > 0.0005 && alpha > 0.004) {
            pen.mark({ x, y, z, size: sz, sprite: 'mote', color: role, alpha, glow: soft ? 0.45 : 0.1 });
          }
        }
      }
    },
  });

  // ---- 5. Small dust puffs kicked up on the floor at each footfall as the silhouettes stride forward.
  fx.sim<{ n: number }>({
    name: 'footPuffs',
    init: () => ({ n: 0 }),
    step() {},
    draw(_s, pen: Pen, t: number, io: SimIo) {
      if (t >= D) return;
      const floorY = io.floor ? io.floor.y : null;
      for (let wi = 0; wi < 3; wi++) {
        const Si = sizeOf(wi);
        const zi = depthOf(wi);
        const ph0 = phase0[wi]!;
        const cadW = cad[wi]!;
        for (let m = 0; m < 14; m++) {
          const tc = (Math.PI * 0.5 + m * Math.PI - ph0) / (TAU * cadW);
          const age = t - tc;
          if (tc >= walkStart + 0.06 && tc <= dissStart && age >= 0 && age < 0.62) {
            const u = age / 0.62;
            const j1 = jitter(m, wi);
            const j2 = jitter(wi + 0.37, m + 0.61);
            const fx0 = walkAt(wi, tc) + (HIP_X + LEG * Math.sin(amp)) * Si * (0.95 + 0.1 * j1);
            const sz = 0.14 * Si * Math.sin(Math.PI * Math.pow(u, 0.7)) * (0.8 + 0.4 * j2);
            let y = (0.025 + 0.17 * Math.pow(u, 0.85)) * Si;
            if (floorY !== null && y < floorY + 0.01) y = floorY + 0.01;
            const z = zi + (j2 - 0.5) * 0.18 * Si;
            const alpha = flat ? 1 : (1 - u) * (1 - 0.4 * u) * 0.85;
            if (sz > 0.0005 && !(flat && u > 0.78 + 0.14 * j2)) {
              pen.mark({
                x: fx0,
                y,
                z,
                size: sz,
                sprite: 'puff',
                color: m % 2 === 0 ? 'accent' : 'primary',
                alpha,
                rot: j1 * TAU,
                glow: soft ? 0.28 : 0.05,
              });
            }
          }
        }
      }
    },
  });

  fx.sound('sweep', { volume: 0.3, pitch: 0.82 });
  fx.sound('step', { at: gather * 0.88, volume: 0.38, pitch: 0.72 });
  fx.sound('step', { at: gather * 0.88 + 0.95, volume: 0.3, pitch: 0.6 });
}

export default defineEffect({
  id: 'summon.dust-walkers',
  title: 'Dust gathers into walking silhouettes',
  category: 'summon',
  use: 'Play at the centre of a scene when drifting dust gathers into a small procession of walking silhouettes that stride across the floor.',
  find: {
    en: [
      'dust gathers into walking silhouettes',
      'dust forms walking people',
      'sand motes condense into walking figures',
      'walking dust silhouettes procession',
      'drifting dust turns into walkers',
    ],
    zh: ['尘土聚成行走的人影', '飞尘凝聚成行走剪影', '沙尘汇聚成行人轮廓', '尘埃化作行走身影'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  peakAgeSec: 1.9,
  extent: 1.9,
  extentMax: 2.9,
  center: [0.45, 0.58],
  elemental: true,
  kind: 'motes',
  objects: [],
  params: {
    count: { default: 440, min: 200, max: 720, about: 'How many gathering dust motes swirl into the silhouettes.' },
    height: { default: 0.88, min: 0.72, max: 1.06, about: 'Overall height of the walking silhouettes.' },
    grain: { default: 0.046, min: 0.03, max: 0.076, about: 'Radius of the larger dust motes.' },
    gather: { default: 1.25, min: 0.85, max: 1.75, about: 'Seconds until the last silhouette is fully formed.' },
    stride: { default: 1, min: 0.55, max: 1.35, about: 'How wide each walker swings its legs and arms.' },
    travel: { default: 0.9, min: 0.65, max: 1.3, about: 'Distance each silhouette walks across the floor after forming.' },
    spread: { default: 1, min: 0.55, max: 1.25, about: 'Width of the drifting dust cloud before it gathers.' },
    swirl: { default: 1, min: 0, max: 1.8, about: 'How far the incoming dust spirals around the walkers, 0 for a straight pull.' },
  },
  variants: {
    swift: {
      about: 'A brisk, big-striding crossing that gathers fast out of cool blue dust.',
      colors: ['#9fdcff', '#3c6fd6', '#ffffff'],
      params: { gather: 0.95, stride: 1.25, travel: 1.15, spread: 0.85, swirl: 0.65 },
      speed: 1.08,
    },
    solemn: {
      about: 'Tall, slow walkers condense out of warm amber dust that drifts long around them.',
      colors: ['#ffc66e', '#b9632a', '#fff1cf'],
      params: { gather: 1.6, stride: 0.72, travel: 0.72, height: 1.02, swirl: 1.35 },
      speed: 0.92,
    },
    fineAsh: {
      about: 'Many tiny pale ash motes settle into smaller walkers from a wide slow cloud.',
      colors: ['#d9e4ff', '#7c86b8', '#ffffff'],
      params: { count: 640, grain: 0.036, spread: 1.2, swirl: 0.55, height: 0.82 },
    },
    dustStorm: {
      about: 'A heavy ochre storm slams thick dust into broad walkers with a fierce swirl.',
      colors: ['#ffb04a', '#a5521f', '#ffe7ad'],
      params: { count: 690, grain: 0.074, spread: 1.22, swirl: 1.65, stride: 0.85, travel: 0.75 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
