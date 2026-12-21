import { bump, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glintCore, glintHalo, glintStar } from '../../shapes/glint.ts';

type Params = 'size' | 'rayCount' | 'sharpness' | 'turn' | 'crossRays' | 'haloSize' | 'coreSize' | 'twinkles';

const DEG = Math.PI / 180;
const DUR = 0.32;

/**
 * Ray reach curve over the 0.32 s glint: shoots out long and thin in 0.06 s (u = 0.20), holds at peak for two frames
 * (u = 0.20..0.32), then shrinks cleanly back to zero before the end so no ghost or stray pixel remains.
 */
function rayReach(calm: boolean): (u: number) => number {
  if (calm) {
    return (u) => {
      if (u < 0.28) return 0.10 + 0.90 * ease.out(u / 0.28);
      if (u < 0.52) return 1;
      if (u < 0.94) return 1 - ease.in((u - 0.52) / 0.42);
      return 0;
    };
  }
  return (u) => {
    if (u < 0.20) return 0.08 + 0.92 * ease.out(u / 0.20);
    if (u < 0.32) return 1;
    if (u < 0.94) return 1 - ease.in((u - 0.32) / 0.62);
    return 0;
  };
}

/** Both normal and reduced-motion versions share one builder so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const rays = Math.round(fx.p.rayCount);
  const sharp = fx.p.sharpness;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Each play tilts slightly so repeated glints on blades, coins or lenses feel organic rather than stamped.
  const baseAngle = fx.rand.range(-0.22, 0.22);
  const turnRad = calm ? 0 : fx.p.turn * DEG;
  const starRot = (u: number): number => baseAngle + turnRad * ease.inOut(Math.max(0, (u - 0.20) / 0.76));

  // Ray base half-width and concavity driven by `sharpness` (0.15 bold diamond star .. 1.0 razor-fine needles).
  const baseWidth = lerp(0.18, 0.075, sharp) * (flat ? 1.15 : 1);
  const pinch = lerp(0.18, 0.92, sharp);
  const reachCurve = rayReach(calm);

  // ---- 1. Faint blinking chromatic halo ring around the glint point.
  if (fx.p.haloSize > 0.01) {
    const haloQuad = S * fx.p.haloSize * 1.24 * k;
    const peakW = pix ? 0.16 : flat ? 0.115 : 0.075;
    // Blinks crisply around the two-frame peak hold, then thins sharply to 0 (no hairline ghost on flat themes).
    const haloWidth = flat
      ? keys([0, 0], [0.16, peakW], [0.46, peakW * 0.92], [0.74, 0], [1, 0])
      : keys([0, 0], [0.18, peakW], [0.42, peakW * 0.9], [0.88, 0], [1, 0]);
    const haloRad = ramp(0.48, 0.76, ease.outCubic);
    fx.shape(glintHalo, {
      name: 'halo', at: 0.03, dur: 0.19, size: haloQuad, color: 'accent', color2: 'secondary', color3: 'core',
      glow: flat ? 0 : 0.52, alpha: flat ? 1 : keys([0, 0], [0.2, 0.62], [0.45, 0.54], [1, 0]),
      p: { radius: haloRad, width: haloWidth, bloom: flat ? 0 : 0.68 },
    });
  }

  // ---- 2. Secondary offset diagonal cross-rays (chromatic diffraction spikes peeking between the main rays).
  if (fx.p.crossRays > 0.01) {
    const crossQuad = S * 1.12 * k;
    const crossOffset = Math.PI / rays;
    const maxCross = 0.84 * fx.p.crossRays;
    const crossW = baseWidth * 0.9;
    const crossCurve = keys([0, 0.06], [0.22, 1], [0.38, 0.96], [0.92, 0], [1, 0]);
    fx.shape(glintStar, {
      name: 'cross', at: 0.015, dur: 0.25, size: (u) => crossQuad * Math.sqrt(crossCurve(u)),
      rot: (u) => starRot(u) + crossOffset,
      color: 'accent', color2: 'core', color3: 'accent', glow: flat ? 0 : 0.60,
      p: {
        rays, reach: (u) => maxCross * Math.sqrt(crossCurve(u)), width: (u) => crossW * (0.4 + 0.6 * crossCurve(u)),
        hub: (u) => Math.min(0.14, maxCross * 0.28) * Math.sqrt(crossCurve(u)), pinch, bloom: flat ? 0 : 0.72,
      },
    });
  }

  // ---- 3. Main specular star rays: shoot out long and thin in 0.06 s, hold two frames, shrink back while turning.
  const starQuad = S * 1.18 * k;
  fx.shape(glintStar, {
    name: 'rays', at: 0, dur: 0.30, size: (u) => starQuad * Math.sqrt(reachCurve(u)), rot: starRot,
    color: 'primary', color2: 'core', color3: 'secondary', glow: flat ? 0 : 0.70,
    p: {
      rays, reach: (u) => 0.88 * Math.sqrt(reachCurve(u)), width: (u) => baseWidth * (0.35 + 0.65 * reachCurve(u)),
      hub: (u) => 0.13 * Math.sqrt(reachCurve(u)), pinch, bloom: flat ? 0 : 0.80,
    },
  });

  // ---- 4. Sleek concave diamond pip at the origin, points aligned with the main star rays.
  const coreQuad = S * fx.p.coreSize * 1.48 * k;
  const coreCurve = keys([0, 0.2], [0.18, 1], [0.36, 0.96], [0.90, 0], [1, 0]);
  fx.shape(glintCore, {
    name: 'core', at: 0, dur: 0.26, size: (u) => coreQuad * coreCurve(u), rot: starRot,
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0 : 0.72,
    p: { radius: 0.66, bloom: flat ? 0 : 0.78 },
  });

  // ---- 5. Delicate micro-twinkle sparkles right near the glint point (not shards), buoyant for gravity/wind.
  const twinkleCount = Math.round(fx.p.twinkles * (calm ? 0.5 : 1) * fx.intensity);
  if (twinkleCount > 0) {
    fx.sprites({
      name: 'twinkles', at: 0.04, sprite: 'flare', count: twinkleCount, emit: 0.04, life: [0.14, 0.22],
      from: { shape: 'ring', r: S * 0.48 }, speed: calm ? [0.15 * S, 0.35 * S] : [0.4 * S, 0.95 * S],
      drag: 4.5, gravity: -0.9, size: [0.07 * Math.sqrt(S), 0.11 * Math.sqrt(S)], rot: [0, 1.5], spin: [-2.5, 2.5],
      sizeOver: pix ? keys([0, 0.75], [0.22, 1], [0.72, 0.85], [0.88, 0], [1, 0]) : bump(0.28),
      alphaOver: flat ? undefined : fade(0.1, 0.45),
      color: ['core', 'accent', 'secondary'], glow: flat ? 0 : 0.82,
    });
  }

  // ---- 6. Brief point light and crisp chime sound.
  fx.light({ name: 'light', dur: 0.25, color: 'primary', intensity: bump(0.24), radius: S * 2.6 });
  fx.feel({ zoom: 0.015 });
  fx.sound('sparkle', { volume: 0.75, pitch: 1.25 });
}

export default defineEffect({
  id: 'light.glint',
  title: 'Glint',
  category: 'light',
  kind: 'glints',
  objects: [],
  use: 'A sudden glint of light on a blade, coin, lens or distant scope to draw the player\'s eye to one sharp point.',
  find: {
    en: ['glint', 'sparkle', 'twinkle', 'blade glint', 'scope glint', 'lens flare', 'star glint', 'metal shine', 'specular'],
    zh: ['反光', '闪光', '寒光', '星芒', '镜头闪光', '闪烁', '锋芒'],
  },
  events: ['attack.warning', 'ui.ready', 'item.drop'],
  timing: 'once',
  duration: DUR,
  extent: 1.5,
  // At size 1.8 the rotated main star quad reaches about 2.89 units.
  extentMax: 2.9,
  elemental: true,
  params: {
    size: { default: 1, min: 0.5, max: 1.8, about: 'Overall reach of the glint star and halo in units; 1 spans about two units at peak.' },
    rayCount: { default: 4, min: 2, max: 8, about: 'Number of main light rays shooting out from the origin; rounded to a whole number.' },
    sharpness: { default: 0.72, min: 0.15, max: 1, about: 'How thin and concave the rays taper: 0.15 is a bold star, 1 is razor-fine optical spikes.' },
    turn: { default: 22, min: -60, max: 60, about: 'Degrees the star turns as its rays shrink back; negative turns clockwise, 0 holds still.' },
    crossRays: { default: 0.50, min: 0, max: 0.85, about: 'Length of the offset secondary diagonal rays relative to the main rays; 0 for none.' },
    haloSize: { default: 0.52, min: 0, max: 1.05, about: 'Radius of the blinking halo ring relative to glint size; 0 for none.' },
    coreSize: { default: 0.22, min: 0.1, max: 0.45, about: 'Size of the bright central diamond pip relative to glint size.' },
    twinkles: { default: 4, min: 0, max: 12, about: 'Tiny micro-sparkle flares twinkling around the glint point; 0 for none.' },
  },
  variants: {
    scope: {
      about: 'A sudden crimson-orange sniper glint: two sharp anamorphic rays with a tight red halo and no extra twinkles.',
      colors: ['#ff3b2f', '#ff9e2c', '#ffd6e0'], stretch: [1.35, 0.85],
      params: { rayCount: 2, sharpness: 0.95, crossRays: 0.35, haloSize: 0.72, twinkles: 0 },
    },
    blade: {
      about: 'A cold silver-cyan flash off sharpened steel: razor-thin four-point rays twisting briskly with no halo ring.',
      colors: ['#b8eeff', '#4b8fe2', '#e8fbff'],
      params: { rayCount: 4, sharpness: 0.92, turn: 44, crossRays: 0.25, twinkles: 3 },
      parts: { halo: { off: true } },
    },
    treasure: {
      about: 'A warm golden sparkle on a coin or jewel: six bold rays, a broad diamond core and dense twinkling flares.',
      colors: ['#ffd43b', '#ff8c1a', '#fff4b8'], volume: 1.2,
      params: { rayCount: 6, sharpness: 0.42, coreSize: 0.38, crossRays: 0.65, twinkles: 10 },
    },
    lens: {
      about: 'A wide prismatic lens flare: eight delicate rays inside a broad violet-and-cyan blinking halo.',
      colors: ['#5ee6ff', '#7a5cff', '#ff5ed4'], speed: 0.75,
      params: { size: 1.4, rayCount: 8, sharpness: 0.82, haloSize: 0.95, crossRays: 0.55, turn: -30 },
    },
    lopsidedHalo: {
      about: 'An off-axis lens flare: a tilted oval prismatic halo drifts to one side and fades slowly around a six-ray star.',
      colors: ['#7cf2ff', '#7b5cff', '#ff6fd8'], speed: 0.6, glow: 1.05,
      params: { size: 1.3, rayCount: 6, sharpness: 0.86, haloSize: 1, crossRays: 0.45, coreSize: 0.24, twinkles: 3, turn: -35 },
      parts: {
        halo: {
          offset: [0.4, 0.16], rotation: 0.36, stretch: [1.44, 0.78], delay: 0.04, speed: 0.8, size: 0.95,
          colors: ['#ff7ad9', '#8e5cff', '#ffe3f6'], brightness: 1.06,
        },
      },
    },
    subtle: {
      about: 'A small, quiet glint for distant points or subtle UI cues: compact four-point star with no cross rays or twinkles.',
      volume: 0.5,
      params: { size: 0.8, rayCount: 4, sharpness: 0.4, crossRays: 0, haloSize: 0.42, twinkles: 0 },
      parts: { cross: { off: true }, twinkles: { off: true } },
    },
    rainbowWheel: {
      about: 'A prismatic rainbow glint that spins like a wheel: eight green spokes with azure tips, violet cross-rays and a red-orange-and-gold halo rim with rainbow twinkles.',
      colors: [
        { at: 0, color: '#ffe07a' }, { at: 0.12, color: '#ffb13a' }, { at: 0.25, color: '#ff6a3a' },
        { at: 0.38, color: '#ff4fa8' }, { at: 0.50, color: '#4dff8a' }, { at: 0.62, color: '#d4ff4a' },
        { at: 0.76, color: '#4fd0ff' }, { at: 0.88, color: '#5c7dff' }, { at: 1, color: '#4da6ff' },
      ],
      spin: 12, glow: 1.2,
      params: { rayCount: 8, sharpness: 0.78, turn: 60, crossRays: 0.72, haloSize: 1.02, coreSize: 0.26, twinkles: 8 },
      parts: { cross: { hue: 250 } },
    },
    floodBands: {
      about: 'Broad reflective bands flashing together under a floodlight: three stacked horizontal silver-white strips with cool blue and warm amber edges, inside a wide oval halo and with no sparkles.',
      colors: ['#eaf6ff', '#7cc4ff', '#ffcf7a', '#ffffff'], intensity: 1.3, glow: 1.1, light: 1.5,
      params: { size: 1.25, rayCount: 2, sharpness: 0.15, turn: 0, crossRays: 0.85, haloSize: 1.05, coreSize: 0.36, twinkles: 0 },
      parts: {
        rays: { offset: [0, 1.02], stretch: [1.0, 1.8] },
        cross: { offset: [0, -0.9], rotation: 1.5708, stretch: [1.6, 1.3] },
        core: { stretch: [3.0, 0.8] },
        halo: { stretch: [1.9, 1.15], opacity: 0.6 },
        twinkles: { off: true },
      },
    },
    laceTips: {
      about: 'Two small silver-white glints flashing one after the other off bouncing metal lace tips, with short angled rays and scattered sparkles.',
      colors: ['#f2f7ff', '#86a9d6', '#ffe9b8'],
      params: { size: 0.95, rayCount: 4, sharpness: 0.66, turn: 58, crossRays: 0.7, haloSize: 0.42, coreSize: 0.3, twinkles: 10 },
      parts: {
        rays: { offset: [0.42, 0.29], rotation: -0.45, stretch: [1.15, 0.85], speed: 1.1 },
        cross: { offset: [-0.48, -0.27], rotation: 0.6, stretch: [0.86, 1.12], speed: 1.35, delay: 0.07, size: 0.95 },
        core: { offset: [-0.48, -0.27], speed: 1.35, delay: 0.07 },
        halo: { offset: [0.42, 0.29], size: 0.95, opacity: 0.8 },
        twinkles: { size: 1.3, speed: 1.1 },
      },
    },
    loneStar: {
      about: 'A lone star twinkling slowly at dusk: one calm pale gold and twilight-blue four-point star in a soft broad halo, with a few gentle sparkles and no cross rays.',
      colors: ['#fff4d8', '#a8c6ff', '#ffd39c'], speed: 0.42, glow: 1.3, volume: 0.7,
      params: { size: 1.05, rayCount: 4, sharpness: 0.62, turn: 8, crossRays: 0, haloSize: 0.8, coreSize: 0.28, twinkles: 2 },
      parts: {
        halo: { size: 1.12, opacity: 0.35 },
        twinkles: { size: 1.05, speed: 0.5, hue: 18 },
      },
    },
    hollowHusk: {
      about: 'A fading pale glint cradled inside a tall hollow cocoon husk: an empty straw-coloured oval casing that lingers around a small dim star and fades cleanly away.',
      colors: ['#e8cf8a', '#9a763c', '#fff1c6'], speed: 0.5, glow: 1.05, volume: 0.6,
      params: { size: 1.15, rayCount: 4, sharpness: 0.55, turn: 10, crossRays: 0, haloSize: 1.05, coreSize: 0.18, twinkles: 0 },
      parts: {
        cross: { off: true },
        twinkles: { off: true },
        rays: { size: 0.42, opacity: 0.35 },
        core: { size: 0.6, opacity: 0.55 },
        halo: { stretch: [0.7, 1.38], offset: [0, 0.22], size: 1.25, opacity: 1, rotation: 0.08 },
      },
    },
    rainbowGround: {
      about: 'A multicolored rainbow glint for purple ground: a broad six-ray star with gold centres, green shafts and violet tips, red-orange cross spikes, a cyan-to-violet halo and rainbow sparkles.',
      colors: [
        { at: 0, color: '#fff7c2' }, { at: 0.25, color: '#ff5ea8' },
        { at: 0.5, color: '#4dff96' }, { at: 1, color: '#8f5cff' },
      ],
      speed: 0.85, glow: 1.25, intensity: 1.05,
      params: { size: 1.2, rayCount: 6, sharpness: 0.52, turn: 14, crossRays: 0.75, haloSize: 0.9, coreSize: 0.28, twinkles: 9 },
      parts: {
        rays: {
          colors: [
            { at: 0, color: '#fffde0' }, { at: 0.25, color: '#ffb347' },
            { at: 0.5, color: '#5cff9e' }, { at: 1, color: '#8f5cff' },
          ],
        },
        cross: {
          colors: [
            { at: 0, color: '#fff7b8' }, { at: 0.25, color: '#ffa03c' },
            { at: 0.5, color: '#ffa03c' }, { at: 1, color: '#ff5a8a' },
          ],
        },
        halo: {
          colors: [
            { at: 0, color: '#fff7c2' }, { at: 0.25, color: '#5fe2ff' },
            { at: 0.5, color: '#5fe2ff' }, { at: 1, color: '#a46bff' },
          ],
          stretch: [1.12, 0.92],
        },
        core: {
          colors: [
            { at: 0, color: '#fffde8' }, { at: 0.25, color: '#c46bff' },
            { at: 0.5, color: '#ffd45c' }, { at: 1, color: '#ff5ea8' },
          ],
        },
        twinkles: { colors: ['#fff2a0', '#ff6aa8', '#5fd8ff'], size: 1.1 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
