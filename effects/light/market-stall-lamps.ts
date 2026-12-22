import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { stallFront, stallHalo, stallPools } from '../../shapes/market-stall-lamps.ts';

type Params = 'count' | 'spacing' | 'stallHeight' | 'stepTime' | 'glowSize' | 'flicker' | 'embers' | 'emberRise';

/** Whole play in seconds. Lamps ignite in the first ~2.4 s, hold lit, then the stalls dissolve. */
const DURATION = 3.4;
/** Seconds into the play when the first (left) stall's lamp catches. */
const START = 0.26;
/** Seconds after start when the stalls and their light fade away; the fade ends at FADE1. */
const FADE0 = 2.85;
const FADE = 0.5;
const FADE1 = FADE0 + FADE;
/** tan(15 deg): puts the hanging lamp at the depth that keeps it aligned with its halo in both the 3D and 2D views. */
const TAN15 = 0.2679491924311227;
/** Height of the hanging lamp as a share of the stall height. */
const LAMP_RATIO = 0.72;
/** Half-width of the 2D front-elevation quad. */
const FRONT_HALF_W = 1.0;

type V3 = readonly [number, number, number];
interface SolidData {
  kind: 'custom';
  positions: number[];
  indices: number[];
}

function tri(m: SolidData, a: V3, b: V3, c: V3, out: V3): void {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const i = m.positions.length / 3;
  if (nx * out[0] + ny * out[1] + nz * out[2] >= 0) m.positions.push(...a, ...b, ...c);
  else m.positions.push(...a, ...c, ...b);
  m.indices.push(i, i + 1, i + 2);
}

function quad(m: SolidData, a: V3, b: V3, c: V3, d: V3, out: V3): void {
  tri(m, a, b, c, out);
  tri(m, a, c, d, out);
}

function box(m: SolidData, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
  quad(m, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
  quad(m, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [-1, 0, 0]);
  quad(m, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [0, 1, 0]);
  quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  quad(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  quad(m, [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [0, 0, -1]);
}

/** A sloped awning slab: top runs from (yBack, zBack) to (yFront, zFront), thickness hanging below it. */
function awningSlab(m: SolidData, x0: number, x1: number, yBack: number, zBack: number, yFront: number, zFront: number, thick: number): void {
  const tBL: V3 = [x0, yBack, zBack], tBR: V3 = [x1, yBack, zBack];
  const tFL: V3 = [x0, yFront, zFront], tFR: V3 = [x1, yFront, zFront];
  const bBL: V3 = [x0, yBack, zBack - thick], bBR: V3 = [x1, yBack, zBack - thick];
  const bFL: V3 = [x0, yFront, zFront - thick], bFR: V3 = [x1, yFront, zFront - thick];
  quad(m, tFL, tFR, tBR, tBL, [0, 0, 1]);
  quad(m, bBL, bBR, bFR, bFL, [0, 0, -1]);
  quad(m, tBL, tBR, bBR, bBL, [0, 1, 0]);
  quad(m, tFR, tFL, bFL, bFR, [0, -1, 0]);
  quad(m, tBL, tFL, bFL, bBL, [-1, 0, 0]);
  quad(m, tFR, tBR, bBR, bFR, [1, 0, 0]);
}

/** A faceted lantern body turned around (cx, cy) from a bottom-to-top radius/height profile. */
function lanternBody(m: SolidData, cx: number, cy: number, profile: readonly (readonly [number, number])[], sides: number): void {
  for (let j = 0; j < profile.length - 1; j += 1) {
    const [r0, z0] = profile[j] as [number, number];
    const [r1, z1] = profile[j + 1] as [number, number];
    for (let s = 0; s < sides; s += 1) {
      const a0 = (s / sides) * Math.PI * 2;
      const a1 = ((s + 1) / sides) * Math.PI * 2;
      const am = (a0 + a1) / 2;
      const out: V3 = [Math.cos(am), Math.sin(am), 0];
      const p0: V3 = [cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0, z0];
      const p1: V3 = [cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0, z0];
      const p2: V3 = [cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1, z1];
      const p3: V3 = [cx + Math.cos(a0) * r1, cy + Math.sin(a0) * r1, z1];
      if (r0 > 0 && r1 > 0) quad(m, p0, p1, p2, p3, out);
      else if (r0 > 0) tri(m, p0, p1, [cx, cy, z1], out);
      else if (r1 > 0) tri(m, [cx, cy, z0], p2, p3, out);
    }
  }
  const [rb, zb] = profile[0] as [number, number];
  const [rt, zt] = profile[profile.length - 1] as [number, number];
  for (let s = 0; s < sides; s += 1) {
    const a0 = (s / sides) * Math.PI * 2;
    const a1 = ((s + 1) / sides) * Math.PI * 2;
    if (rb > 0) {
      tri(m, [cx, cy, zb], [cx + Math.cos(a0) * rb, cy + Math.sin(a0) * rb, zb],
        [cx + Math.cos(a1) * rb, cy + Math.sin(a1) * rb, zb], [0, 0, -1]);
    }
    if (rt > 0) {
      tri(m, [cx, cy, zt], [cx + Math.cos(a0) * rt, cy + Math.sin(a0) * rt, zt],
        [cx + Math.cos(a1) * rt, cy + Math.sin(a1) * rt, zt], [0, 0, 1]);
    }
  }
}

/**
 * The solid model of one stall in local ground axes (right, away, height), standing on the floor at the origin:
 * a counter with its top board, four posts, a sloped awning with a front valance, and a lantern hanging under it.
 * The lantern sits at away = tan(15 deg) * lapHeight so its halo lands on it in both the 3D floor and 2D views.
 */
function stallSolid(SH: number, lampH: number, aLamp: number): SolidData {
  const m: SolidData = { kind: 'custom', positions: [], indices: [] };
  const zRoof = (y: number): number => SH * (1 - 0.20 * (0.46 - y) / 1.10);
  // Counter body, overhanging top board and goods laid on it.
  box(m, -0.74, 0.74, -0.34, 0.34, 0.08, 0.70);
  box(m, -0.84, 0.84, -0.40, 0.40, 0.66, 0.78);
  box(m, -0.54, -0.26, -0.18, 0.12, 0.78, 0.99);
  box(m, 0.18, 0.50, -0.16, 0.14, 0.78, 1.02);
  // Front and back posts carrying the awning.
  for (const sx of [-1, 1]) {
    box(m, sx * 0.72 - 0.05, sx * 0.72 + 0.05, -0.32, -0.23, 0.72, zRoof(-0.275));
    box(m, sx * 0.72 - 0.05, sx * 0.72 + 0.05, 0.27, 0.36, 0.72, zRoof(0.315));
  }
  // Sloped awning slab and its hanging front valance.
  const yBack = 0.46, yFront = -0.64;
  const zBack = SH, zFront = 0.80 * SH;
  awningSlab(m, -0.98, 0.98, yBack, zBack, yFront, zFront, 0.07);
  box(m, -0.98, 0.98, yFront - 0.02, yFront + 0.02, zFront - 0.20, zFront);
  // Hanging lantern: faceted glass body, bottom knob and the wire up into the awning.
  lanternBody(m, 0, aLamp, [
    [0.06, lampH - 0.15], [0.135, lampH - 0.10], [0.16, lampH + 0.06], [0.115, lampH + 0.13], [0.05, lampH + 0.19],
  ], 6);
  box(m, -0.045, 0.045, aLamp - 0.045, aLamp + 0.045, lampH - 0.185, lampH - 0.15);
  box(m, -0.022, 0.022, aLamp - 0.022, aLamp + 0.022, lampH + 0.19, zRoof(aLamp) - 0.055);
  return m;
}

/** Shared build for the plain and reduced-motion (calm) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, spacing, stallHeight, stepTime, glowSize, flicker, embers, emberRise } = fx.p as Record<Params, number>;
  const n = Math.max(1, Math.round(count));
  const k = Math.sqrt(fx.intensity);
  const sp = spacing * k;
  const SH = stallHeight;
  const lampH = LAMP_RATIO * SH;
  const aLamp = TAN15 * lampH;
  const flick = flicker * (calm ? 0.35 : 1);
  const solid = stallSolid(SH, lampH, aLamp);

  // End fade of every standing part, in seconds of effect time.
  const fadeAt = (t: number): number => {
    const f = clamp01((FADE1 - t) / FADE);
    return f * f * (3 - 2 * f);
  };
  const erodeAt = (u: number): number => clamp01((u * DURATION - FADE0) / FADE);

  const frontCy = lampH * 0.5 + 0.26;
  const frontHalfH = lampH * 0.5 + 0.34;

  // Per-stall layers: the solid (or its 2D front elevation), its halo and light, its embers, and a chime.
  for (let i = 0; i < n; i += 1) {
    const f = n <= 1 ? 0.5 : i / (n - 1);
    const stallX = ((i - (n - 1) / 2) * spacing) * k;
    const ti = START + i * stepTime;
    const phase = fx.rand.range(0, 1);
    const pulseAt = (t: number): number => clamp01((t - ti) / 0.55);
    const litAt = (t: number): number => ease.outCubic(clamp01((t - ti) / 0.08));
    const flashAt = (t: number): number => Math.sin(Math.PI * pulseAt(t));
    const flickAt = (t: number): number =>
      1 - flick * (0.5 + 0.5 * Math.sin(t * 17 + phase * 6.2831853) * Math.sin(t * 7.31 + phase * 2.3));

    fx.mesh({
      name: 'stalls', geometry: solid, at: 0, dur: DURATION,
      size: (u) => k * (0.94 + 0.06 * ease.outCubic(clamp01((u * DURATION) / 0.18))),
      pos: [stallX, 0, 0], count: 1, variation: 0, rot: 0, tilt: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.65, emissive: 0.08,
      alpha: 1, erode: erodeAt,
      fallback: {
        shape: stallFront,
        spec: {
          name: 'stalls', at: 0, dur: DURATION,
          pos: [stallX, frontCy * k, 0],
          size: [FRONT_HALF_W * k, frontHalfH * k],
          color: 'primary', color2: 'secondary', color3: 'accent',
          alpha: (u) => fadeAt(u * DURATION),
          glow: 0.08,
          p: {
            halfW: FRONT_HALF_W, halfH: frontHalfH, cy: frontCy, stallH: SH, lampH,
            lit: (u) => litAt(u * DURATION),
            flash: (u) => flashAt(u * DURATION),
            open: (u) => fadeAt(u * DURATION),
          },
        },
      },
    });

    const span = DURATION - ti;
    const haloR = 0.95 * glowSize * k;
    fx.shape(stallHalo, {
      name: 'glows', at: ti, dur: span,
      pos: [stallX, lampH * k, -aLamp * k],
      size: haloR,
      color: 'primary', color2: 'accent', color3: 'core',
      glow: 0.9,
      alpha: (u) => {
        const t = ti + u * span;
        return litAt(t) * fadeAt(t);
      },
      p: {
        flash: (u) => flashAt(ti + u * span),
        pulse: (u) => pulseAt(ti + u * span),
        flicker: flick, phase,
      },
    });

    fx.light({
      name: 'glows', at: ti, dur: span,
      color: 'primary', pos: [stallX, lampH * k, -aLamp * k],
      radius: 2.1 * glowSize * k,
      intensity: (u) => {
        const t = ti + u * span;
        const lit = litAt(t) * fadeAt(t);
        return lit * flickAt(t) * (0.7 + 1.05 * flashAt(t));
      },
    });

    const cinderCount = Math.max(1, Math.round(embers * fx.intensity * (calm ? 0.6 : 1)));
    fx.field({
      name: 'embers', sprite: 'mote', at: ti, emit: 0.07,
      count: cinderCount, life: [0.42, 0.75],
      from3d: { shape: 'sphere', at: [stallX, lampH * k, -aLamp * k], r: 0.10 * k },
      speed: [0.35 * k, 1.35 * k], drag: 0.6, gravity: -(1.5 * emberRise),
      size: [0.05 * k, 0.105 * k],
      sizeOver: keys([0, 0.55], [0.3, 1], [1, 0.12]),
      alphaOver: (u) => Math.min(clamp01(u / 0.1), clamp01((1 - u) / 0.42)),
      color: ['core', 'accent', 'primary', 'secondary'], material: 'embers',
      glow: 0.9,
    });

    fx.sound('chime', { at: ti, volume: 0.28 + 0.12 * (1 - f), pitch: 1.16 - 0.28 * f });
  }

  // Pools of warm light thrown on the paving under the row, igniting stall by stall.
  const rowHalf = ((n - 1) / 2) * spacing + 0.95 * glowSize;
  const poolHalfD = 0.50 * glowSize + 0.07;
  fx.shape(stallPools, {
    name: 'pools', at: 0, dur: DURATION, space: 'ground',
    pos: [0, 0], size: [rowHalf * k, poolHalfD * k],
    color: 'secondary', color2: 'primary', color3: 'core',
    glow: 0.65,
    alpha: (u) => fadeAt(u * DURATION),
    p: {
      count: n, spacing: sp, glow: glowSize * k, start: START, step: stepTime, attack: 0.42,
      halfW: rowHalf * k, halfD: poolHalfD * k, poolY: -0.05 * k,
      flicker: flick, phase: fx.rand.range(0, 1),
      fade: (u) => fadeAt(u * DURATION),
    },
  });

  fx.sound('shimmer', { at: FADE0, volume: 0.2, pitch: 0.86 });
}

export default defineEffect({
  id: 'light.market-stall-lamps',
  title: 'Market stall lamps',
  category: 'light',
  use: 'Play on a row of night-market stalls as they stand on the paving and light their hanging lamps one by one.',
  find: {
    en: [
      'market stalls lighting lamps',
      'night market stall lamps igniting in a row',
      'bazaar lamps turn on one by one',
      'row of stall lanterns lighting up',
      'stalls stay put and glow',
    ],
    zh: ['夜市摊位亮灯', '一排摊位灯依次点亮', '集市摊灯逐个亮起', '摊位挂灯点亮'],
  },
  events: ['scene.change'],
  timing: 'once',
  duration: DURATION,
  extent: 3.55,
  extentMax: 5.9,
  center: [0, 0.88],
  kind: 'lamprow',
  objects: ['stalls'],
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of market stalls standing in the row.' },
    spacing: { default: 2.4, min: 1.8, max: 2.9, about: 'Gap between neighbouring stall centres along the row.' },
    stallHeight: { default: 1.95, min: 1.55, max: 2.35, about: 'Height of the stall posts and awning.' },
    stepTime: { default: 0.42, min: 0.2, max: 0.72, about: 'Seconds between one lamp igniting and the next.' },
    glowSize: { default: 0.95, min: 0.55, max: 1.3, about: 'Reach of each lamp halo and its pool of light on the ground.' },
    flicker: { default: 0.3, min: 0, max: 1, about: 'How much the lit lamps flicker like open flames; 0 is steady light.' },
    embers: { default: 16, min: 4, max: 28, about: 'Sparks rising from each lamp when it catches.' },
    emberRise: { default: 1, min: 0.4, max: 1.7, about: 'How quickly the sparks drift upward after the ignition.' },
  },
  variants: {
    singleStall: {
      about: 'One lone stall lights its lamp and holds a broad soft glow.',
      params: { count: 1, glowSize: 1.1, flicker: 0.15, embers: 10 },
    },
    swift: {
      about: 'A fast bright cascade runs down the row with big halos and many sparks.',
      params: { stepTime: 0.2, glowSize: 1.25, flicker: 0.1, embers: 24, emberRise: 1.4 },
    },
    emberNight: {
      about: 'Deep orange lamps flicker hard and throw tall rising sparks into the night.',
      colors: ['#ff7d1f', '#5c1e0c', '#ffc14d', '#fff1cf'],
      params: { embers: 28, emberRise: 1.7, flicker: 0.9, glowSize: 0.85 },
    },
    highRow: {
      about: 'Four closely packed stalls light up in a slow gentle wave.',
      params: { count: 4, spacing: 1.8, stepTime: 0.68, glowSize: 0.8, flicker: 0.2, emberRise: 0.6 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
