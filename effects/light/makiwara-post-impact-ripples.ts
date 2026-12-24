import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import {
  makiwaraFooting,
  makiwaraGrainSheen,
  makiwaraLowLamp,
  makiwaraPost,
  makiwaraRopeWrap,
} from '../../shapes/light-makiwara-post-impact-ripples.ts';

type Params =
  | 'grainDepth'
  | 'shimmerSpeed'
  | 'lampTint'
  | 'postHeight'
  | 'wrapCoils'
  | 'sheenWidth'
  | 'darkenTrail'
  | 'dustRate';

// Two seconds: a whole number of drawings at both 15 fps (30 in toon) and 12 fps (24 in pixel), so stepped loops never stutter.
const PERIOD = 2;
// Seconds the opening grow-in takes before handing off seamlessly into the loop.
const OPEN = 0.25;
// Seconds the ending takes after stop().
const RELEASE = 0.55;
// Share of the release by which standing layers have shrunk cleanly to nothing.
const GONE = 0.74;

/** Clean solid shrink-out over the release: a gentle settle then a swift shut to 0, leaving no flat-theme ghost. */
const shut = (e: number): number => {
  if (e < 0.14) return 1 + 0.04 * ease.out(e / 0.14);
  if (e >= GONE) return 0;
  return 1.04 * (1 - ease.in((e - 0.14) / (GONE - 0.14)));
};

/** Slightly faster solid shrink for the floor stone footing so it withdraws cleanly under the closing post with no floating gap. */
const shutFoot = (e: number): number => {
  if (e < 0.12) return 1 + 0.03 * ease.out(e / 0.12);
  if (e >= 0.56) return 0;
  return 1.03 * (1 - ease.in((e - 0.12) / (0.56 - 0.12)));
};

/** Wrap a phase value cleanly into 0..1. */
const wrap01 = (v: number): number => ((v % 1) + 1) % 1;

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.postHeight;
  const grain = fx.p.grainDepth;
  const cycles = Math.round(fx.p.shimmerSpeed);
  const tint = fx.p.lampTint;
  const coils = Math.round(fx.p.wrapCoils);
  const sheenW = fx.p.sheenWidth;
  const darken = fx.p.darkenTrail;
  const k = Math.sqrt(fx.intensity);

  // Look traits read from the look's own numbers, never by theme id.
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0 || !soft;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';

  // Seeded starting phase so different seeds begin at different heights along the grain while every loop closes cleanly.
  const phase = fx.rand.next();
  const calmWave = 0.44;
  const waveLoop = (u: number): number => (calm ? calmWave : wrap01(u * cycles + phase));
  const waveIntro = (u: number): number =>
    calm ? calmWave : wrap01((u - 1) * (OPEN / PERIOD) * cycles + phase);

  // Geometry of the hardwood striking post, stone footing, braided rope pad and low floor lamp.
  const yBot = -0.76 * H;
  const yTop = 0.86 * H;
  const wBot = 0.275 * H;
  const wTop = 0.205 * H;
  const wrapY0 = 0.24 * H;
  const wrapY1 = 0.74 * H;
  const wrapHalfW = 0.275 * H;

  const postQuadW = 0.70 * H;
  const postQuadH = 1.06 * H;
  const postQuadCy = -0.10 * H;

  const footCx = 0.08 * H;
  const footCy = yBot + 0.02 * H;
  const footW = 0.82 * H;
  const footH = 0.46 * H;

  const lampCx = 0.50 * H;
  const lampCy = yBot + 0.30 * H;
  const lampSz = 0.72 * H;

  // Solid opening grow-in around (0, 0) so all architectural parts stay locked together from the first frame.
  const introScale = (u: number): number => 0.2 + 0.8 * ease.outCubic(u);
  const introAlpha = (u: number): number => (u < 1 ? 1 : 0);

  const postParams = (wFn: (u: number) => number) => ({
    cx: 0, cy: postQuadCy, qw: postQuadW, qh: postQuadH,
    yBot, yTop, wBot, wTop,
    grainDepth: grain,
    waveY: wFn,
    sheenW,
    darkenTrail: darken,
    lampTint: tint,
  });

  const ropeParams = (wFn: (u: number) => number) => ({
    cx: 0, cy: postQuadCy, qw: postQuadW, qh: postQuadH,
    y0: wrapY0, y1: wrapY1, halfW: wrapHalfW,
    coils,
    waveY: wFn,
    yBot, yTop,
    lampTint: tint,
  });

  const sheenParams = (wFn: (u: number) => number) => ({
    cx: 0, cy: postQuadCy, qw: postQuadW, qh: postQuadH,
    yBot, yTop, wBot, wTop,
    grainDepth: grain,
    waveY: wFn,
    sheenW,
    lampTint: tint,
    flat: flat ? 1 : 0,
  });

  // ---- 1. Stone footing block and warm floor light pool under the base of the post
  fx.shape(makiwaraFooting, {
    name: 'footing', loop: false, dur: OPEN, space: 'ground',
    pos: (u) => {
      const sc = introScale(u);
      return [footCx * sc, footCy * sc];
    },
    size: [(u) => footW * introScale(u), (u) => footH * introScale(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.35 : 0,
    alpha: introAlpha,
    p: { lampTint: tint, pulse: 0.25, flat: flat ? 1 : 0 },
  });
  fx.shape(makiwaraFooting, {
    name: 'footing', at: OPEN, space: 'ground',
    pos: [footCx, footCy],
    size: [footW, footH],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.35 : 0,
    close: { size: shutFoot },
    p: { lampTint: tint, pulse: (u) => (calm ? 0.25 : u * cycles), flat: flat ? 1 : 0 },
  });

  // ---- 2. Low dojo floor hall lamp resting beside the post base + dynamic light
  // Drawn before the hardwood post so its upward light cone frames the wood cleanly without covering its carved grain.
  fx.shape(makiwaraLowLamp, {
    name: 'lowLamp', loop: false, dur: OPEN,
    pos: (u) => {
      const sc = introScale(u);
      return [lampCx * sc, lampCy * sc];
    },
    size: (u) => lampSz * introScale(u),
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.78 : 0,
    alpha: introAlpha,
    p: { lampTint: tint, flicker: 0.25, flat: flat ? 1 : 0 },
  });
  fx.shape(makiwaraLowLamp, {
    name: 'lowLamp', at: OPEN,
    pos: [lampCx, lampCy],
    size: lampSz,
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.78 : 0,
    close: { size: shut },
    p: { lampTint: tint, flicker: (u) => (calm ? 0.25 : u * 4), flat: flat ? 1 : 0 },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'lowLamp', when: 'stop', dur: RELEASE * 0.7,
      pos: [lampCx + 0.12 * H, lampCy - 0.12 * H],
      size: 0.42 * H,
      color: 'primary', color2: 'core',
      glow: 1,
      alpha: keys([0, 0.5], [0.25, 0.4], [1, 0]),
      p: { power: 1.8 },
    });
  }

  fx.light({
    name: 'lowLamp', at: OPEN,
    pos: [lampCx + 0.12 * H, lampCy - 0.10 * H],
    color: 'primary',
    intensity: (u) => 0.85 + 0.18 * Math.cos((calm ? 0 : u * cycles + phase) * TAU),
    radius: H * 2.5,
    close: { alpha: keys([0, 1], [0.15, 1.1], [GONE, 0]) },
  });

  // ---- 3. Tapered vertical hardwood striking post with cathedral wood grain and darkening wake
  fx.shape(makiwaraPost, {
    name: 'post', loop: false, dur: OPEN,
    pos: (u) => [0, postQuadCy * introScale(u)],
    size: [(u) => postQuadW * introScale(u), (u) => postQuadH * introScale(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.12 : 0,
    alpha: introAlpha,
    p: postParams(waveIntro),
  });
  fx.shape(makiwaraPost, {
    name: 'post', at: OPEN,
    pos: [0, postQuadCy],
    size: [postQuadW, postQuadH],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.12 : 0,
    close: { size: shut },
    p: postParams(waveLoop),
  });

  // ---- 4. Braided hemp rope & straw striking pad wound around the upper post section
  fx.shape(makiwaraRopeWrap, {
    name: 'ropeWrap', loop: false, dur: OPEN,
    pos: (u) => [0, postQuadCy * introScale(u)],
    size: [(u) => postQuadW * introScale(u), (u) => postQuadH * introScale(u)],
    color: 'accent', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.15 : 0,
    alpha: introAlpha,
    p: ropeParams(waveIntro),
  });
  fx.shape(makiwaraRopeWrap, {
    name: 'ropeWrap', at: OPEN,
    pos: [0, postQuadCy],
    size: [postQuadW, postQuadH],
    color: 'accent', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.15 : 0,
    close: { size: shut },
    p: ropeParams(waveLoop),
  });

  // ---- 5. Slow rising wood-grain shimmer wave and specular crest glint climbing from base to pad
  fx.shape(makiwaraGrainSheen, {
    name: 'grainSheen', loop: false, dur: OPEN,
    pos: (u) => [0, postQuadCy * introScale(u)],
    size: [(u) => postQuadW * introScale(u), (u) => postQuadH * introScale(u)],
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.92 : 0,
    alpha: introAlpha,
    p: sheenParams(waveIntro),
  });
  fx.shape(makiwaraGrainSheen, {
    name: 'grainSheen', at: OPEN,
    pos: [0, postQuadCy],
    size: [postQuadW, postQuadH],
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.92 : 0,
    close: { size: shut },
    p: sheenParams(waveLoop),
  });

  // ---- 6. Loose straw fibres and fine wood dust settling from the striking pad under real gravity and wind
  // Max life 1.0 s divides the 2.0 s period evenly (2 cycles), so the continuous stream loops seamlessly.
  const dustRate = fx.p.dustRate * fx.intensity;
  const dustColors: readonly Role[] = onLight ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'];
  const dustSizeOver = pix
    ? keys([0, 0.4], [0.15, 1], [0.75, 0.85], [1, 0])
    : keys([0, 0.25], [0.18, 1], [0.8, 0.8], [1, 0.2]);
  fx.sprites({
    name: 'padDust',
    sprite: 'mote',
    rate: dustRate,
    life: [0.6, 1.0],
    from: { shape: 'box', w: 0.85 * H, h: 0.80 * H, at: [0.06 * H, 0.28 * H] },
    dir: Math.PI * 0.9,
    spread: 1.4,
    speed: [0.14, 0.34],
    gravity: 1.3,
    drag: 0.45,
    wobble: calm ? undefined : { amp: 0.07, freq: 1.5 },
    size: [0.058, 0.096],
    sizeOver: dustSizeOver,
    alphaOver: pix ? undefined : fade(0.15, 0.3),
    color: dustColors,
    glow: soft ? 0.88 : 0,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // Subtle opening settle feel (removed automatically in reduced motion) and timed ambient audio.
  fx.feel({ at: 0.04, zoom: 0.015 });
  fx.sound('sweep', { loop: true, volume: 0.24 * Math.min(1.4, k), pitch: 0.72 });
  fx.sound('sparkle', { at: 0.14, volume: 0.20, pitch: 1.08 });
  fx.sound('whoosh', { when: 'stop', volume: 0.30, pitch: 0.82 });
}

export default defineEffect({
  id: 'light.makiwara-post-impact-ripples',
  title: 'Striking post impact ripples',
  category: 'light',
  kind: 'sweep',
  objects: ['footing', 'lowLamp', 'post', 'ropeWrap'],
  source: 'makiwara-post-impact-ripples/makiwara-grain-shimmer',
  use: 'Under a low floor lamp, a slow sheen travels upward along the pale wood rings of a hardwood striking post, darkening the grain behind each pass.',
  find: {
    en: ['makiwara', 'striking post', 'wood grain shimmer', 'dojo post', 'rope wrap', 'low lamp', 'hardwood sheen'],
    zh: ['卷藁', '击打柱', '木纹微光', '道场灯影', '麻绳缠绕'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.0,
  center: [0.08, -0.10],
  extentMax: 2.9,
  elemental: true,
  params: {
    grainDepth: {
      default: 0.9, min: 0.25, max: 1.8,
      about: 'Contrast and relief depth of the cathedral hardwood growth rings along the striking post.',
    },
    shimmerSpeed: {
      default: 2, min: 1, max: 3,
      about: 'Whole sheen passes climbing from the base to the striking pad per 2 s loop; rounded to a whole number so the loop stays seamless.',
    },
    lampTint: {
      default: 0.45, min: 0, max: 1,
      about: 'Shifts the low hall lamp and rising sheen between crisp accent highlight (0) and broad warm primary wash (1).',
    },
    postHeight: {
      default: 1.6, min: 1.0, max: 2.3,
      about: 'Height scale of the hardwood striking post, stone footing and low lamp in units.',
    },
    wrapCoils: {
      default: 6, min: 3, max: 10,
      about: 'Number of braided hemp rope coils wound around the upper striking pad; rounded to a whole number.',
    },
    sheenWidth: {
      default: 0.34, min: 0.14, max: 0.62,
      about: 'Vertical thickness of the rising light band travelling along the wood grain rings.',
    },
    darkenTrail: {
      default: 0.65, min: 0.15, max: 1.0,
      about: 'How deeply the hardwood darkens in the wake behind each rising pass of lamplight.',
    },
    dustRate: {
      default: 12, min: 0, max: 32,
      about: 'Loose straw fibres and wood dust settling from the striking pad per second; 0 for none.',
    },
  },
  variants: {
    lanternDusk: {
      about: 'Warm evening hall with golden amber floor light, slow broad shimmer and deep oak rings.',
      colors: ['#f5a638', '#4d2712', '#ffe08a'],
      params: { shimmerSpeed: 1, lampTint: 0.88, grainDepth: 1.4, sheenWidth: 0.48 },
    },
    dawnFrost: {
      about: 'Crisp cold morning light with pale blue sheen, tight eight-coil rope binding and brisk shimmer passes.',
      colors: ['#8cc9ff', '#25395e', '#e8f6ff'],
      params: { shimmerSpeed: 3, lampTint: 0.08, wrapCoils: 8, dustRate: 6 },
    },
    seasonedOak: {
      about: 'Tall weathered hardwood post with deeply carved grain, strong darkening wake and rich settling dust.',
      colors: ['#c97b3e', '#381e0e', '#ffd480'],
      params: { postHeight: 2.15, grainDepth: 1.75, darkenTrail: 0.95, dustRate: 28 },
    },
    compactPost: {
      about: 'A short bench-height striking post with three coarse rope turns and still dust-free air.',
      params: { postHeight: 1.05, wrapCoils: 3, sheenWidth: 0.22, dustRate: 0 },
    },
    shadowDojo: {
      about: 'Dim crimson hall with the low floor lamp hidden so only the rising grain sheen glows along the wood.',
      colors: ['#e84566', '#280f2e', '#ffadc2'],
      params: { darkenTrail: 1.0, grainDepth: 1.5, shimmerSpeed: 1 },
      parts: { lowLamp: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
