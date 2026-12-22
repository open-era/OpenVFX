import { at, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pastePad, pasteSpeck, silverGlint, tweezerBlade } from '../../shapes/tech-tweezers-paste-lift.ts';

type Params =
  | 'specks'
  | 'pasteSize'
  | 'tweezerLength'
  | 'gap'
  | 'lift'
  | 'carry'
  | 'crumbs'
  | 'glint';

const DURATION = 1.5;
/** Layer-time fraction where the jaws shut on the speck. */
const PINCH_U = 0.3;
/** Layer-time fraction where the jaws start to close. */
const CLOSE_U = 0.16;
/** Layer-time fraction where the lift and carry settle. */
const LIFT_END_U = 0.82;
/** In-plane angle of the tweezers' long axis; local +y points up-right from the tips at this angle. */
const ANGLE = -0.62;
/** Roll of the blades about their long axis, giving the tool real depth in the floor view. */
const ROLL = 0.36;
/** Tips' start offset from the pinch point: up-right and in front of the pad. */
const APPROACH = [0.24, 0.62, 0.3] as const;
/** Lathe profile of a solder-paste blob: squat dome, radius 1, height 0.78. */
const SPECK_PROFILE = [
  [0, 0], [0.62, 0.02], [0.94, 0.2], [1, 0.38], [0.84, 0.58], [0.48, 0.72], [0, 0.78],
] as const;
/** Outline of one stainless tweezer blade in its own frame: pointed tip at y -1, flat back at y +1. */
const TINE_OUTLINE = [
  [0, -1], [-0.035, -0.96], [-0.05, -0.62], [-0.062, -0.1], [-0.074, 0.5], [-0.084, 0.9], [-0.07, 1],
  [0.07, 1], [0.084, 0.9], [0.074, 0.5], [0.062, -0.1], [0.05, -0.62], [0.035, -0.96],
] as const;

type Solid = { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };

/** Closed flat blade cut from a simple outline standing in the picture plane (x right, y up), thickness along z. */
function bladeSolid(raw: readonly (readonly [number, number])[], depth: number): Solid {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const area = raw.reduce((sum, p, i) => {
    const q = raw[(i + 1) % raw.length]!;
    return sum + p[0] * q[1] - q[0] * p[1];
  }, 0);
  const p = area < 0 ? raw.slice().reverse() : raw.slice();
  const n = p.length;
  const h = depth / 2;
  const vert = (q: readonly [number, number, number], nx: number, ny: number, nz: number): number => {
    positions.push(q[0], q[1], q[2]);
    normals.push(nx, ny, nz);
    return positions.length / 3 - 1;
  };
  const tri = (
    a: readonly [number, number, number], b: readonly [number, number, number], c: readonly [number, number, number],
    nx: number, ny: number, nz: number,
  ): void => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    const ia = vert(a, nx, ny, nz);
    const same = fx * nx + fy * ny + fz * nz >= 0;
    const ib = vert(same ? b : c, nx, ny, nz);
    const ic = vert(same ? c : b, nx, ny, nz);
    indices.push(ia, ib, ic);
  };
  const cross2 = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]): number =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (
    a: readonly [number, number], b: readonly [number, number], c: readonly [number, number], q: readonly [number, number],
  ): boolean => cross2(a, b, q) >= 0 && cross2(b, c, q) >= 0 && cross2(c, a, q) >= 0;
  const ring = p.map((_, i) => i);
  const capTris: [number, number, number][] = [];
  let cutting = ring.length > 2;
  while (cutting) {
    let removed = false;
    for (let i = 0; i < ring.length && !removed; i += 1) {
      const ia = ring[(i + ring.length - 1) % ring.length]!;
      const ib = ring[i]!;
      const ic = ring[(i + 1) % ring.length]!;
      const a = p[ia]!, b = p[ib]!, c = p[ic]!;
      let clear = cross2(a, b, c) > 1e-12;
      for (let j = 0; j < ring.length && clear; j += 1) {
        const k = ring[j]!;
        if (k !== ia && k !== ib && k !== ic && inside(a, b, c, p[k]!)) clear = false;
      }
      if (clear) {
        capTris.push([ia, ib, ic]);
        ring.splice(i, 1);
        removed = true;
      }
    }
    cutting = removed && ring.length > 2;
  }
  for (const [ia, ib, ic] of capTris) {
    const a = p[ia]!, b = p[ib]!, c = p[ic]!;
    tri([a[0], a[1], h], [b[0], b[1], h], [c[0], c[1], h], 0, 0, 1);
    tri([a[0], a[1], -h], [b[0], b[1], -h], [c[0], c[1], -h], 0, 0, -1);
  }
  for (let i = 0; i < n; i += 1) {
    const a = p[i]!, b = p[(i + 1) % n]!;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const el = Math.hypot(dx, dy) || 1;
    const nx = dy / el, ny = -dx / el;
    tri([a[0], a[1], h], [b[0], b[1], h], [b[0], b[1], -h], nx, ny, 0);
    tri([a[0], a[1], h], [b[0], b[1], -h], [a[0], a[1], -h], nx, ny, 0);
  }
  return { kind: 'custom', positions, indices, normals };
}
const BLADE_SOLID = bladeSolid(TINE_OUTLINE, 0.085);

/** Closed blob in view space (x right, y up, z toward the viewer), base at y 0, radius 1, height 0.78. */
function speckSolid(): Solid {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const rings: number[] = [];
  const segments = 8;
  const n = SPECK_PROFILE.length;
  const tangents: [number, number][] = [];
  for (let j = 1; j < n; j += 1) {
    const [r0, y0] = SPECK_PROFILE[j - 1]!;
    const [r1, y1] = SPECK_PROFILE[j]!;
    const dr = r1 - r0;
    const dy = y1 - y0;
    const len = Math.hypot(dr, dy) || 1;
    tangents.push([dy / len, -dr / len]);
  }
  for (let j = 0; j < n; j += 1) {
    const [r, y] = SPECK_PROFILE[j]!;
    const a = tangents[Math.max(0, j - 1)]!;
    const b = tangents[Math.min(tangents.length - 1, j)]!;
    let nr = a[0] + b[0];
    let ny = a[1] + b[1];
    const nl = Math.hypot(nr, ny) || 1;
    nr /= nl;
    ny /= nl;
    rings.push(positions.length / 3);
    const count = r > 0 ? segments : 1;
    for (let i = 0; i < count; i += 1) {
      const t = (i / segments) * TAU;
      const c = Math.cos(t);
      const s = Math.sin(t);
      positions.push(r * c, y, r * s);
      const nx = nr * c;
      const nz = nr * s;
      const el = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / el, ny / el, nz / el);
    }
  }
  for (let j = 0; j < n - 1; j += 1) {
    const a0 = rings[j]!;
    const b0 = rings[j + 1]!;
    const rA = SPECK_PROFILE[j]![0];
    const rB = SPECK_PROFILE[j + 1]![0];
    if (rA > 0 && rB > 0) {
      for (let i = 0; i < segments; i += 1) {
        const i1 = (i + 1) % segments;
        const a = a0 + i;
        const b = a0 + i1;
        const c = b0 + i1;
        const d = b0 + i;
        indices.push(a, d, b, b, d, c);
      }
    } else if (rA === 0 && rB > 0) {
      for (let i = 0; i < segments; i += 1) {
        const i1 = (i + 1) % segments;
        indices.push(a0, b0 + i, b0 + i1);
      }
    } else if (rA > 0 && rB === 0) {
      for (let i = 0; i < segments; i += 1) {
        const i1 = (i + 1) % segments;
        indices.push(a0 + i, b0, a0 + i1);
      }
    }
  }
  return { kind: 'custom', positions, indices, normals };
}
const SPECK_SOLID = speckSolid();

function make(fx: Fx<Params>): void {
  const { specks, pasteSize, tweezerLength, gap, lift, carry, crumbs, glint } = fx.p;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const dur = fx.duration;

  const R = pasteSize * k;
  const pickedR = R * 1.15;
  const S = tweezerLength * k;
  const openGap = gap * k;
  const closedGap = R * 0.86;
  const liftH = lift * k * (calm ? 0.6 : 1);
  const carryX = carry * k * (calm ? 0.7 : 1);
  const appScale = calm ? 0.45 : 1;
  const contact = [pickedR * 0.42, pickedR * 0.42, 0] as const;
  const baseAngle = ANGLE + fx.rand.range(-0.045, 0.045);
  const glintTurn = fx.rand.range(-0.35, 0.35);
  const clusterTurn = fx.rand.range(0, TAU);

  const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
  const closeT = (u: number): number => ease.inOut(clamp01((u - CLOSE_U) / (PINCH_U - CLOSE_U)));
  const openT = (u: number): number => ease.inOut(clamp01((u - PINCH_U) / (LIFT_END_U - PINCH_U)));
  const liftT = (u: number): number => ease.outCubic(clamp01((u - PINCH_U) / (LIFT_END_U - PINCH_U)));
  const exitScale = keys([0, 1], [0.8, 1], [0.9, 0.62], [0.975, 0.12], [1, 0]);
  const toolAngle = (u: number): number => baseAngle + 0.1 * liftT(u);
  const sep = (u: number): number => openGap + (closedGap - openGap) * closeT(u);
  const tipAt = (u: number): [number, number, number] => {
    const ap = (1 - openT(u)) * appScale;
    const lt = liftT(u);
    return [
      contact[0] + APPROACH[0] * k * ap + carryX * lt,
      contact[1] + APPROACH[1] * k * ap + liftH * lt,
      APPROACH[2] * k * ap + 0.2 * k * lt,
    ];
  };
  const tineAngle = (u: number, side: number): number => toolAngle(u) + side * (sep(u) / (4 * S));
  const tinePos = (u: number, side: number): [number, number, number] => {
    const tip = tipAt(u);
    const tool = toolAngle(u);
    const jx = tip[0] + 2 * S * -Math.sin(tool);
    const jy = tip[1] + 2 * S * Math.cos(tool);
    const a = tineAngle(u, side);
    return [jx - S * -Math.sin(a), jy - S * Math.cos(a), tip[2]];
  };
  const heldAt = (base: readonly [number, number, number]) => (u: number): [number, number, number] => {
    if (u <= PINCH_U) return [base[0], base[1], base[2]];
    const t = tipAt(u);
    return [t[0] - contact[0] + base[0], t[1] - contact[1] + base[1], t[2] - contact[2] + base[2]];
  };
  const blobSway = (u: number): number => {
    if (calm || u <= PINCH_U) return 0;
    const s = (u - PINCH_U) * dur;
    return -0.24 * Math.exp(-4.6 * s) * Math.sin(15 * s);
  };
  const squish = keys([0, 1], [PINCH_U - 0.03, 1], [PINCH_U + 0.02, 0.84], [PINCH_U + 0.15, 1], [1, 1]);
  const padAlpha = keys([0, 1], [0.82, 1], [0.94, 0.2], [1, 0]);

  // ---- 1. PCB pad on the floor (`pad`): the board patch the paste sits on, lying on the work surface.
  fx.shape(pastePad, {
    name: 'pad',
    space: 'ground',
    dur,
    loop: false,
    pos: [0, 0],
    size: [0.8 * k, 0.56 * k],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: padAlpha,
    glow: soft ? 0.2 : 0,
    p: { sheen: 1 },
  });

  // ---- 2. Resting cluster of paste specks (`specks`): solid lathe blobs on the floor around the picked speck.
  const clusterCount = Math.max(1, Math.round((specks - 1) * fx.intensity));
  fx.mesh({
    name: 'specks',
    dur,
    loop: false,
    geometry: { kind: 'lathe', profile: SPECK_PROFILE, segments: 8 },
    count: clusterCount,
    size: (u: number) => R * 0.86 * exitScale(u),
    pos: [0, 0, 0],
    radius: 0.21 * k,
    variation: 0.6,
    rot: clusterTurn,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.5,
    emissive: 0.24,
    fallback: 'none',
  });

  // ---- 3. The pinched speck (`specks`): rides at the jaws' contact point once the pinch starts, lifted off the pad.
  const baseShrink = (u: number): number => at(squish, u, 1) * exitScale(u);
  const placeSpeck = (base: readonly [number, number, number], radius: number, swayMul: number): void => {
    const posAt = heldAt(base);
    const swayAt = (u: number): number => blobSway(u) * swayMul;
    fx.mesh({
      name: 'specks',
      space: 'view',
      dur,
      loop: false,
      geometry: SPECK_SOLID,
      count: 1,
      size: (u: number) => radius * baseShrink(u),
      pos: posAt,
      rot: swayAt,
      variation: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.55,
      emissive: 0.26,
      fallback: {
        shape: pasteSpeck,
        spec: {
          name: 'specks',
          dur,
          loop: false,
          pos: (u: number): [number, number] => {
            const b = posAt(u);
            return [b[0], b[1] + 0.39 * radius * exitScale(u)];
          },
          size: (u: number) => radius * baseShrink(u),
          rot: swayAt,
          color: 'primary',
          color2: 'secondary',
          color3: 'accent',
          glow: soft ? 0.25 : 0,
          alpha: 1,
        },
      },
    });
  };
  // The pinched speck and a smaller lump stuck to its side lift together like a little clump of paste.
  placeSpeck([0, 0, 0], pickedR, 1);
  placeSpeck([pickedR * 0.95, 0, 0.035], pickedR * 0.72, -0.8);

  // ---- 4. Steel tweezers (`tweezers`): two blades cut from a thin outline, hinged at the back, closing in the
  // picture plane and rolled about their long axis for depth in the floor view.
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'tweezers',
      space: 'view',
      dur,
      loop: false,
      geometry: BLADE_SOLID,
      count: 1,
      size: (u: number) => S * exitScale(u),
      pos: (u: number): [number, number, number] => tinePos(u, side),
      rot: (u: number) => tineAngle(u, side),
      tilt: ROLL,
      variation: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.6,
      emissive: 0.18,
      fallback: {
        shape: tweezerBlade,
        spec: {
          name: 'tweezers',
          dur,
          loop: false,
          pos: (u: number): [number, number] => {
            const p = tinePos(u, side);
            return [p[0], p[1]];
          },
          rot: (u: number) => tineAngle(u, side),
          color: 'primary',
          color2: 'secondary',
          color3: 'accent',
          glow: soft ? 0.22 : 0,
          alpha: 1,
          size: [(u: number) => S * 0.12 * exitScale(u), (u: number) => S * exitScale(u)],
          p: { sheen: 1 },
        },
      },
    });
  }

  // ---- 5. Silver glint (`glint`): a sharp four-point sparkle where the jaws close on the paste.
  const glintSize = keys([0, 0], [0.18, 1], [0.55, 0.66], [1, 0]);
  fx.shape(silverGlint, {
    name: 'glint',
    at: PINCH_U * dur - 0.08,
    dur: 0.44,
    loop: false,
    pos: [contact[0], contact[1], 0.06],
    size: (u: number) => glint * k * glintSize(u),
    rot: (u: number) => glintTurn + 0.5 * u,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: keys([0, 0], [0.16, 1], [0.55, 0.85], [0.86, 0.25], [1, 0]),
    glow: soft ? 0.85 : 0,
    p: { reach: 0.8, core: 0.16, sharp: 10 },
  });

  // ---- 6. Loose paste crumbs (`crumbs`): flung from the pinch point in space, falling back under gravity.
  const crumbCount = Math.max(3, Math.round(crumbs * 5 * fx.intensity));
  fx.field({
    name: 'crumbs',
    sprite: 'shard',
    count: crumbCount,
    at: PINCH_U * dur,
    emit: 0.08,
    life: [0.26, 0.5],
    from: { shape: 'disc', r: R * 0.4, at: [contact[0], contact[1]] },
    from3d: { shape: 'sphere', r: R * 0.4, at: [contact[0], contact[1], 0] },
    dir: Math.PI / 2,
    spread: 2.3,
    tilt: 0.6,
    speed: [(calm ? 0.25 : 0.4) * k, (calm ? 0.9 : 1.5) * k],
    gravity: 2.0,
    drag: 2.2,
    dragZ: 2.2,
    size: [0.035 * k, 0.062 * k],
    aspect: [0.8, 1.35],
    rot: pixel ? 0 : [0, TAU],
    spin: pixel ? 0 : [-5, 5],
    sizeOver: keys([0, 0.5], [0.18, 1], [0.72, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.55, 0.9], [0.88, 0.25], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.55 : 0,
  });

  // ---- 7. Wet residue ring (`residue`): the contact mark left on the pad when the speck lifts away.
  fx.shape(ring, {
    name: 'residue',
    space: 'ground',
    at: PINCH_U * dur,
    dur: 0.5,
    loop: false,
    pos: [0, 0],
    size: R * 3.1,
    color: 'accent',
    color2: 'primary',
    alpha: keys([0, 0], [0.14, 1], [0.5, 0.8], [0.86, 0.2], [1, 0]),
    glow: soft ? 0.5 : 0,
    p: { radius: (u: number) => 0.18 + 0.5 * ease.outCubic(u), width: (u: number) => 0.26 * (1 - 0.72 * u) },
  });

  const pinchT = PINCH_U * dur;
  fx.sound('tick', { at: pinchT, volume: 0.6, pitch: 1.2 });
  fx.sound('pickup', { at: pinchT + 0.22, volume: 0.5, pitch: 1.05 });
  fx.feel({ at: pinchT, shake: 0.06 });
}

export default defineEffect({
  id: 'tech.tweezers-paste-lift',
  title: 'Tweezers Lifting Solder Paste Specks',
  category: 'tech',
  use: 'Play on a PCB pad when fine steel tweezers pinch picked solder-paste specks off the board for rework or inspection.',
  find: {
    en: [
      'tweezers lifting solder paste specks',
      'pinch solder paste off pad',
      'precision tweezers pick paste',
      'pcb rework paste pickup',
      'solder paste specks lifted',
      'paste cleanup tweezers',
    ],
    zh: ['镊子夹起锡膏', '镊子挑起锡膏颗粒', '焊盘锡膏清理', '精密镊子夹取锡膏', '锡膏小颗粒'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: DURATION,
  center: [0.34, 0.75],
  extent: 1.33,
  extentMax: 2.0,
  kind: 'spray',
  objects: ['tweezers', 'pad'],
  params: {
    specks: {
      default: 9,
      min: 3,
      max: 14,
      about: 'Number of solder-paste specks sitting on the pad, including the speck and its side lump that the tweezers lift; rounded to a whole number.',
    },
    pasteSize: { default: 0.075, min: 0.05, max: 0.1, about: 'Radius of each solder-paste speck in units.' },
    tweezerLength: {
      default: 0.68,
      min: 0.52,
      max: 0.88,
      about: 'Half-length of each tweezer blade, from the blade middle to the pointed tip.',
    },
    gap: { default: 0.2, min: 0.1, max: 0.34, about: 'How far the tweezer tips open before closing on the speck.' },
    lift: { default: 0.52, min: 0.26, max: 0.86, about: 'Height the tweezers raise the pinched speck after the pinch.' },
    carry: { default: 0.4, min: 0.15, max: 0.8, about: 'Distance the tweezers carry the speck to the right after the pinch.' },
    crumbs: {
      default: 8,
      min: 2,
      max: 18,
      about: 'Loose crumbs of paste shaken off as the jaws pinch shut; each sends a small handful in a spray.',
    },
    glint: { default: 0.34, min: 0.18, max: 0.58, about: 'Size of the silver glint flash where the jaws close.' },
  },
  variants: {
    precision: {
      about: 'Fine watchmaker tweezers lift one small speck carefully with a modest glint and only a few crumbs.',
      speed: 0.9,
      colors: ['#cfe2f2', '#3f5670', '#ffd27a', '#fffdf2'],
      params: { tweezerLength: 0.6, pasteSize: 0.056, gap: 0.11, lift: 0.44, carry: 0.28, crumbs: 4, glint: 0.3, specks: 7 },
    },
    coarsePaste: {
      about: 'Thick, chunky solder paste blobs scatter a shower of crumbs under broad tweezers.',
      colors: ['#e6edf2', '#4a5a6a', '#ffb347', '#fff8e8'],
      params: { pasteSize: 0.096, specks: 12, gap: 0.3, crumbs: 16, glint: 0.5, lift: 0.66, carry: 0.5 },
    },
    quickSnatch: {
      about: 'A brisk snatch that lifts high and fast with a bright wide glint and a few crumbs.',
      speed: 1.35,
      scale: 0.92,
      params: { lift: 0.82, carry: 0.72, gap: 0.24, glint: 0.56, specks: 6, crumbs: 6, tweezerLength: 0.88, pasteSize: 0.062 },
    },
    cleanPick: {
      about: 'A tidy single-speck pickup with no stray crumbs, cool steel and a small glint.',
      colors: ['#b8d8f0', '#2f4660', '#ffcf6b', '#f6fbff'],
      params: { specks: 8, glint: 0.42, lift: 0.62, carry: 0.36, pasteSize: 0.06, gap: 0.15 },
      parts: { crumbs: { off: true } },
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
