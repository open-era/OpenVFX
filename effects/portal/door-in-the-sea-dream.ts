import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { seaDoorFoam, seaDoorFrame, seaDoorShallows, seaDoorSky } from '../../shapes/portal-door-in-the-sea-dream.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'doorHeight'
  | 'doorWidth'
  | 'waveLap'
  | 'foamThickness'
  | 'frameWetness'
  | 'plankWidth'
  | 'skyGlow'
  | 'spray';

const UP = Math.PI / 2;
// Two seconds: exact whole frames in both toon (30 at 15 fps) and pixel (24 at 12 fps), so loops close cleanly.
const PERIOD = 2;
// Half-period for each rhythmic wave lap and expanding ripple ring (15 frames in toon, 12 in pixel).
const WAVE_PERIOD = 1;
// Seconds the door takes to rise from the shallows and settle into its held state.
const OPEN = 0.4;
// Seconds the ending takes after stop().
const RELEASE = 0.7;

/** Size curve for the closing doorway and sky: gentle lift, then sinks cleanly to zero well before RELEASE ends. */
function closeDoor(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
    const t = Math.min(1, (e - 0.12) / 0.60);
    const v = 1.04 * (1 - ease.in(t));
    return flat && v < 0.18 ? 0 : v;
  };
}

/** Size curve for the closing water pool, foam collar, and ripples: brief surge, then draws in cleanly to zero. */
function closeWater(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.14) return 1 + 0.06 * ease.out(e / 0.14);
    const t = Math.min(1, (e - 0.14) / 0.64);
    const v = 1.06 * (1 - ease.in(t));
    return flat && v < 0.16 ? 0 : v;
  };
}

/** Shared builder for both normal and reduced-motion (`calm = true`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.doorHeight;
  const W = H * fx.p.doorWidth;
  const k = Math.sqrt(fx.intensity);
  const lap = fx.p.waveLap;
  const foam = fx.p.foamThickness;
  const wet = fx.p.frameWetness;
  const skyGlow = fx.p.skyGlow;
  const sprayRate = fx.p.spray * fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Frame and sky share the exact same quad and waterline anchor (uv.y = -0.82), leaving headroom for intro overshoot.
  const frameQuadX = W * 0.714;
  const frameQuadY = H * 0.65;
  const frameCenterY = 0.453 * H;
  // Convert plankWidth (share of H) into seaDoorFrame's uv coordinate units.
  const plankUv = Math.min(0.28, Math.max(0.08, ((fx.p.plankWidth * H) / frameQuadX) * 0.70));

  // Shallow sea pool and foam collar around the submerged sill at y = 0.
  const poolW = Math.max(W * 1.18, H * 0.72) * (0.94 + 0.07 * lap);
  const poolH = poolW * 0.36;
  const waterY = -0.08 * H;
  const doorHalfInPool = Math.min(0.65, (W * 0.5) / poolW);

  const foamW = frameQuadX * 1.24;
  const foamH = H * 0.25;
  const foamY = -0.02 * H;
  const sillHalfInFoam = 0.70 / 1.24;

  // Expanding ripple rings around the shallows.
  const ripW = poolW * (1.10 + 0.06 * lap);
  const ripH = ripW * 0.36;

  // Whole-integer wave cycles per 2 s period so loops join with zero jump; 0 in calm reduced motion.
  const waveCycles = calm ? 0 : 2;
  const skyCycles = calm ? 0 : 1;

  // Intro phase ramps arrive at 0 with the exact slope of the looping phase at t = OPEN.
  const introWavePhase = (u: number): number => (u - 1) * waveCycles * (OPEN / PERIOD);
  const introSkyPhase = (u: number): number => (u - 1) * skyCycles * (OPEN / PERIOD);

  const doorClose = closeDoor(flat);
  const doorKeep = (e: number): number => (doorClose(e) <= 0 ? 0 : 1);
  const waterClose = closeWater(flat);
  const softFadeOut = keys([0, 1], [0.48, 1], [0.78, 0]);
  const waterCloseSpec = flat ? { size: waterClose } : { size: waterClose, alpha: softFadeOut };
  const introOpen = (u: number): number => 0.16 + 0.84 * ease.outBack(u);
  const introAlpha = flat ? 1 : fade(0.16, 0);
  const shrinkSprites = { size: keys([0, 1], [0.35, 0]) };
  const dropSizeOver = pix ? keys([0, 0.4], [0.15, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.25], [0.18, 1], [1, 0.25]);
  const dropAlphaOver = pix ? undefined : fade(0.08, 0.3);

  // =========================================================================
  // 1. OPENING (loop: false, 0..OPEN): shallows spread, door rises, sky wakes
  // =========================================================================

  fx.shape(seaDoorShallows, {
    name: 'water', loop: false, dur: OPEN, pos: [0, waterY],
    size: [(u) => poolW * (0.2 + 0.8 * ease.outCubic(u)), (u) => poolH * (0.2 + 0.8 * ease.outCubic(u))],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.25 : 0, alpha: introAlpha,
    p: { lap, doorHalf: doorHalfInPool, shimmer: skyGlow, phase: introWavePhase, cycles: 0 },
  });

  fx.shape(seaDoorSky, {
    name: 'sky', loop: false, dur: OPEN, pos: [0, frameCenterY], size: [frameQuadX, frameQuadY],
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.55 : 0.1, alpha: introAlpha,
    p: { plank: plankUv, open: introOpen, glow: (u) => skyGlow * (0.35 + 0.65 * ease.out(u)), phase: introSkyPhase, cycles: 0 },
  });

  fx.shape(seaDoorFrame, {
    name: 'frame', loop: false, dur: OPEN, pos: [0, frameCenterY], size: [frameQuadX, frameQuadY],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.08, alpha: introAlpha,
    p: { plank: plankUv, open: introOpen, wet, lap, phase: introWavePhase, cycles: 0 },
  });

  fx.shape(seaDoorFoam, {
    name: 'foam', loop: false, dur: OPEN, pos: [0, foamY],
    size: [(u) => foamW * (0.25 + 0.75 * ease.outCubic(u)), (u) => foamH * (0.2 + 0.8 * ease.outCubic(u))],
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.35 : 0, alpha: introAlpha,
    p: { lap, foam, sillHalf: sillHalfInFoam, phase: introWavePhase, cycles: 0 },
  });

  // Opening ripple ring spreading out as the door settles into the shallows.
  if (flat) {
    fx.shape(solidRing, {
      name: 'ripples', loop: false, dur: 0.52, pos: [0, waterY], size: [ripW, ripH],
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.28, 0.94, ease.outCubic), width: ramp(0.085 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'ripples', loop: false, dur: 0.52, pos: [0, waterY], size: [ripW, ripH],
      color: 'primary', color2: 'core', glow: 0.65, alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.28, 0.94, ease.outCubic), width: ramp(0.11, 0.03, ease.out), bloom: 0.7 },
    });
  }

  // Opening sea-spray splash lifted off the sill as the frame emerges.
  if (fx.p.spray > 0) {
    fx.sprites({
      name: 'spray', loop: false, sprite: 'mote', count: (fx.p.spray / 14) * 10 * k, emit: 0.14, life: [0.35, 0.55],
      from: { shape: 'line', from: [-W * 0.52, 0], to: [W * 0.52, 0] }, dir: UP, spread: 1.5,
      speed: [1.3 + 0.4 * lap, 2.3 + 0.7 * lap], gravity: 5.2, drag: 0.6,
      size: [0.055, 0.095], sizeOver: dropSizeOver, alphaOver: dropAlphaOver,
      color: ['core', 'primary', 'accent'], glow: 0.75,
    });
  }

  fx.light({
    name: 'light', loop: false, dur: OPEN, pos: [0, 0.35 * H], color: 'accent',
    intensity: ramp(0.2, 0.9 * skyGlow, ease.out), radius: H * 1.9,
  });

  // =========================================================================
  // 2. HELD STATE (at: OPEN, seamless 2 s loop)
  // =========================================================================

  fx.shape(seaDoorShallows, {
    name: 'water', at: OPEN, pos: [0, waterY], size: [poolW, poolH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.25 : 0,
    p: { lap, doorHalf: doorHalfInPool, shimmer: skyGlow, phase: 0, cycles: waveCycles },
    close: waterCloseSpec,
  });

  fx.shape(seaDoorSky, {
    name: 'sky', at: OPEN, pos: [0, frameCenterY], size: [frameQuadX, frameQuadY],
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.55 : 0.1,
    p: { plank: plankUv, open: 1, glow: skyGlow, phase: 0, cycles: skyCycles },
    close: { size: doorKeep, p: { open: doorClose } },
  });

  fx.shape(seaDoorFrame, {
    name: 'frame', at: OPEN, pos: [0, frameCenterY], size: [frameQuadX, frameQuadY],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.08,
    p: { plank: plankUv, open: 1, wet, lap, phase: 0, cycles: waveCycles },
    close: { size: doorKeep, p: { open: doorClose } },
  });

  fx.shape(seaDoorFoam, {
    name: 'foam', at: OPEN, pos: [0, foamY], size: [foamW, foamH],
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.35 : 0,
    p: { lap, foam, sillHalf: sillHalfInFoam, phase: 0, cycles: waveCycles },
    close: waterCloseSpec,
  });

  // Rhythmic lapping ripples radiating outward every WAVE_PERIOD (1 s); in calm mode, a quiet steady ring.
  if (calm) {
    if (flat) {
      fx.shape(solidRing, {
        name: 'ripples', at: OPEN, pos: [0, waterY], size: [ripW, ripH],
        color: 'primary', color2: 'accent', glow: 0,
        p: { radius: 0.78, width: 0.06 * chunk }, close: { size: waterClose },
      });
    } else {
      fx.shape(ring, {
        name: 'ripples', at: OPEN, pos: [0, waterY], size: [ripW, ripH],
        color: 'primary', color2: 'accent', glow: 0.45, alpha: 0.55,
        p: { radius: 0.78, width: 0.06, bloom: 0.6 }, close: { size: waterClose },
      });
    }
  } else if (flat) {
    fx.shape(solidRing, {
      name: 'ripples', at: OPEN, dur: WAVE_PERIOD, pos: [0, waterY], size: [ripW, ripH],
      color: 'primary', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.36, 0.94, ease.out),
        width: keys([0, 0.075 * chunk * (0.75 + 0.25 * lap)], [0.78, 0.03 * chunk], [0.95, 0]),
      },
      close: { size: waterClose },
    });
  } else {
    fx.shape(ring, {
      name: 'ripples', at: OPEN, dur: WAVE_PERIOD, pos: [0, waterY], size: [ripW, ripH],
      color: 'primary', color2: 'core', glow: 0.65,
      alpha: keys([0, 0], [0.14, 0.65], [0.92, 0]),
      p: {
        radius: ramp(0.36, 0.94, ease.out),
        width: ramp(0.08 * (0.75 + 0.25 * lap), 0.025, ease.out),
        bloom: 0.7,
      },
      close: { size: waterClose },
    });
  }

  // Falling sea-spray droplets kicked off the sill by lapping waves (max life 0.5 divides PERIOD = 2).
  if (fx.p.spray > 0) {
    fx.sprites({
      name: 'spray', at: OPEN, sprite: 'mote', rate: sprayRate * 0.65, life: [0.34, 0.5],
      from: { shape: 'line', from: [-W * 0.56, foamY + 0.05], to: [W * 0.56, foamY + 0.05] },
      dir: UP, spread: calm ? 0.5 : 1.35, speed: [1.35 + 0.55 * lap, 2.25 + 0.8 * lap], gravity: 5.8, drag: 0.35,
      size: [0.062, 0.11], sizeOver: dropSizeOver, alphaOver: dropAlphaOver,
      color: ['core', 'primary', 'accent'], glow: 0.85, close: shrinkSprites,
    });

    // Buoyant sea-mist & dream motes rising softly through the doorway (max life 1.0 divides PERIOD = 2).
    fx.sprites({
      name: 'spray', at: OPEN, sprite: 'spark', rate: sprayRate * 0.35, life: [0.65, 1.0],
      from: { shape: 'box', w: W * 0.85, h: H * 0.45, at: [0, 0.32 * H] },
      dir: UP, spread: calm ? 0.2 : 0.6, speed: [0.25, 0.6], gravity: -0.8, drag: 0.3,
      wobble: calm ? undefined : { amp: 0.14, freq: 1.1 },
      size: [0.055, 0.09], aspect: [1.15, 1.7], sizeOver: dropSizeOver, alphaOver: dropAlphaOver,
      color: ['core', 'accent', 'primary'], glow: 0.9, close: shrinkSprites,
    });
  }

  fx.light({
    name: 'light', at: OPEN, pos: [0, 0.35 * H], color: 'accent',
    intensity: (u) => (0.78 + (calm ? 0 : 0.18 * Math.sin(u * Math.PI * 4))) * skyGlow,
    radius: H * 1.9, close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  // =========================================================================
  // 3. ENDING (when: 'stop', 0..RELEASE): closing ripple and parting sea spray
  // =========================================================================

  if (flat) {
    fx.shape(solidRing, {
      name: 'ripples', when: 'stop', dur: RELEASE * 0.82, pos: [0, waterY], size: [ripW, ripH],
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.45, 0.92, ease.outCubic), width: ramp(0.08 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'ripples', when: 'stop', dur: RELEASE * 0.82, pos: [0, waterY], size: [ripW, ripH],
      color: 'primary', color2: 'core', glow: 0.65, alpha: fall(0.15, ease.out),
      p: { radius: ramp(0.45, 0.92, ease.outCubic), width: ramp(0.1, 0.025, ease.out), bloom: 0.7 },
    });
  }

  if (fx.p.spray > 0) {
    fx.sprites({
      name: 'spray', when: 'stop', sprite: 'mote', count: (fx.p.spray / 14) * 8 * k, emit: 0.1, life: [0.22, 0.34],
      from: { shape: 'line', from: [-W * 0.45, 0], to: [W * 0.45, 0] }, dir: UP, spread: 1.4,
      speed: [1.1 + 0.3 * lap, 2.0 + 0.5 * lap], gravity: 5.5, drag: 0.5,
      size: [0.052, 0.085], sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0),
      color: ['core', 'primary'], glow: 0.75,
    });
  }

  fx.feel({ at: 0, shake: 0.08, zoom: 0.02 });
  fx.sound('whoosh', { loop: false, volume: 0.45 });
  fx.sound('portal', { loop: true, volume: 0.65 });
  fx.sound('whoosh', { when: 'stop', volume: 0.55 });
}

export default defineEffect({
  id: 'portal.door-in-the-sea-dream',
  title: 'Door in the Sea Dream',
  category: 'portal',
  kind: 'reflect',
  objects: ['frame'],
  source: 'door-in-the-sea-dream/sea-door-frame-in-shallows',
  use: 'A freestanding weathered timber door frame stands upright in lapping knee-deep shallows with a surreal sky glowing inside; place at the waterline and stop when the doorway closes.',
  find: {
    en: ['sea door', 'dream door', 'surreal portal', 'water doorway', 'timber door frame', 'shallows gate', 'ocean threshold', 'dream portal'],
    zh: ['海中之门', '梦境之门', '浅海门框', '超现实传送门', '海上木门', '潮汐之门'],
  },
  events: ['portal.open', 'teleport.gate', 'spawn.portal'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.25,
  center: [0, 0.65],
  extentMax: 4.5,
  elemental: true,
  params: {
    doorHeight: {
      default: 2.2, min: 1.3, max: 3.4,
      about: 'Height of the freestanding sea door frame in units; 2.2 suits a standing doorway.',
    },
    doorWidth: {
      default: 0.56, min: 0.38, max: 0.78,
      about: 'Width of the doorway as a share of its height: 0.38 is slender and tall, 0.78 is broad.',
    },
    waveLap: {
      default: 1.0, min: 0.25, max: 2.2,
      about: 'Amplitude of the shallow ripples lapping up against the sill and pulling back.',
    },
    foamThickness: {
      default: 1.0, min: 0.25, max: 2.2,
      about: 'Thickness of the sliding rim of sea foam clinging to the planks and sill on each pullback.',
    },
    frameWetness: {
      default: 1.0, min: 0.2, max: 2.0,
      about: 'Height and gloss of the sea-soaked wetness climbing the weathered timber jambs.',
    },
    plankWidth: {
      default: 0.13, min: 0.08, max: 0.22,
      about: 'Thickness of the weathered timber posts and lintel as a share of the doorway height.',
    },
    skyGlow: {
      default: 1.0, min: 0.3, max: 2.0,
      about: 'Brightness and cloud-band shimmer of the other sky glowing inside the open frame.',
    },
    spray: {
      default: 14, min: 0, max: 36,
      about: 'Sea-spray beads and dream-mist motes rising from the lapping sill per second; 0 for none.',
    },
  },
  variants: {
    stormTide: {
      about: 'A tempest-swept sea door with heavy lapping surges, thick receding foam, soaked timber and brisk spray.',
      colors: ['#1ec8d8', '#3e5c76', '#86f2ff'],
      speed: 1.35,
      params: { waveLap: 2.0, foamThickness: 2.0, frameWetness: 1.9, spray: 32, doorWidth: 0.68 },
    },
    moonlitShallows: {
      about: 'A tall, slender midnight doorway standing in glassy silver-blue water with bright moonlight and no spray.',
      colors: ['#5698ff', '#3a4b7c', '#d8ecff'],
      speed: 0.7,
      params: { doorHeight: 2.7, doorWidth: 0.42, waveLap: 0.35, foamThickness: 0.5, skyGlow: 1.8, spray: 0 },
    },
    sunbleached: {
      about: 'A golden-hour driftwood frame with thick dry beams, warm coral sky and gentle turquoise shallows.',
      colors: ['#32cfa8', '#d49d62', '#ff8c69'],
      params: { plankWidth: 0.19, frameWetness: 0.35, foamThickness: 0.7, skyGlow: 1.5 },
    },
    sunkenShrine: {
      about: 'A compact mystical threshold soaked high with sea-glow, intense violet sky and dense rising mist.',
      colors: ['#00dca6', '#2e455c', '#b266ff'],
      params: { doorHeight: 1.5, doorWidth: 0.66, skyGlow: 2.0, frameWetness: 1.7, spray: 26 },
    },
    stillFrame: {
      about: 'Only the weathered timber door frame standing empty in lapping shallows, with the inner sky switched off.',
      params: { waveLap: 0.55, foamThickness: 1.35, plankWidth: 0.17, spray: 6 },
      parts: { sky: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
