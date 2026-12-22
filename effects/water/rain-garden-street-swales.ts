import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { swaleKerbBasin, swalePool, swaleReeds } from '../../shapes/water-rain-garden-street-swales.ts';

type Params =
  | 'fillLevel'
  | 'dipDepth'
  | 'swaleLength'
  | 'terraceRows'
  | 'runoffWidth'
  | 'rippleWaves'
  | 'reedDensity'
  | 'dropRate';

// Opening fill window: basin settles during attack (0..0.18 s), then water climbs row by row from the bottom
// trench to the kerb lip over 0.18..1.26 s and hands off seamlessly to the sustained 2 s holding pool.
const FILL_START = 0.18;
const FILL_DUR = 1.08;

/** Shared builder for both full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const halfW = fx.p.swaleLength;
  const dip = fx.p.dipDepth;
  const halfH = 0.80 + 0.38 * dip;
  const fillTarget = fx.p.fillLevel;
  const rows = Math.round(fx.p.terraceRows);
  const waves = Math.round(fx.p.rippleWaves);
  const runoffW = fx.p.runoffWidth;
  const reeds = fx.p.reedDensity;
  const dropRate = fx.p.dropRate;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Kerb-cut inlet coordinates in world units (matched to swaleKerbBasin uv x = -0.14)
  const inletX = -0.14 * halfW;
  const tarmacY = 0.59 * halfH;
  const kerbLipY = 0.31 * halfH;
  const poolLandY = 0.02 * halfH;

  // Release curves: runoff cuts off first, water drains cleanly down row by row, reeds & basin shrink away
  // cleanly to 0 well before release ends. Flat themes close strictly by size (no translucent alpha fade)
  // so toon leaves no grey patch and pixel leaves no checkerboard!
  const closeBasin = {
    size: keys([0, 1], [0.42, 1], [0.74, 0]),
    ...(flat ? {} : { alpha: keys([0, 1], [0.45, 1], [0.76, 0]) }),
  };
  const closePool = {
    size: keys([0, 1], [0.54, 1], [0.72, 0]),
    p: { fill: keys([0, 1], [0.12, 0.82], [0.56, 0]) },
    ...(flat ? {} : { alpha: keys([0, 1], [0.48, 0.88], [0.72, 0]) }),
  };
  const closeRunoff = {
    size: keys([0, 1], [0.30, 0]),
    alpha: keys([0, 1], [0.28, 1], [0.34, 0]),
  };
  const closeReeds = {
    size: keys([0, 1], [0.32, 1], [0.68, 0]),
    p: { lush: keys([0, 1], [0.28, 0.88], [0.62, 0]) },
  };
  const closeDrops = {
    size: keys([0, 1], [0.30, 0]),
  };

  // ---- 1. Kerbside tarmac lip, stone slab, kerb-cut inlet notch & terraced gravel swale depression
  fx.shape(swaleKerbBasin, {
    name: 'kerbBasin',
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: flat ? 0 : 0.25,
    close: closeBasin,
    p: {
      rows,
      depth: dip,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Stormwater pool: fills row by row during opening, then holds brimming at fillLevel
  // Opening fill curve climbs steadily row by row from a thin bottom trickle and stops cleanly at fillTarget.
  const fillRise = (u: number): number => {
    const base = ease.smooth(u);
    const stepWave = calm ? 0 : 0.024 * Math.sin(u * rows * Math.PI * 2) * (1 - u);
    return Math.min(fillTarget, Math.max(0.06, fillTarget * (0.08 + 0.92 * base) + stepWave));
  };
  const poolBaseParams = {
    rows,
    waves,
    shimmer: calm ? 0 : 1,
    phase,
    solid: flat ? 1 : 0,
  };
  // Opening fill phase (FILL_START .. FILL_START + FILL_DUR)
  fx.shape(swalePool, {
    name: 'swaleWater',
    loop: false,
    at: FILL_START,
    dur: FILL_DUR,
    size: [halfW, halfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.45,
    close: closePool,
    p: {
      ...poolBaseParams,
      fill: fillRise,
    },
  });
  // Sustained holding phase (FILL_START + FILL_DUR .. stop), seamless 2 s loop
  fx.shape(swalePool, {
    name: 'swaleWater',
    at: FILL_START + FILL_DUR,
    dur: 2,
    size: [halfW, halfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.45,
    close: closePool,
    p: {
      ...poolBaseParams,
      fill: fillTarget,
    },
  });
  // Subtle wet surface light for hosts with scene lighting
  fx.light({
    name: 'swaleWater',
    pos: [0, -0.12 * halfH],
    color: 'primary',
    intensity: (u) => (0.55 + 0.15 * Math.sin(u * Math.PI * 2 * (calm ? 0 : 1))) * fillTarget * k,
    radius: halfW * 1.4,
    close: { alpha: keys([0, 1], [0.58, 0]) },
  });

  // ---- 3. Thin glossy tarmac runoff sheet sliding off the road apron over the kerb cut into the swale
  if (runoffW > 0) {
    const sheetHalfSpan = 0.145 * halfW * (0.65 + 0.35 * runoffW);
    // Main broad glossy sheet ribbon + two tight flanking sheen ribbons so it reads as one cohesive sheet
    const strands: readonly { off: number; widthScale: number; delay: number; paint: readonly ('core' | 'primary' | 'accent')[] }[] = [
      { off: 0, widthScale: 0.28, delay: 0, paint: ['core', 'primary', 'accent'] },
      { off: -0.46, widthScale: 0.13, delay: 0.18, paint: ['primary', 'core', 'accent'] },
      { off: 0.46, widthScale: 0.13, delay: 0.34, paint: ['primary', 'core', 'accent'] },
    ];
    for (const [i, st] of strands.entries()) {
      const baseW = st.widthScale * runoffW * (0.78 + 0.22 * (halfW / 1.65));
      // Slides diagonally from upper-left tarmac edge through the kerb-cut chute and fans onto the pool
      const xTop = inletX - 0.08 * halfW + st.off * sheetHalfSpan * 0.58;
      const xMid = inletX + st.off * sheetHalfSpan * 0.85;
      const xBot = inletX + 0.05 * halfW + st.off * sheetHalfSpan * 1.38;
      const yEnd = poolLandY + 0.12 * halfH * fillTarget + (i === 0 ? -0.05 * halfH : 0.01 * halfH);
      fx.ribbon({
        name: 'runoffSheet',
        at: st.delay,
        dur: 1,
        segments: 14,
        path: (s, u) => {
          const sway = calm ? 0 : Math.sin((s * 2.0 - u * 2) * Math.PI) * 0.024 * halfW;
          const x =
            s < 0.45
              ? xTop + (xMid - xTop) * ease.inOut(s / 0.45)
              : xMid + (xBot - xMid) * ease.out((s - 0.45) / 0.55);
          const y =
            s < 0.42
              ? tarmacY + (kerbLipY - tarmacY) * ease.in(s / 0.42)
              : kerbLipY + (yEnd - kerbLipY) * ease.out((s - 0.42) / 0.58);
          return [x + sway * s, y];
        },
        head: 1,
        tail: 0,
        width: (u) => {
          const surge = calm ? 1 : 0.86 + 0.24 * (0.5 + 0.5 * Math.sin((u + i * 0.33) * Math.PI * 2));
          return baseW * surge * k;
        },
        taper: (s) => {
          const entry = ease.out(clamp01(s / 0.14));
          const fan = 0.78 + 0.52 * s;
          const tip = ease.out(clamp01((1 - s) / 0.16));
          return entry * fan * tip;
        },
        color: st.paint,
        alpha: flat ? 1 : 0.9,
        glow: flat ? 0 : 0.65,
        close: closeRunoff,
      });
    }
  }

  // ---- 4. Swaying rain-garden sedge/reed tufts along the damp banks
  if (reeds > 0) {
    fx.shape(swaleReeds, {
      name: 'bankReeds',
      size: [halfW * 1.14, halfH * 1.14],
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: flat ? 0 : 0.25,
      close: closeReeds,
      p: {
        lush: reeds,
        sway: calm ? 0 : 1,
        phase,
        solid: flat ? 1 : 0,
      },
    });
  }

  // ---- 5. Falling storm raindrops and kerb-inlet splash beads (real downward gravity)
  if (dropRate > 0) {
    const rainScale = calm ? 0.5 : 1;
    const floorClipY = -0.34 * halfH;
    const clipRain = (p: Particle): void => {
      // Fade out cleanly before drops pass below the swale pool surface (never writes p.x/p.y/p.rgb)
      const above = clamp01((p.y - floorClipY) / (0.28 * halfH));
      p.alpha *= ease.smooth(above);
    };
    // Falling storm raindrops pattering down into the swale (life 0.5 s divides 2 s period)
    fx.sprites({
      name: 'rainDrops',
      sprite: flat ? 'disc' : 'streak',
      rate: dropRate * 0.65 * rainScale * fx.intensity,
      life: 0.5,
      from: { shape: 'box', w: halfW * 1.52, h: 0.18, at: [0, halfH * 0.86] },
      dir: -Math.PI / 2 - 0.14,
      spread: 0.08,
      speed: [1.35, 2.25],
      gravity: 11.5,
      drag: 1.4,
      size: flat && !pixel ? [0.038, 0.056] : pixel ? [0.055, 0.078] : [0.05, 0.075],
      aspect: flat ? [1.6, 2.4] : [3.2, 4.8],
      rot: 'velocity',
      sizeOver: fade(0.14, 0.26),
      alpha: flat ? 1 : 0.86,
      alphaOver: fade(0.12, 0.30),
      color: ['core', 'primary'],
      glow: flat ? 0 : 0.6,
      close: closeDrops,
      each: clipRain,
    });
    // Kerb-inlet splash droplets hopping up where the runoff sheet lands on the swale surface
    fx.sprites({
      name: 'rainDrops',
      sprite: 'mote',
      rate: dropRate * 0.45 * rainScale * fx.intensity,
      life: [0.25, 0.5],
      from: { shape: 'box', w: 0.30 * halfW * Math.max(0.5, runoffW), h: 0.1, at: [inletX, poolLandY + 0.10 * halfH * fillTarget] },
      dir: Math.PI / 2,
      spread: 1.55,
      speed: [0.95, 1.9],
      gravity: 9.2,
      drag: 1.6,
      size: flat && !pixel ? [0.04, 0.062] : pixel ? [0.056, 0.082] : [0.052, 0.084],
      sizeOver: ramp(0.5, 0.95, ease.outCubic),
      alpha: flat ? 1 : 0.88,
      alphaOver: fade(0.1, 0.45),
      color: ['accent', 'core'],
      glow: flat ? 0 : 0.7,
      close: closeDrops,
      each: clipRain,
    });
  }

  // ---- Audio
  fx.sound('rain', { loop: true, volume: Math.min(1, 0.35 + 0.012 * dropRate + 0.18 * runoffW) });
  fx.sound('whoosh', { when: 'stop', volume: 0.32, pitch: 0.82 });
}

export default defineEffect({
  id: 'water.rain-garden-street-swales',
  title: 'Rain garden street swale',
  category: 'water',
  kind: 'liquid',
  objects: ['kerbBasin', 'bankReeds'],
  source: 'rain-garden-street-swales/kerbside-swale-bowl-fill',
  use: 'A shallow kerbside rain-garden swale catches a glossy sheet of street runoff, filling row by row up to the lip and holding steady while the shower lasts.',
  find: {
    en: ['rain garden', 'street swale', 'kerbside swale', 'stormwater', 'runoff', 'puddle fill', 'gutter basin', 'bioswale', 'kerb dip', 'water basin'],
    zh: ['雨水花园', '植草沟', '路缘浅洼', '雨水蓄水', '径流', '路边积水', '排水洼地'],
  },
  events: ['weather.rain', 'weather.storm'],
  elemental: true,
  timing: 'sustained',
  duration: 2,
  attack: 0.18,
  release: 0.55,
  extent: 1.95,
  extentMax: 2.85,
  params: {
    fillLevel: {
      default: 0.85,
      min: 0.2,
      max: 1,
      about: 'How high the collected stormwater rises in the swale bowl: 0.2 leaves a thin bottom channel, 1 fills right to the kerb lip.',
    },
    dipDepth: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'Vertical depth and terrace steepness of the kerbside swale depression.',
    },
    swaleLength: {
      default: 1.65,
      min: 0.95,
      max: 2.4,
      about: 'Half-length of the kerbside rain-garden swale along the street, in units.',
    },
    terraceRows: {
      default: 5,
      min: 3,
      max: 8,
      about: 'Number of stepped gravel contour rows visible along the swale bowl as the water rises; rounded to a whole number.',
    },
    runoffWidth: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Width of the glossy tarmac runoff sheet sliding over the kerb cut into the swale; 0 for none.',
    },
    rippleWaves: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Concentric stormwater ripple pulses expanding from the inlet every 2 s; rounded to a whole number.',
    },
    reedDensity: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Height and lushness of the rain-garden sedge reed tufts rooted along the swale banks; 0 for none.',
    },
    dropRate: {
      default: 22,
      min: 0,
      max: 48,
      about: 'Falling storm raindrops and kerb-inlet splash beads pattering into the swale per second; 0 for none.',
    },
  },
  variants: {
    cloudburst: {
      about: 'A brimming storm downpour filling right to the kerb lip with wide rushing runoff, dense ripples and brisk splashing rain.',
      colors: ['#38c6ff', '#2c5378', '#52e0a8'],
      params: { fillLevel: 1, runoffWidth: 1.85, rippleWaves: 4, dropRate: 44, dipDepth: 1.25 },
      volume: 1.3,
    },
    lushGarden: {
      about: 'A leafy street bioswale with tall swaying sedge reeds, emerald-tinted water and a gentle shower.',
      colors: ['#3bd4a8', '#59705c', '#82f04d'],
      params: { reedDensity: 1.75, fillLevel: 0.78, terraceRows: 6, dropRate: 14, runoffWidth: 0.75 },
    },
    gutterRunoff: {
      about: 'A bare urban stone kerb dip catching warm streetlight runoff with no reeds and a shallow glossy puddle.',
      colors: ['#ffbe4d', '#5c5266', '#ffe694'],
      params: { reedDensity: 0, fillLevel: 0.48, dipDepth: 0.72, runoffWidth: 1.5, terraceRows: 4 },
    },
    toxicDrain: {
      about: 'Glowing acid-green runoff pooling in a deep terraced kerb sump with lively chemical ripples.',
      colors: ['#8bff3d', '#2b4f3a', '#d8ff59'],
      params: { dipDepth: 1.45, fillLevel: 0.92, rippleWaves: 3, terraceRows: 7, dropRate: 30 },
      glow: 1.4,
    },
    stillBasin: {
      about: 'A calm post-shower swale holding clear still water after the runoff sheet and rain have eased off.',
      colors: ['#7ad8ff', '#4b6680', '#70cfa0'],
      params: { fillLevel: 0.72, runoffWidth: 0, dropRate: 0, rippleWaves: 1, reedDensity: 1.15 },
      volume: 0.35,
    },
    silverTrickle: {
      about: 'A narrow silver stream of fresh rainwater glinting along the kerb cut with only a thin clear channel and a light sprinkle.',
      colors: ['#4fa8d8', '#55616f', '#e8f8ff'],
      params: { runoffWidth: 0.32, fillLevel: 0.2, dipDepth: 0.45, terraceRows: 3, swaleLength: 2.1, rippleWaves: 1, reedDensity: 0, dropRate: 10 },
      stretch: [1.35, 0.65],
      glow: 1.1,
      parts: {
        runoffSheet: { size: 1.25, glow: 2.2, colors: { primary: '#bfe8ff', core: '#ffffff', accent: '#ffffff' } },
        swaleWater: { opacity: 0.72 },
      },
      volume: 0.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
