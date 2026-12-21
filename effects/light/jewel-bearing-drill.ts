import { bump, clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  buildChatonSolid,
  buildLoupeHousingSolid,
  buildRubyBearingSolid,
  jewelBoreGlint,
  jewelFocusRing,
  jewelLoupeField,
  jewelRubyBearing,
} from '../../shapes/light-jewel-bearing-drill.ts';

type Params =
  | 'lensRadius'
  | 'focusDepth'
  | 'rimBlur'
  | 'jewelSize'
  | 'boreRatio'
  | 'glintGain'
  | 'dustCount'
  | 'fleckCount';

const DUR = 2.4;

/** Smooth loupe iris open-hold-close envelope over u in 0..1; opens & closes visibly, reaching 0 before the last frame. */
function irisEnvelope(u: number, flat: boolean): number {
  let s: number;
  if (u < 0.20) {
    s = 0.08 + 0.92 * ease.outCubic(u / 0.20);
  } else if (u < 0.68) {
    s = 1;
  } else if (u < 0.93) {
    const x = (u - 0.68) / 0.25;
    s = 1 - ease.inCubic(x);
  } else {
    s = 0;
  }
  const cut = flat ? 0.26 : 0.08;
  return s < cut ? 0 : s;
}

/** Smooth optical focus pull from jewel rim (0) into polished bore (1), holding clearly on both focal planes. */
function focusPull(u: number): number {
  if (u < 0.22) return 0;
  if (u < 0.54) return ease.inOut((u - 0.22) / 0.32);
  return 1;
}

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    lensRadius: lensR,
    focusDepth: depth,
    rimBlur,
    jewelSize,
    boreRatio,
    glintGain,
    dustCount,
    fleckCount,
  } = fx.p as Record<Params, number>;
  const jewelR = Math.min(jewelSize, lensR * 0.52);
  const dustN = Math.round(dustCount);
  const fleckN = Math.round(fleckCount);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Lift the watchmaker loupe above the floor so its solid housing barrel rests cleanly on y = 0.
  // Offset meshes along away so the 30°-down flat silhouette aligns with the upright shapes at height.
  const height = lensR * 0.94;
  const back = height * (2 - Math.sqrt(3));
  const blurW = 0.06 + 0.20 * clamp01(rimBlur);
  const lensUv = Math.max(0.54, Math.min(0.74, 0.76 - blurW * 0.35));
  const facetSpin = fx.rand.range(-0.12, 0.12);
  const loupeSize = (u: number) => lensR * irisEnvelope(u, flat);
  const rubySize = (u: number) => jewelR * irisEnvelope(u, flat);
  const plateFaceZ = -back;
  const jewelFrontZ = plateFaceZ + jewelR * 0.36;

  // ---- 1. Machined loupe barrel, recessed watch-plate back, and 3 mounting screw bosses + upright plate artwork.
  const housingSolid = buildLoupeHousingSolid(lensUv);
  fx.mesh({
    name: 'loupeHaze',
    dur: DUR,
    pos: [0, back, height],
    geometry: housingSolid,
    size: loupeSize,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    rim: 0.42,
    emissive: soft ? 0.12 : 0.03,
    fallback: 'none',
  });

  // Watchmaker's loupe light circle opening over the brushed brass plate; sits in the barrel recess in 3D and draws full detail in 2D.
  fx.shape(jewelLoupeField, {
    name: 'loupeHaze',
    facing: 'upright',
    pos: [0, height, plateFaceZ - 0.004],
    dur: DUR,
    size: loupeSize,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.18 : 0,
    p: {
      rimBlur,
      focus: focusPull,
      depth,
    },
  });

  // ---- 2. Stepped brass chaton collar and 8-cut faceted ruby bearing with a hollow drilled central bore.
  // Emitted after loupeHaze so the protruding bearing walls show in 3D while staying cleanly beneath jewelRubyBearing in 2D.
  const chatonSolid = buildChatonSolid(facetSpin * 0.5);
  fx.mesh({
    name: 'rubyBearing',
    dur: DUR,
    pos: [0, back, height],
    geometry: chatonSolid,
    size: rubySize,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: 0.55,
    emissive: soft ? 0.18 : 0.05,
    fallback: 'none',
  });

  const rubySolid = buildRubyBearingSolid(boreRatio, facetSpin);
  fx.mesh({
    name: 'rubyBearing',
    dur: DUR,
    pos: [0, back, height],
    geometry: rubySolid,
    size: rubySize,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.68,
    emissive: soft ? 0.32 : 0.08,
    fallback: 'none',
  });

  // Faceted ruby bearing artwork seated on the raised 3D crown face so the whole bearing stands proud of the brass plate in 3D and keeps full detail in 2D.
  fx.shape(jewelRubyBearing, {
    name: 'rubyBearing',
    facing: 'upright',
    pos: [0, height, jewelFrontZ - 0.005],
    dur: DUR,
    size: rubySize,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.34 : 0.05,
    p: {
      focus: focusPull,
      depth,
      bore: boreRatio,
    },
  });

  // ---- 3. Optical focus-plane ring sliding smoothly inward from the ruby rim onto the polished central bore.
  const ringQuadR = jewelR * 1.18;
  const outerRingUv = 0.78;
  const innerRingUv = Math.max(0.14, boreRatio * 0.64);
  fx.shape(jewelFocusRing, {
    name: 'focusRing',
    facing: 'upright',
    pos: (u) => {
      const slide = ease.inOut(clamp01((u - 0.12) / 0.52));
      return [0, height, jewelFrontZ + 0.025 + 0.065 * slide];
    },
    at: 0.24,
    dur: 1.66,
    size: (u) => {
      const env = ease.outCubic(clamp01(u / 0.12)) * (1 - ease.inCubic(clamp01((u - 0.76) / 0.22)));
      return env < (flat ? 0.26 : 0.06) ? 0 : ringQuadR * (0.85 + 0.15 * env);
    },
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.80 : 0.14,
    p: {
      radius: (u) => {
        const slide = ease.inOut(clamp01((u - 0.12) / 0.52));
        return outerRingUv + (innerRingUv - outerRingUv) * slide;
      },
      width: (u) => {
        const w = (0.062 + 0.026 * glintGain) * (1 - 0.28 * ease.inOut(clamp01((u - 0.12) / 0.52)));
        return w * (1 - ease.inCubic(clamp01((u - 0.76) / 0.22)));
      },
      sweep: (u) => (calm ? 0.45 : u * 2.5),
      gain: glintGain,
    },
  });

  // ---- 4. Sharp four-point optical specular glint flashing off the polished bore rim as focus locks.
  const boreRimOffset = jewelR * boreRatio * 0.74;
  const glintMaxSize = (0.28 + 0.22 * glintGain) * (0.75 + 0.25 * (jewelR / 0.66));
  fx.shape(jewelBoreGlint, {
    name: 'boreGlint',
    facing: 'upright',
    at: 0.96,
    dur: 0.92,
    pos: [-boreRimOffset * 0.62, height + boreRimOffset * 0.62, jewelFrontZ + 0.095],
    size: (u) => {
      const env = bump(0.28)(u) * (1 - ease.inCubic(clamp01((u - 0.72) / 0.26)));
      return env < (flat ? 0.28 : 0.06) ? 0 : glintMaxSize * env;
    },
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.92 : 0.16,
    p: {
      gain: glintGain,
      spin: (u) => (calm ? 0.22 : 0.15 + u * 0.65),
    },
  });

  // ---- 5. Magnified bench dust motes drifting softly upward inside the sharp lamp cone (negative buoyant gravity).
  if (dustN > 0) {
    const moteSize: readonly [number, number] = soft ? [0.064, 0.105] : [0.055, 0.088];
    const moteSizeOver = pix
      ? keys([0, 0.35], [0.22, 1], [0.74, 0.75], [1, 0])
      : bump(0.32);
    fx.sprites({
      name: 'benchDust',
      at: 0.16,
      sprite: 'mote',
      count: Math.max(2, Math.round(dustN * k)),
      emit: 0.85,
      life: [0.58, 0.96],
      from: { shape: 'disc', at: [0, height], r: lensR * 0.58 },
      depthOffset: (p) => plateFaceZ + 0.28 + (p.r[3] - 0.35) * (0.45 + 0.55 * p.u) * lensR * 0.6,
      spread: TAU,
      speed: [0.10, 0.30],
      gravity: calm ? -0.32 : -0.72,
      drag: 1.5,
      orbit: calm ? [-0.15, 0.15] : [-0.45, 0.45],
      size: moteSize,
      sizeOver: moteSizeOver,
      alpha: 0.56 + 0.24 * glintGain * 0.5,
      alphaOver: pix ? undefined : fade(0.14, 0.38),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.4 },
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.82 : 0.14,
    });
  }

  // ---- 6. Tiny brass & jewel polish flecks settling gently across the watch plate under real downward gravity.
  if (fleckN > 0) {
    const fleckSize: readonly [number, number] = soft ? [0.055, 0.092] : [0.052, 0.082];
    const fleckSizeOver = pix
      ? keys([0, 0.4], [0.2, 1], [0.72, 0.7], [1, 0])
      : keys([0, 0.5], [0.22, 1], [0.78, 0.7], [1, 0]);
    fx.sprites({
      name: 'brassFlecks',
      at: 0.30,
      sprite: 'spark',
      count: Math.max(2, Math.round(fleckN * k)),
      emit: 0.72,
      life: [0.46, 0.82],
      from: { shape: 'ring', at: [0, height], r: jewelR * 0.66 },
      depthOffset: (p) => jewelFrontZ + 0.08 + (p.r[3] - 0.2) * (0.35 + 0.45 * p.u) * jewelR * 0.75,
      spread: 1.4,
      speed: [0.16, 0.44],
      gravity: calm ? 0.45 : 1.05,
      drag: 1.4,
      size: fleckSize,
      sizeOver: fleckSizeOver,
      aspect: [1.1, 1.6],
      alphaOver: pix ? undefined : fade(0.10, 0.36),
      color: ['accent', 'core', 'primary'],
      glow: soft ? 0.75 : 0.12,
    });
  }

  fx.light({
    name: 'rubyBearing',
    pos: [0, height],
    at: 0.08,
    dur: 2.08,
    color: 'primary',
    intensity: (u) => (0.45 + 0.45 * glintGain * 0.65) * bump(0.46)(u),
    radius: lensR * 2.0 + 0.6,
  });

  // Tactile loupe-open and focus-lock feel + quiet horological sound cues.
  fx.feel({ at: 0.14, shake: 0.02, zoom: 0.022 });
  fx.feel({ at: 1.12, shake: 0.03, zoom: 0.018 });
  fx.sound('whoosh', { at: 0.06, volume: 0.28, pitch: 1.12 });
  fx.sound('sparkle', { at: 1.10, volume: 0.34, pitch: 1.24 });
  fx.sound('whoosh', { at: 1.84, volume: 0.24, pitch: 0.86 });
}

export default defineEffect({
  id: 'light.jewel-bearing-drill',
  title: 'Jewel Bearing Drill',
  kind: 'lightcast',
  objects: ['rubyBearing'],
  category: 'light',
  source: 'jewel-bearing-drill/jewel-bearing-loupe-focus-pull',
  use: 'A watchmaker loupe opens a sharp circle of light over a ruby bearing in a brass plate, sliding focus from its rim to its polished bore before closing.',
  find: {
    en: ['jewel bearing', 'watchmaker loupe', 'ruby bearing', 'focus pull', 'brass plate', 'optical lens', 'bore glint', 'horology', 'precision inspection'],
    zh: ['宝石轴承', '放大镜聚焦', '红宝石轴孔', '钟表修表', '黄铜夹板', '目镜光圈'],
  },
  events: ['ui.select', 'spell.cast'],
  timing: 'once',
  duration: DUR,
  attack: 0.26,
  extent: 1.75,
  center: [0, 1.41],
  // At lensRadius 2.05, jewelSize 0.96, and benchDust/brassFlecks drifting gently inside the loupe, max reach stays under 2.85.
  extentMax: 2.85,
  elemental: true,
  params: {
    lensRadius: { default: 1.50, min: 1.05, max: 2.05, about: 'Radius of the circular watchmaker loupe light aperture in units.' },
    focusDepth: { default: 0.80, min: 0.25, max: 1.0, about: 'Strength of the optical depth-of-field shift as focus slides from the ruby rim to its bore.' },
    rimBlur: { default: 0.62, min: 0.15, max: 1.0, about: 'Width and softness of the dim out-of-focus bench haze surrounding the sharp circle of light.' },
    jewelSize: { default: 0.66, min: 0.42, max: 0.96, about: 'Radius of the faceted ruby bearing and its brass chaton setting.' },
    boreRatio: { default: 0.34, min: 0.18, max: 0.52, about: 'Proportion of the central drilled pivot bore inside the ruby jewel.' },
    glintGain: { default: 1.0, min: 0.35, max: 1.65, about: 'Brightness and size of the sliding focus ring and bore specular star glint.' },
    dustCount: { default: 14, min: 0, max: 30, about: 'Magnified bench dust motes floating through the sharp lamp cone; 0 for none.' },
    fleckCount: { default: 10, min: 0, max: 24, about: 'Fine brass and jewel polish flecks settling across the plate; 0 for none.' },
  },
  variants: {
    watchmakerRuby: {
      about: 'Deep pigeon-blood ruby bearing set in warm antique brass under a crisp bench loupe.',
      colors: ['#e82952', '#82203e', '#d6a954'],
      params: { focusDepth: 0.92, glintGain: 1.3 },
    },
    sapphireBalance: {
      about: 'Cool royal-blue sapphire bearing in a brushed silver-steel bridge with a wide open lens.',
      colors: ['#3d8cff', '#254c96', '#b8cad9'],
      params: { lensRadius: 1.85, boreRatio: 0.42, rimBlur: 0.35 },
    },
    emeraldTourbillon: {
      about: 'Vivid emerald bearing in a rose-gold plate ringed by deep hazy bench blur and drifting dust.',
      colors: ['#2bd97c', '#187045', '#e09a78'],
      params: { rimBlur: 0.95, jewelSize: 0.84, dustCount: 24 },
    },
    pocketMagnifier: {
      about: 'Compact narrow brass loupe with a thick dim blur rim and calm fleck-free glass.',
      colors: ['#ff8a3d', '#6e3216', '#c7b07b'],
      params: { lensRadius: 1.15, rimBlur: 0.90, fleckCount: 0 },
    },
    amberChronometer: {
      about: 'Golden topaz bearing with a tight pivot bore and dazzling optical focus-lock flare.',
      colors: ['#ffbe3b', '#874f12', '#9ec7b8'],
      params: { boreRatio: 0.22, glintGain: 1.55, focusDepth: 0.98 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
