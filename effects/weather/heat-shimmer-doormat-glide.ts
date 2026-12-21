import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glideDoormat, glideShimmer, glideWarp, heatWarmth } from '../../shapes/heat-shimmer-doormat.ts';

type Params =
  | 'width'
  | 'depth'
  | 'ribs'
  | 'travel'
  | 'glideTime'
  | 'waves'
  | 'curl'
  | 'thickness'
  | 'glints'
  | 'rise';

const DUR = 2.6;
const UP = Math.PI / 2;

/** Shared builder for the full and reduced-motion (calm) versions. */
function glideOntoMat(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const w = p.width * k;
  const h = p.depth * k;
  const ribs = Math.round(p.ribs);
  const travel = p.travel * k * (calm ? 0.42 : 1);
  const glideTime = p.glideTime * (calm ? 1.12 : 1);
  const waves = Math.max(2, Math.min(6, Math.round(p.waves)));
  const curl = p.curl;
  const thickness = p.thickness;
  const glintCount = Math.max(0, Math.round(p.glints));
  const rise = p.rise;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const solidFlag = flat ? 1 : 0;
  const D = fx.duration;

  const phase0 = fx.rand.range(0, TAU);
  const glowPhase = fx.rand.range(0, TAU);

  const glidePhase = (t: number) => ease.smooth(clamp01(t / glideTime));
  const glideX = (t: number) => -travel * (1 - glidePhase(t));
  const shimmerW = w * 0.98;
  const shimmerH = Math.max(h * 0.95, 0.24 * k);

  // 1. Warm arrival halo behind the mat, rising as the shimmer reaches the mat and leaving at the end.
  const warmAppear = (t: number) => ease.smooth(clamp01((t - glideTime * 0.72) / 0.5));
  const warmLeave = (t: number) => 1 - ease.smooth(clamp01((t - (D - 0.8)) / 0.62));
  const warmAlpha = (u: number) => {
    const t = u * D;
    return warmAppear(t) * warmLeave(t);
  };
  const warmSize = (u: number) => {
    const t = u * D;
    const grow = 0.82 + 0.18 * warmAppear(t);
    const shut = 1 - ease.smooth(clamp01((t - (D - 0.64)) / 0.56));
    return Math.max(0, grow * shut);
  };
  fx.shape(heatWarmth, {
    name: 'halo',
    pos: [0, 0.02 * h],
    size: [u => w * 1.3 * warmSize(u), u => h * 1.3 * warmSize(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: warmAlpha,
    glow: flat ? 0 : 0.7,
    p: {
      curl,
      thick: 1.3 * thickness,
      strength: calm ? 0.55 : 1,
      phase: u => glowPhase + u * D * (calm ? 0.8 : 1.5),
      solid: solidFlag,
    },
  });

  // 2. Doormat prop: appears at the start, warms as the shimmer arrives and leaves at the end.
  const matAppear = (t: number) => 0.94 + 0.06 * ease.out(clamp01(t / 0.16));
  const matLeave = (t: number) => 1 - ease.smooth(clamp01((t - (D - 0.64)) / 0.56));
  const matScale = (u: number) => {
    const t = u * D;
    return Math.max(0, matAppear(t) * matLeave(t));
  };
  const matHeat = (u: number) => ease.smooth(clamp01((u * D - glideTime * 0.72) / 0.5));
  fx.shape(glideDoormat, {
    name: 'mat',
    size: [u => w * matScale(u), u => h * matScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    p: {
      ribs,
      heat: matHeat,
      phase: u => phase0 * 0.16 + u * D * (calm ? 0.32 : 0.55),
      solid: solidFlag,
    },
  });

  // 3. Gliding heat-shimmer sheet: rides the floor from the left and settles over the mat.
  const shimmerClose = keys([0, 1], [0.68, 1], [0.78, 0.75], [0.95, 0], [1, 0]);
  const closeSize = (u: number) => 1 - ease.inCubic(clamp01((u - 0.86) / 0.14));
  const flowSpeed = calm ? 1.0 : 2.2;
  const warpFade = (u: number) => {
    const t = u * D;
    const enter = ease.smooth(clamp01(t / 0.06));
    const leave = 1 - ease.smooth(clamp01((t - (D - 0.95)) / 0.72));
    return enter * leave;
  };
  fx.shape(glideShimmer, {
    name: 'shimmer',
    pos: u => [glideX(u * D), 0],
    size: [u => shimmerW * closeSize(u), u => shimmerH * closeSize(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: shimmerClose,
    glow: flat ? 0 : 0.8,
    p: {
      waves,
      curl,
      thick: 0.15 * thickness,
      strength: calm ? 0.62 : 1,
      phase: u => phase0 + u * D * flowSpeed,
      solid: solidFlag,
    },
  });
  fx.post(glideWarp, {
    name: 'shimmer',
    anchored: true,
    fallback: 'none',
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: {
      x: u => glideX(u * D),
      y: 0,
      spanX: shimmerW,
      spanY: shimmerH,
      waves,
      curl,
      strength: u => 0.16 * Math.min(1.45, k) * (calm ? 0.45 : 1) * warpFade(u),
      phase: u => phase0 + u * D * flowSpeed,
    },
  });

  // 4. Trailing wavy heat ripples slide along the floor with the sheet.
  const ribbons: readonly Role[] = ['primary', 'secondary', 'accent'];
  const ribbonLen = shimmerW * 1.9;
  const ribbonBase = 0.085 * thickness * k * (pix ? 1.2 : 1);
  for (let i = 0; i < waves; i += 1) {
    const frac = waves === 1 ? 0.5 : i / (waves - 1);
    const laneY = (-0.42 + 0.84 * frac) * h * 0.72 + fx.rand.range(-0.06, 0.06) * h;
    const lag = i * 0.035;
    const wavePhase = fx.rand.angle();
    const waveFreq = (1.0 + fx.rand.next() * 0.6) * curl;
    const waveAmp = (0.075 + 0.03 * fx.rand.next()) * h * (calm ? 0.5 : 1);
    const paint = ribbons[i % ribbons.length] ?? 'primary';
    const widthScale = 0.75 + 0.3 * fx.rand.next();
    const ribbonAlpha = (u: number) => {
      const t = u * D;
      const shut = 1 - ease.smooth(clamp01((t - (D - 1.0)) / 0.75));
      return (flat ? 1 : soft ? 0.62 : 0.76) * shut;
    };
    fx.ribbon({
      name: 'ripples',
      segments: 24,
      color: paint,
      alpha: ribbonAlpha,
      glow: flat ? 0 : 0.75,
      width: (u) => {
        const t = u * D;
        const open = ease.smooth(clamp01((t - lag * 0.5) / 0.16));
        const shut = 1 - ease.smooth(clamp01((t - (D - 0.86)) / 0.66));
        return ribbonBase * widthScale * open * shut;
      },
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.62),
      path: (s, u) => {
        const t = u * D;
        const front = glideX(Math.max(0, t - lag)) + shimmerW;
        const und = Math.sin(s * TAU * waveFreq + wavePhase + t * (calm ? 1.2 : 4.4))
          * waveAmp * Math.pow(Math.sin(Math.PI * s), 0.7);
        return [front - ribbonLen * (1 - s), laneY + und];
      },
    });
  }

  // 5. Buoyant heat flecks lift off the mat once the shimmer reaches it.
  if (glintCount > 0) {
    const emitAt = glideTime * 0.52;
    const emitWin = Math.min(0.55, Math.max(0.15, D - emitAt - 1.15));
    const maxLife = Math.min(1.0, D - emitAt - emitWin - 0.06);
    const minLife = Math.max(0.35, maxLife * 0.55);
    const density = fx.intensity * (calm ? 0.6 : 1);
    const count = Math.round(glintCount * density);
    const paint: readonly Role[] = ['core', 'primary', 'accent'];
    fx.sprites({
      name: 'glints',
      sprite: 'mote',
      count,
      at: emitAt,
      emit: emitWin,
      life: [minLife, maxLife],
      from: { shape: 'box', w: w * 1.7, h: h * 0.92, at: [0, 0.02 * k] },
      dir: UP,
      spread: 0.55,
      speed: [rise * 0.72 * k, rise * 1.42 * k],
      gravity: -rise * 1.35 * k,
      drag: 1.5,
      size: [0.058 * k, 0.098 * k],
      aspect: [1.6, 2.6],
      rot: 0,
      wobble: calm ? undefined : { amp: 0.06 * k, freq: 1.8 },
      sizeOver: keys([0, 0.1], [0.22, 1], [0.72, 0.75], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 1], [0.7, 0.85], [1, 0]),
      color: paint,
      alpha: flat ? 1 : 0.86,
      glow: flat ? 0 : 0.9,
    });
  }

  // Soft airy glide, then a warm shimmer as it settles onto the mat.
  fx.sound('whoosh', { at: 0.02, volume: calm ? 0.16 : 0.24, pitch: 1.12 });
  fx.sound('shimmer', { at: glideTime * 0.8, volume: calm ? 0.24 : 0.32, pitch: 1.05 });
}

export default defineEffect({
  id: 'weather.heat-shimmer-doormat-glide',
  title: 'Heat shimmer glides onto doormat',
  category: 'weather',
  use: 'Place a doormat on the floor and play this when a warm draft slides a sheet of shimmering heat onto it.',
  find: {
    en: [
      'heat shimmer glides onto doormat',
      'heat shimmer over doormat',
      'hot air sliding onto mat',
      'shimmering heat across floor mat',
      'heat haze glides onto mat',
      'warm draft glides over mat',
    ],
    zh: ['热浪滑上门垫', '热气滑到地垫', '门垫上的热浪', '地面热浪滑行', '热浪掠过地垫'],
  },
  events: ['footstep', 'land'],
  timing: 'once',
  duration: DUR,
  extent: 2.3,
  extentMax: 3.0,
  center: [-1.0, 0.14],
  kind: 'shimmer',
  objects: ['mat'],
  elemental: true,
  needs: ['scene-image'],
  params: {
    width: { default: 1.0, min: 0.72, max: 1.32, about: 'Half width of the doormat and the shimmer sheet in units.' },
    depth: { default: 0.52, min: 0.36, max: 0.7, about: 'Half depth of the doormat and the space between its shimmer ripples.' },
    ribs: { default: 9, min: 5, max: 16, about: 'Number of woven rows across the doormat.' },
    travel: { default: 2.05, min: 1.45, max: 2.65, about: 'How far left of the mat the shimmer starts before it glides in.' },
    glideTime: { default: 1.25, min: 0.8, max: 1.55, about: 'Seconds the shimmer takes to glide onto the doormat.' },
    waves: { default: 4, min: 2, max: 6, about: 'Number of shimmering heat bands and trailing ripples.' },
    curl: { default: 1, min: 0.4, max: 1.9, about: 'How tightly the heat bands bend and ripple.' },
    thickness: { default: 1, min: 0.55, max: 1.6, about: 'Thickness of the heat bands, ripples and arrival bloom.' },
    glints: { default: 20, min: 0, max: 36, about: 'Rising heat flecks that lift off the mat; 0 for none.' },
    rise: { default: 0.6, min: 0.32, max: 0.9, about: 'How high the rising heat flecks float above the doormat in units.' },
  },
  variants: {
    quickDraft: {
      about: 'A quick, tight golden shimmer skims a short distance onto a narrow mat.',
      colors: ['#ffd166', '#b86a1d', '#fff3c4'],
      params: { travel: 1.55, glideTime: 0.85, width: 0.84, depth: 0.44, waves: 3, curl: 1.35, thickness: 0.85, glints: 10, rise: 0.42 },
    },
    desertGust: {
      about: 'A broad, slow amber gust spreads wide shimmer bands over a large mat with many rising flecks.',
      colors: ['#ff9a3c', '#8a3d12', '#ffd26e', '#fff5d6'],
      params: { width: 1.28, depth: 0.68, travel: 2.55, glideTime: 1.5, waves: 6, curl: 0.65, thickness: 1.35, glints: 34, rise: 0.8 },
    },
    coolAir: {
      about: 'A pale blue cool draft drifts gently across the mat with only a few lifted flecks.',
      colors: ['#7fd4ff', '#315c9e', '#d8f4ff', '#ffffff'],
      params: { travel: 1.7, glideTime: 1.48, waves: 5, curl: 0.55, thickness: 0.8, glints: 8, rise: 0.38 },
    },
    bareFloor: {
      about: 'A wide warm shimmer glides over the existing floor without drawing a doormat.',
      colors: ['#ffcb6b', '#7a4a1f', '#fff0c2'],
      parts: { mat: { off: true } },
      params: { width: 1.15, depth: 0.58, travel: 2.5, waves: 5, glints: 20, rise: 0.62 },
    },
  },
  build(fx) { glideOntoMat(fx, false); },
  reduced(fx) { glideOntoMat(fx, true); },
});
