import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { rootArch, rootFloor } from '../../shapes/branches-shut-entrance.ts';

type Params =
  | 'archWidth'
  | 'archHeight'
  | 'limbs'
  | 'reach'
  | 'twigs'
  | 'growth'
  | 'thickness'
  | 'twist'
  | 'chips'
  | 'spores';

const D = 3.0;
const END0 = 2.45;
const END1 = 2.84;
const OPEN = 0.68;
const TAU2 = TAU;

const endShrink = (t: number): number => {
  const e = clamp01((t - END0) / (END1 - END0));
  return Math.pow(1 - e, 0.85);
};
const endAlpha = (t: number): number => 1 - clamp01((t - (END1 - 0.16)) / 0.16);

const growEase = (t: number, at: number, span: number): number => ease.outCubic(clamp01((t - at) / Math.max(span, 1e-3)));

const taperMain = (s: number): number => Math.pow(1 - s, 0.55) * (0.74 + 0.38 * Math.exp(-s * 4.0));
const taperTwig = (s: number): number => Math.pow(1 - s, 0.5) * (0.7 + 0.42 * Math.exp(-s * 4.5));

interface Limb {
  side: number;
  at: number;
  span: number;
  curve: (p: number) => Vec2;
}
interface Twig {
  at: number;
  span: number;
  curve: (p: number) => Vec2;
}

/**
 * A root archway frames an open entrance; woody branches push out from both inner walls, fork and curl
 * their tips around each other until the gap is sealed, while root ridges creep over the ground and chips fly.
 */
function make(fx: Fx<Params>) {
  const { archWidth: aw, archHeight: ah, reach, growth, thickness: thick, twist } = fx.p;
  const limbs = Math.round(fx.p.limbs);
  const twigs = Math.round(fx.p.twigs);
  const chipCount = Math.max(0, Math.round(fx.p.chips * fx.intensity));
  const sporeCount = Math.max(0, Math.round(fx.p.spores * fx.intensity));
  const openHalf = OPEN * aw;
  const sealBy = 0.16 + growth;
  const knot = fx.rand.next();
  const rand = () => fx.rand.next();

  // The arch shape's quad.
  const hw = 1.32 * aw;
  const yLo = -0.12 * aw;
  const yHi = ah + 1.1 * aw;
  const cy = (yLo + yHi) / 2;
  const hh = (yHi - yLo) / 2;

  // ---- 1. Ground roots: a humus shadow and ground roots creeping out from the feet, plus 3D root ridges.
  fx.shape(rootFloor, {
    name: 'roots',
    space: 'ground',
    pos: [0, 0.02],
    size: [aw * 1.35, aw * 0.5],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: { grow: (u) => growEase(u * D, 0.08, growth), knot },
    alpha: keys([0, 1], [0.86, 1], [0.95, 0], [1, 0]),
  });
  fx.mesh({
    name: 'roots',
    geometry: 'cracks',
    count: 2,
    radius: aw * 0.86,
    size: (u) => aw * 0.52 * growEase(u * D, 0.12, growth) * keys([0, 1], [0.86, 1], [0.95, 0], [1, 0])(u),
    variation: 0.07,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.5,
    emissive: 0.2,
    fallback: 'none',
  });

  // ---- 2. Root spurs standing behind the arch flanks, real 3D cones.
  fx.mesh({
    name: 'arch',
    geometry: 'spikes',
    count: 2,
    radius: aw * 1.08,
    size: (u) => ah * 0.5 * keys([0, 0.4], [0.08, 1], [0.86, 1], [0.95, 0], [1, 0])(u),
    variation: 0.05,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.55,
    emissive: 0.15,
    fallback: 'none',
  });

  // ---- 3. The rooted arch itself, with a clear doorway.
  fx.shape(rootArch, {
    name: 'arch',
    pos: [0, cy],
    size: [hw, hh],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.35,
    p: { rise: ah / aw, open: OPEN, knot },
    alpha: keys([0, 1], [0.86, 1], [0.95, 0], [1, 0]),
  });

  // ---- 4. Most of the geometry: main limbs that cross the opening and curl their tips around each other.
  const innerPoint = (side: number, t: number): Vec2 => {
    if (t < 0.58) {
      const y0 = 0.24;
      return [side * openHalf, y0 + (ah - y0) * (t / 0.58)];
    }
    const a = ((t - 0.58) / 0.42) * 1.12;
    return [side * Math.cos(a) * openHalf, ah + Math.sin(a) * openHalf];
  };

  const allLimbs: Limb[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < limbs; i++) {
      const r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand(), r5 = rand(), r6 = rand(), r7 = rand(), r8 = rand();
      const t = clamp01(((i + 0.5 + (r1 - 0.5) * 0.55) / limbs) * 0.9 + 0.05);
      const bx = side * openHalf;
      const by = (innerPoint(side, t) as Vec2)[1];
      const tipX = -side * openHalf * reach * (0.35 + 0.55 * r2);
      const tipY = Math.min(Math.max(ah * (0.25 + 0.62 * r3), 0.3), ah + openHalf * 0.8);
      const dx = tipX - bx;
      const dy = tipY - by;
      const plen = Math.hypot(dx, dy) || 1;
      const nx = -dy / plen;
      const ny = dx / plen;
      const bow = twist * openHalf * 0.32 * (r4 - 0.5);
      const c1x = bx + dx * 0.3 + nx * bow;
      const c1y = by + dy * 0.12 + ny * bow;
      const c2x = bx + dx * 0.7 - nx * bow * 0.8;
      const c2y = by + dy * 0.86 - ny * bow * 0.8;
      const bez = (p: number): Vec2 => {
        const m = 1 - p;
        const a = m * m * m, b = 3 * m * m * p, c = 3 * m * p * p, d = p * p * p;
        return [a * bx + b * c1x + c * c2x + d * tipX, a * by + b * c1y + c * c2y + d * tipY];
      };
      const phase = rand() * TAU2;
      const wav = twist * openHalf * 0.06 * (0.6 + 0.6 * r5);
      const raw = (p: number): Vec2 => {
        const q = bez(p);
        const w = wav * Math.sin(p * Math.PI * 1.7 + phase) * Math.sin(p * Math.PI);
        return [q[0] + nx * w, q[1] + ny * w];
      };
      const hookStart = 0.78;
      const curl = side * twist * (0.55 + 0.65 * r6) * 3.6;
      const curve = (p: number): Vec2 => {
        if (p <= hookStart) return raw(p);
        const pv = raw(hookStart);
        const e = raw(p);
        const h = (p - hookStart) / (1 - hookStart);
        const ang = curl * h * (0.35 + 0.65 * h);
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const vx = e[0] - pv[0], vy = e[1] - pv[1];
        return [pv[0] + vx * ca - vy * sa, pv[1] + vx * sa + vy * ca];
      };
      const q = clamp01((i + 0.5 * (side > 0 ? 0.45 : 0.9) + r7 * 0.5) / limbs);
      const at = 0.16 + growth * 0.2 * q;
      const span = Math.max(0.3, growth * (0.62 + 0.18 * r8));
      allLimbs.push({ side, at, span, curve });
    }
  }

  // Forked twigs sprouting off each limb as its growing tip passes, filling the gaps and bracing the lock.
  const allTwigs: Twig[] = [];
  if (twigs > 0) {
    for (const b of allLimbs) {
      for (let k = 0; k < twigs; k++) {
        const r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand(), r5 = rand();
        const sFork = 0.26 + 0.52 * clamp01((k + 0.5 + (r1 - 0.5) * 0.7) / twigs);
        const p0 = b.curve(sFork);
        const pa = b.curve(Math.min(1, sFork + 0.04));
        let tx = pa[0] - p0[0], ty = pa[1] - p0[1];
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl;
        ty /= tl;
        const sgn = (k + (b.side > 0 ? 1 : 0)) % 2 === 0 ? 1 : -1;
        let dx = -ty * sgn * 0.85 + tx * 0.5;
        let dy = tx * sgn * 0.85 + ty * 0.5;
        const towardX = -p0[0], towardY = ah * 0.52 - p0[1];
        const tlen = Math.hypot(towardX, towardY) || 1;
        dx += (towardX / tlen) * 0.75;
        dy += (towardY / tlen) * 0.75;
        const dl = Math.hypot(dx, dy) || 1;
        dx /= dl;
        dy /= dl;
        const len = (0.28 + 0.34 * r2) * openHalf * (0.78 + 0.3 * twist);
        const bow = (r3 - 0.5) * 0.6 * twist * len;
        const c1x = p0[0] + dx * len * 0.5 - dy * bow;
        const c1y = p0[1] + dy * len * 0.5 + dx * bow;
        const p2x = p0[0] + dx * len;
        const p2y = p0[1] + dy * len;
        const hook = sgn * (r4 - 0.5) * 1.8 * twist;
        const quadBez = (pp: number): Vec2 => {
          const m = 1 - pp;
          return [m * m * p0[0] + 2 * m * pp * c1x + pp * pp * p2x, m * m * p0[1] + 2 * m * pp * c1y + pp * pp * p2y];
        };
        const curve = (pp: number): Vec2 => {
          if (pp <= 0.7) return quadBez(pp);
          const pv = quadBez(0.7);
          const e = quadBez(pp);
          const h = (pp - 0.7) / 0.3;
          const ang = hook * h * h;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const vx = e[0] - pv[0], vy = e[1] - pv[1];
          return [pv[0] + vx * ca - vy * sa, pv[1] + vx * sa + vy * ca];
        };
        const xFork = 1 - Math.cbrt(clamp01(1 - sFork));
        const atT = Math.min(sealBy - 0.12, b.at + b.span * xFork + 0.03);
        const spanT = Math.max(0.18, Math.min(growth * (0.34 + 0.16 * r5), sealBy + 0.1 - atT));
        allTwigs.push({ at: atT, span: spanT, curve });
      }
    }
  }

  // ---- 5. Wooden limbs crossing the gap.
  for (const b of allLimbs) {
    const g = (t: number): number => growEase(t, b.at, b.span);
    fx.ribbon({
      name: 'branches',
      segments: 18,
      path: (s, u) => b.curve(s * g(u * D)),
      width: (u) => {
        const t = u * D;
        return thick * (0.55 + 0.45 * g(t)) * endShrink(t);
      },
      alpha: (u) => endAlpha(u * D),
      taper: taperMain,
      color: ['secondary', 'primary', 'primary', 'primary', 'accent'],
      glow: 0.42,
    });
  }

  // ---- 6. Thin forked twigs that fill the gap.
  for (const b of allTwigs) {
    const g = (t: number): number => growEase(t, b.at, b.span);
    fx.ribbon({
      name: 'twigs',
      segments: 9,
      path: (s, u) => b.curve(s * g(u * D)),
      width: (u) => {
        const t = u * D;
        return thick * 0.62 * (0.55 + 0.45 * g(t)) * endShrink(t);
      },
      alpha: (u) => endAlpha(u * D),
      taper: taperTwig,
      color: ['accent', 'primary', 'primary', 'core'],
      glow: 0.46,
    });
  }

  // ---- 7. 3D wood chips and bark splinters flying off the lock as it shuts.
  if (chipCount > 0) {
    const chipsAt = Math.min(1.3, Math.max(0.3, sealBy - 0.6));
    fx.field({
      name: 'chips',
      sprite: 'shard',
      at: chipsAt,
      emit: 0.75,
      count: chipCount,
      life: [0.4, 0.6],
      from3d: { shape: 'sphere', r: 0.34 * openHalf, at: [0, ah * 0.6, 0] },
      speed: [0.5, 1.8],
      gravity: 3.4,
      drag: 1.15,
      size: [0.032, 0.062],
      aspect: [1.5, 2.5],
      spin: [-7, 7],
      sizeOver: keys([0, 1], [0.55, 0.9], [1, 0]),
      alphaOver: fade(0.08, 0.35),
      color: ['accent', 'primary', 'secondary'],
      glow: 0.3,
    });
  }

  // ---- 8. Drifting forest spores and sap motes swirling through the closing branches in 3D.
  if (sporeCount > 0) {
    fx.field({
      name: 'spores',
      sprite: 'mote',
      at: 0.2,
      emit: Math.min(1.1, growth * 0.8),
      count: sporeCount,
      life: [0.6, 1.1],
      from3d: { shape: 'sphere', r: openHalf * 0.95, at: [0, ah * 0.5, 0] },
      speed: [0.08, 0.34],
      dir: Math.PI / 2,
      spread: 2.8,
      tilt: 0.55,
      gravity: -0.42,
      drag: 0.65,
      flow: { strength: 0.22, scale: 0.55, scroll: 0.5, z: 0.16 },
      size: [0.03, 0.062],
      sizeOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
      alphaOver: fade(0.12, 0.42),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  // ---- 9. The quiet seal: soft light, a settle shake and growing wood sounds.
  fx.light({
    name: 'branches',
    at: Math.max(0.2, sealBy - 0.4),
    dur: 0.8,
    pos: [0, ah * 0.62],
    color: 'accent',
    intensity: (u) => Math.sin(Math.PI * u),
    radius: aw * 1.35,
  });
  fx.sound('sweep', { at: 0.12, pitch: 0.78, volume: 0.32 });
  fx.sound('rise', { at: 0.16, pitch: 0.68, volume: 0.45 });
  fx.sound('heavy', { at: Math.max(0.3, sealBy - 0.14), pitch: 0.62, volume: 0.5 });
  fx.sound('chime', { at: sealBy, pitch: 1.12, volume: 0.28 });
  fx.feel({ at: sealBy, shake: 0.11, zoom: 0.015 });
}

export default defineEffect({
  id: 'nature.branches-shut-entrance',
  title: 'Branches grow shut across entrance',
  category: 'nature',
  use: 'Play it at the mouth of a doorway, gate or cave to grow a root arch and woody branches that creep across the opening and interlock to seal it.',
  find: {
    en: [
      'branches grow shut across entrance',
      'branches seal entrance',
      'woody branches block doorway',
      'root arch gate closes',
      'bramble doorway seal',
      'thicket shuts the entrance',
      'vines block the passage',
      'living gate closes',
    ],
    zh: ['树枝封住入口', '藤蔓封门', '树枝交叉堵住入口', '树根拱门关闭', '荆棘封住门口'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: D,
  center: [0, 1.2],
  extent: 2.0,
  extentMax: 2.4,
  kind: 'growth',
  objects: ['arch'],
  elemental: true,
  params: {
    archWidth: { default: 1.35, min: 1.08, max: 1.62, about: 'Half-width of the root arch and span of the entrance opening, in units.' },
    archHeight: { default: 1.55, min: 1.25, max: 1.85, about: 'Height of the arch shoulders where the pillars turn into the crown, in units.' },
    limbs: { default: 4, min: 3, max: 5, about: 'Number of main woody branches growing from each side of the arch.' },
    reach: { default: 1.0, min: 0.72, max: 1.25, about: 'How far across the opening each limb reaches, as a share of the opening half-width.' },
    twigs: { default: 3, min: 0, max: 3, about: 'Thin forked twigs sprouting off each main limb to fill the gaps; 0 for none.' },
    growth: { default: 1.5, min: 0.9, max: 2.0, about: 'Seconds the branches take to grow shut across the opening.' },
    thickness: { default: 0.36, min: 0.22, max: 0.48, about: 'Width of the main woody branches at their root, in units.' },
    twist: { default: 1, min: 0.1, max: 1.7, about: 'How wavy the branches grow and how tightly their tips curl around each other.' },
    chips: { default: 20, min: 0, max: 44, about: 'Wood chips and bark splinters thrown off as the branches lock; 0 for none.' },
    spores: { default: 24, min: 0, max: 56, about: 'Drifting forest spores and sap motes swirling around the branches; 0 for none.' },
  },
  variants: {
    bramble: {
      about: 'A thicker, thornier bramble: more crossing limbs and twigs that seal the doorway fast in warm brown wood.',
      colors: ['#b06a3c', '#3f2b1f', '#ff9d5c', '#fff0c4'],
      params: { limbs: 5, twigs: 3, growth: 1.1, thickness: 0.46, reach: 1.15, twist: 1.25 },
    },
    slowSeal: {
      about: 'A slow, heavy frost-old sealing: few broad limbs creep shut over a long moment under pale blue light and drifting spores.',
      colors: ['#a9b7c9', '#2d3442', '#e6f2ff', '#ffffff'],
      params: { limbs: 3, twigs: 2, growth: 2.0, thickness: 0.48, reach: 0.92, chips: 8, spores: 48 },
    },
    thicket: {
      about: 'A dense, quick green thicket of slim twigs that fills every gap in the doorway at a hurry.',
      colors: ['#68c46d', '#1f4a2e', '#d8ff7a', '#f4ffe6'],
      params: { limbs: 5, twigs: 3, growth: 0.9, thickness: 0.24, twist: 1.45, reach: 1.08, chips: 40 },
    },
  },
  build: make,
});
