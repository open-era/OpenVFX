import { clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { lensFlareGhosts, lensGlassGlare, lensHoodPetals } from '../../shapes/light-lens-hood-glare-cut.ts';

type Params =
  | 'petalCount'
  | 'shadeDepth'
  | 'edgeHardness'
  | 'lensRadius'
  | 'sunAngle'
  | 'glareStrength'
  | 'ghostCount'
  | 'dust';

// Two seconds: exact whole frames at both 15 fps (toon: 30) and 12 fps (pixel: 24), so the sustained loop never stutters.
const PERIOD = 2;
const GROW = 0.28;
const RELEASE = 0.55;
const DISC = 0.7;
const UP = Math.PI / 2;

/** Iris-like closing scale curve over the release (0 at stop, 1 at end): brief tighten then crisp collapse to 0. */
function closeShut(flat: boolean): (e: number) => number {
  return (e) => {
    const raw = e < 0.14 ? 1 + 0.05 * ease.out(e / 0.14) : 1.05 * (1 - ease.in(clamp01((e - 0.14) / 0.72)));
    if (flat && raw < 0.22) return 0;
    return Math.max(0, raw);
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const petals = Math.round(fx.p.petalCount);
  const depth = fx.p.shadeDepth;
  const hardness = fx.p.edgeHardness;
  const R = fx.p.lensRadius;
  const sunTilt = fx.p.sunAngle;
  const glare = fx.p.glareStrength;
  const ghosts = Math.round(fx.p.ghostCount);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const quad = (R / DISC) * (0.94 + 0.06 * k);
  const shut = closeShut(flat);
  const breathe = pulse(1);
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  const introSize = (u: number): number => quad * (0.24 + 0.76 * (calm ? ease.outCubic(u) : ease.outBack(u)));
  const glassP = { radius: DISC, sunTilt, glare, breathe: calm ? 0 : 1 };
  const hoodP = { radius: DISC, petals, depth, hardness, sunTilt, glare };
  const ghostP = { radius: DISC, petals, depth, hardness, sunTilt, ghosts, glare };

  // Sun-struck upper lip coordinate in effect units: matches GLSL `rot2(-sunTilt) * uv` (+y in q maps to (+sin(sunTilt), cos(sunTilt))).
  const sunX = Math.sin(sunTilt) * R * 0.94;
  const sunY = Math.cos(sunTilt) * R * 0.94;
  const tanX = Math.cos(sunTilt);
  const tanY = -Math.sin(sunTilt);

  // ---- 1. Soft overhead sun-glare bloom behind the lens lip (soft themes only, inside lensGlass part)
  if (soft) {
    fx.shape(glow, {
      name: 'lensGlass',
      loop: false,
      dur: GROW,
      pos: [sunX * 0.65, sunY * 0.65],
      size: (u) => R * (0.5 + 0.9 * ease.outCubic(u)),
      color: 'primary',
      color2: 'core',
      glow: 0.9,
      alpha: (u) => (u < 1 ? 0.36 * Math.min(1.5, glare) * ease.out(u) : 0),
      p: { power: 1.9 },
    });
    fx.shape(glow, {
      name: 'lensGlass',
      at: GROW,
      pos: [sunX * 0.65, sunY * 0.65],
      size: R * 1.4,
      color: 'primary',
      color2: 'core',
      glow: 0.9,
      alpha: (u) => 0.36 * Math.min(1.5, glare) * (0.88 + 0.12 * Math.cos(u * TAU)),
      p: { power: 1.9 },
      close: { size: shut, alpha: keys([0, 1], [0.85, 0]) },
    });
  }

  // ---- 2. Circular front-lens glass element catching overhead sunlight & coating sheen
  fx.shape(lensGlassGlare, {
    name: 'lensGlass',
    loop: false,
    dur: GROW,
    size: introSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.48 : 0.1,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u / 0.35))) : 0),
    p: { ...glassP, breathe: 0 },
  });
  fx.shape(lensGlassGlare, {
    name: 'lensGlass',
    at: GROW,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.48 : 0.1,
    p: glassP,
    close: { size: shut },
  });

  // ---- 3. Cropped hexagonal lens flare ghosts along the optical axis (sliced off at the petal shadow edge)
  fx.shape(lensFlareGhosts, {
    name: 'flareGhosts',
    loop: false,
    dur: GROW,
    size: introSize,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.85 : 0.22,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u / 0.4))) : 0),
    p: ghostP,
  });
  fx.shape(lensFlareGhosts, {
    name: 'flareGhosts',
    at: GROW,
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.85 : 0.22,
    p: ghostP,
    close: { size: shut },
  });

  // ---- 4. Petal-shaped sunshade shadow wedges cutting inward across the rim with gleaming diffraction lip
  fx.shape(lensHoodPetals, {
    name: 'hoodPetals',
    loop: false,
    dur: GROW,
    size: introSize,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.28 : 0.06,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u / 0.3))) : 0),
    p: hoodP,
  });
  fx.shape(lensHoodPetals, {
    name: 'hoodPetals',
    at: GROW,
    size: quad,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.28 : 0.06,
    p: hoodP,
    close: { size: shut },
  });

  // ---- 5. Grazing sun-glare diffraction streaks skimming tangentially across the upper sun-struck hood lip
  const spikeHalf = R * (0.86 + 0.22 * Math.min(1.6, glare));
  const spikeW = (0.068 + 0.044 * Math.min(1.6, glare)) * (calm ? 0.7 : 1) * Math.sqrt(chunk);
  const spikeClose = {
    size: keys([0, 1], [0.34, 0]),
    alpha: keys([0, 1], [0.32, 1], [0.36, 0]),
  };
  for (const offset of [-0.04, 0.04] as const) {
    const cx = sunX * (0.97 + offset);
    const cy = sunY * (0.97 + offset);
    const span = spikeHalf * (offset > 0 ? 1 : 0.68);
    const path = (s: number, u: number): readonly [number, number] => {
      const t = (s - 0.5) * 2;
      const sway = calm ? 0 : 0.04 * R * Math.cos(u * TAU);
      return [cx + tanX * (t * span + sway), cy + tanY * (t * span + sway)];
    };
    fx.ribbon({
      name: 'sunSpikes',
      loop: false,
      dur: GROW,
      segments: 14,
      path: (s) => path(s, 0),
      width: (u) => (u < 1 ? spikeW * ease.outCubic(u) * (offset > 0 ? 1 : 0.65) : 0),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 1.15,
      color: ['accent', 'core', 'primary'],
      alpha: flat ? 1 : 0.9,
      glow: 0.92,
    });
    fx.ribbon({
      name: 'sunSpikes',
      at: GROW,
      segments: 14,
      path,
      width: (u) => spikeW * (offset > 0 ? 1 : 0.65) * (0.86 + 0.14 * Math.cos(u * TAU)),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 1.15,
      color: ['accent', 'core', 'primary'],
      alpha: flat ? 1 : 0.9,
      glow: 0.92,
      close: spikeClose,
    });
  }

  // ---- 6. Specular optical rim glints sparkling along the sunlit petal cut edge (life <= 0.5 divides PERIOD = 2)
  const glintSizeOver = pix ? keys([0, 0.45], [0.22, 1], [0.74, 0.6], [1, 0]) : keys([0, 0.25], [0.22, 1], [1, 0.2]);
  fx.sprites({
    name: 'glints',
    sprite: 'spark',
    rate: (6 + 6 * glare) * fx.intensity,
    life: [0.32, 0.5],
    from: { shape: 'arc', r: R * (1 - depth * 0.42), a0: UP - sunTilt - 1.35, a1: UP - sunTilt + 1.35 },
    speed: [0.25, 0.85],
    gravity: 1.45,
    drag: 2.2,
    size: [0.052, 0.088],
    aspect: [2.2, 3.6],
    rot: 'velocity',
    sizeOver: glintSizeOver,
    alphaOver: pix ? undefined : fade(0.15, 0.35),
    color: ['core', 'accent', 'secondary'],
    glow: 1,
    close: shrinkOut,
  });

  // Crisp final shutter-snap glints on stop(), finishing cleanly well before RELEASE.
  fx.sprites({
    name: 'glints',
    when: 'stop',
    sprite: 'spark',
    count: Math.round(8 * fx.intensity),
    emit: 0.08,
    life: [0.16, 0.24],
    from: { shape: 'ring', r: R * 0.65 },
    speed: [0.8, 1.8],
    gravity: 1.4,
    drag: 3.0,
    size: [0.055, 0.09],
    aspect: [2.0, 3.2],
    sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.25),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // ---- 7. Floating sunlit dust motes caught in the unshaded glass beam (life <= 1.0 divides PERIOD = 2; 0 for none)
  if (fx.p.dust >= 1) {
    const dustSizeOver = pix ? keys([0, 0.35], [0.18, 1], [0.74, 0.65], [1, 0]) : keys([0, 0.2], [0.18, 1], [1, 0.22]);
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      rate: fx.p.dust * fx.intensity,
      life: [0.65, 1.0],
      from: { shape: 'disc', r: R * 0.88 },
      dir: UP,
      spread: 2.4,
      speed: [0.18, 0.55],
      gravity: -0.95,
      drag: 1.4,
      wobble: calm ? undefined : { amp: 0.09, freq: 1.2 },
      size: [0.055, 0.1],
      sizeOver: dustSizeOver,
      alphaOver: pix ? undefined : fade(0.14, 0.35),
      color: ['core', 'primary', 'secondary'],
      glow: 1,
      close: shrinkOut,
    });
  }

  // ---- 8. Sun-glare illumination and optical lock audio
  fx.light({
    name: 'light',
    loop: false,
    dur: GROW,
    pos: [sunX * 0.4, sunY * 0.4],
    color: 'primary',
    intensity: (u) => (u < 1 ? 1.05 * Math.min(1.5, glare) * ease.out(u) : 0),
    radius: R * 2.8 + 1,
  });
  fx.light({
    name: 'light',
    at: GROW,
    pos: [sunX * 0.4, sunY * 0.4],
    color: 'primary',
    intensity: (u) => 1.05 * Math.min(1.5, glare) * (0.9 + 0.1 * breathe(u)),
    radius: R * 2.8 + 1,
    close: { alpha: keys([0, 1], [0.85, 0]) },
  });

  if (!calm) {
    fx.feel({ at: 0.02, zoom: 0.024 });
  }
  fx.sound('charge', { loop: false, volume: 0.42, pitch: 1.28 });
  fx.sound('shield', { loop: true, volume: 0.32, pitch: 1.15 });
  fx.sound('whoosh', { when: 'stop', volume: 0.45, pitch: 1.12 });
}

export default defineEffect({
  id: 'light.lens-hood-glare-cut',
  title: 'Lens Hood Glare Cut',
  category: 'light',
  kind: 'lightcast',
  objects: ['lensGlass', 'hoodPetals'],
  source: 'lens-hood-glare-cut/petal-tip-shadow-cut',
  use: 'Sun strikes an optical camera lens from above while a tulip petal sunshade cuts crisp shadow wedges across the glass and crops the flare ghosts; play until the glare passes.',
  find: {
    en: [
      'lens hood',
      'glare cut',
      'sunshade',
      'petal shadow',
      'lens flare',
      'camera glare',
      'sun cut',
      'optical vignette',
    ],
    zh: ['遮光罩', '镜头炫光', '花瓣遮光', '光斑裁切', '光学阴影', '太阳炫光'],
  },
  events: ['ui.target', 'objective', 'buff.luck'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 2.25,
  // At lensRadius 2.0, glareStrength 1.8 and dust 32, lens quad (2.78), grazing sun spikes (3.0) and drifting dust stay within 3.85 units.
  extentMax: 3.85,
  elemental: true,
  params: {
    petalCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of tulip sunshade petals throwing shadow wedges onto the lens glass; rounded to a whole number.',
    },
    shadeDepth: {
      default: 0.48,
      min: 0.22,
      max: 0.72,
      about: 'How deeply the petal shadow wedges cut inward from the lens rim toward the centre.',
    },
    edgeHardness: {
      default: 0.85,
      min: 0.15,
      max: 1,
      about: 'Sharpness of the petal shadow cut edge: 0.15 is a soft optical penumbra, 1 a razor-sharp shadow blade.',
    },
    lensRadius: {
      default: 1.25,
      min: 0.65,
      max: 2,
      about: 'Radius of the camera lens glass and petal hood frame in units.',
    },
    sunAngle: {
      default: 0.28,
      min: -1.5,
      max: 1.5,
      about: 'Tilt of the overhead sunlight striking the lens hood, in radians from vertical.',
    },
    glareStrength: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Intensity of the sunlit optical sheen, grazing diffraction rim and cropped flare ghosts.',
    },
    ghostCount: {
      default: 4,
      min: 1,
      max: 6,
      about: 'Number of cropped hexagonal lens flare ghosts aligned along the sun axis; rounded to a whole number.',
    },
    dust: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Sunlit dust motes drifting across the unshaded beam per second; 0 for none.',
    },
  },
  variants: {
    noonBlade: {
      about: 'Razor-sharp high-noon cut: crisp sunlit gold glare sliced by deep indigo four-petal wedges and blinding edge diffraction.',
      colors: ['#ffe066', '#18244a', '#9ce8ff', '#ffffff'],
      params: { petalCount: 4, shadeDepth: 0.56, edgeHardness: 1, glareStrength: 1.55, sunAngle: 0.05 },
    },
    anamorphicCyan: {
      about: 'Wide cool cinema-lens glare: sapphire-cyan coating sheen cut by six sculpted petals with vivid cyan ghosts.',
      colors: ['#4ce4ff', '#162859', '#b8f7ff', '#ffffff'],
      stretch: [1.3, 0.9],
      params: { petalCount: 6, ghostCount: 6, shadeDepth: 0.44, glareStrength: 1.4, sunAngle: -0.45 },
    },
    goldenHour: {
      about: 'Low warm sunset tilt: angled amber-rose sunlight throwing soft penumbra wedges across three broad petals with dense dust.',
      colors: ['#ff9c3b', '#4d1a2e', '#ffe494', '#fff8e0'],
      params: { petalCount: 3, edgeHardness: 0.24, sunAngle: 1.15, shadeDepth: 0.52, dust: 28 },
    },
    cleanAperture: {
      about: 'Minimal compact hood cut: small tight two-petal shade with subtle glare, no floating dust and no grazing sun spikes.',
      colors: ['#d6ecff', '#2b3654', '#86c5ff', '#ffffff'],
      params: { lensRadius: 0.85, petalCount: 2, shadeDepth: 0.36, glareStrength: 0.55, dust: 0 },
      parts: { sunSpikes: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
