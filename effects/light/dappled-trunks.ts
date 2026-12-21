import { defineEffect, fade, keys, type Fx } from '../../core/index.ts';
import { floorDapple, groveTrunk, sunShafts, trunkMist, trunkShadow } from '../../shapes/dappled-trunks.ts';

const params = {
  trunks: { default: 3, min: 2, max: 5, about: 'Number of upright tree trunks across the grove.' },
  girth: { default: 1, min: 0.65, max: 1.28, about: 'Thickness of each trunk and the root flare at its foot.' },
  height: { default: 3.25, min: 2.4, max: 3.9, about: 'Height of the trunks and of the curling mist in units.' },
  grove: { default: 1.5, min: 1, max: 1.62, about: 'Half the spread of the trunks across the grove in units.' },
  flicker: { default: 0.78, min: 0.15, max: 1, about: 'How strongly the sun patches open and close as leaves move.' },
  dapple: { default: 1.15, min: 0.7, max: 1.5, about: 'Size of the patches of sunlight on the forest floor.' },
  drift: { default: 0.55, min: 0.05, max: 1, about: 'How far each patch of light sways across the floor.' },
  slant: { default: 0.36, min: 0.12, max: 0.55, about: 'Sideways slant of the sunbeams and trunk shadows.' },
  beams: { default: 4, min: 2, max: 6, about: 'Number of sunbeams slanting down between the trunks.' },
  beamWidth: { default: 0.2, min: 0.12, max: 0.28, about: 'Half-width of each sunbeam in units.' },
  shadowLength: { default: 1.05, min: 0.5, max: 1.2, about: 'Reach of the trunk shadows across the ground in units.' },
  motes: { default: 12, min: 5, max: 28, about: 'Dust motes drifting through the sunbeams per second.' },
  mist: { default: 0.35, min: 0, max: 1, about: 'Strength of the wisps of mist curling up the trunks; 0 for none.' },
  curl: { default: 0.55, min: 0.15, max: 1, about: 'How widely the mist wisps wind around each trunk.' },
};

type Controls = keyof typeof params;

interface Tree {
  x: number;
  r: number;
  h: number;
  halfW: number;
  lean: number;
  seed: number;
}

const CLOSE = { size: keys([0, 1], [0.6, 0.86], [0.92, 0.1], [1, 0]) };

function scene(fx: Fx<Controls>, calm: boolean): void {
  const { trunks, girth, height, grove, flicker, dapple, drift, slant, beams, beamWidth, shadowLength, motes, mist, curl } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(trunks);
  const base = 0.06 * k;

  const trees: Tree[] = [];
  for (let i = 0; i < n; i += 1) {
    const lane = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const x = grove * k * lane * fx.rand.range(0.84, 0.99);
    const r = 0.26 * girth * k * fx.rand.range(0.82, 1.16);
    const h = height * k * fx.rand.range(0.88, 1);
    trees.push({ x, r, h, halfW: 0.64 * girth * k, lean: fx.rand.range(-0.1, 0.1) * k, seed: fx.rand.next() });
  }
  const cols = (pick: (t: Tree) => number): [number, number, number, number, number] => {
    const out: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    trees.forEach((t, i) => { if (i < 5) out[i] = pick(t); });
    return out;
  };
  const xs = cols(t => t.x);
  const rs = cols(t => t.r);

  const motion = calm ? 0.3 : 1;
  const effFlicker = flicker * (calm ? 0.35 : 1);
  const effDrift = drift * (calm ? 0.2 : 1);
  const flat = fx.look.solid > 0;

  // Sunlit patches on the floor, under everything else.
  fx.shape(floorDapple, {
    name: 'dapple', space: 'ground', pos: [0, 0.25 * k], size: [2.7 * k, 1.15 * k],
    color: 'gold', color2: 'core', color3: 'accent', glow: 0.62, close: CLOSE,
    p: { seed: fx.rand.next(), size: dapple * k, flicker: effFlicker, drift: effDrift, fill: 0.78 },
  });

  // Long trunk shadows across the ground.
  const dirX = 0.42 + 0.3 * slant;
  const dirY = -Math.sqrt(Math.max(0.05, 1 - dirX * dirX));
  fx.shape(trunkShadow, {
    name: 'shadows', space: 'ground', pos: [0, -0.3 * k], size: [3.2 * k, 1.45 * k],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, close: CLOSE,
    p: {
      count: n, x0: xs[0], x1: xs[1], x2: xs[2], x3: xs[3], x4: xs[4],
      r0: rs[0], r1: rs[1], r2: rs[2], r3: rs[3], r4: rs[4],
      footY: 0.36 * k, dirX, dirY, length: shadowLength * k,
      seed: fx.rand.next(),
    },
  });

  // Slanted shafts of sunlight in the air, behind the trunks.
  fx.shape(sunShafts, {
    name: 'sunbeams', pos: [0, 2.1 * k], size: [2.8 * k, 2 * k],
    color: 'gold', color2: 'core', color3: 'accent', glow: 0.72, close: CLOSE,
    p: { count: Math.round(beams), slant, width: beamWidth * k * (flat ? 0.75 : 1), seed: fx.rand.next(), flicker: calm ? 0.18 : effFlicker * 0.8 },
  });

  // The upright trunks themselves.
  const pad = 0.2 * k;
  for (const t of trees) {
    fx.shape(groveTrunk, {
      name: 'trunks', pos: [t.x, base + t.h * 0.5], size: [t.halfW, t.h * 0.5 + pad],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: CLOSE,
      p: { radius: t.r, lean: t.lean, taper: 0.42, bark: 1, seed: t.seed, rim: 1, pad },
    });
  }

  // Dust motes drifting through the shafts.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [1, 2],
    from: { shape: 'box', at: [0, 1.6 * k], w: grove * k * 2 + 0.8 * k, h: 2.2 * k },
    dir: Math.PI / 2, spread: 0.9, speed: calm ? [0.02, 0.06] : [0.04, 0.15],
    gravity: -0.16 * k, drag: 0.55,
    wobble: { amp: calm ? 0.02 : 0.07, freq: calm ? 0.8 : 1.4 },
    size: [0.038 * k, 0.08 * k], sizeOver: fade(0.2, 0.35), alphaOver: fade(0.15, 0.42),
    color: ['core', 'gold', 'primary'], glow: 0.9,
    close: { size: keys([0, 1], [0.18, 0.55], [0.34, 0], [1, 0]) },
  });

  // Wisps of mist curling up around the trunks.
  fx.shape(trunkMist, {
    name: 'mist', pos: [0, 2.1 * k], size: [2.95 * k, 2.1 * k],
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.18, close: CLOSE,
    p: {
      count: n, x0: xs[0], x1: xs[1], x2: xs[2], x3: xs[3], x4: xs[4],
      base, height: height * k * 0.94, strength: mist, curl, seed: fx.rand.next(), climb: calm ? 0 : motion,
    },
  });

  fx.sound('wind', { loop: true, volume: 0.15, pitch: 0.86 });
}

export default defineEffect({
  id: 'light.dappled-trunks',
  title: 'Flickering sunlight between trunks',
  category: 'light',
  use: 'Place at the foot of a sunlit grove to let dappled sunlight flicker across the forest floor between the long trunk shadows.',
  find: {
    en: ['sunlight flickering across tree trunks', 'dappled sunlight on forest floor', 'flickering sun patches between trunks', 'trunk shadows with dappled light', 'sunlit forest grove'],
    zh: ['阳光在树干间闪烁', '林间地面斑驳的光斑', '树干影间的阳光', '树影斑驳的森林', '透过树冠的光斑'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.55,
  extent: 3.3,
  center: [0, 1.45],
  kind: 'lightcast',
  objects: ['trunks'],
  params,
  variants: {
    barkMist: {
      about: 'Thick pale wisps of mist curl up the trunks through the dimmed dapple, for a cool damp morning grove.',
      colors: ['#cfe8ff', '#89a9d6', '#f4fbff'],
      params: { mist: 1, curl: 1, flicker: 0.25, drift: 0.2, beams: 2, beamWidth: 0.13, dapple: 0.85, motes: 6, height: 3.6 },
      parts: { motes: { off: true } },
    },
    amberDusk: {
      about: 'Low amber sunlight slants long across the grove and stretches the trunk shadows far over the floor.',
      colors: ['#ffb347', '#d95f2b', '#ffe6a8'], speed: 0.85,
      params: { slant: 0.52, shadowLength: 1.18, height: 3.7, flicker: 0.95, drift: 0.8, dapple: 1.4, mist: 0.2, motes: 26 },
    },
    highNoon: {
      about: 'A high sun throws short shadows and small bright dapples close around each trunk.',
      colors: ['#ffe38a', '#e0b24a', '#fffbe6'],
      params: { slant: 0.14, shadowLength: 0.55, dapple: 0.82, flicker: 0.55, drift: 0.3, height: 3.5, beamWidth: 0.15, motes: 9 },
    },
    gusty: {
      about: 'A restless gust sends rapid flickering patches racing between the trunks and dust swirling through the shafts.',
      speed: 1.3,
      params: { flicker: 1, drift: 1, motes: 28, beams: 6, beamWidth: 0.23, curl: 0.85, mist: 0.4 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
