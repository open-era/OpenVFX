import { clamp01, defineEffect, ease, fade, keys, lerp, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { bankShadow, leanPod } from '../../shapes/vehicle-sidecar-racing-lean.ts';

type Params =
  | 'leanAngle'
  | 'shadowStretch'
  | 'holdTime'
  | 'podSize'
  | 'slipLength'
  | 'sprayRate'
  | 'sparkRate'
  | 'gustWave';

// Two seconds: exact whole frames in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel) and cleanly
// divides 0.5 s and 1.0 s particle lifetimes so the sustained loop has zero seam.
const PERIOD = 2;
const RELEASE = 0.6;

/** Smooth tuck-in close curve: brief tension peak, then slides cleanly back to zero before release ends. */
function closeIn(e: number): number {
  if (e < 0.12) return 1 + 0.05 * ease.out(e / 0.12);
  return 1.05 * (1 - ease.in(clamp01((e - 0.12) / 0.72)));
}

const closeRibbonSize = keys([0, 1], [0.08, 1.04], [0.42, 0]);

/** Shared builder for full and reduced-motion plays. In reduced motion (`calm`), the lean holds steady without road flutter. */
function make(fx: Fx<Params>, calm: boolean): void {
  const lean = fx.p.leanAngle;
  const stretch = fx.p.shadowStretch;
  const holdPace = fx.p.holdTime;
  const podS = fx.p.podSize;
  const slipL = fx.p.slipLength;
  const gust = fx.p.gustWave;
  const k = Math.sqrt(fx.intensity);
  // Opening lean-in time and held weight-shift settle respond directly to `holdTime`.
  const openDur = Math.min(0.75, Math.max(0.18, 0.3 * holdPace));
  const holdFactor = clamp01((holdPace - 0.4) / 1.6);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const breathe = pulse(1);

  const hot = (part: string): Role => (fx.recoloured(part, true) || !onDark ? 'accent' : 'core');
  const closeRibbon = {
    size: closeRibbonSize,
    alpha: flat ? (e: number) => (e < 0.44 ? 1 : 0) : keys([0, 1], [0.32, 1], [0.48, 0]),
  };
  const closeShape = flat
    ? { size: (e: number) => (closeIn(e) < 0.34 ? 0 : closeIn(e)) }
    : { size: closeIn };

  // Banking kinematics: the sidecar pod banks smoothly (`-lean * 0.42`) while the passenger leans far out over the
  // right-hand pod rim (`p_lean`), keeping clean visual separation above the stretched wet-slope shadow.
  const podBank = -lean * 0.42;
  const cosL = Math.cos(podBank);
  const sinL = Math.sin(podBank);
  const podY = 0.36 * podS;
  const podPoint = (lx: number, ly: number): Vec2 => [
    lx * cosL - ly * sinL,
    podY + lx * sinL + ly * cosL,
  ];

  // ---- 1. Shadow (wet-slope passenger shadow stretching across the grass bank on lean, sliding back on stop) ----
  const shadowQuadW = (0.98 + 0.72 * stretch) * podS;
  const shadowQuadH = (0.64 + 0.18 * stretch) * podS;
  const shadowStretchUv = Math.min(0.8, 0.34 + 0.26 * stretch);
  const shadowParams = {
    stretch: shadowStretchUv,
    width: 0.34,
    lean,
    bloom: soft ? 0.72 : 0,
  };
  const shadowClose = flat
    ? {
        size: (e: number) => (closeIn(e) < 0.34 ? 0 : closeIn(e)),
        p: { stretch: (e: number) => Math.max(0.25, 1 - 0.72 * ease.in(clamp01(e / 0.75))) },
      }
    : {
        size: closeIn,
        p: { stretch: (e: number) => Math.max(0.2, 1 - 0.78 * ease.in(clamp01(e / 0.8))) },
      };

  // Opening lean-out: shadow slides out across the wet slope as the passenger hangs over the rim.
  const shadowPos: Vec2 = [0.24 * stretch * podS, -0.44 * podS];
  fx.shape(bankShadow, {
    name: 'shadow',
    loop: false,
    dur: openDur,
    space: 'ground',
    pos: shadowPos,
    size: [shadowQuadW, shadowQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      ...shadowParams,
      stretch: (u) => shadowStretchUv * (0.24 + 0.76 * ease.outCubic(u)),
    },
  });
  fx.shape(bankShadow, {
    name: 'shadow',
    at: openDur,
    space: 'ground',
    pos: shadowPos,
    size: [shadowQuadW, shadowQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    p: {
      ...shadowParams,
      stretch: (u) => shadowStretchUv * (0.9 + 0.14 * holdFactor + 0.08 * breathe(u)),
    },
    close: shadowClose,
  });

  // ---- 2. Pod (banked aerodynamic sidecar fairing, dual wheels, braced grip highlight & leaning passenger) ----
  const podQuad = 1.26 * podS;
  const riderLean = clamp01((lean - 0.12) / 0.88 * (0.82 + 0.22 * holdFactor));
  const podParams = { length: 0.66, height: 0.24, lean: riderLean, grip: 0.88, bloom: soft ? 0.85 : 0 };
  const swayAmp = calm ? 0 : 0.035 + 0.075 * holdFactor;

  fx.shape(leanPod, {
    name: 'pod',
    loop: false,
    dur: openDur,
    pos: [0, podY],
    size: (u) => podQuad * (0.42 + 0.58 * ease.outBack(u)),
    rot: (u) => podBank * ease.outCubic(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.58 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      ...podParams,
      lean: (u) => riderLean * ease.outCubic(u),
    },
  });
  fx.shape(leanPod, {
    name: 'pod',
    at: openDur,
    pos: (u) => [
      0.06 * holdFactor * podS * (calm ? 1 : 0.6 + 0.4 * Math.sin(u * TAU)),
      podY + (calm ? 0 : (0.025 + 0.025 * holdFactor) * podS * Math.sin(u * TAU * 2)),
    ],
    size: podQuad,
    rot: (u) => podBank - 0.07 * holdFactor + swayAmp * Math.sin(u * TAU),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.58 : 0,
    p: {
      ...podParams,
      lean: (u) => clamp01(riderLean + (calm ? 0 : 0.08 * holdFactor * Math.sin(u * TAU))),
      grip: (u) => 0.72 + 0.28 * breathe(u),
    },
    close: closeShape,
  });

  fx.light({
    name: 'pod',
    at: openDur,
    pos: [0.22 * podS, podY],
    color: 'accent',
    intensity: (u) => 0.8 + 0.25 * breathe(u),
    radius: 2.3 * podS + 0.8,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- 3. Slipstream (streaming silk-scarf & wet aerodynamic wake ribbons whipping behind the leaning outfit) ----
  // Two undulating ribbons stream back along -x (banked with the lean), using integer wave cycles per PERIOD for
  // a 100% seamless loop.
  const scarfW = (0.15 + 0.065 * podS) * (flat ? 0.88 : 1.08);
  const wakeW = (0.19 + 0.075 * podS) * (flat ? 0.88 : 1.08);
  const scarfAnchor = podPoint((0.1 + 0.2 * riderLean) * podQuad, (0.31 - 0.06 * riderLean) * podQuad);
  const wakeAnchor = podPoint(-0.48 * podQuad, -0.04 * podQuad);

  // Upper streaming silk scarf ribbon off the leaning passenger's shoulder.
  fx.ribbon({
    name: 'slipstream',
    at: openDur,
    path: (s, u) => {
      const wave = calm ? 0.06 * Math.sin(s * TAU) : Math.sin(s * TAU * 1.5 - u * TAU * 2) * 0.14 * gust * s;
      const x = scarfAnchor[0] - s * slipL * (0.92 + 0.08 * cosL);
      const y = scarfAnchor[1] + s * (0.18 * Math.sin(lean) + 0.08) + wave;
      return [x, y];
    },
    head: 1,
    tail: 0,
    width: (u) => scarfW * (0.9 + 0.16 * breathe(u)),
    taper: (s) => Math.max(0.08, (0.35 + 0.65 * Math.sin(s * Math.PI * 0.85 + 0.15)) * (1 - 0.72 * s * s)),
    color: soft ? ['accent', 'primary', hot('slipstream')] : 'accent',
    alpha: flat ? 1 : 0.9,
    glow: soft ? 0.86 : 0.12,
    segments: 24,
    close: closeRibbon,
  });

  // Lower streaming wet-wake air ribbon off the back of the sidecar pod.
  fx.ribbon({
    name: 'slipstream',
    at: openDur,
    path: (s, u) => {
      const wave = calm ? 0.04 * Math.sin(s * TAU) : Math.sin(s * TAU * 1.2 - u * TAU * 2 + 1.4) * 0.1 * gust * s;
      const x = wakeAnchor[0] - s * slipL * 0.82;
      const y = wakeAnchor[1] - s * 0.14 * podS + wave;
      return [x, y];
    },
    head: 1,
    tail: 0,
    width: (u) => wakeW * (0.92 + 0.12 * breathe(u)),
    taper: (s) => Math.max(0.08, (0.55 + 0.45 * Math.sin(s * Math.PI)) * (1 - 0.8 * s)),
    color: soft ? ['secondary', 'primary', 'secondary'] : 'primary',
    alpha: flat ? 1 : 0.76,
    glow: soft ? 0.65 : 0,
    segments: 22,
    close: closeRibbon,
  });

  // ---- 4. Spray (wet-bank rooster-tail spray droplets flung back and arcing down under real gravity) ----
  const shrinkOut = { size: keys([0, 1], [0.28, 0]) };
  const sprayOrigin = podPoint(-0.42 * podQuad, -0.2 * podQuad);
  const spraySizeOver = pix ? keys([0, 0.5], [0.16, 1], [0.76, 0.75], [1, 0]) : keys([0, 0.35], [0.16, 1], [0.8, 0.7], [1, 0.15]);
  const sprayAlphaOver = pix ? undefined : fade(0.08, 0.35);

  if (fx.p.sprayRate > 0) {
    fx.sprites({
      name: 'spray',
      sprite: 'mote',
      rate: fx.p.sprayRate * fx.intensity,
      life: [0.35, 0.5],
      from: { shape: 'line', from: sprayOrigin, to: [sprayOrigin[0] + 0.38 * podS, sprayOrigin[1] - 0.1] },
      dir: Math.PI - 0.45,
      spread: 0.66,
      speed: [1.7 * podS, 3.2 * podS],
      gravity: 4.9,
      drag: 1.25,
      size: pix ? [0.056, 0.088] : [0.076, 0.135],
      sizeOver: spraySizeOver,
      alphaOver: sprayAlphaOver,
      color: onDark ? ['primary', 'accent', 'secondary'] : ['primary', 'secondary'],
      glow: soft ? 0.85 : 0.08,
      close: shrinkOut,
    });
    // Quick spray mist lift as the outfit snaps into the lean.
    fx.sprites({
      name: 'spray',
      loop: false,
      sprite: 'mote',
      count: Math.min(14, Math.max(4, Math.round(fx.p.sprayRate * 0.45))) * k,
      emit: 0.12,
      life: [0.28, 0.44],
      from: { shape: 'disc', r: 0.25 * podS, at: sprayOrigin },
      dir: Math.PI - 0.55,
      spread: 0.85,
      speed: [1.8 * podS, 3.3 * podS],
      gravity: 4.8,
      drag: 1.4,
      size: pix ? [0.054, 0.084] : [0.072, 0.12],
      sizeOver: spraySizeOver,
      alphaOver: sprayAlphaOver,
      color: ['primary', 'accent'],
      glow: soft ? 0.85 : 0.08,
    });
  }

  // ---- 5. Sparks (low-side boot-scrape & pod-rim sparks arcing off the tarmac under real gravity) ----
  const sparkOrigin = podPoint(0.24 * podQuad, -0.22 * podQuad);
  const sparkSizeOver = pix ? keys([0, 0.5], [0.16, 1], [0.75, 0.5], [1, 0]) : keys([0, 0.35], [0.16, 1], [1, 0.15]);

  if (fx.p.sparkRate > 0) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: fx.p.sparkRate * fx.intensity,
      life: [0.26, 0.5],
      from: { shape: 'line', from: sparkOrigin, to: [sparkOrigin[0] - 0.28 * podS, sparkOrigin[1]] },
      dir: Math.PI - 0.32,
      spread: 0.52,
      speed: [2.0 * podS, 3.6 * podS],
      gravity: 5.4,
      drag: 1.5,
      rot: 'velocity',
      size: pix ? [0.048, 0.076] : [0.056, 0.094],
      aspect: pix ? 1 : flat ? [1.3, 2.0] : [2.4, 3.8],
      sizeOver: sparkSizeOver,
      alphaOver: sprayAlphaOver,
      color: [hot('sparks'), 'accent', 'primary'],
      glow: 0.96,
      close: shrinkOut,
    });
    // Crisp final tuck-in spark flick on stop().
    fx.sprites({
      name: 'sparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.min(12, Math.max(4, Math.round(fx.p.sparkRate * 0.5))) * k,
      emit: 0.05,
      life: [0.13, 0.2],
      from: { shape: 'disc', r: 0.18 * podS, at: sparkOrigin },
      dir: Math.PI - 0.4,
      spread: 0.85,
      speed: [1.8 * podS, 3.0 * podS],
      gravity: 5.2,
      drag: 1.6,
      rot: 'velocity',
      size: pix ? [0.044, 0.068] : [0.046, 0.075],
      aspect: pix ? 1 : flat ? [1.3, 1.9] : [2.0, 3.2],
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: ['accent', 'primary'],
      glow: 0.95,
    });
  }

  // ---- Feel & sound ----
  fx.feel({ at: 0, shake: Math.min(0.22, 0.09 * lean * k), zoom: 0.018 });
  fx.sound('whoosh', { at: 0, pitch: 0.92, volume: 0.55 });
  fx.sound('rain', { loop: true, pitch: 1.15, volume: 0.42 });
  fx.sound('sweep', { when: 'stop', pitch: 1.12, volume: 0.5 });
}

export default defineEffect({
  id: 'vehicle.sidecar-racing-lean',
  title: 'Sidecar Racing Lean',
  category: 'vehicle',
  kind: 'shadow',
  objects: ['pod'],
  use: 'A sidecar racing outfit leans hard into a wet banked corner with stretched slope shadow, streaming scarf ribbons, rooster spray and low boot sparks: play on the vehicle while cornering and stop when it tucks upright.',
  find: {
    en: ['sidecar', 'racing lean', 'banked turn', 'drift', 'wet bank', 'rooster spray', 'shadow stretch', 'motorcycle', 'cornering'],
    zh: ['边三轮压弯', '侧车倾角', '赛场甩尾', '湿坡水花', '倾身拉影', '赛车过弯'],
  },
  events: ['slide', 'buff.speed'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 3.1,
  center: [-0.3, 0.05],
  extentMax: 5.6,
  elemental: true,
  source: 'sidecar-racing-lean/passenger-hang-out-over-wet-bank',
  params: {
    leanAngle: {
      default: 0.55,
      min: 0.18,
      max: 1.0,
      about: 'How deeply the passenger and sidecar pod bank over the wet slope, in radians.',
    },
    shadowStretch: {
      default: 1.15,
      min: 0.55,
      max: 1.95,
      about: 'How far the passenger shadow stretches out across the wet grass bank while the lean holds.',
    },
    holdTime: {
      default: 1,
      min: 0.4,
      max: 2.0,
      about: 'Pacing of the lean-in settle and banking tension sway: 0.4 snaps straight into the lean, 2.0 leans in slowly with deeper weight shift.',
    },
    podSize: {
      default: 1.15,
      min: 0.7,
      max: 1.75,
      about: 'Scale of the sidecar pod rim and leaning counterweight silhouette, in units.',
    },
    slipLength: {
      default: 1.85,
      min: 0.9,
      max: 2.9,
      about: 'Length of the streaming silk-scarf and aerodynamic wake ribbons trailing off the leaning pod, in units.',
    },
    sprayRate: {
      default: 18,
      min: 0,
      max: 38,
      about: 'Wet-bank rooster-tail spray droplets flung back off the slope per second; 0 for none.',
    },
    sparkRate: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Boot-scrape and rim-edge sparks flicking off the low side of the lean per second; 0 for none.',
    },
    gustWave: {
      default: 1,
      min: 0.25,
      max: 2.1,
      about: 'Ripple amplitude of the wind-whipped scarf and wake ribbons along the corner.',
    },
  },
  variants: {
    hairpinWet: {
      about: 'A deep rain-soaked hairpin lean: steep bank angle, long cyan-slate wet shadow, heavy rooster spray and whipping wake.',
      colors: ['#3fd0ff', '#1e3a5c', '#c7f5ff'],
      params: { leanAngle: 0.92, shadowStretch: 1.8, sprayRate: 34, slipLength: 2.6, gustWave: 1.75 },
    },
    tarmacScrape: {
      about: 'A dry high-speed apex scrape: blazing crimson-amber pod rim throwing a dense shower of boot sparks with no wet spray.',
      colors: ['#ff6e2e', '#6e1b24', '#ffe24d'],
      params: { leanAngle: 0.84, sparkRate: 24, sprayRate: 0, slipLength: 2.35 },
    },
    duskBank: {
      about: 'A golden-hour grass bank lean: stretched warm-amber shadow, gentle hold pace and long sunlit scarf ribbons.',
      colors: ['#ffb845', '#52341c', '#e8ff70'],
      speed: 0.8,
      params: { shadowStretch: 1.9, holdTime: 1.7, slipLength: 2.7, gustWave: 0.7 },
    },
    tuckIn: {
      about: 'A compact upright exit tuck: shallow lean angle, tight shadow, short emerald-steel wake and light spray without sparks.',
      colors: ['#3cd993', '#1c4a3d', '#b8ff78'],
      params: { leanAngle: 0.26, shadowStretch: 0.68, podSize: 0.85, slipLength: 1.15, sparkRate: 0, sprayRate: 10 },
      parts: { shadow: { opacity: 0.85 }, slipstream: { size: 0.85 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
