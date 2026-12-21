import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { lyingDog, treeShade } from '../../shapes/shaded-dog-thumps.ts';

type Params = 'thumps' | 'power' | 'puffs' | 'puffSize' | 'spread' | 'linger' | 'grit' | 'shade' | 'tail';

/** 2 s: a whole number of drawings at 12 and 15 a second. Every beat's dust has settled before the next cycle. */
const PERIOD = 2;
const RELEASE = 0.62;
/** Everything shrinks shut over the first third of the release, so a stepped theme has no ghost and no pop. */
const SHUT = (u: number): number => Math.max(0, 1 - u / 0.34);
/** Half height of the dog's quad in effect units at intensity 1; its width is ASPECT times that. */
const DOG_H = 0.54;
const DOG_ASPECT = 2.3;
/** Where the thumping hind paw meets the dust, in local dog units (x scaled by DOG_H). */
const PAW_LOCAL = 1.80;

/** Both versions share one builder; `calm` is reduced motion: the paw barely lifts and the dust drifts out slowly. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { thumps, power, puffs, puffSize, spread, linger, grit, shade, tail } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const n = Math.max(1, Math.round(thumps));
  const beat = PERIOD / n;
  // Seeded choices made once per play, so two plays never show the same dog or the same dust fan.
  const turnSeed = fx.rand.range(0.0, 6.283);
  const ear = fx.rand.range(0.82, 1.14);
  const tailSeed = fx.rand.range(0.86, 1.18);
  const lean = fx.rand.range(-0.18, 0.18);
  const hh = DOG_H * k;
  const hw = hh * DOG_ASPECT;
  const pawX = PAW_LOCAL * hh;
  const pawZ = 0.04 * k;
  const motionK = calm ? 0.62 : 1;

  /** Beat phase inside the period, 0 at each thump's landing and rising toward the next one. */
  const beatF = (u: number): number => {
    const x = u * n;
    return x - Math.floor(x);
  };
  /** Height of the hind paw above the dust: it lifts after a landing and drops onto the ground on the beat. */
  const pawLift = (u: number): number => {
    const f = beatF(u);
    const full = Math.min(1.15, 0.7 + 0.3 * power) * (calm ? 0.42 : 1);
    if (f < 0.14) return ease.outCubic(f / 0.14) * full;
    if (f < 0.8) return full * (1 - 0.1 * Math.sin((f - 0.14) * 5.2));
    return full * (1 - ease.inCubic((f - 0.8) / 0.2));
  };
  /** The tail lifts and flicks a little with each thump. */
  const tailUp = (u: number): number => {
    const f = beatF(u);
    const wag = Math.sin(Math.PI * f) ** 2;
    return Math.min(1.2, tail * tailSeed * (0.22 + 0.78 * wag) * (calm ? 0.7 : 1));
  };
  const swing = (u: number): number => {
    const f = beatF(u);
    return ear * (0.92 + 0.08 * Math.sin(Math.PI * f)) * (calm ? 0.9 : 1);
  };

  // ---- shade: a wide dappled tree shadow lying on the dusty floor under and around the dog
  fx.shape(treeShade, {
    name: 'shade', space: 'ground', pos: [0.12 * k, 0.04 * k],
    size: [1.95 * shade * k, 0.82 * shade * k],
    color: 'secondary', color2: 'accent', glow: 0, alpha: 0.64,
    p: { turn: turnSeed, leaf: 1 },
    close: { size: SHUT, alpha: SHUT },
  });

  // ---- dog: the hound lying in the shade, its hind paw lifting and slapping the dust on every beat
  fx.shape(lyingDog, {
    name: 'dog', pos: [0, hh], size: [hw, hh],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { lift: pawLift, tail: tailUp, ear: swing, bounce: (u) => Math.min(1, pawLift(u) * 0.85) },
    close: { size: SHUT, alpha: SHUT },
  });

  // ---- fine dust hanging in the air of the shaded patch, catching what light falls through the leaves
  fx.field({
    name: 'motes', sprite: 'mote', rate: 13 * fx.intensity, life: [0.8, 1],
    from3d: { shape: 'box', w: 1.9 * k, h: 0.9 * k, d: 1.5 * k, at: [0.12 * k, 0.52 * k, 0] },
    from: { shape: 'box', w: 1.9 * k, h: 0.9 * k, at: [0.12 * k, 0.52 * k] },
    speed: [0.015, 0.075], drag: 0.5, gravity: 0.005 * k, tilt: 0.12, dragZ: 0.4,
    flow: { strength: 0.055 * motionK, scale: 0.7, scroll: 0.55, z: 0.025 },
    size: [0.02, 0.046], sizeOver: keys([0, 0.35], [0.3, 1], [0.75, 0.82], [1, 0]),
    alphaOver: flat ? undefined : fall(0.25), color: ['core', 'accent', 'primary'], glow: 0.45,
    close: { size: SHUT, alpha: SHUT },
  });

  for (let i = 0; i < n; i += 1) {
    const at = i * beat;
    const wobble = Math.sin(i * 2.4 + turnSeed) * 0.06;
    const reach = spread * Math.pow(power, 0.55) * k;
    const weight = 0.9 + 0.14 * Math.sin(i * 1.9 + turnSeed);

    // ---- thumpRings: the small ring of pressed dust spreading over the floor from the paw on each landing
    const win = Math.min(0.42, beat * (calm ? 0.9 : 0.72)) / PERIOD;
    const q = (u: number): number => clamp01(u / win);
    fx.shape(ring, {
      name: 'thumpRings', at, dur: PERIOD, space: 'ground', pos: [pawX, 0.02 * k],
      size: [
        (u) => 1.06 * reach * weight * (0.5 + 0.5 * ease.outCubic(q(u))),
        (u) => 0.43 * reach * weight * (0.5 + 0.5 * ease.outCubic(q(u))),
      ],
      color: 'accent', color2: 'core', glow: 0.12,
      p: {
        radius: (u) => 0.14 + 0.74 * ease.outCubic(q(u)),
        width: (u) => 0.34 * (1 - ease.out(u < win ? q(u) : 1)),
      },
      alpha: (u) => {
        const v = q(u);
        return v < 1 ? Math.min(1, v / 0.08) * (1 - v * v) : 0;
      },
      close: { size: SHUT, alpha: SHUT },
    });

    // ---- puffs: small clouds of pale dust kicked up and fanning out in 3D from under the paw
    const puffCount = Math.max(1, Math.round(puffs * fx.intensity));
    const puffLife = beat * linger;
    fx.sprites({
      name: 'puffs', at, dur: PERIOD, sprite: 'puff', count: puffCount, emit: 0.045,
      from: { shape: 'disc', at: [pawX + wobble * 0.1, 0.055 * k], r: 0.11 * k },
      flight: { from3d: { shape: 'sphere', at: [pawX, 0.055 * k, pawZ], r: 0.10 * k }, dragZ: 2.4, flowZ: 0.05 },
      dir: Math.PI / 2 + lean * 0.5, spread: 2.6,
      speed: [0.55 * reach * motionK, 1.55 * reach * motionK * weight],
      drag: 2.3, gravity: -0.24 * motionK,
      life: [puffLife * 0.52, puffLife],
      size: [0.14 * puffSize * k, 0.28 * puffSize * k],
      sizeOver: keys([0, 0.58], [0.18, 1], [0.72, 1.08], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0], [0.08, 0.92], [0.72, 0.78], [1, 0]),
      rot: [0, 6.283], spin: calm ? [-0.25, 0.25] : [-1.1, 1.1],
      color: ['core', 'accent', 'accent'], glow: 0.06,
      close: { size: SHUT, alpha: SHUT },
    });

    // ---- grit: loose grains and crumbs thrown out on each landing, arcing up and falling back through the air
    if (grit > 0) {
      const gritCount = Math.max(1, Math.round(grit * fx.intensity));
      fx.sprites({
        name: 'grit', at, dur: PERIOD, sprite: 'mote', count: gritCount, emit: 0.03,
        from: { shape: 'disc', at: [pawX, 0.045 * k], r: 0.08 * k },
        flight: { from3d: { shape: 'sphere', at: [pawX, 0.05 * k, pawZ], r: 0.07 * k }, dragZ: 1.1 },
        dir: Math.PI / 2 + lean, spread: 2.0,
        speed: [1.35 * reach * motionK, 2.9 * reach * motionK],
        drag: 1.1, gravity: 7.5,
        life: [Math.max(0.14, beat * linger * 0.3), Math.max(0.2, beat * linger * 0.52)],
        size: [0.028 * k, 0.062 * k], aspect: [1, 1.4],
        sizeOver: keys([0, 1], [0.72, 1], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.35,
        close: { size: SHUT, alpha: SHUT },
      });
    }

    // Each landing is heard as a soft paw thump and felt as the faintest shake.
    fx.sound('step', { at, pitch: 0.6 + 0.05 * (i % 2), volume: 0.34 * Math.min(1.2, 0.7 + 0.3 * power) });
    fx.feel({ at, shake: 0.055 * power * weight });
  }
}

export default defineEffect({
  id: 'ambient.shaded-dog-thumps',
  title: 'Shaded dog thumps',
  category: 'ambient',
  kind: 'vapour',
  objects: ['dog', 'shade'],
  use: 'A dog lying in the shade of a tree idly thumps its hind paw on the dusty ground, kicking up small dust puffs on a slow beat. Play it on the ground under a resting animal and stop it when it gets up.',
  find: {
    en: ['shaded dog thumping dusty ground', 'dog thumping paw in shade', 'lying dog kicking up dust', 'resting hound dust puffs', 'dog scratching dust', 'sleepy dog thumps', 'dusty ground under tree'],
    zh: ['树荫下狗用后腿拍打地面', '趴着的狗踢起尘土', '狗蹬地扬尘', '狗在阴影里拍地', '尘土小团', '有节奏的狗蹬地'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.08,
  extent: 1.75,
  center: [0, 0.35],
  extentMax: 2.55,
  params: {
    thumps: { default: 3, min: 2, max: 6, about: 'Paw thumps in each two-second cycle, rounded to a whole number: more thumps make a quicker, tighter rhythm.' },
    power: { default: 1, min: 0.55, max: 1.5, about: 'How hard the paw hits: stronger thumps throw bigger, faster puffs and wider rings.' },
    puffs: { default: 6, min: 2, max: 10, about: 'Puffs of dust kicked up on each thump, rounded to a whole number.' },
    puffSize: { default: 1, min: 0.6, max: 1.7, about: 'Size of the dust puffs: small ones read as a fine haze, big ones as heavy clouds.' },
    spread: { default: 0.85, min: 0.45, max: 1.35, about: 'How wide the dust fan and the ground ring spread out from the paw.' },
    linger: { default: 1, min: 0.45, max: 1, about: 'How long a puff hangs before settling, as a share of one beat; 0.45 settles quickly, 1 lingers until the next thump.' },
    grit: { default: 6, min: 0, max: 14, about: 'Loose grains and crumbs kicked out on each thump; 0 for none.' },
    shade: { default: 1, min: 0.6, max: 1.4, about: 'How far the dappled pool of tree shade spreads across the ground around the dog.' },
    tail: { default: 1, min: 0.4, max: 1.5, about: 'How high the tail lifts and flicks with each thump.' },
  },
  variants: {
    pup: {
      about: 'A tiny puppy in a small patch of shade thumps quickly, lifting fine little puffs with barely any grit.',
      params: { thumps: 5, power: 0.75, puffs: 4, puffSize: 0.62, spread: 0.7, grit: 1, shade: 0.62, tail: 1.45 },
      scale: 0.76,
    },
    bigHound: {
      about: 'A heavy old hound lands two slow slams per cycle, throwing broad dusty clouds and a thick shower of grit.',
      params: { thumps: 2, power: 1.45, puffs: 9, puffSize: 1.45, spread: 1.15, linger: 0.9, grit: 12, shade: 1.28, tail: 0.6 },
      scale: 1.18, shake: 1.8,
    },
    redEarth: {
      about: 'Rust-red dry earth under a low sun, with bigger puffs and lots of grit from a wide shade.',
      colors: ['#c4743e', '#7e4526', '#f0a35e', '#ffe3b5'],
      params: { puffs: 8, puffSize: 1.25, spread: 1.14, grit: 10, shade: 1.12, tail: 1.1 },
    },
    coolNight: {
      about: 'A cooler blue night under a deep shade: slow, small puffs hang in the air and the tail barely moves.',
      colors: ['#8aa4d6', '#3c4a78', '#c8d8ff', '#f2f6ff'],
      speed: 0.82, volume: 0.65,
      params: { thumps: 3, power: 0.82, puffs: 4, puffSize: 0.86, spread: 0.64, linger: 1, grit: 3, shade: 1.35, tail: 0.45 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
