import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pillarGeometry, slideShade, stairGeometry, stepContact } from '../../shapes/pillar-shadow-steps.ts';

type Param = 'steps' | 'tread' | 'rise' | 'pillars' | 'shaft' | 'pillarWidth' | 'shade' | 'softness' | 'lightAngle' | 'sweep' | 'dust';

const X_LEFT = -2.05;
const DEPTH = 1.1;

function scene(fx: Fx<Param>, calm: boolean): void {
  const { steps, tread, rise, pillars, shaft, pillarWidth, shade, softness, lightAngle, sweep, dust } = fx.p;
  const D = fx.duration;
  const S = Math.sqrt(fx.intensity);
  const nSteps = Math.max(2, Math.round(steps));
  const K = Math.max(1, Math.round(pillars));
  const t = tread * S;
  const r = rise * S;
  const H = nSteps * r;
  const xL = X_LEFT * S;
  const xTop = xL + (nSteps - 1) * t;
  const L = (0.85 + 0.42 * K) * S;
  const xR = xTop + L;
  const depth = DEPTH * S;
  const girth = pillarWidth * S;
  const shaftH = shaft * S;
  const hw = (xR - xL) * 0.5;
  const hh = H * 0.5;
  const cx = (xL + xR) * 0.5;
  const PAD = 1.14;

  // Rise into the scene on the first frames and fold away cleanly at the end, in every theme.
  const open = (u: number): number => ease.out(clamp01(u / (calm ? 0.14 : 0.085)));
  const close = (u: number): number => ease.smooth(clamp01((0.975 - u) / 0.145));
  const alive = (u: number): number => open(u) * close(u);
  const reveal = (u: number): number => ease.smooth(clamp01(u / 0.09)) * ease.smooth(clamp01((0.972 - u) / 0.14));
  // The sun swings lower across the play, so the shade bands steepen into a shallow sweep down the flight.
  const sun = (u: number): number => ease.inOut(clamp01((u - 0.05) / Math.max(sweep, 0.1)));
  const slant = (u: number): number => calm ? 1 + lightAngle + 0.8 : 1 + lightAngle + 1.95 * (1 - sun(u));
  const shadeW = shade * S * (1 + 0.1 * fx.rand.range(-1, 1));
  const soft = softness * S;

  // Pillars stand along the landing, staggered in depth across the stair block; each gets a softly varied turn of form.
  const slot = (L - 0.42 * S) / K;
  const xs: number[] = [];
  const anchors: [number, number, number, number] = [0, 0, 0, 0];
  for (let i = 0; i < K; i += 1) {
    const base = xTop + 0.21 * S + (i + 0.5) * slot + 0.028 * S * fx.rand.range(-1, 1);
    xs.push(base);
    anchors[i] = base;
  }
  const away = (i: number): number =>
    S * (K > 1 ? (i / (K - 1) - 0.5) * 0.56 : 0) + 0.016 * S * fx.rand.range(-1, 1);

  // The stone flight: an extruded staircase block with its stepped front face turned to the viewer.
  fx.mesh({
    name: 'steps', geometry: stairGeometry(xL, xR, nSteps, t, r, depth), dur: D,
    size: (u: number) => H * alive(u), pos: (u: number) => [cx, 0, 0], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.42, emissive: 0.05, fallback: 'none',
  });

  for (let i = 0; i < K; i += 1) {
    const x = xs[i] as number;
    const z = away(i);
    const g = girth * (1 + 0.07 * fx.rand.range(-1, 1));
    const h = shaftH * (1 + 0.055 * fx.rand.range(-1, 1));
    fx.mesh({
      name: 'pillars', geometry: pillarGeometry(g, h), dur: D,
      size: (u: number) => h * alive(u),
      pos: (u: number) => [cx + (x - cx) * alive(u), z * alive(u), H * alive(u)], variation: 0,
      color: 'accent', color2: 'primary', color3: 'secondary',
      rim: 0.52, emissive: 0.06, fallback: 'none',
    });
  }

  // The cast shadows lie on the stepped face just in front of it, clipped to the stair silhouette. Painted with the
  // palette's deeper role and darkened in the shader so a recolour reaches them while they stay shade.
  fx.shape(slideShade, {
    name: 'shadows', dur: D,
    pos: (u: number) => [cx, hh * alive(u), depth * 0.5 * alive(u) + 0.012],
    size: [(u: number) => hw * PAD * alive(u), (u: number) => hh * PAD * alive(u)],
    facing: 'upright', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      steps: nSteps, tread: t, rise: r, xL, xR,
      a0: anchors[0], a1: anchors[1], a2: anchors[2], a3: anchors[3],
      pillars: K, shade: shadeW, slant: (u: number) => slant(u), soft, pad: PAD,
      reveal: (u: number) => reveal(u),
    },
  });

  // A soft contact shadow pools on the floor at the foot of the block.
  fx.shape(stepContact, {
    name: 'shadows', space: 'ground', dur: D, pos: (u: number) => [cx, -0.22 * S * alive(u), 0.012],
    size: [(u: number) => hw * 0.94 * alive(u), (u: number) => 0.38 * S * alive(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { soft: 0.18, fill: 0.8 },
  });

  // Dust hanging in the low sunlight over the steps, drifting slowly down.
  const motes = Math.round(dust * fx.intensity);
  if (motes > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', at: 0.2, dur: D - 0.7, emit: D * 0.3, count: motes,
      life: [0.6, 1.25], from3d: { shape: 'box', at: [cx, H * 0.62 + 0.35 * S, 0.15], w: (xR - xL) * 0.78, h: H * 1.15, d: depth * 1.1 },
      dir: Math.PI * 0.92, spread: 1.7, speed: [0.03, 0.14], gravity: 0.22, drag: 1.25,
      size: [0.03 * S, 0.062 * S], sizeOver: keys([0, 0.6], [0.2, 1], [1, 0.25]),
      alphaOver: keys([0, 0], [0.14, 0.85], [0.72, 0.75], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.85,
      flow: { strength: 0.07, scale: 0.5, scroll: 0.4, z: 0.03 },
    });
  }

  fx.sound('whoosh', { at: D * (calm ? 0.3 : 0.42), volume: 0.13, pitch: 0.5 });
}

export default defineEffect({
  id: 'shadow.pillar-shadow-steps',
  title: 'Pillar shadows sliding down steps',
  category: 'shadow',
  use: 'Place over a stone stair flight with pillars on its landing to show long pillar shadows sliding down the steps as the sun lowers.',
  find: {
    en: ['pillar shadows sliding down steps', 'colonnade shadow sweeping down stone stairs', 'column shadows stepping down staircase', 'long shade bands sliding over stair treads'],
    zh: ['柱子影子滑下台阶', '廊柱阴影顺着台阶下滑', '石阶上的柱影', '柱子的长影滑下楼梯'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 3,
  center: [0.085, 1.55],
  extent: 2.5,
  extentMax: 4.15,
  kind: 'shadow',
  objects: ['steps', 'pillars'],
  params: {
    steps: { default: 5, min: 3, max: 6, about: 'Number of stone steps in the flight.' },
    tread: { default: 0.54, min: 0.42, max: 0.66, about: 'Depth of each step from riser to riser.' },
    rise: { default: 0.3, min: 0.22, max: 0.4, about: 'Height of each step.' },
    pillars: { default: 3, min: 1, max: 4, about: 'Number of pillars standing on the top landing.' },
    shaft: { default: 1.6, min: 0.95, max: 2.05, about: 'Height of each pillar above the landing.' },
    pillarWidth: { default: 0.105, min: 0.07, max: 0.14, about: 'Thickness of each pillar shaft.' },
    shade: { default: 0.34, min: 0.16, max: 0.56, about: 'Width of each pillar shadow band.' },
    softness: { default: 0.08, min: 0.02, max: 0.22, about: 'Width of the shadow penumbra edge.' },
    lightAngle: { default: 0.34, min: 0.16, max: 0.85, about: 'How high the sun ends before the shadows slide all the way down; smaller keeps a long low-sun sweep.' },
    sweep: { default: 0.8, min: 0.5, max: 0.95, about: 'Fraction of the play over which the sun swings and the shadows slide.' },
    dust: { default: 16, min: 0, max: 32, about: 'Dust motes drifting in the sunlight; 0 for none.' },
  },
  variants: {
    dusk: {
      about: 'A low amber sun draws long soft shadows far down the flight.',
      colors: ['#ffb066', '#8c3f2e', '#ffe2b0'], speed: 0.8,
      params: { lightAngle: 0.18, sweep: 0.9, shade: 0.44, shaft: 1.5, dust: 24 },
    },
    midday: {
      about: 'A high sun keeps short, crisp shadows close to the pillars with dustless air.',
      speed: 1.3,
      params: { lightAngle: 0.85, shade: 0.2, softness: 0.025, pillars: 2, shaft: 1, dust: 0 },
    },
    colonnade: {
      about: 'A dense row of four pillars casts broad bands down a longer flight.',
      speed: 0.95,
      params: { pillars: 4, steps: 6, tread: 0.5, rise: 0.27, shaft: 1.65, shade: 0.3 },
    },
    moonlit: {
      about: 'Cool blue moonlight turns the pillar shadows long and soft.',
      colors: ['#9fc4ff', '#40559c', '#eef6ff'], speed: 0.85,
      params: { lightAngle: 0.2, softness: 0.16, shade: 0.4, dust: 18 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
