import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dewRail } from '../../shapes/handrail-dew.ts';

type Param = 'span' | 'height' | 'gauge' | 'beads' | 'beadSize' | 'dry' | 'glints' | 'mist' | 'rise';

type Bead = {
  x: number; dy: number; phase: number; size: number; aspect: number; tilt: number; tw: number;
};

type Twinkle = {
  x: number; dy: number; phase: number; life: number; size: number; rot: number; role: 'accent' | 'core' | 'primary';
};

type Solid = { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };

const TAU = Math.PI * 2;
const DURATION = 3;
const RELEASE = 0.7;
/** Share of the loop one bead lasts; the rest of the period it waits for its next birth. */
const BEAD_LIFE = 0.5;
/** How the handrail shrinks shut over the release; the beads and glints follow the same curve toward the bar. */
const railClose = keys([0, 1], [0.26, 0.92], [0.66, 0]);

/**
 * The handrail solid, in upright effect units relative to the rail centre at height zero: a polished round bar along
 * X at the anchor, two collared posts running down to the floor at -height, with smooth normals for the lit view.
 */
function handrailSolid(span: number, height: number, gauge: number, postX: number): Solid {
  const P: number[] = [];
  const T: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    P.push(x, y, z);
    return P.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number): void => { T.push(a, b, c); };

  // Horizontal round bar along X, gently rounded at the ends so its 2D hull stays inside the bar's capsule.
  const seg = 14;
  const levels = [
    { x: -(span - 0.52 * gauge), r: 0.72 * gauge },
    { x: -(span - gauge), r: gauge },
    { x: span - gauge, r: gauge },
    { x: span - 0.52 * gauge, r: 0.72 * gauge },
  ];
  const rail = levels.map(lv => {
    const ids: number[] = [];
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU;
      ids.push(add(lv.x, Math.cos(a) * lv.r, Math.sin(a) * lv.r));
    }
    return ids;
  });
  const tipL = add(-span, 0, 0);
  const tipR = add(span, 0, 0);
  for (let i = 0; i < rail.length - 1; i++) {
    const A = rail[i]!;
    const B = rail[i + 1]!;
    for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg;
      tri(A[j]!, A[k]!, B[j]!);
      tri(A[k]!, B[k]!, B[j]!);
    }
  }
  for (let j = 0; j < seg; j++) {
    const k = (j + 1) % seg;
    tri(tipL, rail[0]![k]!, rail[0]![j]!);
    tri(tipR, rail[rail.length - 1]![j]!, rail[rail.length - 1]![k]!);
  }

  // Vertical posts at +-postX with a collar just below the bar, each running down to the floor.
  const pSeg = 10;
  const rp = gauge * 0.66;
  const top = -gauge * 0.12;
  const collar = -gauge * 0.98;
  const shaft: { y: number; r: number }[] = [
    { y: -height, r: rp },
    { y: collar - gauge * 0.28, r: rp },
    { y: collar, r: rp * 1.48 },
    { y: top, r: rp * 1.48 },
  ];
  const post = (px: number): void => {
    const rings = shaft.map(lv => {
      const ids: number[] = [];
      for (let j = 0; j < pSeg; j++) {
        const a = (j / pSeg) * TAU;
        ids.push(add(px + Math.cos(a) * lv.r, lv.y, Math.sin(a) * lv.r));
      }
      return ids;
    });
    for (let i = 0; i < rings.length - 1; i++) {
      const A = rings[i]!;
      const B = rings[i + 1]!;
      for (let j = 0; j < pSeg; j++) {
        const k = (j + 1) % pSeg;
        tri(A[j]!, B[j]!, B[k]!);
        tri(A[j]!, B[k]!, A[k]!);
      }
    }
    const bottom = rings[0]!;
    const c0 = add(px, -height, 0);
    for (let j = 0; j < pSeg; j++) tri(c0, bottom[j]!, bottom[(j + 1) % pSeg]!);
    const topRing = rings[rings.length - 1]!;
    const c1 = add(px, top, 0);
    for (let j = 0; j < pSeg; j++) tri(c1, topRing[(j + 1) % pSeg]!, topRing[j]!);
  };
  post(-postX);
  post(postX);

  // Smooth normals from the faces, so the lit view shades the tubes as polished metal.
  const N: number[] = new Array<number>(P.length).fill(0);
  const addN = (i: number, nx: number, ny: number, nz: number): void => {
    N[i] = (N[i] ?? 0) + nx;
    N[i + 1] = (N[i + 1] ?? 0) + ny;
    N[i + 2] = (N[i + 2] ?? 0) + nz;
  };
  for (let i = 0; i < T.length; i += 3) {
    const a = T[i]! * 3;
    const b = T[i + 1]! * 3;
    const c = T[i + 2]! * 3;
    const ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!;
    const vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    addN(a, nx, ny, nz);
    addN(b, nx, ny, nz);
    addN(c, nx, ny, nz);
  }
  const normals: number[] = [];
  for (let i = 0; i < P.length; i += 3) {
    const l = Math.hypot(N[i] ?? 0, N[i + 1] ?? 0, N[i + 2] ?? 0) || 1;
    normals.push((N[i] ?? 0) / l, (N[i + 1] ?? 0) / l, (N[i + 2] ?? 0) / l);
  }
  return { kind: 'custom', positions: P, indices: T, normals };
}

/** A flared mounting foot standing on the floor under a post. */
function footSolid(gauge: number) {
  const r1 = gauge * 1.62;
  const h = gauge * 0.55;
  const profile: [number, number][] = [[r1, 0], [r1, h * 0.45], [gauge * 0.92, h]];
  return { kind: 'lathe' as const, segments: 10, profile };
}

/** Depth of the bar's front face toward the 0 degree viewer at a height offset given in gauge radii. */
function frontZ(gauge: number, dy: number): number {
  return gauge * Math.sqrt(Math.max(0.12, 1 - Math.min(0.96, dy * dy) * 0.72));
}

function dew(fx: Fx<Param>) {
  const { span, height, gauge, beads, beadSize, dry, glints, mist, rise } = fx.p as Record<Param, number>;
  const k = 0.85 + 0.15 * Math.sqrt(fx.intensity);
  const D = DURATION;
  const straight = Math.max(0.06, span - gauge);
  const beadSpan = Math.max(0.16, straight * 0.95);
  const postX = straight * 0.72;
  const life = D * BEAD_LIFE;
  const closeRail = { size: railClose };

  // The handrail in space: one solid bar and posts anchored at the bar centre, facing the 0 degree viewer as real
  // geometry, with its flared feet standing on the floor.
  fx.mesh({
    name: 'handrail', space: 'view', geometry: handrailSolid(span, height, gauge, postX), size: 1, pos: [0, height, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.52, emissive: 0.12,
    variation: 0, fallback: 'none', close: closeRail,
  });
  fx.mesh({
    name: 'handrail', geometry: footSolid(gauge), size: 1, count: 2, radius: postX, rot: 0, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.42, emissive: 0.08,
    variation: 0, fallback: 'none', close: closeRail,
  });

  // The bar's drawn face: polished metal with its wet sheen, covering the solid exactly in the 2D view and sitting
  // on the front of the bar in the lit 3D view. The quad leaves a margin so nothing touches its border.
  const halfW = span + gauge * 1.75;
  const halfH = height + gauge * 1.75;
  const zCard = gauge + 0.01;
  fx.shape(dewRail, {
    name: 'handrail', facing: 'upright', pos: [0, height, zCard], size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12, close: closeRail,
    p: { span, height, gauge, postX, halfW, halfH, scale: halfH * 0.62, flat: fx.look.solid > 0 ? 1 : 0 },
  });

  // A wet sheen along the crown of the bar that pulses as the beads dry off.
  fx.ribbon({
    name: 'gleam', dur: D, segments: 18,
    path: (s, u) => {
      const x = (-1 + 2 * s) * beadSpan;
      return [x, height + gauge * (0.46 + 0.1 * Math.sin(TAU * (s * 2.2 - u))), gauge * 1.02];
    },
    width: u => gauge * 0.86 * (0.55 + 0.45 * (0.5 - 0.5 * Math.cos(TAU * 2 * u))),
    taper: s => Math.pow(Math.sin(Math.PI * s), 0.55),
    color: ['core', 'accent', 'core'], glow: 0.75,
    close: { size: keys([0, 1], [0.24, 0.9], [0.64, 0]), alpha: keys([0, 1], [0.3, 0.85], [0.62, 0]) },
  });

  // Dew beads: each is born, swells, glistens and dries away on its own clock in the loop.
  const beadList: Bead[] = [];
  const total = Math.max(2, Math.round(2 * beads * fx.intensity));
  for (let i = 0; i < total; i++) {
    beadList.push({
      x: fx.rand.range(-beadSpan, beadSpan),
      dy: fx.rand.range(-0.66, 0.62),
      phase: fx.rand.range(0, D),
      size: beadSize * k * fx.rand.range(0.72, 1.22),
      aspect: fx.rand.range(1.05, 1.38),
      tilt: fx.rand.range(-0.24, 0.24),
      tw: fx.rand.range(0, TAU),
    });
  }

  // Glistening glints: short white-hot twinkles that catch the light on the wet metal.
  const twinkleList: Twinkle[] = [];
  const glintSize = beadSize * 1.55 * k;
  const twinkleCount = Math.max(2, Math.round(glints * D * fx.intensity));
  for (let i = 0; i < twinkleCount; i++) {
    const r = fx.rand.next();
    twinkleList.push({
      x: fx.rand.range(-beadSpan, beadSpan),
      dy: fx.rand.range(-0.64, 0.58),
      phase: fx.rand.range(0, D),
      life: fx.rand.range(0.3, 0.5),
      size: glintSize * fx.rand.range(0.62, 1.12),
      rot: fx.rand.range(-0.5, 0.5),
      role: r < 0.44 ? 'accent' : r < 0.8 ? 'core' : 'primary',
    });
  }

  const surfaceZ = (dy: number, size: number): number => frontZ(gauge, dy) + size * 0.14;

  // The beads and their glints hang from the bar in upright world space: sim marks stay pinned in wind or lift.
  fx.sim<Bead[]>({
    name: 'droplets', facing: 'upright',
    init() { return beadList; },
    step() {},
    draw(list, pen, t, io) {
      const shown = Math.min(list.length, Math.round(list.length * io.density));
      if (shown <= 0) return;
      const cycle = ((t % D) + D) % D;
      const k = io.stopped ? railClose(clamp01(io.sinceStop / RELEASE)) : 1;
      if (k < 0.03) return;
      for (let i = 0; i < shown; i++) {
        const b = list[i]!;
        let age = cycle - b.phase;
        if (age < 0) age += D;
        if (age < life) {
          const u = age / life;
          const swell = ease.outCubic(clamp01(u / 0.16));
          const evap = clamp01((u - (1 - dry)) / dry);
          const scale = swell * (1 - evap ** 1.35) * (1 + 0.045 * Math.sin(TAU * (b.tw + u * 1.4))) * k;
          if (scale >= 0.025) {
            const s = b.size * scale;
            const hl = s * b.aspect;
            const anchorY = height + gauge * b.dy;
            const x = (b.x + 0.009 * Math.sin(TAU * (b.tw + u * 1.1)) * (1 - evap)) * k;
            const y = height + (anchorY - 0.94 * hl - height) * k;
            const z = zCard + surfaceZ(b.dy, s) * 0.4;
            const rot = -Math.PI / 2 + b.tilt + 0.1 * Math.sin(TAU * (b.tw + u * 1.8)) * (1 - evap);
            const fade = swell * (1 - evap) * k;
            // The dew bead itself: a hanging teardrop.
            pen.mark({ x, y, z, size: s, aspect: b.aspect, rot, sprite: 'drop', color: 'primary', glow: 0.55 });
            // The wet highlight that catches the light as the drop dries.
            const bulbY = y - 0.4 * hl;
            const spark = 0.45 + 0.55 * Math.max(0, Math.sin(b.tw + u * 8.5));
            pen.mark({
              x: x - 0.16 * s, y: bulbY + 0.2 * s, z: z + 0.004, size: s * 0.68, sprite: 'glow', color: 'core',
              alpha: clamp01(spark) * fade, glow: 0.95,
            });
            // A deeper refracted core low in the drop.
            pen.mark({
              x: x + 0.18 * s, y: bulbY - 0.2 * s, z: z + 0.003, size: s * 0.5, sprite: 'glow', color: 'secondary',
              alpha: 0.5 * fade, glow: 0.25,
            });
          }
        }
      }
    },
  });

  fx.sim<Twinkle[]>({
    name: 'glints', facing: 'upright',
    init() { return twinkleList; },
    step() {},
    draw(list, pen, t, io) {
      const shown = Math.min(list.length, Math.round(list.length * io.density));
      if (shown <= 0) return;
      const cycle = ((t % D) + D) % D;
      const k = io.stopped ? railClose(clamp01(io.sinceStop / RELEASE)) : 1;
      if (k < 0.03) return;
      for (let i = 0; i < shown; i++) {
        const g = list[i]!;
        let age = cycle - g.phase;
        if (age < 0) age += D;
        if (age < g.life) {
          const w = age / g.life;
          const flare = Math.sin(Math.PI * w);
          if (flare >= 0.04) {
            const size = g.size * (0.28 + 0.72 * flare) * k;
            const alpha = Math.pow(flare, 1.2);
            pen.mark({
              x: g.x * k, y: height + gauge * g.dy * k, z: zCard + surfaceZ(g.dy, size) * 0.4 + 0.03,
              size, sprite: 'flare', color: g.role, alpha, rot: g.rot + w * 0.7, glow: 0.9,
            });
          }
        }
      }
    },
  });

  // Vapour: soft wisps lift off the drying bar on real buoyancy, so wind and an element's lift carry them.
  const wisp = beadSize * 1.55;
  fx.sprites({
    name: 'mist', sprite: 'puff',
    rate: mist * fx.intensity,
    life: [0.75, 1.5],
    from: { shape: 'box', w: 2 * beadSpan, h: gauge * 1.1, at: [0, height] },
    dir: Math.PI / 2, spread: 0.55,
    speed: [0.03, 0.16],
    gravity: -rise,
    drag: 1.1,
    size: [wisp * 0.58, wisp * 1.05],
    alpha: 0.95,
    sizeOver: keys([0, 0], [0.2, 1], [0.62, 0.88], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
    depthOffset: p => zCard + gauge * (0.12 + p.r[2] * 0.95) + (p.r[3] - 0.5) * 0.22 * p.u,
    close: { size: keys([0, 1], [0.42, 0.86], [0.72, 0]), alpha: keys([0, 1], [0.35, 0.7], [0.7, 0]) },
  });

  fx.sound('shimmer', { loop: true, volume: 0.22 });
  fx.sound('sparkle', { at: 0.35, volume: 0.13, pitch: 1.32 });
}

export default defineEffect({
  id: 'water.handrail-dew-evaporating',
  title: 'Evaporating dew on a handrail',
  category: 'water',
  use: 'Place at the midpoint of a porch or balcony rail when morning sun warms the metal and dewy beads glisten, shrink and lift off as mist.',
  find: {
    en: ['glistening handrail droplets evaporating', 'dew drying on a metal rail', 'water beads shrinking on a banister', 'condensation steaming off a handrail', 'sunlit rail with evaporating dew'],
    zh: ['扶手上闪烁的水珠蒸发', '栏杆上的露珠蒸发', '金属扶手的露珠闪烁', '扶手上的水珠慢慢干去'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: 0,
  extent: 1.66,
  extentMax: 2.05,
  center: [0, 0.8],
  kind: 'drops',
  objects: ['handrail'],
  params: {
    span: { default: 1.45, min: 1.05, max: 1.8, about: 'Half-length of the handrail and its posts.' },
    height: { default: 1.05, min: 0.8, max: 1.28, about: 'Height of the rail above the floor.' },
    gauge: { default: 0.085, min: 0.06, max: 0.112, about: 'Thickness of the round bar, posts and feet.' },
    beads: { default: 11, min: 4, max: 18, about: 'Dew beads clinging to the rail at once.' },
    beadSize: { default: 0.082, min: 0.05, max: 0.105, about: 'Size of one hanging dew bead.' },
    dry: { default: 0.45, min: 0.25, max: 0.72, about: 'Share of a bead life it spends shrinking away.' },
    glints: { default: 12, min: 4, max: 18, about: 'Twinkles catching the light along the rail each second.' },
    mist: { default: 6, min: 2, max: 12, about: 'Vapour wisps leaving the rail each second.' },
    rise: { default: 0.55, min: 0.32, max: 0.85, about: 'Buoyancy lifting the vapour off the rail.' },
  },
  variants: {
    sunlit: {
      about: 'Warm afternoon light dries a hot brass rail fast, with dense bright beads and thin mist.',
      colors: ['#ffc85a', '#b4561f', '#fff3b8'],
      speed: 1.15,
      params: { beads: 16, beadSize: 0.068, dry: 0.68, glints: 16, mist: 3, rise: 0.42 },
    },
    frost: {
      about: 'Fine cold beadlets cling thickly to a chilly rail and climb away as slow thin haze.',
      colors: ['#bfe9ff', '#4a79c9', '#f0fbff'],
      speed: 0.85,
      params: { beads: 17, beadSize: 0.052, dry: 0.32, glints: 14, mist: 8, rise: 0.38, gauge: 0.074 },
    },
    heavyDew: {
      about: 'Fat beads hang heavy under a soaked bar and shed thick lazy plumes of vapour.',
      colors: ['#a9e6ff', '#5f52c9', '#ffe6a8'],
      speed: 0.95,
      params: { beads: 6, beadSize: 0.098, dry: 0.56, glints: 6, mist: 11, rise: 0.72, gauge: 0.104 },
    },
  },
  build: dew,
});
