import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { wobbleGlints, wobbleLeaf, wobblePond, wobbleRings } from '../../shapes/wobbling-leaf-rings.ts';

type Params =
  | 'radius' | 'ringSize' | 'count' | 'ringWobble' | 'ringLife' | 'scatter' | 'thickness'
  | 'leafCount' | 'leafSize' | 'wobble' | 'spray' | 'glint';

// 4 s = 60 drawings at 15 fps (toon) and 48 at 12 fps (pixel), so the loop closes cleanly in the stepped themes.
const PERIOD = 4;
// Seconds after stop() for the pond to clear.
const RELEASE = 0.8;

const LEAF_ROLES: ReadonlyArray<readonly [Role, Role]> = [
  ['primary', 'secondary'],
  ['secondary', 'accent'],
  ['accent', 'primary'],
  ['primary', 'accent'],
];

/** Shared builder for the full-motion and calm (reduced-motion) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, ringSize, count, ringWobble, ringLife, scatter, thickness, leafCount, leafSize, wobble, spray, glint } = fx.p;
  const R = radius;
  const Q = R * 1.14;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  // Flat themes have hard edges and coarse pixel grids: give the crests a firmer line there.
  const weight = 1 + 0.35 * (fx.look.chunk - 1);
  // Reduced motion: calmer rings, leaves that barely sway and a lighter spray.
  const wobAmt = wobble * (calm ? 0.4 : 1);
  const ringWob = ringWobble * (calm ? 0.6 : 1);
  const ringCount = Math.max(2, Math.min(7, Math.round(count)));
  const leafN = Math.max(2, Math.min(7, Math.round(leafCount)));
  const edge = R / Q;

  const rings = {
    count: ringCount,
    area: scatter * R / Q,
    ring: ringSize / Q,
    width: 0.038 * thickness * weight,
    life: ringLife,
    wob: ringWob,
    solid: flat ? 1 : 0,
    bloom: 0.95,
    edge,
  };

  // The pond itself: a shallow wobbling sheet of water lying on the ground, under every other layer.
  fx.shape(wobblePond, {
    name: 'pond',
    space: 'ground',
    size: Q,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.22,
    p: { reach: edge, swell: ringWob * 0.8, solid: flat ? 1 : 0, bands: 3, sheen: 0.7 },
  });

  // Wobbling ripple rings spreading in rotation across the water, each trailing a thin echo crest.
  fx.shape(wobbleRings, {
    name: 'rings',
    space: 'ground',
    size: Q,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.55,
    p: rings,
  });

  // Specular arcs and water beads crowning the lit side of each crest.
  fx.shape(wobbleGlints, {
    name: 'glints',
    space: 'ground',
    size: Q,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.55,
    p: { ...rings, lightAngle: 2.25 + fx.rand.range(-0.28, 0.28), strength: glint * (calm ? 0.85 : 1) },
  });

  // Leaves floating on the surface, each rocking and flexing on its own phase with a contact ripple ring.
  const baseAngle = fx.rand.angle();
  const cycles = 3;
  const leafRoom = Math.max(0.05, R - 1.0 * leafSize);
  for (let i = 0; i < leafN; i++) {
    const ang = baseAngle + (i / leafN) * TAU + fx.rand.range(-0.24, 0.24);
    const radPick = (i * 0.6180339887 + fx.rand.next() * 0.35) % 1;
    const dist = leafRoom * (0.5 + 0.42 * radPick);
    const lx = Math.cos(ang) * dist;
    const ly = Math.sin(ang) * dist;
    const baseRot = fx.rand.angle();
    const phase = fx.rand.angle();
    const size = leafSize * fx.rand.range(0.86, 1.16);
    const lean = fx.rand.range(0.08, 0.18);
    const leanAng = fx.rand.angle();
    const rock = 0.3 * wobAmt;
    const bob = 0.1 * wobAmt;
    const [c0, c1] = LEAF_ROLES[i % LEAF_ROLES.length] as readonly [Role, Role];
    fx.shape(wobbleLeaf, {
      name: 'leaves',
      space: 'ground',
      size,
      facing: [Math.sin(lean) * Math.cos(leanAng), Math.sin(lean) * Math.sin(leanAng), Math.cos(lean)],
      pos: (u: number) => [lx, ly, 0.012 + bob * (0.5 + 0.5 * Math.sin(TAU * cycles * u + phase))],
      rot: (u: number) => baseRot + rock * Math.sin(TAU * cycles * u + phase) + 0.32 * rock * Math.sin(TAU * cycles * u + phase * 1.7),
      color: c0,
      color2: c1,
      color3: 'core',
      glow: 0.2,
      p: { wobble: wobAmt, phase, cycles, rings: 2, ring: 0.9, solid: flat ? 1 : 0 },
    });
  }

  // Small water droplets leaping from the surface and falling back as the rings are born.
  const droplets = Math.max(2, Math.round(spray * k * (calm ? 0.5 : 1)));
  fx.field({
    name: 'droplets',
    sprite: 'drop',
    space: 'ground',
    at: 0,
    dur: PERIOD,
    count: droplets,
    emit: 3.1,
    life: [0.34, 0.68],
    from3d: { shape: 'box', w: R, h: R, d: 0.02, at: [0, 0, 0.03] },
    tilt: calm ? 1.05 : 1.25,
    speed: [0.55, 1.35],
    gravityZ: calm ? -5.5 : -6.5,
    drag: 1.1,
    dragZ: 0.6,
    size: [0.055, 0.1],
    sizeOver: keys([0, 0.85], [0.08, 1], [0.72, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.9], [1, 0]),
    aspect: [0.85, 1.25],
    rot: [0, TAU],
    spin: [-2, 2],
    color: ['core', 'primary', 'accent'],
    glow: 0.65,
  });

  // Gentle looping lapping water that stops with the surface.
  fx.sound('water', { loop: true, volume: 0.32, pitch: 1.1 });
}

export default defineEffect({
  id: 'water.wobbling-leaf-rings',
  title: 'Wobbling leaf rings',
  category: 'water',
  kind: 'rings',
  objects: [],
  use: 'Play flat on a pond or puddle floor where wobbly water rings spread and floating leaves rock and flex on the surface.',
  find: {
    en: [
      'water rings wobbling leaves', 'wobbling leaves on rippling water', 'leaves rocking on pond rings',
      'floating leaves with water rings', 'wobbling leaf rings', 'ripples and wobbling leaves', 'pond surface leaves wobble',
    ],
    zh: ['水面涟漪与晃动树叶', '水波晃动树叶', '水中波纹晃动的叶子', '水波纹与漂浮叶片', '水波荡漾的落叶', '晃动落叶的水面'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 1.75,
  extentMax: 2.15,
  elemental: true,
  params: {
    radius: { default: 1.5, min: 1.0, max: 2.0, about: 'Radius of the water surface in units.' },
    ringSize: { default: 1.05, min: 0.6, max: 1.3, about: 'Largest radius each wobbling ring reaches before it fades, in units.' },
    count: { default: 4, min: 3, max: 6, about: 'Ripple rings spreading in rotation across the pond.' },
    ringWobble: { default: 0.9, min: 0, max: 1.5, about: 'How wobbly the ripple rings are; 0 draws perfect circles.' },
    ringLife: { default: 0.68, min: 0.5, max: 0.9, about: 'Share of the loop each ring stays visible across the water.' },
    scatter: { default: 0.46, min: 0.15, max: 0.7, about: 'Spread of the ripple sources over the pond, as a share of its radius.' },
    thickness: { default: 1, min: 0.7, max: 1.4, about: 'Width of each ripple crest and its glint arcs.' },
    leafCount: { default: 5, min: 3, max: 7, about: 'Leaves floating and wobbling on the surface.' },
    leafSize: { default: 0.5, min: 0.36, max: 0.62, about: 'Size of each floating leaf in units.' },
    wobble: { default: 1, min: 0, max: 1.6, about: 'How much the leaves rock, bob and flex; 0 keeps them flat and still.' },
    spray: { default: 36, min: 12, max: 56, about: 'Droplets leaping from the surface over each loop.' },
    glint: { default: 1, min: 0.4, max: 1.6, about: 'Strength and width of the specular glints and beads on the crests.' },
  },
  variants: {
    autumn: {
      about: 'Warm amber and copper leaves rock hard under slow rings with a light spray.',
      colors: ['#ffb347', '#b3401e', '#ffe07a', '#fff2d0'],
      speed: 0.85,
      params: { leafCount: 7, leafSize: 0.56, wobble: 1.3, ringWobble: 0.7, ringLife: 0.84, spray: 20, glint: 0.8 },
    },
    calm: {
      about: 'A quiet pale pool with few gentle rings and leaves that barely rock.',
      colors: ['#8fd7d1', '#1f5566', '#d9f6f0', '#f6fffd'],
      speed: 0.75,
      params: { count: 3, ringSize: 0.75, ringWobble: 0.35, ringLife: 0.86, wobble: 0.45, spray: 14, glint: 0.7, scatter: 0.3 },
    },
    breezy: {
      about: 'Fast, strongly wobbling rings and lively rocking leaves with plenty of spray.',
      speed: 1.3,
      params: { count: 6, ringSize: 1.2, ringWobble: 1.4, ringLife: 0.66, wobble: 1.55, leafCount: 6, spray: 50, glint: 1.35 },
    },
    rainy: {
      about: 'Cold blue rain rings crowd the pond while droplets leap and glints flash on every crest.',
      colors: ['#6fd3ff', '#143a6b', '#c9f4ff', '#ffffff'],
      speed: 1.12,
      params: { count: 6, ringSize: 1.22, ringWobble: 1.1, ringLife: 0.62, scatter: 0.6, thickness: 0.8, wobble: 0.8, spray: 56, glint: 1.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
