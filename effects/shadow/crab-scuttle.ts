import { clamp01, defineEffect, ease, fade, fall } from '../../core/index.ts';
import { crabShadow, poolShade, sunlitFloor } from '../../shapes/crab-scuttle.ts';

type Params =
  | 'crabSize' | 'steps' | 'jagged' | 'crossing' | 'pinch'
  | 'reach' | 'grit' | 'slant' | 'motes';

const DURATION = 2.8;
const TAU = 2 * Math.PI;
/** Quad half-size over the sunlit pool's radius: leaves the ragged edge clear of the quad border. */
const SPAN = 1.18;
const PATCH = 1 / SPAN;
/** World size of one crab-unit, relative to the crab's nominal silhouette radius. */
const CRAB = 1.45;
/** Furthest reach of the crab's silhouette in crab units, including legs, pincers and teeth. */
const QMAX = 1.12;
/** Seconds of the play before the scuttle starts, as a share of duration. */
const ENTRY = 0.05;

function draw(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean): void {
  const { crabSize, steps, jagged, crossing, pinch, reach, grit, slant, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = reach * k;
  const S = SPAN * R;
  const cw = CRAB * crabSize * k;
  const glide = R * 1.16 + 1.21 * cw;
  const phase = fx.rand.angle();
  const gait0 = fx.rand.range(0, TAU);
  const cross = Math.max(0.3, crossing);
  const dart = calm ? 0.22 : 0.85;
  const moveT = (u: number): number => clamp01((u - ENTRY) / cross);
  // Scuttle: quick darts between brief pauses, legs cycling once per step.
  const prog = (u: number): number => {
    const t = moveT(u);
    return t - dart * Math.sin(TAU * steps * t) / (TAU * steps);
  };
  const gait = (u: number): number => gait0 + TAU * steps * moveT(u);
  const cx = (u: number): number => -glide + 2 * glide * prog(u);
  const cy = (u: number): number => slant * R * 0.55 * (2 * prog(u) - 1);
  const snap = (u: number): number => 0.10 + 0.90 * Math.abs(Math.cos(gait(u)));
  const tail = (u: number): number => 1 - ease.smooth(clamp01((u - 0.87) / 0.13));
  const openLead = calm ? 0.17 : 0.055;
  const open = (u: number): number => ease.smooth(clamp01(u / openLead)) * tail(u);

  // 1. Ragged ring of ground shade, then the ragged pool of sunlight it hugs; both open as the play starts
  //    and close after the crab has gone.
  fx.shape(poolShade, {
    name: 'floor', space: 'ground', dur: DURATION,
    size: (u: number) => S * open(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: calm ? 0.05 : 0.2,
    p: { patch: PATCH, mottle: 1, phase, width: 0.075 },
  });
  fx.shape(sunlitFloor, {
    name: 'floor', space: 'ground', dur: DURATION,
    size: (u: number) => S * open(u),
    color: 'primary', color2: 'core', color3: 'accent',
    glow: calm ? 0.1 : 0.35,
    p: { patch: PATCH, mottle: 1, phase },
  });

  // 2. Jagged cast shadow of the scuttling crab, falling only inside the sunlit pool.
  fx.shape(crabShadow, {
    name: 'shadow', space: 'ground', dur: DURATION,
    size: (u: number) => S * tail(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: calm ? 0.05 : 0.12,
    p: {
      scale: cw / S,
      travel: (u: number) => cx(u) / S,
      drift: (u: number) => cy(u) / S,
      gait: (u: number) => gait(u),
      snap,
      jag: jagged,
      gap: pinch,
      patch: PATCH,
      mottle: 1,
      phase,
    },
  });

  // 3. Sand grains kicked loose by the scuttling legs at stations along the crossing.
  const stations = [0.30, 0.44, 0.56, 0.68] as const;
  const sandCalm = calm ? 0.55 : 1;
  const per = Math.max(1, Math.round((grit * fx.intensity) / stations.length));
  for (const t of stations) {
    const u = ENTRY + cross * t;
    const at = u * DURATION;
    fx.sprites({
      name: 'sand', sprite: 'mote', at, dur: 0.85,
      count: per, emit: calm ? 0.19 : 0.12,
      from: { shape: 'point', at: [cx(u) + 0.12 * cw, cy(u) - 0.05 * cw] },
      dir: 2.15, spread: 1.85,
      speed: [0.5 * sandCalm, 1.75 * sandCalm],
      gravity: 5.2, drag: 2.4,
      life: [0.3, 0.52],
      size: [0.035, 0.07], sizeOver: fall(0.45), alphaOver: fade(0.06, 0.4),
      aspect: [1, 2.4], spin: [-6, 6],
      color: ['core', 'primary', 'accent'], glow: 0.35,
    });
  }

  // 4. Dust motes floating in the sunbeam over the lit floor.
  const driftCalm = calm ? 0.5 : 1;
  fx.sprites({
    name: 'motes', sprite: 'mote', at: DURATION * 0.04, dur: DURATION * 0.6,
    count: Math.max(1, Math.round(motes * fx.intensity)), emit: DURATION * 0.42,
    from: { shape: 'disc', r: R * 0.68 },
    dir: Math.PI / 2, spread: 1.5,
    speed: [0.08 * driftCalm, 0.34 * driftCalm],
    gravity: [-0.11, -0.03], drag: 0.35,
    life: [0.7, 1.35],
    size: [0.028, 0.06], aspect: [1, 1.5], spin: [-1.5, 1.5],
    alphaOver: fade(0.18, 0.55),
    color: ['accent', 'core', 'primary'], glow: 0.95,
  });

  // 5. Small leg ticks where the crab scuttles over the light.
  fx.sound('step', { at: DURATION * (ENTRY + cross * 0.2), volume: 0.3, pitch: 1.25 });
  fx.sound('tick', { at: DURATION * (ENTRY + cross * 0.52), volume: 0.2, pitch: 1.5 });
  fx.sound('step', { at: DURATION * (ENTRY + cross * 0.8), volume: 0.24, pitch: 1.1 });
}

export default defineEffect({
  id: 'shadow.crab-scuttle',
  title: 'Scuttling crab jagged shadow',
  category: 'shadow',
  use: 'Place on a sunlit floor whenever a crab skitters past, casting a jagged sideways shadow across the pool of light.',
  find: {
    en: ['scuttling crab jagged shadow', 'crab cast shadow crossing sunlit floor', 'serrated crab silhouette scuttling sideways', 'jagged crab shadow on ground', 'sideways crab shadow passing light'],
    zh: ['横行螃蟹的锯齿状影子', '螃蟹爬过阳光地面', '锯齿状蟹影掠地', '横向爬行的螃蟹影子', '蟹影穿过光斑'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 3.05,
  extentMax: 3.95,
  kind: 'shadow',
  objects: [],
  params: {
    crabSize: { default: 1, min: 0.65, max: 1.4, about: 'Size of the crab shadow relative to the sunlit patch.' },
    steps: { default: 3, min: 2, max: 5, about: 'Number of scuttling steps made across the light.' },
    jagged: { default: 1, min: 0.35, max: 1.8, about: 'Depth of the saw-toothed jags around the shell and claws.' },
    crossing: { default: 0.76, min: 0.55, max: 0.82, about: 'Fraction of the play spent scuttling across the light.' },
    pinch: { default: 1, min: 0.35, max: 1.7, about: 'How far the pincers gape open at their widest snap.' },
    reach: { default: 2.55, min: 1.7, max: 3.3, about: 'Radius of the sunlit patch on the floor.' },
    grit: { default: 16, min: 4, max: 32, about: 'Sand grains kicked loose by the scuttling legs.' },
    slant: { default: 0.16, min: -0.42, max: 0.42, about: 'Diagonal lean of the crossing path across the patch.' },
    motes: { default: 10, min: 3, max: 22, about: 'Dust motes drifting in the sunlight.' },
  },
  variants: {
    sunset: {
      about: 'A long amber evening shadow stretches diagonally across warm orange light.',
      colors: ['#ff9b52', '#7a2d3f', '#ffe1a1'],
      speed: 0.82,
      params: { slant: 0.38, jagged: 1.5, crossing: 0.82, crabSize: 1.18, pinch: 1.3, motes: 14 },
    },
    moonlit: {
      about: 'A big blue-grey crab shadow lurches slowly across cold moonlight with deep saw-tooth jags.',
      colors: ['#8fb8ff', '#292a63', '#d8eeff'],
      speed: 0.76,
      params: { jagged: 1.75, crabSize: 1.28, slant: -0.3, motes: 5, grit: 10, crossing: 0.8 },
    },
    hatchling: {
      about: 'A tiny young crab skitters quickly across the pool in many short steps.',
      speed: 1.32,
      params: { crabSize: 0.66, steps: 5, crossing: 0.62, grit: 8, jagged: 0.8, pinch: 0.7, motes: 8 },
    },
    broad: {
      about: 'A heavy wide crab plods slowly over a larger patch of light with wide snapping claws and scattered grit.',
      speed: 0.85,
      params: { crabSize: 1.38, reach: 3.05, steps: 2, slant: 0.04, jagged: 1.35, pinch: 1.6, grit: 30, motes: 6, crossing: 0.82 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
