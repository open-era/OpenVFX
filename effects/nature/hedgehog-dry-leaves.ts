import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { dryLeaf, hedgehogFace, leafLitter, rustleMarks } from '../../shapes/hedgehog-dry-leaves.ts';

type Params = 'reach' | 'leaves' | 'leafSize' | 'lift' | 'flutter' | 'nudge' | 'litter' | 'chaff';

const PERIOD = 3;
const RELEASE = 0.65;
// Hedgehog proportions in effect units: body centre HX, head origin HEAD_X, snout around SNOUT_X.
const S = 0.92;
const HX = -0.72;
const HEAD_X = HX + 0.54 * S;
const SNOUT_X = HEAD_X + 0.60 * S;
const LITTER_X = 0.25;
const FACE_DX = 0.03;
const FACE_DY = 0.37;
const FACE_Z = 0.20;

const BODY_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.48, 0.01], [0.68, 0.08], [0.78, 0.20], [0.77, 0.32],
  [0.68, 0.42], [0.52, 0.50], [0.30, 0.55], [0, 0.56],
];
const BODY = { kind: 'lathe', profile: BODY_PROFILE, segments: 12 } as const;

const HEAD_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.62, 0.46], [-0.40, 0.54], [-0.18, 0.50], [-0.10, 0.62], [-0.02, 0.70], [0.06, 0.62],
  [0.10, 0.50], [0.30, 0.44], [0.48, 0.32], [0.62, 0.22], [0.72, 0.14], [0.70, 0.07],
  [0.58, 0.05], [0.40, 0.06], [0.18, 0.03], [-0.08, 0.02], [-0.40, 0.05], [-0.60, 0.14],
  [-0.66, 0.28], [-0.65, 0.40],
];
const HEAD = { kind: 'extrude', outline: HEAD_OUTLINE, depth: 0.36, bevel: 0.045 } as const;

/** Smooth periodic bump, 1 at `centre` and 0 beyond `width` of the loop, C1 at every join. */
function bell(u: number, centre: number, width: number): number {
  let d = u - centre;
  d -= Math.round(d);
  const t = Math.abs(d) / width;
  if (t >= 1) return 0;
  const x = Math.cos(Math.PI * 0.5 * t);
  return x * x;
}

interface HeroLeaf {
  dx: number;
  y: number;
  z: number;
  centre: number;
  width: number;
  liftK: number;
  drift: number;
  spin: number;
  sizeK: number;
  curl: number;
  rot0: number;
  side: number;
  facing: 'floor' | 'upright';
  color: Role;
  color2: Role;
  color3: Role;
}

// Three dry leaves resting ahead of the snout that flip up on the two nudges and settle back.
const HERO_LEAVES: readonly HeroLeaf[] = [
  { dx: 0.34, y: 0.32, z: 0.12, centre: 0.15, width: 0.25, liftK: 1.0, drift: 1.0, spin: 1.0, sizeK: 1.0, curl: 0.55, rot0: 0.12, side: 1, facing: 'upright', color: 'primary', color2: 'secondary', color3: 'core' },
  { dx: 0.26, y: 0.30, z: -0.20, centre: 0.19, width: 0.22, liftK: 0.74, drift: 0.6, spin: -1.0, sizeK: 0.86, curl: 0.4, rot0: -0.15, side: 1, facing: 'upright', color: 'secondary', color2: 'primary', color3: 'accent' },
  { dx: 0.55, y: 0.32, z: 0.24, centre: 0.65, width: 0.23, liftK: 0.88, drift: 0.82, spin: 0.8, sizeK: 0.94, curl: 0.5, rot0: -0.2, side: 1, facing: 'upright', color: 'accent', color2: 'primary', color3: 'secondary' },
];

function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, leaves, leafSize, lift, flutter, nudge, litter, chaff } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.5 : 1;
  const phase = fx.rand.range(0, TAU);
  const soft = fx.look.edge > 0.2;

  const NUDGE_A = 0.15;
  const NUDGE_B = 0.65;
  const r1 = (u: number): number => bell(u, NUDGE_A, 0.30);
  const r2 = (u: number): number => bell(u, NUDGE_B, 0.26);
  const root = (u: number): number => motion * (r1(u) + 0.68 * r2(u));
  const bob = (u: number): number => Math.sin(TAU * 2 * u + phase);

  const headBaseH = 0.04 * S;
  const bodyPos = (u: number): Vec3 => [HX + 0.14 * nudge * root(u) + 0.015 * bob(u), 0, 0];
  const headPos = (u: number): Vec3 => [
    HEAD_X + 0.14 * nudge * root(u) + 0.16 * nudge * motion * (r1(u) + 0.7 * r2(u)),
    0,
    headBaseH - 0.09 * nudge * motion * (r1(u) + 0.6 * r2(u)),
  ];
  const facePos = (u: number): Vec3 => {
    const h = headPos(u);
    return [h[0] + FACE_DX * S, h[2] + FACE_DY * S, FACE_Z * S];
  };
  const shadowPos = (u: number): Vec3 => [bodyPos(u)[0] + 0.30 * S, 0.0, 0.004];

  const close = { size: keys([0, 1], [0.72, 0], [1, 0]), alpha: keys([0, 1], [0.72, 0], [1, 0]) };
  const flakeClose = { size: keys([0, 1], [0.45, 0], [1, 0]) };
  const markClose = { size: keys([0, 1], [0.55, 0], [1, 0]) };

  // ---- 1. Contact shadow pooled under the hedgehog on the floor.
  if (soft) {
    fx.shape(glow, {
      name: 'hedgehog', space: 'ground', dur: PERIOD, pos: shadowPos,
      size: [1.15 * S, 0.56 * S], color: 'dark', color2: 'dark', alpha: 0.55, glow: 0,
      p: { radius: 0.92, power: 1.4 }, close,
    });
  } else {
    fx.shape(disc, {
      name: 'hedgehog', space: 'ground', dur: PERIOD, pos: shadowPos,
      size: [1.05 * S, 0.48 * S], color: 'dark', color2: 'dark', alpha: 1, glow: 0,
      p: { radius: 0.88, hole: -0.1 }, close,
    });
  }

  // ---- 2. The dry leaf litter bed on the floor, its clearing opening with each snout push.
  fx.shape(leafLitter, {
    name: 'litter', space: 'ground', dur: PERIOD,
    pos: [LITTER_X, 0.0, 0.0],
    size: [litter, litter * 0.8],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
    p: {
      part: (u: number) => clamp01(0.28 + 0.55 * nudge * root(u)),
      leaf: 0.22,
      snout: (SNOUT_X - LITTER_X) / litter,
    },
    close,
  });

  // ---- 3. Scratchy litter marks pushed out across the floor around the snout on each nudge.
  const rustle = (at: number, strength: number): void => {
    fx.shape(rustleMarks, {
      name: 'rustle', space: 'ground', at, dur: 1.1,
      pos: [SNOUT_X + 0.02, 0.0, 0.012],
      size: [0.98, 0.64],
      color: 'accent', color2: 'primary', color3: 'core', glow: 0,
      p: {
        reach: (u: number) => 0.20 + 0.35 * ease.outCubic(clamp01(u)) * (0.78 + 0.22 * strength),
        width: (u: number) => strength * 0.15 * Math.pow(Math.max(0, 1 - u), 0.7) * (0.85 + 0.15 * motion),
        teeth: 13,
        gap: 0.55,
      },
      close: markClose,
    });
  };
  rustle(0.10, 1);
  rustle(1.62, 0.72);

  // ---- 4. The hedgehog itself, built in the round: lathed body, three rings of quill cones, extruded head.
  fx.mesh({
    name: 'hedgehog', dur: PERIOD, geometry: BODY, size: S, pos: bodyPos,
    color: 'secondary', color2: 'secondary', color3: 'primary',
    rim: 0.4, emissive: 0.03, alpha: 1,
    fallback: {
      shape: disc,
      spec: {
        name: 'hedgehog', dur: PERIOD, pos: (u: number): Vec2 => [bodyPos(u)[0] + 0.05 * S, 0.26 * S],
        size: [0.78 * S, 0.42 * S], color: 'secondary', color2: 'primary', color3: 'accent',
        alpha: 1, p: { radius: 0.95, hole: -0.1, bloom: 0 }, close,
      },
    },
    close,
  });
  fx.mesh({
    name: 'hedgehog', dur: PERIOD, geometry: 'spikes', count: 10,
    size: (u: number) => 0.30 * S * (1 + 0.06 * nudge * root(u)),
    radius: 0.10 * S,
    pos: (u: number): Vec3 => [bodyPos(u)[0], 0.0, 0.44 * S],
    tilt: (u: number) => 0.22 + 0.10 * nudge * root(u),
    rot: 0.2, variation: 0.35,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.7, emissive: 0.08,
    fallback: 'none', close,
  });
  fx.mesh({
    name: 'hedgehog', dur: PERIOD, geometry: 'spikes', count: 16,
    size: (u: number) => 0.32 * S * (1 + 0.06 * nudge * root(u)),
    radius: 0.42 * S,
    pos: (u: number): Vec3 => [bodyPos(u)[0], 0.0, 0.40 * S],
    tilt: (u: number) => 0.60 + 0.10 * nudge * root(u),
    rot: 0.6, variation: 0.38,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.72, emissive: 0.07,
    fallback: 'none', close,
  });
  fx.mesh({
    name: 'hedgehog', dur: PERIOD, geometry: 'spikes', count: 20,
    size: (u: number) => 0.34 * S * (1 + 0.05 * nudge * root(u)),
    radius: 0.60 * S,
    pos: (u: number): Vec3 => [bodyPos(u)[0], 0.0, 0.26 * S],
    tilt: (u: number) => 1.05 + 0.10 * nudge * root(u),
    rot: 1.0, variation: 0.4,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.75, emissive: 0.06,
    fallback: {
      shape: burst,
      spec: {
        name: 'hedgehog', dur: PERIOD, pos: (u: number): Vec2 => [bodyPos(u)[0], 0.28 * S],
        size: [0.90 * S, 0.46 * S], color: 'primary', color2: 'secondary', color3: 'core',
        alpha: 1, glow: 0, p: { radius: 0.95, spikes: 11, sharp: 1.25, inner: 0.60, jitter: 0.35 }, close,
      },
    },
    close,
  });
  fx.mesh({
    name: 'hedgehog', dur: PERIOD, geometry: HEAD, size: S, pos: headPos,
    color: 'primary', color2: 'secondary', color3: 'primary',
    rim: 0.45, emissive: 0.03, alpha: 1, fallback: 'none', close,
  });

  // ---- 5. The drawn side-profile face standing on the front of the head: ear, eye, snout, nose and mouth.
  fx.shape(hedgehogFace, {
    name: 'hedgehog', dur: PERIOD, facing: 'upright', pos: facePos,
    size: [0.74 * S, 0.43 * S],
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0, close,
  });

  // ---- 6. Hero dry leaves: each flips up off the litter on a snout push and flutters back down.
  for (const leaf of HERO_LEAVES) {
    const c = leaf.centre;
    const w = leaf.width;
    const f = (u: number): number => bell(u, c, w);
    const len = leafSize * leaf.sizeK * k;
    fx.shape(dryLeaf, {
      name: 'leaves', dur: PERIOD, facing: leaf.facing,
      pos: (u: number): Vec3 => {
        const b = f(u);
        const sway = Math.sin(TAU * (u - c)) * 0.10 * flutter * b;
        const zz = leaf.z + leaf.side * (0.10 + 0.22 * flutter) * b + 0.05 * Math.sin(TAU * u + phase);
        const xx = SNOUT_X + leaf.dx + leaf.side * reach * 0.42 * leaf.drift * b + sway;
        const yy = leaf.y + lift * leaf.liftK * motion * b * (0.86 + 0.14 * Math.sin(TAU * 3 * (u - c)));
        return [xx, yy, zz];
      },
      size: [
        (u: number) => len * (0.68 + 0.32 * Math.abs(Math.cos(Math.PI * f(u)))),
        (u: number) => len * (0.28 + 0.72 * Math.abs(Math.cos(Math.PI * f(u)))),
      ],
      rot: (u: number) => leaf.rot0 + leaf.spin * (1.9 * f(u) + 0.4 * Math.sin(TAU * 3 * (u - c)) * f(u)) + 0.05 * Math.sin(TAU * u + phase) * motion,
      color: leaf.color, color2: leaf.color2, color3: leaf.color3,
      glow: 0.06,
      p: { curl: (u: number) => leaf.curl * (0.75 + 0.55 * f(u)), width: 0.42 },
      close,
    });
  }

  // ---- 7. Tumbling dry leaf flakes shaken loose around the snout.
  fx.sprites({
    name: 'leaves', dur: PERIOD,
    sprite: 'shard', rate: leaves * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'disc', r: 0.34, at: [SNOUT_X, 0.22] },
    flight: { from3d: { shape: 'sphere', at: [SNOUT_X, 0.22, 0.04], r: 0.34 + 0.1 * flutter }, tilt: 0.5, dragZ: 1.4, flowZ: 0.12 },
    dir: 0.42, spread: 1.45 + 0.5 * flutter,
    speed: [0.8 + 0.3 * reach, 1.7 + 0.9 * reach],
    gravity: 4.2, drag: 2.2,
    size: [0.055 + 0.10 * leafSize, 0.08 + 0.18 * leafSize],
    sizeOver: (u: number) => 0.85 + 0.15 * Math.sin(Math.PI * u),
    aspect: [1.35, 2.1],
    rot: [0, TAU], spin: [-5.5 - 3 * flutter, 5.5 + 3 * flutter],
    color: ['accent', 'primary', 'secondary'],
    alphaOver: fade(0.07, 0.35),
    glow: 0.1,
    close: flakeClose,
  });

  // ---- 8. Fine chaff and dust motes lifted from the disturbed litter.
  fx.sprites({
    name: 'chaff', dur: PERIOD,
    sprite: 'mote', rate: chaff * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'disc', r: 0.30, at: [SNOUT_X, 0.18] },
    flight: { from3d: { shape: 'sphere', at: [SNOUT_X, 0.18, 0.02], r: 0.32 }, tilt: 0.4, dragZ: 1.8, flowZ: 0.18 },
    dir: 0.85, spread: 2.1,
    speed: [0.45, 1.3],
    gravity: 1.0, drag: 2.2,
    size: [0.055, 0.095],
    sizeOver: (u: number) => 1 - 0.25 * u,
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.1, 0.32),
    glow: 0.35,
    close: flakeClose,
  });

  fx.sound('wind', { loop: true, volume: 0.14, pitch: 1.15 });
}

export default defineEffect({
  id: 'nature.hedgehog-dry-leaves',
  title: 'Hedgehog rustling dry leaves',
  category: 'nature',
  use: 'Place at ground level on a garden or woodland floor where a hedgehog noses through a bed of dry fallen leaves.',
  find: {
    en: ['hedgehog rustling dry leaves', 'hedgehog rooting in leaf litter', 'spiny animal nosing dry leaves', 'autumn hedgehog shuffling through leaves'],
    zh: ['刺猬拨弄枯叶', '刺猬翻动落叶', '刺猬在干树叶里窸窣', '秋日刺猬拱落叶'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 1.9, extentMax: 2.5, center: [0.12, 0.35],
  kind: 'motes', objects: ['hedgehog'],
  params: {
    reach: { default: 0.62, min: 0.30, max: 1.0, about: 'How far lifted leaves and flakes are flung from the snout, in effect units.' },
    leaves: { default: 9, min: 3, max: 20, about: 'Leaf flakes shaken loose per second while the hedgehog roots.' },
    leafSize: { default: 0.30, min: 0.18, max: 0.44, about: 'Half-length of a hero dry leaf.' },
    lift: { default: 0.68, min: 0.30, max: 1.15, about: 'Height a lifted leaf flips above the litter.' },
    flutter: { default: 0.55, min: 0.2, max: 1.0, about: 'How much the leaves spin, flutter sideways and fan in depth.' },
    nudge: { default: 0.55, min: 0.2, max: 1.0, about: 'Depth and forward reach of each snout push into the litter.' },
    litter: { default: 1.7, min: 1.25, max: 2.2, about: 'Half-width of the dry leaf litter bed on the floor.' },
    chaff: { default: 6, min: 2, max: 14, about: 'Fine leaf dust motes kicked up per second.' },
  },
  variants: {
    autumnGold: {
      about: 'A heavy golden autumn drift with taller, wider leaf flips.',
      colors: ['#e8912a', '#8a4318', '#ffd36b', '#fff3c8'],
      params: { leaves: 16, leafSize: 0.42, lift: 1.0, reach: 0.9, flutter: 0.85, chaff: 11 },
    },
    quick: {
      about: 'A brisk, snappy root through the litter with a thick spray of flakes.',
      speed: 1.35,
      params: { nudge: 0.9, leaves: 17, reach: 0.85, lift: 0.6, flutter: 0.8 },
    },
    huddle: {
      about: 'A calm little hedgehog barely stirring a small bed of leaves.',
      speed: 0.75,
      params: { nudge: 0.24, leaves: 4, leafSize: 0.24, lift: 0.36, reach: 0.4, flutter: 0.28, chaff: 2 },
    },
    gust: {
      about: 'A gust lifts tall fans of leaves high above a wide litter bed.',
      params: { reach: 0.98, lift: 1.12, flutter: 1.0, leaves: 14, litter: 2.2, chaff: 13 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
