import { bump, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { basinSurfaceRings, khanStoneBasin } from '../../shapes/water-spice-pan-scale-sparkle.ts';

type Params =
  | 'sprayHeight'
  | 'fountainSpread'
  | 'lampWarmth'
  | 'basinRadius'
  | 'jetWidth'
  | 'rippleCount'
  | 'droplets'
  | 'mist';

const UP = Math.PI / 2;
// Two seconds: exact whole frames in both 15 fps toon (30) and 12 fps pixel (24), so stepped themes loop seamlessly.
const PERIOD = 2;
const OPEN = 0.24;
const RELEASE = 0.6;

/** Clean solid shrink over release (0 at stop, 1 at end), gone by e = 0.72 so flat/pixel themes leave zero ghosts. */
function closeShut(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.12) return 1 + 0.05 * ease.out(e / 0.12);
    const x = Math.min(1, (e - 0.12) / 0.60);
    const s = 1.05 * (1 - ease.in(x));
    return flat && s < 0.22 ? 0 : Math.max(0, s);
  };
}

/** Shared builder for full and reduced-motion versions (`calm` steadies jet sway and slows surface ripples). */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.sprayHeight;
  const spread = fx.p.fountainSpread;
  const warmth = fx.p.lampWarmth;
  const R = fx.p.basinRadius;
  const jetW = fx.p.jetWidth;
  const rippleCount = Math.round(fx.p.rippleCount);
  const k = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Basin quad half-size: foreshortened slightly (0.68 y) so the low stone basin reads with 2.5D courtyard depth
  // while the slender arching water jets soar cleanly above its rim in both standard 2D and side-view.
  const basinY = -0.36;
  const basinQuadX = R / 0.80;
  const basinQuadY = basinQuadX * 0.68;
  // Keep spray landing radius cleanly inside the basin water cavity.
  const landR = Math.min(spread, R * 0.72);
  const spreadNorm = Math.min(0.48, Math.max(0.18, (landR / basinQuadX) * 0.95));

  const shut = closeShut(flat);
  // Jets shut off cleanly early in the release before the basin shrinks away, so no floating arcs linger above it.
  // Alpha cuts cleanly to 0 the instant width hits 0 so no degenerate zero-width ribbon vertices remain emitted.
  const jetClose = {
    size: keys([0, 1], [0.34, 0]),
    alpha: keys([0, 1], [0.33, 1], [0.34, 0]),
  };
  const shrinkParticles = { size: keys([0, 1], [0.34, 0]) };
  const basinParams = {
    warmth,
    solid: flat ? 1 : 0,
    chunk,
    calm: calm ? 1 : 0,
  };
  const rippleParams = {
    count: rippleCount,
    spread: spreadNorm,
    warmth,
    solid: flat ? 1 : 0,
    chunk,
    calm: calm ? 1 : 0,
  };

  // ---- Opening: low stone basin pops cleanly open and hands off seamlessly at OPEN to the looping basin.
  fx.shape(khanStoneBasin, {
    name: 'basin',
    loop: false,
    space: 'ground',
    at: 0,
    dur: OPEN,
    pos: [0, basinY],
    size: [
      (u) => basinQuadX * (0.30 + 0.70 * ease.outBack(u)),
      (u) => basinQuadY * (0.30 + 0.70 * ease.outBack(u)),
    ],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? Math.min(0.4, 0.22 * warmth) : 0.04,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u / 0.35))) : 0),
    p: basinParams,
  });

  // ---- Standing looping basin & widening surface splash rings (both ground-plane so 3D and 2D side-view match).
  fx.shape(khanStoneBasin, {
    name: 'basin',
    space: 'ground',
    at: OPEN,
    dur: PERIOD,
    pos: [0, basinY],
    size: [basinQuadX, basinQuadY],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? Math.min(0.4, 0.22 * warmth) : 0.04,
    alpha: 1,
    p: basinParams,
    close: { size: shut },
  });

  fx.shape(basinSurfaceRings, {
    name: 'ripples',
    space: 'ground',
    at: OPEN,
    dur: PERIOD,
    pos: [0, basinY],
    size: [basinQuadX, basinQuadY],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? Math.min(0.95, 0.65 * warmth) : 0.25,
    alpha: 1,
    p: rippleParams,
    close: { size: shut },
  });

  // ---- Thin arching water streams (`jets`): four graceful parabolic arcs soaring high above the low stone basin
  // and landing directly on the widening basin surface rings.
  const nozzle: Vec2 = [0, basinY + 0.14];
  const jetSpecs: readonly { dx: number; dy: number; hScale: number; phase: number }[] = [
    { dx: -1.0, dy: -0.04, hScale: 1.0, phase: 0 },
    { dx: 1.0, dy: -0.04, hScale: 0.96, phase: 1.57 },
    { dx: -0.56, dy: -0.34, hScale: 0.84, phase: 3.14 },
    { dx: 0.56, dy: 0.26, hScale: 0.90, phase: 4.71 },
  ];

  const jetTaper = (s: number): number => {
    const crestPinch = Math.exp(-(((s - 0.5) / 0.24) ** 2));
    const ends = Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** 0.30;
    return (1.0 - 0.42 * crestPinch) * (0.35 + 0.65 * ends);
  };

  for (const j of jetSpecs) {
    const land: Vec2 = [j.dx * landR, basinY + j.dy * landR * 0.68];
    const peakY = nozzle[1] + H * j.hScale;
    const ctrlX = lerp(nozzle[0], land[0], 0.46);
    const ctrlY = 2 * peakY - 0.5 * (nozzle[1] + land[1]);

    const jetPath = (s: number, u: number): Vec2 => {
      const inv = 1 - s;
      const bx = inv * inv * nozzle[0] + 2 * inv * s * ctrlX + s * s * land[0];
      const by = inv * inv * nozzle[1] + 2 * inv * s * ctrlY + s * s * land[1];
      const breath = calm ? 0 : Math.sin(u * TAU * 2 + j.phase + s * TAU) * 0.024 * Math.sin(Math.PI * s);
      return [bx + breath * 0.4, by + breath];
    };

    // Opening launch arc reaching the basin surface right at OPEN.
    fx.ribbon({
      name: 'jets',
      loop: false,
      at: 0,
      dur: OPEN,
      path: jetPath,
      head: ramp(0, 1, ease.outCubic),
      tail: 0,
      width: jetW * (0.9 + 0.18 * chunk),
      taper: jetTaper,
      segments: 20,
      color: ['primary', 'accent', 'core'],
      alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u / 0.25))) : 0),
      glow: soft ? Math.min(1, 0.72 * warmth) : 0.22,
    });

    // Standing looping water arc.
    fx.ribbon({
      name: 'jets',
      at: OPEN,
      dur: PERIOD,
      path: jetPath,
      head: 1,
      tail: 0,
      width: (u) => jetW * (0.9 + 0.18 * chunk) * (calm ? 1 : 0.94 + 0.08 * Math.cos(u * TAU * 2 + j.phase)),
      taper: jetTaper,
      segments: 20,
      color: ['primary', 'accent', 'core'],
      alpha: flat ? 1 : Math.min(1, 0.85 + 0.12 * warmth),
      glow: soft ? Math.min(1, 0.75 * warmth) : 0.22,
      close: jetClose,
    });
  }

  // ---- Lamplight spray droplets (`spray`): continuous fountain spray falling back into the basin under real
  // downward gravity. Longest life is 1.0 s, which divides PERIOD = 2.0 s cleanly for a seamless loop.
  const launchSpeed = Math.sqrt(Math.max(1.5, 2 * 6.2 * (H * 0.90)));
  const spreadAngle = Math.min(1.10, 0.26 + (landR / Math.max(H, 0.5)) * 0.50);
  fx.sprites({
    name: 'spray',
    sprite: 'spark',
    at: OPEN * 0.5,
    rate: fx.p.droplets * k,
    life: [0.55, 1.0],
    from: { shape: 'disc', r: 0.07, at: nozzle },
    dir: UP,
    spread: calm ? spreadAngle * 0.65 : spreadAngle,
    speed: [launchSpeed * 0.72, launchSpeed * 1.0],
    gravity: 6.2,
    drag: 0.55,
    size: [0.052, 0.088],
    aspect: pix ? [1.1, 1.6] : [1.6, 2.8],
    rot: 'velocity',
    sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.76, 0.65], [1, 0]) : fall(0.35),
    alphaOver: pix ? undefined : fade(0.06, 0.35),
    color: ['core', 'accent', 'primary'],
    glow: soft ? Math.min(1, 0.85 * warmth) : 0.35,
    close: shrinkParticles,
  });

  // ---- Rising lamplight mist & shimmer motes (`mist`): fine evening mist lifting gently off the basin surface
  // on real buoyant negative gravity (max life 1.0 s divides PERIOD = 2.0 s cleanly).
  fx.sprites({
    name: 'mist',
    sprite: 'mote',
    at: OPEN,
    rate: fx.p.mist * k,
    life: [0.6, 1.0],
    from: { shape: 'ring', r: landR * 0.90, at: [0, basinY] },
    dir: UP,
    spread: calm ? 0.2 : 0.55,
    speed: calm ? [0.25, 0.55] : [0.40, 0.95],
    gravity: -1.1,
    drag: 0.9,
    size: [0.060, 0.108],
    sizeOver: pix ? keys([0, 0.35], [0.20, 1], [0.72, 0.65], [1, 0]) : bump(0.32),
    alphaOver: pix ? undefined : fade(0.14, 0.42),
    wobble: calm ? undefined : { amp: 0.08, freq: 1.5 },
    color: ['core', 'primary', 'secondary'],
    glow: soft ? Math.min(1, 0.78 * warmth) : 0.25,
    close: shrinkParticles,
  });

  // ---- Dynamic courtyard lamplight breathing gently over the fountain basin.
  fx.light({
    name: 'light',
    at: 0,
    dur: PERIOD,
    pos: [0, basinY + H * 0.5],
    color: 'primary',
    intensity: (u) => (0.72 + (calm ? 0 : 0.18 * Math.cos(u * TAU * 2))) * warmth,
    radius: R * 2.4 + 1.4,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Seamless ambient fountain sound and gentle stop settle.
  fx.sound('rain', { loop: true, volume: 0.45, pitch: 1.12 });
  fx.sound('pop', { when: 'stop', volume: 0.42, pitch: 0.92 });
}

export default defineEffect({
  id: 'water.spice-pan-scale-sparkle',
  title: 'Spice Pan Scale Sparkle',
  category: 'water',
  kind: 'liquid',
  objects: ['basin'],
  source: 'spice-pan-scale-sparkle/khan-courtyard-fountain-spray',
  use: 'A low carved stone courtyard fountain throws slender lamplit arcs of water that fall back into the basin in widening surface rings until stopped.',
  find: {
    en: [
      'courtyard fountain',
      'stone fountain',
      'water arcs',
      'fountain spray',
      'basin ripples',
      'caravanserai fountain',
      'lamplight water',
      'spice pan scale sparkle',
    ],
    zh: ['庭院喷泉', '石砌水池', '水弧喷射', '涟漪水波', '客栈喷泉'],
  },
  events: ['ambient.dust', 'ambient.fireflies', 'heal'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.25,
  center: [0, 0.35],
  // At max basinRadius 2.15, sprayHeight 2.35 and fountainSpread 1.45, basin quad reaches ~2.7 and spray arcs ~3.0 above center.
  extentMax: 3.35,
  elemental: true,
  params: {
    sprayHeight: {
      default: 1.65,
      min: 0.8,
      max: 2.45,
      about: 'Height the arching fountain water streams climb above the low stone basin, in units.',
    },
    fountainSpread: {
      default: 0.85,
      min: 0.45,
      max: 1.45,
      about: 'How far outward the arching water jets reach before landing back in the basin, in units.',
    },
    lampWarmth: {
      default: 1.0,
      min: 0.35,
      max: 1.9,
      about: 'Brightness and warm lamplight shimmer across the water arcs, stone basin and surface rings.',
    },
    basinRadius: {
      default: 1.35,
      min: 0.85,
      max: 2.05,
      about: 'Radius of the carved octagonal stone fountain basin on the courtyard floor, in units.',
    },
    jetWidth: {
      default: 0.095,
      min: 0.045,
      max: 0.165,
      about: 'Thickness of the slender arching water jets leaving the central nozzle, in units.',
    },
    rippleCount: {
      default: 5,
      min: 3,
      max: 6,
      about: 'Number of widening splash rings blooming across the basin water surface; rounded to a whole number.',
    },
    droplets: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Lamplit water droplets arching out and falling back into the basin per second; 0 for none.',
    },
    mist: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Fine warm mist motes rising gently off the basin surface per second; 0 for none.',
    },
  },
  variants: {
    amberLantern: {
      about: 'Warm caravanserai dusk: golden lamplight catching tall slender water arcs over a carved sandstone basin.',
      colors: ['#ffd06b', '#6e523c', '#ff9e3d', '#fff8e0'],
      params: { lampWarmth: 1.5, sprayHeight: 1.55, droplets: 24 },
      pitch: 1.0,
    },
    moonlitCourt: {
      about: 'Cool silver-cyan moonlight over a quiet inn court with tall delicate water threads and wide pale ripples.',
      colors: ['#73e6ff', '#2b4263', '#c7f5ff', '#ffffff'],
      params: { sprayHeight: 1.95, jetWidth: 0.06, fountainSpread: 1.15, lampWarmth: 1.3 },
      pitch: 1.18,
    },
    oasisSpring: {
      about: 'Lush emerald-turquoise courtyard spring with broad bubbling jets, wide stone basin and lively mist.',
      colors: ['#3ce8b8', '#255c54', '#a8ff8c', '#f2fff8'],
      params: { basinRadius: 1.9, jetWidth: 0.13, droplets: 34, mist: 22 },
      pitch: 0.9,
    },
    narrowWell: {
      about: 'Compact inn-corner stone basin with a tight vertical plume and brisk splash rings.',
      params: { basinRadius: 1.0, fountainSpread: 0.52, sprayHeight: 1.1, rippleCount: 4 },
      speed: 1.25,
      volume: 0.7,
    },
    stillBasin: {
      about: 'Quiet midnight fountain with gentle low arcs and no loose spray droplets or mist.',
      params: { sprayHeight: 0.8, lampWarmth: 0.7, rippleCount: 4 },
      parts: { spray: { off: true }, mist: { off: true } },
      volume: 0.55,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
