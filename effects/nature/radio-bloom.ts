import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { radioMast, radioTree, radioWave } from '../../shapes/radio-bloom.ts';

type Params = 'height' | 'spread' | 'waveSpeed' | 'waveReach' | 'waves' | 'bloom' | 'petals' | 'pollen';

const DURATION = 3.0;
const T0 = 0.12;
const UP = Math.PI / 2;

interface TreeSpec {
  x: number;
  z: number;
  h: number;
  halfH: number;
  halfW: number;
  bloomAt: number;
}

/** Both normal and reduced-motion versions come from here, so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, spread, waveSpeed, waveReach, bloom, petals, pollen } = fx.p;
  const k = 0.9 + 0.1 * Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const rings = Math.max(1, Math.min(5, Math.round(fx.p.waves)));

  // Mast: a slim lattice tower with its emitter at the top.
  const mastH = 1.75 * height;
  const halfM = mastH / 1.72;
  const tipY = 0.9419 * mastH;

  // Trees stand in a staggered 3D grove on both sides of the mast; the outer pair is taller and farther out.
  const makeTree = (x: number, z: number, h: number): TreeSpec => {
    const halfH = h / 1.72;
    const crownY = 0.756 * h;
    const dist = Math.hypot(x, tipY - crownY);
    return { x, z, h, halfH, halfW: halfH * 1.02, bloomAt: T0 + dist / waveSpeed };
  };
  const innerA = makeTree(-0.56 * spread, 0.52, 1.02);
  const innerB = makeTree(0.56 * spread, -0.48, 1.02);
  const outerA = makeTree(-spread, -0.55, 1.38);
  const outerB = makeTree(spread, 0.45, 1.38);
  const trees: TreeSpec[] = [outerA, outerB, innerA, innerB];

  // Wave front in effect units: radius = (t - T0) * waveSpeed, as a share of waveReach.
  const frontAt = (t: number): number => Math.min(1.1, Math.max(0, ((t - T0) * waveSpeed) / waveReach));
  const waveEnd = T0 + (1.1 * waveReach) / waveSpeed;
  const waveDur = Math.min(DURATION, waveEnd);
  const easesOut = keys([0, 0], [0.06, 0.84], [0.12, 1], [0.86, 1], [0.94, 0.42], [0.985, 0], [1, 0]);

  const pulseAt = (u: number): number => 0.36 + 0.64 * (1 - Math.min(1, frontAt(u * DURATION) / 1.1));

  // ---- 1. Soft bloom halo behind each crown as the wave passes (soft themes); flat themes get a burst in front.
  const bloomDur = 0.85;
  if (soft) {
    for (const t of trees) {
      fx.shape(glow, {
        name: 'blooms',
        at: t.bloomAt,
        dur: bloomDur,
        pos: [t.x, 0.756 * t.h, t.z + 0.04],
        facing: 'upright',
        size: (u) => {
          const o = ease.outCubic(Math.min(1, u * 2.0));
          return (0.68 + 0.44 * bloom) * t.halfW * 1.18 * (0.62 + 0.5 * o);
        },
        color: 'accent',
        color2: 'core',
        glow: 0.86,
        alpha: keys([0, 0], [0.14, 0.85], [0.52, 0.62], [1, 0]),
        p: { radius: 1, power: 2.1 },
      });
    }
  }

  // ---- 2. The trees: sprout from the ground, sway gently, swell and open blossoms when the wave arrives, sink at the end.
  for (const t of trees) {
    const phase = fx.rand.next();
    const openDur = calm ? 0.62 : 0.42;
    const bloomAt = t.bloomAt;
    const grow = easesOut;
    const sizeK = k;
    fx.shape(radioTree, {
      name: 'trees',
      dur: DURATION,
      pos: (u) => [t.x, 0.86 * t.halfH * grow(u), t.z],
      facing: 'upright',
      size: [
        (u) => t.halfW * grow(u) * sizeK,
        (u) => t.halfH * grow(u) * sizeK,
      ],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft ? 0.18 : 0,
      p: {
        bloom: (u) => {
          const x = Math.max(0, Math.min(1, (u * DURATION - bloomAt) / openDur));
          return calm ? ease.smooth(x) : ease.outCubic(x);
        },
        sway: (u) =>
          calm ? 0 : Math.sin(u * DURATION * TAU * 0.72 + phase * TAU) * 0.036 * Math.sin(Math.min(1, u / 0.92) * Math.PI),
        petalSize: bloom,
        phase,
      },
    });
  }

  // ---- 3. The mast itself (object): crossed lattice tower planes with the glowing emitter at the tip.
  for (const [facing, g] of [['upright', soft ? 0.3 : 0], [[1, 0, 0] as [number, number, number], 0]] as const) {
    fx.shape(radioMast, {
      name: 'mast',
      dur: DURATION,
      pos: (u) => [0.0, 0.86 * halfM * easesOut(u) * k, 0],
      facing,
      size: (u) => halfM * easesOut(u) * k,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: g,
      p: { pulse: (u) => pulseAt(u) },
    });
  }
  fx.light({
    name: 'mast',
    pos: [0, tipY * k],
    color: 'accent',
    radius: waveReach * 1.2,
    intensity: keys([0, 0], [0.04, 0.3], [0.09, 1.5], [0.18, 1.15], [0.42, 0.55], [0.62, 0], [1, 0]),
  });

  // ---- 4. Flat themes: crisp blossom burst in front of each crown as the wave lands.
  if (!soft) {
    for (const t of trees) {
      fx.shape(burst, {
        name: 'blooms',
        at: t.bloomAt,
        dur: 0.66,
        pos: [t.x, 0.756 * t.h, t.z + 0.04],
        facing: 'upright',
        size: (0.55 + 0.30 * bloom) * t.halfW * 0.95,
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: keys([0, 0], [0.16, 0.72], [0.34, 1], [0.68, 0.82], [1, 0]),
          spikes: 6,
          sharp: 1.45,
          inner: 0.14,
          jitter: 0.32,
        },
      });
    }
  }

  // ---- 5. Crossed expanding rings of broadcast light from the antenna tip, sweeping over the 3D grove.
  const waveQuad = waveReach * 1.12;
  const waveY = tipY * k;
  for (const [facing, a, g] of [
    ['upright', soft ? 0.62 : 1, calm ? 0.35 : 0.56],
    [[1, 0, 0] as [number, number, number], soft ? 0.45 : 1, 0.35],
  ] as const) {
    fx.shape(radioWave, {
      name: 'waves',
      dur: waveDur,
      pos: [0, waveY, 0],
      facing,
      size: waveQuad,
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      alpha: a,
      glow: soft ? g : 0,
      p: {
        front: (u) => frontAt(u * waveDur),
        count: rings,
        gap: 0.14,
        width: 0.020 * Math.min(1.3, Math.max(0.8, 2.4 / waveReach)),
        floor: -waveY / waveQuad,
        span: 1 / 1.12,
      },
    });
  }

  // ---- 6. Petals and rising pollen from every blooming crown.
  for (const t of trees) {
    const crownY = 0.756 * t.h;
    const petalAt = Math.min(t.bloomAt + 0.16, DURATION - 0.65);
    const maxL = Math.min(1.05, Math.max(0.35, DURATION - 0.16 - petalAt));
    const ss = 0.82 + 0.22 * bloom;
    fx.sprites({
      name: 'petals',
      at: petalAt,
      dur: 0.10 + maxL + 0.03,
      sprite: 'petal',
      count: Math.max(1, Math.round(petals * fx.intensity)),
      emit: 0.10,
      life: [0.62 * maxL, maxL],
      from: { shape: 'disc', r: t.halfW * 0.55, at: [t.x, crownY] },
      depthOffset: (pt) => t.z + (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.3 * t.halfW,
      speed: calm ? [0.4, 0.95] : [0.65, 1.75],
      gravity: 1.35,
      drag: 2.5,
      wobble: calm ? { amp: 0.03, freq: 1.4 } : { amp: 0.13, freq: 3.2 },
      size: [0.062 * ss, 0.098 * ss],
      aspect: [1.25, 1.75],
      rot: [0, TAU],
      spin: calm ? [-0.8, 0.8] : [-3.8, 3.8],
      sizeOver: keys([0, 0.15], [0.14, 1], [0.76, 0.86], [1, 0]),
      alphaOver: fade(0.08, 0.30),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.62 : 0.14,
    });

    const pollenAt = Math.min(t.bloomAt + 0.10, DURATION - 0.55);
    const maxP = Math.min(1.15, Math.max(0.35, DURATION - 0.15 - pollenAt));
    fx.sprites({
      name: 'pollen',
      at: pollenAt,
      dur: 0.08 + maxP + 0.03,
      sprite: 'mote',
      count: Math.max(1, Math.round(pollen * fx.intensity)),
      emit: 0.08,
      life: [0.68 * maxP, maxP],
      from: { shape: 'box', w: t.halfW * 1.05, h: t.halfH * 0.85, at: [t.x, crownY] },
      depthOffset: (pt) => t.z + (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.32 * t.halfW,
      dir: UP,
      spread: 0.95,
      speed: calm ? [0.18, 0.5] : [0.28, 0.72],
      gravity: -0.95,
      drag: 1.3,
      wobble: calm ? { amp: 0.03, freq: 1.4 } : { amp: 0.12, freq: 2.6 },
      size: [0.056, 0.09],
      sizeOver: keys([0, 0], [0.22, 1], [0.74, 0.84], [1, 0]),
      alphaOver: fade(0.12, 0.32),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.9 : 0.2,
    });
  }

  // ---- Sounds: the mast hums, a pulse leaves, and the two pairs of trees chime as they flower.
  const innerBloom = T0 + Math.hypot(innerA.x, tipY - 0.756 * innerA.h) / waveSpeed;
  const outerBloom = T0 + Math.hypot(outerA.x, tipY - 0.756 * outerA.h) / waveSpeed;
  fx.sound('hum', { at: 0, volume: 0.26, pitch: 1.1 });
  fx.sound('charge', { at: T0, volume: 0.3, pitch: 1.2 });
  fx.sound('sparkle', { at: Math.min(DURATION - 0.2, innerBloom + 0.06), volume: 0.42 });
  fx.sound('chime', { at: Math.min(DURATION - 0.2, outerBloom + 0.06), volume: 0.34 });
}

export default defineEffect({
  id: 'nature.radio-bloom',
  title: 'Radio bloom',
  category: 'nature',
  use: 'Play at a radio mast in a grove when a broadcast pulse of light sweeps outward and makes nearby trees burst into blossom.',
  find: {
    en: [
      'radio light waves bloom trees',
      'radio waves blooming trees',
      'broadcast wave blossoming grove',
      'radio mast blooming forest',
      'signal waves make trees flower',
      'radio tower spring bloom',
    ],
    zh: ['无线电光波催开树木', '广播波束催开树林', '电波让树开花', '电台光波满树花开'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  center: [0, 2.0],
  extentMax: 3.3,
  elemental: false,
  kind: 'rings',
  objects: ['mast', 'trees'],
  params: {
    height: { default: 1, min: 0.72, max: 1.35, about: 'Height of the radio mast relative to the trees.' },
    spread: { default: 1.45, min: 1.05, max: 1.95, about: 'Distance of the outer pair of trees from the mast.' },
    waveSpeed: { default: 1.8, min: 1.35, max: 2.6, about: 'How fast the light waves travel outward in units per second.' },
    waveReach: { default: 2.4, min: 2.25, max: 3.0, about: 'Distance the widest light wave travels from the antenna in units.' },
    waves: { default: 3, min: 1, max: 5, about: 'Number of concentric light wave rings sent out, rounded to a whole number.' },
    bloom: { default: 1, min: 0.65, max: 1.4, about: 'Size of the blossom clusters that open on each tree.' },
    petals: { default: 10, min: 4, max: 20, about: 'Petals shed by each tree as it blossoms.' },
    pollen: { default: 14, min: 5, max: 26, about: 'Glowing pollen motes rising from each blooming crown.' },
  },
  variants: {
    springPink: {
      about: 'A warm pink spring grove where large blossoms and thick pollen drift up slowly after a gentle wave.',
      colors: ['#ff86b8', '#6d2f56', '#ffe27a', '#fff4f0'],
      params: { bloom: 1.35, petals: 16, pollen: 20, waveSpeed: 1.5 },
    },
    nightSignal: {
      about: 'A cool blue night broadcast sends five fast, wide rings across the grove and only a few pale petals fall.',
      colors: ['#5bc8ff', '#1c3a72', '#a98bff', '#f0fbff'],
      params: { waveSpeed: 2.4, waveReach: 2.95, waves: 5, petals: 5, pollen: 8, bloom: 0.9 },
    },
    miniGrove: {
      about: 'A compact green grove with a short mast and a single quiet wave that opens small fresh flowers.',
      colors: ['#8dff9e', '#26614b', '#f7ff8f', '#f6fff0'],
      params: { height: 0.74, spread: 1.06, waveReach: 2.25, waves: 1, waveSpeed: 1.4, bloom: 1.05, petals: 5, pollen: 6 },
    },
    electricBloom: {
      about: 'A tall mast fires five vivid magenta waves that make the trees flash bright with huge glowing blossoms.',
      colors: ['#ff6ad5', '#5a2a8c', '#7dfcff', '#fff2ff'],
      glow: 1.2,
      params: { height: 1.32, waves: 5, waveSpeed: 2.1, bloom: 1.3, petals: 7, pollen: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
