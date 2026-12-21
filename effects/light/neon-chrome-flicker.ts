import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { chromePanel, neonHalo, neonTube, reflectedFlame } from '../../shapes/neon-chrome-flicker.ts';

type Param = 'span' | 'thickness' | 'flicker' | 'buzz' | 'glow' | 'wobble' | 'curve' | 'motes' | 'flame';

// Two seconds: exact whole frames at 15 fps (toon: 30) and 12 fps (pixel: 24) for a seamless loop.
const PERIOD = 2;
const RELEASE = 0.6;
// Chrome panel half-size in effect units, and the tube's height across it.
const PANEL_HALF_W = 2.4;
const PANEL_HALF_H = 1.42;
const HORIZON_UV = 0.02;
const TUBE_Y = 0.78;
const TUBE_Y_UV = TUBE_Y / PANEL_HALF_H;
const UP = Math.PI / 2;

/** Shared builder for the full and reduced-motion builds so parts, colours and sounds stay aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { span, thickness, flicker, buzz, glow, wobble, curve, motes, flame } = fx.p;
  const flat = fx.look.solid > 0;

  // Gentle intensity scaling of the whole assembly, 1 at intensity 1.
  const g = 0.90 + 0.10 * Math.sqrt(fx.intensity);
  const panelHalfW = PANEL_HALF_W * g;
  const panelHalfH = PANEL_HALF_H * g;
  const tubeY = TUBE_Y * g;
  const spanW = span * g;
  const rad = thickness * g;
  const glowReach = glow * g;

  // Per-play seed and flicker phase: every play differs while the loop stays seamless.
  const phase = fx.rand.next();
  const seed = fx.rand.next();
  const cycles = Math.max(1, Math.min(5, Math.round(buzz)));
  const dipDepth = flicker * (calm ? 0.35 : 1);

  const wrap = (x: number): number => x - Math.round(x);
  const dip = (u: number, at: number, w: number): number => {
    const d = wrap(u - at - phase) / w;
    return Math.exp(-d * d);
  };
  // Periodic neon buzz: a steady hum with two uneven dropouts and a fast stutter on the first.
  const level = (u: number): number => {
    const hum = 0.5 + 0.5 * Math.sin(TAU * (cycles * u + phase));
    const fast = 0.5 + 0.5 * Math.sin(TAU * (Math.max(2, cycles * 2) * u + phase * 1.7));
    const drops = 0.70 * dip(u, 0.17, 0.085) + 0.42 * dip(u, 0.235, 0.045)
      + 0.50 * dip(u, 0.205, 0.024) + 0.78 * dip(u, 0.63, 0.095) + 0.38 * dip(u, 0.70, 0.042);
    return clamp01(0.93 + 0.05 * (hum - 0.5) + 0.03 * (fast - 0.5) - dipDepth * drops);
  };
  // The reflected flame and the smear trail the tube by a moment.
  const lagLevel = (u: number): number => level(u - 0.03);
  const flutter = (u: number): number => (calm
    ? 0.66 + 0.10 * Math.sin(TAU * (u + phase))
    : 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(TAU * (2 * u + phase * 1.6))));
  const sway = (u: number): number => {
    const raw = 0.65 * Math.sin(TAU * (u + phase)) + 0.35 * Math.sin(TAU * (2 * u + phase * 1.3 + 0.4));
    return raw * (calm ? 0.25 : 1) * (0.35 + 0.65 * flicker);
  };

  // Clean closing curves on stop(): flat themes shrink solid shapes to 0 well before the release ends.
  const shrinkShut = keys([0, 1], [0.08, 1.03], [0.54, 0], [1, 0]);
  const fadeDim = keys([0, 1], [0.72, 0], [1, 0]);
  const shapeClose = flat ? { size: shrinkShut } : { size: ramp(1, 0.35, ease.in), alpha: fadeDim };

  // ---- 1. Polished chrome panel (the object), carrying the neon wash and the wavy reflected smear.
  fx.shape(chromePanel, {
    name: 'chrome',
    pos: [0, 0],
    size: [panelHalfW, panelHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.10,
    p: {
      flick: level,
      wobble,
      curve,
      phase: seed,
      wash: 0.62,
      halfLen: (spanW + rad) / panelHalfW,
      horizon: HORIZON_UV,
      tubeY: TUBE_Y_UV,
    },
    close: shapeClose,
  });

  // ---- 2. Soft neon bloom hugging the tube; a crisp capsule ring in the flat themes.
  const haloHalfH = rad + glowReach + 0.05 * g;
  const haloHalfW = spanW + rad + glowReach + 0.05 * g;
  fx.shape(neonHalo, {
    name: 'glow',
    pos: [0, tubeY],
    size: [haloHalfW, haloHalfH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0 : 0.85,
    p: {
      len: spanW / haloHalfH,
      rad: rad / haloHalfH,
      reach: glowReach / haloHalfH,
      level,
      phase: seed,
    },
    close: shapeClose,
  });

  // ---- 3. The neon tube itself: pink glass with a hot filament and a flicker-driven dim state.
  const tubeHalfH = Math.max(rad * 2.2, 0.26 * g);
  const tubeHalfW = spanW + rad + 0.08 * g;
  fx.shape(neonTube, {
    name: 'neonStrip',
    pos: [0, tubeY],
    size: [tubeHalfW, tubeHalfH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0.05 : 0.35,
    p: {
      len: spanW / tubeHalfH,
      rad: rad / tubeHalfH,
      level,
      phase: seed,
    },
    close: shapeClose,
  });

  // ---- 4. Pink-tinted candle flame reflected upside down in the chrome.
  const flameS = flame * g;
  const flameHalfW = 0.40 * flameS;
  const flameHalfH = 0.56 * flameS;
  const horizonWorld = HORIZON_UV * panelHalfH;
  const flameX = 1.34 * g;
  const flameY = horizonWorld - 0.05 * g - 0.84 * flameHalfH;
  fx.shape(reflectedFlame, {
    name: 'candleFlame',
    pos: [flameX, flameY],
    size: [flameHalfW, flameHalfH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0 : 0.45,
    p: {
      sway,
      flutter,
      level: lagLevel,
      belly: 0.66,
    },
    close: shapeClose,
  });

  // ---- 5. Tiny electric motes lifting off the tube (real negative gravity for forces-kept).
  // Longest life 1.0 s divides PERIOD = 2.0 s for a seamless loop.
  const moteRate = motes * fx.intensity;
  if (moteRate > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate,
      life: [0.5, 1],
      from: { shape: 'box', w: Math.max(spanW * 1.45, 0.4), h: 0.10, at: [0, tubeY + 0.14 * g] },
      dir: UP,
      spread: 1.0,
      speed: [0.14, 0.42],
      gravity: -0.38,
      drag: 0.55,
      wobble: { amp: 0.05, freq: 1.3 },
      size: [0.042, 0.085],
      sizeOver: flat
        ? keys([0, 0.42], [0.20, 1], [0.72, 0.78], [1, 0])
        : keys([0, 0.24], [0.20, 1], [0.76, 0.68], [1, 0.1]),
      alphaOver: flat ? undefined : fade(0.16, 0.36),
      color: ['accent', 'core', 'primary'],
      glow: flat ? 0 : 0.85,
      close: { size: keys([0, 1], [0.28, 0], [1, 0]) },
    });
  }

  // ---- Dynamic light thrown by the flickering strip (shares the bloom's part name).
  fx.light({
    name: 'glow',
    pos: [0, tubeY],
    color: 'accent',
    intensity: (u) => 0.55 + 1.15 * level(u),
    radius: Math.max(2.2, spanW * 1.1 + 1.3),
    close: { alpha: fall(0, ease.out) },
  });

  // ---- Audio: mains hum with a click and a tick on each dropout.
  fx.sound('hum', { loop: true, volume: calm ? 0.26 : 0.34, pitch: 1.08 });
  const at1 = (((0.17 + phase) % 1) + 1) % 1;
  const at2 = (((0.63 + phase) % 1) + 1) % 1;
  fx.sound('click', { at: at1 * PERIOD, volume: calm ? 0.10 : 0.18, pitch: 1.15 });
  fx.sound('tick', { at: at2 * PERIOD, volume: calm ? 0.09 : 0.16, pitch: 0.95 });
  fx.sound('click', { when: 'stop', volume: 0.16, pitch: 0.82 });
}

export default defineEffect({
  id: 'light.neon-chrome-flicker',
  title: 'Neon flicker on chrome',
  category: 'light',
  use: 'Place on a polished chrome panel or mirror wall where a pink neon strip buzzes and flickers, its reflection rippling across the chrome with a candle flame mirrored beside it; stop it when the light goes out.',
  find: {
    en: [
      'pink neon flicker on chrome',
      'pink neon strip on chrome',
      'flickering neon reflection on chrome',
      'neon sign reflected in chrome',
      'neon tube flickering on metal',
      'chrome mirror with pink neon',
      'reflected candle flame in chrome',
    ],
    zh: [
      '粉色霓虹灯在镀铬上闪烁',
      '霓虹灯管镀铬反光',
      '粉红霓虹灯闪烁倒影',
      '金属镜面霓虹反光',
      '铬面霓虹闪烁',
      '霓虹灯映在铬面',
      '粉色霓虹烛焰倒影',
    ],
  },
  events: ['ui.target', 'fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.5,
  extentMax: 3.2,
  elemental: true,
  kind: 'reflect',
  objects: ['chrome'],
  params: {
    span: {
      default: 1.5,
      min: 0.95,
      max: 1.9,
      about: 'Half the length of the neon strip across the chrome panel, in units.',
    },
    thickness: {
      default: 0.11,
      min: 0.07,
      max: 0.15,
      about: 'Radius of the glass neon tube in units.',
    },
    flicker: {
      default: 0.72,
      min: 0,
      max: 1,
      about: 'Depth of the neon flicker dropouts; 0 for a steady tube.',
    },
    buzz: {
      default: 3,
      min: 1,
      max: 5,
      about: 'Buzz cycles per two-second loop, rounded to a whole number so the loop stays seamless.',
    },
    glow: {
      default: 0.75,
      min: 0.4,
      max: 1.05,
      about: 'Reach of the neon bloom around the tube in units.',
    },
    wobble: {
      default: 0.5,
      min: 0,
      max: 1,
      about: 'Ripple of the reflected neon smear across the chrome; 0 for a still mirror.',
    },
    curve: {
      default: 0.5,
      min: 0,
      max: 1,
      about: 'How strongly the chrome panel bows its horizon; 0 for a flat mirror.',
    },
    motes: {
      default: 8,
      min: 0,
      max: 20,
      about: 'Electric motes lifting off the tube per second; 0 for none.',
    },
    flame: {
      default: 1,
      min: 0.5,
      max: 1.15,
      about: 'Size of the candle flame reflected upside down in the chrome.',
    },
  },
  variants: {
    pinkNeon: {
      about: 'Classic hot pink neon buzzing hard across a deep purple chrome panel.',
      colors: { primary: '#ff2d95', secondary: '#34104f', accent: '#ff5ec8', core: '#fff0fb' },
      params: { flicker: 0.88, buzz: 4, glow: 0.9 },
    },
    cyanChrome: {
      about: 'Sharp cyan neon on cool gunmetal chrome with a quiet mirror and plenty of electric motes.',
      colors: ['#3fe0ff', '#1b2a55', '#b8f5ff', '#f2feff'],
      params: { wobble: 0.18, motes: 16, glow: 0.8 },
    },
    steadyShop: {
      about: 'A calm steady pink strip with a still mirror reflection for a cosy shopfront sign.',
      colors: ['#ff4fb2', '#2a0d3f', '#ffc2ea', '#fff5fc'],
      params: { flicker: 0.12, buzz: 1, wobble: 0.2, motes: 3, glow: 0.7 },
    },
    brokenTube: {
      about: 'A dying tube that stutters and cuts out hard over a rippling chrome plate.',
      colors: ['#ff2d95', '#2b0f45', '#ff9bdf', '#fff1fc'],
      params: { flicker: 1, buzz: 5, thickness: 0.14, glow: 0.95, wobble: 0.85, motes: 5 },
    },
    bareStrip: {
      about: 'The neon tube, bloom and motes alone without the chrome panel for mounting on your own mirror.',
      parts: { chrome: { off: true }, candleFlame: { off: true } },
      params: { glow: 0.9, motes: 12 },
    },
    candleWarm: {
      about: 'Warm amber chrome where the reflected candle flame burns large beside a steady tube.',
      colors: ['#ffb347', '#3a1f10', '#ffe0a0', '#fff8e8'],
      params: { flame: 1.15, flicker: 0.35, glow: 0.65, wobble: 0.35 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
