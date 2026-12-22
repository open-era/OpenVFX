import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { clearMaskShell, maskBreathCloud } from '../../shapes/smoke-clear-mask-fog.ts';

type Params =
  | 'maskSize'
  | 'fogDensity'
  | 'fogSpread'
  | 'breathCycles'
  | 'rimSeal'
  | 'wispRate'
  | 'dropletRate'
  | 'glintRate';

const UP = Math.PI / 2;
// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel) for a stutter-free seamless loop.
const PERIOD = 2;
// Opening duration as the clear mask settles in and initial breath condensation forms.
const OPEN = 0.3;
// Release duration after stop(): condensation evaporates cleanly, clear glass gleams, then mask retracts.
const RELEASE = 0.6;
const ROOM = 1.15;

/** Mask closing scale: stays open while fog evaporates and glass gleams clear, then shrinks smoothly to 0. */
function maskCloseSize(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.44) return 1;
    if (e >= 0.78) return 0;
    const s = 1 - ease.in((e - 0.44) / 0.34);
    return flat && s < 0.28 ? 0 : s;
  };
}

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const maskH = fx.p.maskSize;
  const density = fx.p.fogDensity;
  const spread = fx.p.fogSpread;
  const cycles = calm ? 0 : Math.round(fx.p.breathCycles);
  const rimSeal = fx.p.rimSeal;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const softBoost = soft ? 1.35 : 1;

  const phase = fx.rand.next();
  const halfW = 0.58;
  const halfH = 0.74;
  const maskQuad = maskH / halfH;
  const maskW = maskQuad * halfW;

  const closeMask = maskCloseSize(flat);
  const shrinkOut = { size: keys([0, 1], [0.26, 0]) };

  const shellParams = { halfW, halfH, rimSeal, solid: flat ? 1 : 0, phase };
  const fogParams = { halfW, halfH, rimSeal, density, spread, cycles, solid: flat ? 1 : 0, phase };

  // ---- Opening (0 .. OPEN): clear face mask settles in and baseline warm breath mist condenses on the glass.
  const introScale = (u: number): number => 0.45 + 0.55 * ease.outCubic(u);
  fx.shape(clearMaskShell, {
    name: 'mask',
    loop: false,
    dur: OPEN,
    size: (u) => maskQuad * introScale(u),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.36 : 0,
    p: { ...shellParams, clearGleam: 0 },
  });
  fx.shape(maskBreathCloud, {
    name: 'breathFog',
    loop: false,
    dur: OPEN,
    size: (u) => maskQuad * introScale(u),
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.18 : 0,
    // Hand off seamlessly at u = 1 to the standing loop's U = 0 state (cycles: 0 -> baseline mist in calm, or low exhale start).
    p: { ...fogParams, cycles: calm ? 0 : 1, grow: ramp(0.15, 1, ease.outCubic), clearEvap: 0 },
  });

  // ---- Standing hold (at: OPEN, seamless PERIOD loop): clear mask fogs up on each exhale and clears back on inhale.
  fx.shape(clearMaskShell, {
    name: 'mask',
    at: OPEN,
    size: maskQuad,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.36 : 0,
    p: { ...shellParams, clearGleam: 0 },
    close: {
      size: closeMask,
      p: { clearGleam: keys([0, 0], [0.06, 0.08], [0.44, 1], [1, 1]) },
    },
  });
  fx.shape(maskBreathCloud, {
    name: 'breathFog',
    at: OPEN,
    size: maskQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.18 : 0,
    p: { ...fogParams, grow: 1, clearEvap: 0 },
    close: {
      size: (e) => (e >= 0.42 ? 0 : 1),
      p: { clearEvap: keys([0, 0], [0.4, 1], [1, 1]) },
    },
  });

  // Soft breathing ambient glow pulsing gently with each warm exhale.
  const breathe = pulse(Math.max(1, cycles));
  fx.light({
    name: 'breathFog',
    at: OPEN,
    pos: [0, -maskH * 0.15],
    color: 'accent',
    intensity: (u) => 0.48 + (calm ? 0 : 0.26 * breathe(u)),
    radius: maskH * 2.6,
    close: { alpha: keys([0, 1], [0.22, 1.25], [0.74, 0]) },
  });

  // Warm buoyant breath vapour wisps curling gently upward from the lower mouth/nose zone (negative gravity = buoyancy).
  if (fx.p.wispRate > 0) {
    const liftMult = calm ? 0.45 : 1;
    fx.sprites({
      name: 'exhaleWisps',
      sprite: 'puff',
      rate: fx.p.wispRate * n,
      life: [0.5, 1],
      from: { shape: 'box', w: maskW * 0.9, h: maskH * 0.22, at: [0, -maskH * 0.28] },
      dir: UP,
      spread: 0.82,
      speed: [0.35 * liftMult, 0.85 * liftMult],
      gravity: -2.0 * liftMult,
      drag: 1.05,
      size: [0.16 * softBoost, 0.27 * softBoost],
      sizeOver: pix ? keys([0, 0.35], [0.24, 1], [0.74, 0.85], [1, 0]) : keys([0, 0.3], [0.24, 1], [1, 0.22]),
      alphaOver: pix ? undefined : fade(0.14, 0.38),
      wobble: calm ? undefined : { amp: 0.13, freq: 1.9 },
      color: ['primary', 'secondary'],
      glow: soft ? 0.42 : 0.05,
      close: shrinkOut,
    });
  }

  // Fine condensation water droplets beading along the lower clear mask and trickling downward (positive gravity).
  if (fx.p.dropletRate > 0) {
    fx.sprites({
      name: 'droplets',
      sprite: 'mote',
      rate: fx.p.dropletRate * n,
      life: [0.5, 1],
      from: { shape: 'line', from: [-maskW * 0.62, -maskH * 0.52], to: [maskW * 0.62, -maskH * 0.52] },
      dir: -UP,
      spread: 0.5,
      speed: [calm ? 0.1 : 0.18, calm ? 0.28 : 0.48],
      gravity: 2.1,
      drag: 0.95,
      size: [0.062 * softBoost, 0.105 * softBoost],
      sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.74, 0.85], [1, 0]) : keys([0, 0.35], [0.2, 1], [1, 0.18]),
      alphaOver: pix ? undefined : fade(0.12, 0.36),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
      close: shrinkOut,
    });
  }

  // Crisp specular micro-glints catching light across the clear acrylic curve and wet condensation film.
  if (fx.p.glintRate > 0) {
    fx.sprites({
      name: 'glint',
      sprite: 'flare',
      rate: fx.p.glintRate * 0.65 * n,
      life: [0.25, 0.5],
      from: { shape: 'box', w: maskW * 1.28, h: maskH * 1.28, at: [0, 0.04] },
      speed: [0.04, 0.16],
      drag: 3,
      size: [0.085 * softBoost, 0.15 * softBoost],
      sizeOver: bump(0.3),
      alphaOver: pix ? undefined : bump(0.3),
      spin: calm ? 0 : [-2.0, 2.0],
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
      close: shrinkOut,
    });

    // Clear-glass shimmer ring hugging the mask contour when stop() evaporates the breath fog.
    if (flat) {
      fx.shape(solidRing, {
        name: 'glint',
        when: 'stop',
        dur: 0.26,
        size: [maskW * 1.0, maskH * 0.98],
        color: 'core',
        color2: 'accent',
        glow: 0,
        p: { radius: ramp(0.28, 0.88, ease.outCubic), width: ramp(0.13 * chunk, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'glint',
        when: 'stop',
        dur: 0.3,
        size: [maskW * 1.02 * ROOM, maskH * 0.98 * ROOM],
        color: 'core',
        color2: 'accent',
        glow: 0.9,
        alpha: keys([0, 0.2], [0.26, 0.92], [1, 0]),
        p: { radius: ramp(0.28 / ROOM, 0.88 / ROOM, ease.outCubic), width: ramp(0.11 / ROOM, 0.03 / ROOM, ease.out) },
      });
      fx.shape(glow, {
        name: 'glint',
        when: 'stop',
        at: 0.04,
        dur: 0.28,
        size: [maskW * 1.0, maskH * 0.95],
        color: 'accent',
        color2: 'core',
        glow: 0.95,
        alpha: (u) => 0.52 * bump(0.28)(u),
        p: { power: 1.6 },
      });
    }

    // Crisp evaporation sparkles lifting off the cleared shield on stop().
    fx.sprites({
      name: 'glint',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(5, fx.p.glintRate * 0.75) * k,
      emit: 0.08,
      life: [0.18, 0.3],
      from: { shape: 'box', w: maskW * 0.9, h: maskH * 0.65, at: [0, -maskH * 0.1] },
      dir: UP,
      spread: 1.05,
      speed: [calm ? 0.6 : 1.1, calm ? 1.2 : 2.1],
      gravity: -1.4,
      drag: 1.8,
      size: [0.055 * softBoost, 0.088 * softBoost],
      aspect: [1.6, 2.8],
      sizeOver: keys([0, 1], [0.55, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });
  }

  // Soft exhale and evaporation audio cues.
  fx.sound('whoosh', { volume: 0.36, pitch: 0.78 });
  fx.sound('rain', { loop: true, volume: 0.2, pitch: 0.72 });
  fx.sound('sweep', { when: 'stop', volume: 0.45, pitch: 1.25 });
  fx.sound('sparkle', { when: 'stop', at: 0.08, volume: 0.35, pitch: 1.32 });
}

export default defineEffect({
  id: 'smoke.clear-mask-fog',
  title: 'Clear Mask Breath Fog',
  category: 'smoke',
  use: 'Warm breath condenses in rhythmic fog clouds across the inside of a clear transparent face mask, blooming on each exhale and evaporating back on inhale until stopped.',
  find: {
    en: [
      'breathing fog on clear mask',
      'clear mask fog',
      'breath condensation on mask',
      'foggy face shield',
      'respirator breath mist',
      'scuba mask fogging',
      'visor breath condensation',
      'exhale fog on glass',
    ],
    zh: ['透明面罩呼吸雾气', '面罩哈气起雾', '呼吸面罩凝雾', '透明防护面罩白雾', '面屏水汽呼吸', '呼吸起雾消散'],
  },
  events: ['debuff.blind', 'weather.fog', 'debuff.freeze'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.05,
  center: [0, -0.05],
  extentMax: 2.75,
  elemental: true,
  kind: 'fog',
  objects: ['mask'],
  params: {
    maskSize: {
      default: 1.44,
      min: 0.9,
      max: 1.82,
      about: 'Half-height of the clear transparent protective face mask, in units.',
    },
    fogDensity: {
      default: 1,
      min: 0.4,
      max: 1.75,
      about: 'Thickness and opacity of the warm breath fog condensing inside the clear mask.',
    },
    fogSpread: {
      default: 0.9,
      min: 0.45,
      max: 1.35,
      about: 'How far upward and outward across the clear mask each exhale spreads.',
    },
    breathCycles: {
      default: 2,
      min: 0,
      max: 4,
      about: 'Exhale-and-evaporate breathing cycles per 2 s loop; rounded to a whole number, 0 holds steady mist.',
    },
    rimSeal: {
      default: 0.85,
      min: 0.35,
      max: 1.5,
      about: 'Thickness of the translucent perimeter gasket and inner condensation rim around the mask.',
    },
    wispRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Warm buoyant breath vapour wisps curling upward per second; 0 for none.',
    },
    dropletRate: {
      default: 11,
      min: 0,
      max: 26,
      about: 'Condensation water droplets beading and rolling down the mask per second; 0 for none.',
    },
    glintRate: {
      default: 8,
      min: 0,
      max: 22,
      about: 'Specular glass glints on the clear mask and evaporation shimmer on stop; 0 for none.',
    },
  },
  variants: {
    heavyBreathing: {
      about: 'Rapid, strenuous breathing with wide dense fog surges, heavy rising wisps and fast condensation drips.',
      colors: ['#e8f6ff', '#2e465c', '#7de0ff'],
      params: { breathCycles: 4, fogDensity: 1.6, fogSpread: 1.3, wispRate: 26, dropletRate: 22 },
    },
    subzeroFrost: {
      about: 'Freezing arctic air condensing thick icy blue-white fog with a heavy frosted gasket seal and slow deep breaths.',
      colors: ['#cfefff', '#183c63', '#8ce8ff'],
      params: { breathCycles: 1, fogDensity: 1.55, rimSeal: 1.45, dropletRate: 5, glintRate: 18 },
      speed: 0.72,
    },
    biohazardMist: {
      about: 'Green-tinted respirator fog inside a dark tactical shield with glowing toxic mist wisps.',
      colors: ['#8aff9e', '#233b2d', '#d4ff66'],
      params: { fogDensity: 1.3, wispRate: 22, rimSeal: 1.25 },
    },
    subtleBreath: {
      about: 'Compact clear mask with a delicate breath cloud and no escaping vapour wisps.',
      params: { maskSize: 0.9, fogDensity: 0.5, fogSpread: 0.58, wispRate: 0, dropletRate: 6 },
      parts: { exhaleWisps: { off: true } },
      volume: 0.55,
    },
    windowRefog: {
      about: 'A cold glass pane mists over, wipes clear to wet droplets, then fogs back up in one slow steady cycle.',
      colors: ['#eef7ff', '#7fa3bf', '#d9f0ff'],
      params: { breathCycles: 1, fogDensity: 1.3, fogSpread: 1.25, rimSeal: 0.45, wispRate: 6, dropletRate: 20, glintRate: 14 },
      speed: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
