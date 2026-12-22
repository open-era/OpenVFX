import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { lanternFlame, lanternHalo, lanternSpill } from '../../shapes/leaning-lantern.ts';

type Params = 'lean' | 'lampSize' | 'reach' | 'width' | 'stretch' | 'flicker' | 'motes' | 'cycles';

// The lantern leans along this ground direction (from +x toward away) and its light stretches the same way.
const PHI = 0.34;
// Local proportions of the lantern prop, in the units its profiles are written in.
const BASE_R = 0.37;
const GLASS_H = 0.7;
const FLAME_H = 0.58;
const LIGHT_H = 0.64;
// The patch's quad runs a touch past the hot end and the soft tip so the shader's fade is never cut off.
const PAD = 1.06;
// Longest mote life; it divides the three-second period so the dust loops.
const MOTE_LIFE = 1.5;

const baseProfile: readonly Vec2[] = [[0, 0], [0.31, 0], [0.33, 0.05], [0.25, 0.13], [0.22, 0.34], [0.31, 0.43], [0, 0.45]];
const glassProfile: readonly Vec2[] = [[0, 0.42], [0.21, 0.44], [0.26, 0.6], [0.25, 0.8], [0.17, 0.96], [0.15, 1.0], [0, 1.0]];
const capProfile: readonly Vec2[] = [[0, 0.96], [0.2, 0.96], [0.3, 1.02], [0.19, 1.1], [0.12, 1.16], [0.14, 1.29], [0, 1.33]];
const handleOutline: readonly Vec2[] = [
  [-0.34, 0.44], [-0.42, 0.68], [-0.45, 0.95], [-0.4, 1.19], [-0.25, 1.36], [0, 1.43],
  [0.25, 1.36], [0.4, 1.19], [0.45, 0.95], [0.42, 0.68], [0.34, 0.44],
  [0.27, 0.44], [0.35, 0.68], [0.38, 0.94], [0.34, 1.15], [0.21, 1.29], [0, 1.35],
  [-0.21, 1.29], [-0.34, 1.15], [-0.38, 0.94], [-0.35, 0.68], [-0.27, 0.44],
];

const closing = { size: keys([0, 1], [0.6, 1], [0.84, 0.28], [0.9, 0]) };

function draw(fx: Fx<Params>, calm: boolean): void {
  const { lean, lampSize, reach, width, stretch, flicker, motes, cycles: cyclesRaw } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const cycles = Math.max(1, Math.round(cyclesRaw));
  const phi = PHI + fx.rand.range(-0.07, 0.07);
  const phase = TAU * fx.rand.next();
  const dirX = Math.cos(phi);
  const dirY = Math.sin(phi);

  // 0 at the weakest lean, 1 at the fullest stretch. Held still in reduced motion.
  const held = 0.62 + 0.1 * Math.sin(phase);
  const sway = (u: number): number => (calm ? held : 0.5 - 0.5 * Math.cos(TAU * cycles * u));
  const leanOf = (u: number): number => lean * (0.55 + 0.45 * sway(u));
  const lampOf = (_u: number): number => lampSize * k;
  const liftOf = (u: number): number => lampOf(u) * BASE_R * Math.sin(leanOf(u));
  const lengthOf = (u: number): number => reach * k * (1 - stretch * (1 - sway(u)));
  const widthOf = (u: number): number => width * k * (0.86 + 0.14 * sway(u));
  const flickerOf = (u: number): number => {
    if (calm) return 1 + flicker * 0.25 * Math.sin(phase);
    return 1 + flicker * (0.6 * Math.sin(TAU * cycles * 2 * u + phase * 1.3) + 0.4 * Math.sin(TAU * cycles * 3 * u + phase * 2.1));
  };
  const bright = (u: number): number => Math.max(0.2, Math.min(1, flickerOf(u) * (0.74 + 0.26 * sway(u))));
  // Flat themes paint solid: they show the flicker by breathing the shapes' size instead of fading their paint.
  const solid = fx.look.solid > 0;
  const flat = solid ? 1 : 0;
  const grow = (u: number): number => (solid ? 1 + 0.5 * (flickerOf(u) - 1) : 1);
  // A point on the lantern's own upright axis, h local units above its foot.
  const onAxis = (u: number, h: number): Vec3 => {
    const t = leanOf(u);
    const L = lampOf(u);
    return [L * dirX * Math.sin(t) * h, liftOf(u) + L * Math.cos(t) * h, -L * dirY * Math.sin(t) * h];
  };

  // The amber patch on the floor: stretched along the way the lantern leans.
  fx.shape(lanternSpill, {
    name: 'pool', space: 'ground', dur: 3, close: closing,
    pos: (u: number): Vec3 => [dirX * lengthOf(u) * 0.5, dirY * lengthOf(u) * 0.5, 0.012],
    rot: phi,
    size: [(u: number) => lengthOf(u) * 0.5 * PAD * grow(u), (u: number) => widthOf(u) * PAD * grow(u)],
    color: 'gold', color2: 'secondary', color3: 'core',
    glow: 0.35,
    alpha: solid ? 1 : bright,
    p: { core: 0.36, tail: 0.32, bend: 0.14, fall: 1.35, flat },
  });

  // A soft halo around the lamp, drawn behind the lantern so its metal reads dark against the glow.
  fx.shape(lanternHalo, {
    name: 'halo', dur: 3, close: closing,
    pos: (u: number): Vec3 => onAxis(u, GLASS_H),
    size: (u: number) => lampOf(u) * 1.3 * (solid ? 1 : 0.86 + 0.14 * bright(u)) * grow(u),
    color: 'accent', color2: 'gold', color3: 'core',
    glow: 0.55,
    alpha: solid ? 1 : (u: number) => Math.min(1, 0.95 * bright(u)),
    p: { fall: 1.75, flat },
  });

  // The leaning storm lantern: four solid parts, pivoting on the rim of its base.
  const lantern = {
    name: 'lantern',
    rot: phi,
    tilt: leanOf,
    size: lampOf,
    pos: (u: number): Vec3 => [0, 0, liftOf(u)],
    variation: 0,
    close: closing,
    fallback: 'none' as const,
  };
  fx.mesh({
    ...lantern, geometry: { kind: 'lathe', profile: baseProfile, segments: 14 },
    color: 'secondary', color2: 'gold', color3: 'accent', emissive: 0.12, rim: 0.5,
  });
  fx.mesh({
    ...lantern, geometry: { kind: 'lathe', profile: glassProfile, segments: 14 },
    color: 'gold', color2: 'core', color3: 'accent', emissive: 0.7, rim: 0.35,
  });
  fx.mesh({
    ...lantern, geometry: { kind: 'lathe', profile: capProfile, segments: 14 },
    color: 'secondary', color2: 'gold', color3: 'accent', emissive: 0.12, rim: 0.55,
  });
  fx.mesh({
    ...lantern, geometry: { kind: 'extrude', outline: handleOutline, depth: 0.07, bevel: 0.012 },
    color: 'accent', color2: 'secondary', color3: 'gold', emissive: 0.08, rim: 0.4,
  });

  // The wick flame inside the glass.
  fx.shape(lanternFlame, {
    name: 'flame', dur: 3, close: closing,
    pos: (u: number): Vec3 => onAxis(u, FLAME_H),
    size: [
      (u: number) => lampOf(u) * 0.135 * (solid ? 1 : 0.9 + 0.1 * bright(u)) * grow(u),
      (u: number) => lampOf(u) * 0.27 * (solid ? 1 : 0.86 + 0.14 * bright(u)) * grow(u),
    ],
    color: 'accent', color2: 'gold', color3: 'core',
    glow: 0.5,
    alpha: solid ? 1 : bright,
    p: { flat },
  });

  // Warm dust drifting in the light above the stretched patch.
  fx.field({
    name: 'motes', sprite: 'mote', dur: 3, close: { size: keys([0, 1], [0.4, 1], [0.82, 0]) },
    rate: motes * fx.intensity / MOTE_LIFE,
    life: [0.9, MOTE_LIFE],
    from3d: {
      shape: 'box', w: reach * k * 0.95, h: 0.78, d: reach * k * 0.5,
      at: [reach * k * 0.46 * dirX, 0.55, -reach * k * 0.46 * dirY],
    },
    speed: [0.03, 0.12],
    gravity: -0.06,
    drag: 0.6,
    size: [0.032, 0.07],
    sizeOver: (u: number) => 1 - 0.35 * u,
    alphaOver: fade(0.22, 0.35),
    color: ['core', 'gold', 'accent'],
    glow: 0.9,
    flow: { strength: 0.1, z: 0.05, scale: 0.7, scroll: 0.6 },
  });

  // A real light where the lamp stands, for hosts that light the scene.
  const midT = lean * (0.6 + 0.4 * 0.6);
  const midL = lampSize * k;
  const lightPos: Vec3 = [
    midL * dirX * Math.sin(midT) * LIGHT_H,
    midL * BASE_R * Math.sin(midT) + midL * Math.cos(midT) * LIGHT_H,
    -midL * dirY * Math.sin(midT) * LIGHT_H,
  ];
  fx.light({
    name: 'flame', dur: 3, pos: lightPos, color: 'gold',
    radius: reach * k * 1.1,
    intensity: (u: number) => 0.9 * bright(u),
  });

  fx.sound('hum', { loop: true, volume: 0.14 });
}

export default defineEffect({
  id: 'light.leaning-lantern',
  title: 'Leaning lantern',
  category: 'light',
  use: 'Place a tipped storm lantern at a campsite or quiet corner as it leans and stretches a long amber patch of light across the ground.',
  find: {
    en: ['leaning lantern stretches warm light', 'tilted lantern long amber patch of light', 'lantern leaning over spilling warm light', 'leaning storm lantern glow', 'warm lantern light stretched on the ground'],
    zh: ['歪斜的提灯拉长暖光', '倾斜的灯笼洒出长光', '提灯倾斜拉长暖光', '斜靠提灯的琥珀色光斑', '歪斜提灯的暖光'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: 3,
  release: 0.6,
  center: [1.16, 0.46],
  extent: 1.88,
  extentMax: 2.75,
  kind: 'glow',
  objects: ['lantern'],
  params: {
    lean: { default: 0.5, min: 0.28, max: 0.68, about: 'How far the lantern tips from upright at its fullest lean, in radians.' },
    lampSize: { default: 1, min: 0.78, max: 1.26, about: 'Size of the lantern in units.' },
    reach: { default: 2.6, min: 1.7, max: 3.3, about: 'How far the stretched patch of light reaches from the lantern at its fullest, in units.' },
    width: { default: 0.72, min: 0.5, max: 0.98, about: 'Half-width of the amber pool near the lantern, in units.' },
    stretch: { default: 0.4, min: 0.12, max: 0.6, about: 'Share of the reach the light patch pulls back by at its shortest.' },
    flicker: { default: 0.12, min: 0.02, max: 0.3, about: 'Depth of the warm wick flicker on the light.' },
    motes: { default: 34, min: 0, max: 60, about: 'Dust motes drifting in the warm light; 0 for none.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Lean-and-stretch sways in each three-second cycle.' },
  },
  variants: {
    storm: {
      about: 'A heavy storm lantern leans far over and throws a long, wide, flickering amber spill across the ground.',
      colors: ['#ffb347', '#8a3b1f', '#ff7a2f', '#fff1c9'],
      params: { lean: 0.66, reach: 3.15, width: 0.94, flicker: 0.26, motes: 56, lampSize: 1.22, stretch: 0.52 },
    },
    watch: {
      about: 'A small blue watch lamp stays nearly upright and stretches only a short, steady pool of cool light.',
      colors: ['#9fdcff', '#274577', '#6fb4ff', '#f0fbff'],
      params: { lean: 0.32, reach: 2.1, width: 0.56, flicker: 0.04, motes: 14, lampSize: 0.88, stretch: 0.2 },
      speed: 0.8,
    },
    sweep: {
      about: 'The lantern rocks quickly three times a cycle, pumping its patch of amber light out and back in.',
      colors: ['#ffd580', '#6b2a1e', '#ff6b4a', '#fff6d8'],
      params: { cycles: 3, stretch: 0.58, lean: 0.55, reach: 2.35, width: 0.8, flicker: 0.05, motes: 28, lampSize: 0.94 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
