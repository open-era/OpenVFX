import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { mooncakeFloor, mooncakeMold, mooncakeRack, mooncakeShadow, mooncakeWall } from '../../shapes/swinging-mooncake-molds.ts';

const PERIOD = 3;
// Scene layout: the wall at the back, the rack standing on the floor left of center, the molds
// hung in front of the beam, and the shadows thrown across the right half of the wall.
const WALL_Z = -1.35;
const SHADOW_Z = WALL_Z + 0.015;
const MOLD_Z = 0.20;
const PIVOT_Z = 0.20;
const PEG_Y = 2.10;
const RACK_X = -0.35;
const WALL_X = 0.30;
const PEG_X: readonly number[] = [RACK_X - 0.78, RACK_X, RACK_X + 0.78];
const BASE_R: readonly number[] = [0.33, 0.30, 0.35];
const WALL_SIZE: readonly [number, number] = [2.25, 1.56];
const WALL_HH = 0.995 * WALL_SIZE[1];
const FLOOR_SIZE: readonly [number, number] = [2.20, 0.55];
const LOBES = 10;

/**
 * A carved mooncake mold solid: a fluted disc with a raised outer rim, a sunken field, eight
 * raised petals around a centre boss, and a side wall falling back to the wall. View axes: right,
 * up, toward viewer; unit radius, scaled by the mesh's size.
 */
function makeMoldGeometry(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const segs = 32;
  const rings: readonly number[] = [0.16, 0.30, 0.44, 0.58, 0.72, 0.86, 0.94, 1.0];
  const petals = 8;
  const step = TAU / petals;
  const smooth = (a: number, b: number, x: number): number => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const height = (u: number, ang: number): number => {
    const rim = smooth(0.78, 0.86, u);
    const boss = 1 - smooth(0.14, 0.26, u);
    const aa = ((ang % step) + step) % step - step * 0.5;
    const s = Math.min(1, Math.abs(aa) / (step * 0.5));
    const qe = 0.26 + 0.34 * Math.sqrt(Math.max(0, 1 - s * s));
    const petal = smooth(0.20, 0.27, u) * (1 - smooth(qe - 0.07, qe, u));
    return 0.06 + 0.14 * rim + 0.12 * petal + 0.18 * boss;
  };
  const edge = (ang: number): number => 1 + 0.045 * Math.cos(LOBES * ang);
  const positions: number[] = [0, 0, 0.24];
  const indices: number[] = [];
  const ringStart: number[] = [];
  for (const u of rings) {
    ringStart.push(positions.length / 3);
    for (let j = 0; j < segs; j += 1) {
      const ang = (j / segs) * TAU;
      const r = u * edge(ang);
      positions.push(Math.cos(ang) * r, Math.sin(ang) * r, height(u, ang));
    }
  }
  const bottomStart = positions.length / 3;
  for (let j = 0; j < segs; j += 1) {
    const ang = (j / segs) * TAU;
    const r = edge(ang) * 0.97;
    positions.push(Math.cos(ang) * r, Math.sin(ang) * r, 0);
  }
  // Centre boss fan, then the concentric carved bands, then the outer side wall.
  for (let j = 0; j < segs; j += 1) {
    indices.push(0, ringStart[0]! + j, ringStart[0]! + ((j + 1) % segs));
  }
  for (let k = 0; k < rings.length - 1; k += 1) {
    const a0 = ringStart[k]!;
    const b0 = ringStart[k + 1]!;
    for (let j = 0; j < segs; j += 1) {
      const j1 = (j + 1) % segs;
      indices.push(a0 + j, b0 + j, b0 + j1, a0 + j, b0 + j1, a0 + j1);
    }
  }
  const top0 = ringStart[rings.length - 1]!;
  for (let j = 0; j < segs; j += 1) {
    const j1 = (j + 1) % segs;
    indices.push(top0 + j, bottomStart + j, bottomStart + j1, top0 + j, bottomStart + j1, top0 + j1);
  }
  return { kind: 'custom', positions, indices };
}
const MOLD_SOLID = makeMoldGeometry();

/** The timber rack as one custom solid: beam, two posts, two feet and three pegs. View axes: right, up, toward viewer. */
function rackGeometry(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    const base = positions.length / 3;
    const corners: readonly (readonly [number, number, number])[] = [
      [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
      [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
    ];
    for (const c of corners) positions.push(c[0], c[1], c[2]);
    const faces: readonly (readonly [number, number, number, number])[] = [
      [4, 5, 6, 7], [0, 3, 2, 1], [1, 2, 6, 5], [0, 4, 7, 3], [3, 7, 6, 2], [0, 1, 5, 4],
    ];
    for (const f of faces) {
      indices.push(base + f[0], base + f[1], base + f[2], base + f[0], base + f[2], base + f[3]);
    }
  };
  const x = RACK_X;
  box(x - 1.16, x + 1.16, 2.02, 2.18, -0.085, 0.085); // beam
  box(x - 1.085, x - 0.955, 0, 2.02, -0.065, 0.065); // left post
  box(x + 0.955, x + 1.085, 0, 2.02, -0.065, 0.065); // right post
  box(x - 1.255, x - 0.785, 0, 0.09, -0.20, 0.22); // left foot
  box(x + 0.785, x + 1.255, 0, 0.09, -0.20, 0.22); // right foot
  for (const px of PEG_X) box(px - 0.03, px + 0.03, 2.072, 2.128, 0.06, 0.27); // pegs
  return { kind: 'custom', positions, indices };
}
const RACK_GEOMETRY = rackGeometry();

const CLOSE = { size: (u: number): number => Math.max(0, 1 - u * 1.02) };
const CORD_CLOSE = { size: CLOSE.size, alpha: (u: number): number => Math.max(0, 1 - u * 1.05) };

type Knobs = 'swing' | 'cycles' | 'moldSize' | 'drop' | 'petals' | 'carve' | 'throw' | 'softness' | 'depth';

/** One builder for the full motion and the calm reduced-motion version. */
function make(fx: Fx<Knobs>, calm: boolean): void {
  const { swing, cycles, moldSize, drop, petals, carve, throw: throwDist, softness, depth } = fx.p;
  const cyc = calm ? 1 : Math.max(1, Math.round(cycles));
  const amp = swing * (calm ? 0.15 : 1);
  const L = drop;
  const lobes = LOBES;
  const P = Math.max(3, Math.round(petals));
  const offsetX = throwDist * 1.15;
  const offsetY = -(0.06 + throwDist * 0.10);
  const sScale = 1.04 + throwDist * 0.32;

  // Seeded choices come first so a restyle never changes the draw: a shared sway phase and small differences.
  const base = fx.rand.range(0, TAU);
  const phases: number[] = [];
  const twists: number[] = [];
  const sizes: number[] = [];
  for (let i = 0; i < PEG_X.length; i += 1) {
    phases.push(base + i * 1.85 + fx.rand.range(-0.28, 0.28));
    twists.push(fx.rand.range(-0.16, 0.16));
    sizes.push(1 + fx.rand.range(-0.03, 0.03));
  }
  const theta = (i: number, u: number): number => amp * Math.sin(TAU * cyc * u + phases[i]!);
  const moldX = (i: number, u: number): number => PEG_X[i]! + L * Math.sin(theta(i, u));
  const moldY = (i: number, u: number): number => PEG_Y - L * Math.cos(theta(i, u));

  // 1. The receiving wall behind everything.
  fx.shape(mooncakeWall, {
    name: 'wall', pos: [WALL_X, WALL_HH, WALL_Z], facing: 'upright',
    size: [WALL_SIZE[0], WALL_SIZE[1]], color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.25, p: { plaster: 1, tilt: 0.35 }, close: CLOSE,
  });

  // 2. The warm sunlit floor pool under the rack, with the rack's soft contact shadow.
  fx.shape(mooncakeFloor, {
    name: 'floorShadow', space: 'ground', pos: [WALL_X, 0, 0.006], size: [FLOOR_SIZE[0], FLOOR_SIZE[1]],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
    p: {
      shadow: 0.82, shift: 0.12, lift: 1,
      rack: (RACK_X - WALL_X) / FLOOR_SIZE[0],
      postL: (RACK_X - 1.02 - WALL_X) / FLOOR_SIZE[0],
      postR: (RACK_X + 1.02 - WALL_X) / FLOOR_SIZE[0],
    },
    close: CLOSE,
  });

  // 3. The swinging cast shadows on the wall, each with its cord shadow, aligned along the cord direction.
  for (let i = 0; i < PEG_X.length; i += 1) {
    const xi = PEG_X[i]!;
    const R = BASE_R[i]! * moldSize * sizes[i]!;
    const twist = twists[i]!;
    const Rs = R * sScale;
    const Sh = Rs * 1.08 + 0.04;
    const Sv = L * 0.5 + Rs * 1.08 + 0.05;
    fx.shape(mooncakeShadow, {
      name: 'shadows', size: [Sh, Sv], color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      pos: (u: number): Vec3 => [
        (moldX(i, u) + xi) * 0.5 + offsetX,
        (moldY(i, u) + PEG_Y) * 0.5 + offsetY,
        SHADOW_Z,
      ],
      rot: (u: number): number => theta(i, u),
      p: {
        cy: (L * 0.5) / Sv, r: Rs / Sv, lobes, petals: P, carve, soft: softness, depth, cordW: 0.03,
        turn: (u: number): number => -2.1 * theta(i, u) + twist,
      },
      close: CLOSE,
    });
  }

  // 4. The timber rack standing on the floor against the wall: beam, posts, feet and pegs.
  fx.mesh({
    name: 'rack', geometry: RACK_GEOMETRY, size: 1, count: 1, variation: 0, rot: 0, tilt: 0, spin: 0,
    space: 'view', alpha: 1, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.04,
    fallback: {
      shape: mooncakeRack,
      spec: {
        name: 'rack', pos: [RACK_X, 1.09], size: [1.26, 1.10], color: 'secondary', color2: 'primary', color3: 'accent',
        glow: 0.12, p: { grain: 0.6 }, close: CLOSE,
      },
    },
    close: CLOSE,
  });

  // 5. Each carved mooncake mold hanging from its peg, its cord behind it, swinging in the wall plane.
  for (let i = 0; i < PEG_X.length; i += 1) {
    const xi = PEG_X[i]!;
    const R = BASE_R[i]! * moldSize * sizes[i]!;
    fx.ribbon({
      name: 'rack', width: 0.052, segments: 6, glow: 0.2, alpha: 1,
      color: ['secondary', 'accent', 'accent'], taper: (s: number): number => 0.78 + 0.22 * s,
      path: (s: number, u: number): Vec3 => {
        const th = theta(i, u);
        const mx = xi + L * Math.sin(th);
        const my = PEG_Y - L * Math.cos(th);
        const tx = mx - R * Math.sin(th);
        const ty = my + R * Math.cos(th);
        return [xi + (tx - xi) * s, PEG_Y + (ty - PEG_Y) * s, PIVOT_Z];
      },
      close: CORD_CLOSE,
    });
    fx.mesh({
      name: 'molds', geometry: MOLD_SOLID, size: R, count: 1, variation: 0, spin: 0, tilt: 0,
      space: 'view', alpha: 1, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.25, emissive: 0,
      pos: (u: number): Vec3 => [moldX(i, u), moldY(i, u), MOLD_Z],
      rot: (u: number): number => -theta(i, u),
      close: CLOSE,
      fallback: {
        shape: mooncakeMold,
        spec: {
          name: 'molds', size: R / 0.86, glow: 0.15,
          color: 'accent', color2: 'secondary', color3: 'core',
          pos: (u: number): Vec2 => [moldX(i, u), moldY(i, u)],
          rot: (u: number): number => -theta(i, u),
          p: { edge: 0.86, lobes, petals: P, turn: 0, carve },
          close: CLOSE,
        },
      },
    });
  }

  // A soft breeze through the hanging rack while the molds sway.
  fx.sound('wind', { loop: true, pitch: calm ? 0.55 : 0.62, volume: calm ? 0.08 : 0.14 });
}

export default defineEffect({
  id: 'shadow.swinging-mooncake-molds',
  title: 'Swinging mooncake molds',
  category: 'shadow',
  use: 'Place against a sunlit wall and floor behind a wooden rack of carved mooncake molds so they sway and throw swinging carved shadows across the wall.',
  find: {
    en: [
      'swinging mooncake molds cast shadows',
      'carved mooncake mold rack swaying on a wall',
      'hanging mooncake molds casting moving shadows',
      'swinging carved molds shadow on wall',
      'wooden rack of mooncake molds swaying',
    ],
    zh: ['摇摆的月饼模具投下影子', '墙上摇晃的月饼模架', '雕刻月饼模具的摆动影子', '挂着的月饼模子晃动摇摆', '月饼模投影晃动'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  extent: 2.25,
  center: [0.30, 1.21],
  kind: 'shadow',
  objects: ['wall', 'rack', 'molds'],
  params: {
    swing: { default: 0.30, min: 0.14, max: 0.42, about: 'Peak sway angle of the hanging molds to either side in radians.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Whole left-right swings in each three second loop.' },
    moldSize: { default: 1.0, min: 0.8, max: 1.08, about: 'Size of the carved mooncake molds relative to their default radius.' },
    drop: { default: 0.74, min: 0.62, max: 0.8, about: 'Length of each cord from the peg to the mold centre in effect units.' },
    petals: { default: 8, min: 5, max: 12, about: 'Number of carved flower petals around each mold face.' },
    carve: { default: 0.6, min: 0.25, max: 1.0, about: 'Contrast of the carved grooves on the mold faces and their shadows.' },
    throw: { default: 0.58, min: 0.35, max: 0.78, about: 'How far to the right the light throws the shadows across the wall.' },
    softness: { default: 0.55, min: 0.15, max: 1.0, about: 'Softness of the shadow penumbra and edge.' },
    depth: { default: 0.75, min: 0.4, max: 1.0, about: 'Darkness inside the cast shadows.' },
  },
  variants: {
    moonlit: {
      about: 'Cool silver moonlight, a slow gentle sway and deep soft shadows across a pale wall.',
      speed: 0.7, colors: ['#8fa8d8', '#26345c', '#eaf2ff'],
      params: { swing: 0.20, cycles: 1, throw: 0.45, softness: 0.85, depth: 0.9, moldSize: 0.95 },
    },
    festival: {
      about: 'Warm gold and red festival light with larger molds swinging briskly and bold carved shadows.',
      speed: 1.15, colors: ['#f2b24a', '#7c1f1f', '#fff0c4'],
      params: { swing: 0.36, cycles: 3, moldSize: 1.05, carve: 0.95, throw: 0.65, depth: 0.85 },
    },
    lantern: {
      about: 'Amber lantern light throws long soft shadows from smaller molds with only a few carved petals.',
      colors: ['#f08a3c', '#4a2a1c', '#ffe3a8'],
      params: { petals: 5, moldSize: 0.88, drop: 0.66, throw: 0.72, softness: 0.95, cycles: 1, swing: 0.34, carve: 0.5 },
    },
    crisp: {
      about: 'A hard bright midday sun draws crisp dark carved shadows with strong grooves and a wide swing.',
      colors: ['#fff1c9', '#6b5a3a', '#ffd166'],
      params: { carve: 1.0, depth: 1.0, softness: 0.15, throw: 0.42, swing: 0.42, cycles: 3, drop: 0.8 },
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
