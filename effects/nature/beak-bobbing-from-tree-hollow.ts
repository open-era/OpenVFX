import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { barkGrain, barkTrunk, birdPeek, treeHollow } from '../../shapes/beak-bobbing-tree-hollow.ts';

type Param = 'bobs' | 'nod' | 'peek' | 'beakLength' | 'birdSize' | 'hollowSize' | 'trunkHeight' | 'chips' | 'motes';

// How many pecks fit in one two-second loop. The layer period is DURATION / bobs: 2, 1 or 2/3 seconds, each a whole
// number of drawings in the stepped themes.
const DURATION = 2;
const RELEASE = 0.5;
// The hollow shape's hole is 0.60 uv wide; the layer's half-size is hollowSize / HOLE_UV.
const HOLE_UV = 0.60;

/** How far the bird is out of the hole at per-pecks phase u: risen quickly, held, tucked away before the seam. */
function peekOut(u: number): number {
  const rise = ease.outCubic(clamp01(u / 0.20));
  const drop = ease.inCubic(clamp01((u - 0.74) / 0.18));
  return rise * (1 - drop);
}

/** Shared builder for the full and reduced-motion plays; `calm` softens the nod and the rise. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const D = fx.duration;
  const bobs = Math.max(1, Math.round(p.bobs));
  const bobDur = D / bobs;
  const k = Math.sqrt(fx.intensity);
  const energy = calm ? 0.42 : 1;
  const outAmp = p.peek * (calm ? 0.82 : 1);
  const out = (u: number): number => outAmp * peekOut(u);
  // Two quick nods while the bird is out, both zero at the ends of the poke so the loop closes cleanly.
  const sway = (u: number): number => clamp01((u - 0.16) / 0.60);
  const wave = (u: number): number => Math.sin(TAU * 2 * sway(u));
  const nodAt = (u: number): number => p.nod * out(u) * (wave(u) * energy - 0.12);
  const reachAt = (u: number): number => p.beakLength * (0.55 + 0.45 * clamp01(out(u)));
  const sizeAt = (u: number): number => p.birdSize * (0.45 + 0.55 * out(u));
  // The bird shape puts its head centre at uv (-0.48, 0.02), so position the quad to keep the head in the hollow.
  const headAt = (u: number): Vec2 => [
    0.02 + 0.04 * out(u),
    0.03 + 0.10 * out(u) + 0.06 * wave(u) * energy * clamp01(out(u)),
  ];
  const posAt = (u: number): Vec2 => {
    const s = sizeAt(u);
    const [hx, hy] = headAt(u);
    return [hx + 0.48 * s, hy - 0.02 * s];
  };

  // Seeded variation shared by the layers, so the bark, the feather scallops and the eye stay stable per play.
  const seed = fx.rand.next();
  const grain = fx.rand.range(0, 13);
  const windPhase = fx.rand.range(0, TAU);

  const closeAll = { size: keys([0, 1], [0.38, 0], [1, 0]) };
  const closeParticles = { size: keys([0, 1], [0.34, 0], [1, 0]) };

  const H = p.trunkHeight;
  const rTrunk = 0.22 * H;
  // The 3D trunk column sits just behind the effect plane in a 3D scene, and its base is lowered so that the flat
  // view (which looks down 30 degrees at ground meshes) keeps the trunk centred on the hollow.
  const back = rTrunk + 0.13;
  const zPos = -0.5 * H - 0.57735 * back;
  const hollowR = p.hollowSize / HOLE_UV;

  // 1. The tree trunk: a real upright cylinder mesh in three dimensions, with a 2D bark fallback for hosts without meshes.
  fx.mesh({
    name: 'trunk', geometry: 'column', count: 1, variation: 0,
    pos: [0, back, zPos], size: H, rot: 0, tilt: 0, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'secondary', color2: 'accent', color3: 'primary', rim: 0.55, emissive: 0.08, alpha: 1, close: closeAll,
    fallback: {
      shape: barkTrunk,
      spec: {
        pos: [0, 0], size: [0.3667 * H, 0.5716 * H],
        color: 'secondary', color2: 'accent', color3: 'primary', glow: 0, p: { seed: grain }, close: closeAll,
      },
    },
  });

  // 1b. Wavy bark furrows and sunlit ridges laid over the column's front face, inside its silhouette.
  fx.shape(barkGrain, {
    name: 'trunk', pos: [0, 0], size: [0.22 * H, 0.543 * H],
    color: 'secondary', color2: 'secondary', color3: 'primary', glow: 0,
    p: { seed: grain }, close: closeAll,
  });

  // 2. The dark hollow opening and its raised bark collar, on the trunk face.
  fx.shape(treeHollow, {
    name: 'hollow', pos: [0, 0], size: hollowR,
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    p: { piece: 0, seed }, close: closeAll,
  });

  // 3. The pointed beak, drawn before the head so its base tucks under the head's front feathers. It bobs up and down.
  fx.shape(birdPeek, {
    name: 'beak', dur: bobDur, pos: posAt, size: sizeAt,
    color: 'core', color2: 'secondary', color3: 'primary', glow: 0.06,
    p: { piece: 1, nod: nodAt, reach: reachAt, seed: grain }, close: closeAll,
  });

  // 4. The bird's round head, crest and bright eye, rising out of the hollow with the beak.
  fx.shape(birdPeek, {
    name: 'head', dur: bobDur, pos: posAt, size: sizeAt,
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.04,
    p: { piece: 0, nod: nodAt, reach: reachAt, seed: grain }, close: closeAll,
  });

  // 5. The lower lip of the bark collar, over the bird, so the head and beak come out of the hole.
  fx.shape(treeHollow, {
    name: 'hollow', pos: [0, 0], size: hollowR,
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    p: { piece: 1, seed }, close: closeAll,
  });

  // 6. Bark chips knocked loose at the hollow's mouth on every poke, tumbling out in three dimensions under gravity.
  if (p.chips > 0) {
    fx.field({
      name: 'chips', sprite: 'shard', dur: bobDur, count: p.chips * fx.intensity,
      emit: bobDur * 0.32,
      from3d: { shape: 'box', at: [0.34, 0.02, 0.10], w: 0.18, h: 0.32, d: 0.14 },
      dir: 0.30, spread: 1.25, tilt: 0.35,
      speed: [0.3, 1.0 * k], gravity: 2.9, gravityZ: -0.7, drag: 0.45,
      life: [0.30, 0.62],
      size: [0.028, 0.062], aspect: [1.3, 2.4], sizeOver: u => 1 - 0.9 * u * u,
      rot: [0, TAU], spin: [-8, 8],
      alphaOver: u => Math.min(1, u * 8) * (1 - u * u),
      color: ['core', 'accent', 'primary'], glow: 0.3, close: closeParticles,
    });
  }

  // 7. Fine dust motes drifting out of the hollow in all directions, rising slowly on a trace of warm air.
  if (p.motes > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', rate: p.motes * fx.intensity,
      life: [0.5, 1],
      from3d: { shape: 'sphere', at: [0.10, 0.02, 0.12], r: 0.24 },
      dir: Math.PI / 2, spread: 1.7, tilt: 0.35,
      speed: [0.05 * k, 0.22 * k], gravity: -0.30, gravityZ: 0.08, drag: 0.5,
      flow: { strength: 0.16, scale: 0.7, scroll: 0.6, z: 0.08 },
      size: [0.024, 0.052], sizeOver: u => 0.7 + 0.3 * Math.sin(Math.PI * u),
      alphaOver: u => Math.sin(Math.PI * u) * 0.92,
      color: ['core', 'accent', 'primary'], glow: 0.55, close: closeParticles,
    });
  }

  // A soft woodland breeze and a dry click for each poke in the first loop.
  for (let i = 0; i < bobs; i += 1) {
    fx.sound('click', { at: (i + 0.20) * bobDur, pitch: 1.35 + 0.07 * i, volume: 0.26 });
  }
  fx.sound('wind', { loop: true, volume: 0.12, pitch: 1.25 + 0.05 * Math.sin(windPhase) });
}

export default defineEffect({
  id: 'nature.beak-bobbing-from-tree-hollow',
  title: 'Beak bobbing from tree hollow',
  category: 'nature',
  use: 'Play over a tree trunk, hollow log or fence post when a bird peeks its head out of a hole and bobs its beak, bringing a woodland prop to life.',
  find: {
    en: ['beak bobbing from tree hollow', 'bird peeking out of tree hole', 'bird head popping from hollow', 'woodpecker peeking from hollow trunk', 'bird bobbing in tree hollow'],
    zh: ['树洞里探出鸟喙', '小鸟从树洞探头', '啄木鸟从树洞探头', '树洞里的鸟头上下点动', '鸟从树洞探出头'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.6,
  extentMax: 1.9,
  kind: 'figure',
  objects: ['trunk', 'hollow'],
  params: {
    bobs: { default: 2, min: 1, max: 3, about: 'Number of pecks in each two-second loop, rounded to a whole number.' },
    nod: { default: 0.48, min: 0.16, max: 0.72, about: 'How far the beak swings up and down on each bob, in radians.' },
    peek: { default: 1, min: 0.45, max: 1.35, about: 'How far the bird rises and swells out of the hollow as it peeks.' },
    beakLength: { default: 1, min: 0.65, max: 1.35, about: 'Length of the pointed beak.' },
    birdSize: { default: 0.64, min: 0.48, max: 0.82, about: 'Half-size of the bird head in units; a bigger bird fills more of the hollow.' },
    hollowSize: { default: 0.32, min: 0.24, max: 0.4, about: 'Radius of the dark hollow opening in the trunk, in units.' },
    trunkHeight: { default: 2.9, min: 2.4, max: 3.4, about: 'Height of the bark trunk column in units.' },
    chips: { default: 14, min: 0, max: 30, about: 'Bark chips knocked loose on each poke; 0 for none.' },
    motes: { default: 10, min: 0, max: 24, about: 'Dust motes drifting out of the hollow per second; 0 for none.' },
  },
  variants: {
    eager: {
      about: 'A bright gold-and-orange woodpecker pecks three times a loop with a long, fast-swinging beak and a shower of chips.',
      colors: ['#ffcf5c', '#8a4b1e', '#ff6a3d', '#fff3c4'],
      params: { bobs: 3, nod: 0.62, beakLength: 1.2, chips: 24 },
    },
    shy: {
      about: 'A slow muted-green bird peeks out once a loop with a small gentle nod and only a few falling chips.',
      colors: ['#b8c6a8', '#55624a', '#d9e0c4', '#f4f7e8'],
      speed: 0.85,
      params: { bobs: 1, nod: 0.16, peek: 0.62, beakLength: 0.82, chips: 5, motes: 6 },
    },
    chick: {
      about: 'A tiny soft-yellow chick with a short pale beak and barely any bark chips.',
      colors: ['#ffe08a', '#b07d3a', '#ffb347', '#fff7d6'],
      params: { birdSize: 0.5, beakLength: 0.7, nod: 0.34, chips: 4, motes: 5 },
    },
    dusk: {
      about: 'A dusky blue-violet bird that peeks slowly out of a wide hollow surrounded by drifting dust.',
      colors: ['#7c8cff', '#2f3560', '#b48cff', '#eae6ff'],
      params: { bobs: 1, nod: 0.26, peek: 1.15, beakLength: 0.85, hollowSize: 0.38, chips: 8, motes: 20 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
