import { clamp01, defineEffect, ease, fade, type Fx } from '../../core/index.ts';
import { floorSpill, hangingTools, toolCast, workWall } from '../../shapes/tool-wall-stretch.ts';

type Key = 'stretch' | 'standoff' | 'lean' | 'sweep' | 'spread' | 'softness' | 'pool' | 'planks' | 'tools' | 'dust';

// Depth and lean factors for the four hanging tools (shared with shapes/tool-wall-stretch.ts).
const Z_FACTOR = [0.69, 1.0, 0.56, 0.41];
const LEAN_FACTOR = [0.95, 1.15, 0.85, 0.6];
const BOTTOM = [0.325, 0.348, 0.295, 0.23];

function build(fx: Fx<Key>) {
  const { stretch, standoff, lean, sweep, spread, softness, pool, planks, tools, dust } = fx.p as Record<Key, number>;
  const rows = Math.round(planks);
  const count = Math.max(2, Math.round(tools));
  const grain = fx.rand.range(1, 9);
  const radius = 2.5 * Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;

  // The deepest point of any hanging tool sets how close the lamp can come before its shadow blows up.
  let zMax = 0;
  for (let i = 0; i < 4; i += 1) {
    const zf = Z_FACTOR[i] as number;
    const lf = LEAN_FACTOR[i] as number;
    const bt = BOTTOM[i] as number;
    zMax = Math.max(zMax, standoff * (zf + lf * lean * bt));
  }
  const zLEnd = (zMax * stretch) / (stretch - 1);
  const zLStart = Math.max(1.6, zLEnd * 1.15);

  const arrive = (u: number): number => ease.outCubic(clamp01(u / 0.07));
  const depart = (u: number): number => 1 - ease.smooth(clamp01((u - 0.86) / 0.14));
  const grow = (u: number): number => arrive(u) * depart(u);
  const half = (u: number): number => radius * grow(u);
  const scale = (u: number): number => grow(u) * Math.sqrt(fx.intensity);

  // Lamp pass: a low work lamp glides left and down, stretching every tool shadow across the planks.
  const travel = (u: number): number => ease.smooth(clamp01((u - 0.045) / (sweep * 0.92)));
  const follow = (u: number): number => (calm ? 0.84 + 0.14 * travel(u) : travel(u));
  const lampX = (u: number): number => -0.26 - 1.38 * follow(u);
  const lampY = (u: number): number => 1.06 - 0.91 * follow(u);
  const lampZ = (u: number): number => zLStart * Math.pow(zLEnd / zLStart, follow(u));

  const umbraTone = fx.recoloured('shadow') ? 0.62 : 0.3;
  const floorTone = fx.recoloured('floorShade') ? 0.62 : 0.32;

  // 1. Grounded pool of contact shadow and warm spill at the foot of the wall (a floor layer in 3D).
  fx.shape(floorSpill, {
    name: 'floorShade', space: 'ground', pos: (u) => [0, 0.03 * scale(u)],
    size: [(u) => 2.2 * scale(u), (u) => 0.46 * scale(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { lamp: (u) => lampX(u) / 0.95, warm: (u) => 0.4 + 0.6 * follow(u), tone: floorTone },
  });

  // 2. The timber plank wall, raked by the warm pool of lamplight.
  fx.shape(workWall, {
    name: 'wall', pos: (u) => [0, 0.67 * half(u)], size: half,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { rows, grain, lx: lampX, ly: lampY, pool },
  });

  // 3. Cast shadows: each tool projected along the 3D ray from the lamp onto the wall plane.
  const cast = {
    name: 'shadow', pos: (u: number): [number, number] => [0, 0.67 * half(u)], size: half,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
  } as const;
  const castParams = { lx: lampX, ly: lampY, zL: lampZ, spread, standoff, lean, count, softness, rows, grain };
  fx.shape(toolCast, { ...cast, p: { ...castParams, tone: umbraTone, fringe: 1 } });
  fx.shape(toolCast, { ...cast, p: { ...castParams, tone: umbraTone, fringe: 0 } });

  // 4. The peg rail and the tools hanging from it, lit from the lamp's side.
  fx.shape(hangingTools, {
    name: 'tools', pos: (u) => [0, 0.67 * half(u)], size: half,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { lx: lampX, ly: lampY, spread, count, grain },
  });

  // 5. Dust motes drifting through the lamp beam in the volume in front of the wall.
  fx.field({
    name: 'dust', sprite: 'mote', at: 0.12, dur: 3.2, emit: 1.9,
    count: Math.max(1, Math.round(dust * fx.intensity)), life: [0.65, 1.1],
    from3d: { shape: 'box', at: [0, 1.72, 0.68], w: 3.7, h: 2.2, d: 0.85 },
    speed: [0.02, 0.11], dir: 0, spread: 3.14159, drag: 0.5, gravity: -0.05,
    size: [0.03, 0.062], sizeOver: (u) => 0.72 + 0.38 * u,
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.22, 0.32), glow: 0.85,
    flow: { strength: 0.05, scale: 0.55, scroll: 0.35, z: 0.03 },
  });

  fx.sound('whoosh', { at: 0.16 + 0.3 * sweep, volume: 0.12, pitch: 0.52 });
}

export default defineEffect({
  id: 'shadow.tool-wall-stretch',
  title: 'Tool shadows stretching across a wall',
  category: 'shadow',
  use: 'Place on a workshop wall to sweep a low work lamp past hanging tools and stretch their shadows across the planks.',
  find: {
    en: ['tool shadows stretching across wall', 'wrench and hammer shadows on a wooden wall', 'work lamp sweeping past hanging tools',
      'long shadow of a tool rack', 'saw and hammer silhouette shadows'],
    zh: ['工具影子在墙上拉长', '墙上挂着的工具投影', '灯光扫过工具架的长影', '扳手锤子墙上长影', '墙上工具的投影'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 3.8,
  extent: 2.5,
  center: [0, 1.675],
  kind: 'shadow',
  objects: ['wall', 'tools'],
  params: {
    stretch: { default: 2.0, min: 1.35, max: 2.7, about: 'Magnification of the longest tool shadow as the lamp comes low.' },
    standoff: { default: 0.16, min: 0.1, max: 0.22, about: 'How far the tools hang off the wall, which sets the shadow parallax.' },
    lean: { default: 1.0, min: 0.5, max: 1.3, about: 'How far the tool bottoms lean out, bending and lengthening their shadows.' },
    sweep: { default: 0.66, min: 0.42, max: 0.84, about: 'Fraction of the play over which the lamp glides down and left.' },
    spread: { default: 1.0, min: 0.96, max: 1.12, about: 'Spacing of the hanging tools along the peg rail.' },
    softness: { default: 0.03, min: 0.012, max: 0.06, about: 'Half-width of the soft penumbra around each tool shadow.' },
    pool: { default: 1.95, min: 1.45, max: 2.45, about: 'Radius of the lamp’s bright light pool across the planks.' },
    planks: { default: 7, min: 4, max: 11, about: 'Number of horizontal timber planks across the height of the wall.' },
    tools: { default: 4, min: 2, max: 4, about: 'How many tools hang from the rail.' },
    dust: { default: 56, min: 16, max: 96, about: 'Dust motes drifting through the lamp beam.' },
  },
  variants: {
    dusk: {
      about: 'A low amber lamp drags long, soft tool shadows up dark timber before fading.',
      colors: ['#e29a54', '#5d3340', '#ffd79a'], speed: 0.86,
      params: { stretch: 2.5, pool: 1.6, softness: 0.052, lean: 1.25, sweep: 0.78 },
    },
    noon: {
      about: 'A high bright lamp casts short, crisp shadows right beneath the tools.',
      colors: ['#f2e2b8', '#7b6a54', '#fff6d2'], speed: 1.12,
      params: { stretch: 1.4, pool: 2.35, softness: 0.012, sweep: 0.5, planks: 5, dust: 18 },
    },
    tightRow: {
      about: 'Just a saw and a hammer hang close together while a quick pass stretches both long.',
      speed: 1.28,
      params: { tools: 2, spread: 0.96, stretch: 2.25, pool: 1.7, dust: 22, sweep: 0.56 },
    },
    moonlit: {
      about: 'Cool blue moonlight climbs slowly over the planks and stretches thin shadow fingers.',
      colors: ['#83a7e0', '#2f3558', '#d2ecff'], speed: 0.78,
      params: { stretch: 2.35, pool: 1.55, softness: 0.04, lean: 0.75, tools: 3, sweep: 0.8 },
    },
  },
  build,
});
