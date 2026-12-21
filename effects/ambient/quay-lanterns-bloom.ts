import { clamp01, defineEffect, ease, fade, TAU, type Fx } from '../../core/index.ts';
import {
  quayEmbankment, quayHaloBloom, quayHaloGlow, quayLanterns, quayPosts, quayReflections,
} from '../../shapes/quay-lanterns-bloom.ts';

type Param = 'count' | 'size' | 'span' | 'recede' | 'bloom' | 'halo' | 'reflection' | 'motes' | 'sway';

/** Whole effect, seconds. */
const DUR = 4.8;
/** Seconds before the nearest lantern begins to bloom. */
const LEAD = 0.25;
/** Seconds a single lantern takes to flare up. */
const FLARE = 0.55;
/** Seconds of the closing fade at the end. */
const FADE = 0.6;
/** Coping line of the quay in effect units: its height at the near end and at the far end of the row. */
const Y_NEAR = -0.95;
const Y_FAR = 0.55;
/** Thickness of the stone wall below the coping and of the lit lip above it, in units. */
const WALL = 0.26;
const LIP = 0.09;

/** One shared builder, so the reduced-motion version cannot drift from the full one. */
function scene(fx: Fx<Param>, calm: boolean): void {
  const { count, size, span, recede, bloom, halo, reflection, motes, sway } = fx.p;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.round(count));
  const farScale = 1 - 0.78 * recede;
  const seedShift = fx.rand.range(0, 4.3);
  const fadeOut = (u: number): number => 1 - ease.inOut(clamp01((u * DUR - (DUR - FADE)) / FADE));
  // Soft styles fade the shapes by alpha; flat styles zoom the whole scene out by shrinking its quads.
  const zoom = (u: number): number => (flat ? fadeOut(u) : 1);
  const softAlpha = (u: number): number => (flat ? 1 : fadeOut(u));

  /** Brightness of one lamp `t` seconds after its ignition: a fast flare with a warm overshoot, then a steady glow. */
  const litAt = (t: number): number => {
    if (t <= 0) return 0;
    const r = ease.outCubic(Math.min(1, t / FLARE));
    if (calm) return r;
    const over = 0.26 * Math.sin(Math.PI * Math.min(1, t / (FLARE * 1.7))) * Math.min(1, t / (FLARE * 0.5));
    return r * (1 + over);
  };
  const litShare = (u: number): number => {
    let sum = 0;
    for (let i = 0; i < n; i += 1) sum += clamp01(litAt(u * DUR - (LEAD + (i / (n - 1)) * bloom)));
    return sum / n;
  };

  const sizeScaled = size * k;
  const maxSz = sizeScaled * 1.06;
  const farSz = maxSz * farScale;
  const nearCy = Y_NEAR + 1.16 * maxSz;
  const farCy = Y_FAR + 1.16 * farSz;
  const waterNear = Y_NEAR - WALL;
  const waterFar = Y_FAR - WALL;
  const pad = 0.08;

  // Bounding quads for each single-draw layer, all centred on the origin so the flat ending zooms evenly.
  const lanHalfW = span + maxSz * 1.2 + pad;
  const lanHalfH = Math.max(Math.abs(nearCy) + maxSz * 1.2, Math.abs(farCy) + farSz * 1.2) + pad;
  const postHalfW = span + maxSz * 0.8 + pad;
  const postHalfH = Math.max(
    Math.abs(Y_NEAR + 2.31 * maxSz), Math.abs(Y_FAR + 2.31 * farSz),
    Math.abs(Y_NEAR + 0.01 * maxSz), Math.abs(Y_FAR + 0.01 * farSz),
  ) + pad;
  const haloHalfW = span + maxSz * halo * 1.2 + pad;
  const haloHalfH = Math.max(Math.abs(nearCy) + maxSz * halo * 1.2, Math.abs(farCy) + farSz * halo * 1.2) + pad;
  const reflHalfW = span + maxSz * 1.2 + pad;
  const reflHalfH = Math.max(
    Math.abs(waterNear), Math.abs(waterFar),
    Math.abs(waterNear - reflection * 1.9 * maxSz), Math.abs(waterFar - reflection * 1.9 * farSz),
  ) + pad;

  const common = { count: n, span, recede, size: sizeScaled, bloom, sway, calm: calm ? 1 : 0 };

  // The stone embankment running away along the quay.
  const quayHalfW = span + 0.9;
  const quayHalfH = 2.1;
  fx.shape(quayEmbankment, {
    name: 'quay',
    size: [(u) => quayHalfW * zoom(u), (u) => quayHalfH * zoom(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.12,
    alpha: softAlpha,
    p: {
      halfW: quayHalfW, halfH: quayHalfH,
      y0: (Y_NEAR + Y_FAR) / 2,
      slope: (Y_FAR - Y_NEAR) / (2 * span),
      wall: WALL, lip: LIP, seed: seedShift,
      show: 1,
      heat: (u) => 0.4 + 0.6 * litShare(u),
    },
  });

  // Reflections ripple on the water beneath the quay wall.
  fx.shape(quayReflections, {
    name: 'reflections',
    size: [(u) => reflHalfW * zoom(u), (u) => reflHalfH * zoom(u)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.35,
    alpha: softAlpha,
    p: { ...common, reflection, halfW: reflHalfW, halfH: reflHalfH },
  });

  // The halo bloom sits behind each lantern: a soft glow in soft styles, a clean petal bloom in flat styles.
  fx.shape(flat ? quayHaloBloom : quayHaloGlow, {
    name: 'halos',
    size: [(u) => haloHalfW * zoom(u), (u) => haloHalfH * zoom(u)],
    color: 'accent', color2: 'primary', glow: 0.85,
    alpha: softAlpha,
    p: { ...common, halo, halfW: haloHalfW, halfH: haloHalfH },
  });

  // Posts stand in front of the bloom, then the paper lanterns sway in front of their own posts.
  fx.shape(quayPosts, {
    name: 'posts',
    size: [(u) => postHalfW * zoom(u), (u) => postHalfH * zoom(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
    alpha: softAlpha,
    p: { ...common, halfW: postHalfW, halfH: postHalfH },
  });
  fx.shape(quayLanterns, {
    name: 'lanterns',
    size: [(u) => lanHalfW * zoom(u), (u) => lanHalfH * zoom(u)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
    alpha: softAlpha,
    p: { ...common, halfW: lanHalfW, halfH: lanHalfH },
  });

  // Warm motes drifting up from the row as it blooms.
  const moteN = Math.round(motes * fx.intensity);
  if (moteN > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      count: moteN,
      at: LEAD + 0.05,
      emit: Math.min(2.4, bloom + 0.35),
      life: [0.85, 1.55],
      from: { shape: 'line', from: [-span * 0.88, 0.1], to: [span * 0.88, 0.8] },
      dir: Math.PI / 2,
      spread: 0.8,
      speed: [0.12, 0.4],
      gravity: -0.26,
      drag: 0.35,
      size: [0.035, 0.075],
      aspect: [1, 1.5],
      rot: [0, TAU],
      spin: [-1.1, 1.1],
      color: ['core', 'accent', 'primary'],
      alphaOver: fade(0.12, 0.5),
      sizeOver: (v) => 0.85 + 0.35 * Math.sin(Math.PI * v),
      glow: 0.9,
      wobble: { amp: 0.04 + 0.1 * sway, freq: 2.2 + 1.4 * sway },
    });
  }

  fx.sound('shimmer', { volume: 0.26, pitch: 0.86 });
  fx.sound('sparkle', { at: LEAD + bloom * 0.55, volume: 0.22, pitch: 1.06 });
}

export default defineEffect({
  id: 'ambient.quay-lanterns-bloom',
  title: 'Quay lantern bloom',
  category: 'ambient',
  use: 'Place at the middle of an evening waterfront to send a wave of light along a receding row of paper lanterns, their halos and reflections blooming down the quay.',
  find: {
    en: ['lanterns bloom along a quay', 'evening waterfront lantern row', 'paper lanterns receding along a quay', 'harbour lights bloom in sequence', 'dusk quay lantern reflections'],
    zh: ['傍晚码头灯笼次第亮起', '江边灯笼倒影', '灯笼沿码头绽放', '黄昏码头灯排', '纸灯笼倒影'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DUR,
  extent: 3.55,
  center: [-0.15, -0.73],
  extentMax: 5.45,
  kind: 'lamprow',
  objects: ['quay', 'posts', 'lanterns'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'How many paper lanterns hang along the quay, rounded to a whole number.' },
    size: { default: 0.62, min: 0.44, max: 0.78, about: 'Half-size of the nearest lantern; the rest shrink with distance.' },
    span: { default: 2.3, min: 1.8, max: 3, about: 'Half the length of quay the row of lanterns runs along, in units.' },
    recede: { default: 0.68, min: 0.2, max: 0.9, about: 'How much smaller the farthest lantern is than the nearest; 0.2 is nearly level, 0.9 tiny in the distance.' },
    bloom: { default: 1.9, min: 0.5, max: 2.8, about: 'Seconds the bloom wave takes to travel from the nearest lantern to the farthest.' },
    halo: { default: 1.7, min: 1, max: 2.2, about: 'Reach of each lantern\'s warm halo, relative to the lantern size.' },
    reflection: { default: 1.35, min: 0.6, max: 2, about: 'Length of each lantern\'s reflection on the water, relative to its size.' },
    motes: { default: 12, min: 0, max: 28, about: 'Drifting warm motes around the lanterns; 0 for none.' },
    sway: { default: 0.5, min: 0, max: 1, about: 'How much the lanterns swing and the reflections shimmer; 0 for still lanterns.' },
  },
  variants: {
    festival: {
      about: 'Seven vermilion lanterns crowd the quay with wide gold halos, a fast wave of light and a swarm of embers.',
      colors: ['#ff7a3c', '#a82a22', '#ffe06a', '#fff2c4'],
      params: { count: 7, size: 0.58, span: 2.45, halo: 2, bloom: 1.15, motes: 26, reflection: 1.35, sway: 0.65 },
      speed: 1.05,
    },
    moonlit: {
      about: 'Cool blue lanterns glow slowly along a quiet quay, with long pale reflections and only a few fireflies.',
      colors: ['#5fc8ff', '#2b4a9c', '#d2f0ff', '#ffffff'],
      params: { count: 4, size: 0.56, span: 2.15, recede: 0.78, bloom: 2.7, halo: 1.4, reflection: 1.85, motes: 7, sway: 0.3 },
      speed: 0.85,
    },
    harbourFog: {
      about: 'Wide amber halos hang in the haze of a foggy harbour, with short reflections and slow heavy sway.',
      colors: ['#ffb057', '#c26a2e', '#ffe9b0', '#fff8e0'],
      params: { count: 5, size: 0.6, span: 2.25, bloom: 2.4, halo: 2.2, reflection: 0.75, motes: 4, sway: 0.95 },
    },
    swift: {
      about: 'A quick cascade of small tight lanterns blooms almost at once with still bodies and few motes.',
      colors: ['#ff9440', '#b23a2a', '#ffe27a', '#fff6cc'],
      params: { count: 6, size: 0.5, span: 2.6, recede: 0.8, bloom: 0.55, halo: 1.3, reflection: 1.1, motes: 5, sway: 0 },
      speed: 1.2,
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
