import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { contactPill, pocketFrame, siliconeDome } from '../../shapes/ui-rubber-dome-key-collapse.ts';

type Params =
  | 'sagDepth'
  | 'domeSheen'
  | 'pressSpeed'
  | 'keySize'
  | 'wrinkleRings'
  | 'backlight'
  | 'sparks'
  | 'motes';

// 2 seconds: exact whole frames in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.55;
const GONE = 0.78;
const ROOM = 1.24;
const UP = Math.PI / 2;

/** Elastic spring-back close curve over the release: dome pops briefly up as the finger lifts, then shrinks cleanly to 0. */
function springBackClose(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.14) return 1 + 0.09 * ease.out(e / 0.14);
    if (e >= GONE) return 0;
    const x = (e - 0.14) / (GONE - 0.14);
    const s = 1.09 * (1 - ease.inCubic(x));
    return flat && s < 0.22 ? 0 : s;
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.keySize * Math.sqrt(fx.intensity);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const sag = calm ? 0.55 * fx.p.sagDepth : fx.p.sagDepth;
  const sheen = fx.p.domeSheen;
  const cycles = calm ? 1 : Math.round(fx.p.pressSpeed);
  const wrinkles = Math.round(fx.p.wrinkleRings);
  const backlight = fx.p.backlight;

  const pocketQuad = 1.18 * S;
  const domeQuad = 1.02 * S;
  const pillQuad = 0.58 * S;
  const ringQuad = 1.56 * S;
  const domeZ = (u: number): number => 0.06 + 0.14 * (0.5 + 0.5 * Math.cos(u * TAU * cycles)) * Math.min(1, 0.55 + 0.25 * sag);

  const shut = springBackClose(flat);
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const introAlpha = flat ? 1 : fade(0.06, 0);
  const introGrow = (u: number): number => 0.3 + 0.7 * ease.outBack(u);

  const particleSize = pix
    ? keys([0, 0.45], [0.18, 1], [0.72, 0.85], [1, 0])
    : keys([0, 0.3], [0.18, 1], [0.75, 0.85], [1, 0.15]);
  const particleAlpha = pix ? undefined : fade(0.1, 0.35);

  // ====================================================================
  // 1. POCKET: recessed rounded-square key-switch well & backlit traces
  // ====================================================================
  fx.shape(pocketFrame, {
    name: 'pocket', loop: false, dur: OPEN, space: 'ground', pos: [0, 0, 0.02],
    size: (u) => pocketQuad * introGrow(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.22,
    alpha: (u) => (u < 1 ? (typeof introAlpha === 'number' ? introAlpha : introAlpha(u)) : 0),
    p: { size: 0.78, backlight, cycles: 1, sag: sag * 0.35 },
  });
  fx.shape(pocketFrame, {
    name: 'pocket', at: OPEN, space: 'ground', pos: [0, 0, 0.02],
    size: pocketQuad,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.22,
    p: { size: 0.78, backlight, cycles, sag },
    close: { size: shut },
  });

  // ====================================================================
  // 2. DOME: translucent curved silicone dome folding with reactive sheen
  // ====================================================================
  fx.shape(siliconeDome, {
    name: 'dome', loop: false, dur: OPEN, space: 'ground', pos: (u) => [0, 0, 0.08 + 0.12 * ease.outBack(u)],
    size: (u) => domeQuad * introGrow(u),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.3,
    alpha: (u) => (u < 1 ? (typeof introAlpha === 'number' ? introAlpha : introAlpha(u)) : 0),
    p: { radius: 0.62, sag: sag * 0.35, sheen, cycles: 1, wrinkles },
  });
  fx.shape(siliconeDome, {
    name: 'dome', at: OPEN, space: 'ground', pos: (u) => [0, 0, domeZ(u)],
    size: domeQuad,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.3,
    p: { radius: 0.62, sag, sheen, cycles, wrinkles },
    close: { size: shut },
  });

  // ====================================================================
  // 3. CONTACT: central carbon actuator pill & backlight glow beneath crown
  // ====================================================================
  fx.shape(contactPill, {
    name: 'contact', loop: false, dur: OPEN, space: 'ground', pos: (u) => [0, 0, 0.11 + 0.12 * ease.outBack(u)],
    size: (u) => pillQuad * introGrow(u),
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.75,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { radius: 0.42, cycles: 1, sag: sag * 0.35, backlight },
  });
  fx.shape(contactPill, {
    name: 'contact', at: OPEN, space: 'ground', pos: (u) => [0, 0, domeZ(u) + 0.035],
    size: pillQuad,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.75,
    p: { radius: 0.42, cycles, sag, backlight },
    close: { size: shut },
  });
  if (soft) {
    // Soft keypad backlight bloom through the dome center
    fx.shape(glow, {
      name: 'contact', at: OPEN, space: 'ground', pos: [0, 0, 0.035],
      size: pocketQuad * 0.95,
      color: 'accent', color2: 'core', glow: 0.95,
      alpha: (u) => (0.18 + 0.12 * (0.5 - 0.5 * Math.cos(u * TAU * cycles))) * Math.min(1.3, backlight * 0.75),
      p: { power: 2.2 },
      close: { alpha: keys([0, 1], [0.55, 0]) },
    });
  }
  fx.light({
    name: 'contact', at: OPEN,
    color: 'accent',
    intensity: (u) => (0.55 + 0.35 * (0.5 - 0.5 * Math.cos(u * TAU * cycles))) * backlight,
    radius: (2.0 + 1.1 * backlight) * S,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ====================================================================
  // 4. CLICK RING: tactile snap ring on press, cyclic pulse, & spring-back
  // ====================================================================
  const pulsePhase = (u: number): number => (u * cycles) % 1;
  if (flat) {
    fx.shape(solidRing, {
      name: 'clickRing', loop: false, dur: 0.3, space: 'ground', pos: [0, 0, 0.03],
      size: ringQuad, color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.28, 0.94, ease.outCubic), width: ramp(0.15 * Math.sqrt(chunk), 0) },
    });
    // Cyclic pressure ripple synchronized to pressSpeed beats
    fx.shape(solidRing, {
      name: 'clickRing', at: OPEN, space: 'ground', pos: [0, 0, 0.03],
      size: ringQuad * 0.92, color: 'accent', color2: 'primary', glow: 0,
      p: {
        radius: (u) => 0.42 + 0.52 * ease.outCubic(Math.min(1, pulsePhase(u) / 0.44)),
        width: (u) => {
          const ph = pulsePhase(u);
          return ph < 0.42 ? 0.13 * Math.sqrt(chunk) * (1 - ph / 0.42) : 0;
        },
      },
      close: { size: keys([0, 1], [0.3, 0]) },
    });
    // Spring-back rebound ring on release
    fx.shape(solidRing, {
      name: 'clickRing', when: 'stop', dur: 0.32, space: 'ground', pos: [0, 0, 0.03],
      size: ringQuad, color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.88, 0.3, ease.outCubic), width: ramp(0.14 * Math.sqrt(chunk), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'clickRing', loop: false, dur: 0.32, space: 'ground', pos: [0, 0, 0.03],
      size: ringQuad * ROOM, color: 'accent', color2: 'core', glow: 0.95,
      alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.26 / ROOM, 0.94 / ROOM, ease.outCubic), width: ramp(0.13 / ROOM, 0.035 / ROOM, ease.out) },
    });
    fx.shape(ring, {
      name: 'clickRing', at: OPEN, space: 'ground', pos: [0, 0, 0.03],
      size: ringQuad * 0.92 * ROOM, color: 'accent', color2: 'primary', glow: 0.85,
      alpha: (u) => {
        const ph = pulsePhase(u);
        return ph < 0.55 ? 0.65 * (1 - ease.out(ph / 0.55)) : 0;
      },
      p: {
        radius: (u) => (0.42 + 0.52 * ease.outCubic(Math.min(1, pulsePhase(u) / 0.55))) / ROOM,
        width: (u) => (0.09 - 0.05 * Math.min(1, pulsePhase(u) / 0.55)) / ROOM,
      },
      close: { size: keys([0, 1], [0.3, 0]) },
    });
    fx.shape(ring, {
      name: 'clickRing', when: 'stop', dur: 0.34, space: 'ground', pos: [0, 0, 0.03],
      size: ringQuad * ROOM, color: 'primary', color2: 'core', glow: 0.9,
      alpha: keys([0, 0.15], [0.22, 0.85], [1, 0]),
      p: { radius: ramp(0.88 / ROOM, 0.3 / ROOM, ease.outCubic), width: ramp(0.12 / ROOM, 0.035 / ROOM, ease.out) },
    });
  }

  // ====================================================================
  // 5. SPARKS: crisp tactile click sparks under real gravity
  // ====================================================================
  if (fx.p.sparks > 0) {
    const speedBoost = 0.78 + 0.18 * fx.p.pressSpeed;
    // Initial press snap sparks
    fx.sprites({
      name: 'sparks', loop: false, at: 0.02, sprite: 'spark',
      count: Math.max(4, fx.p.sparks * 0.75) * k, emit: 0.08,
      life: [0.22, 0.38],
      from: { shape: 'ring', r: 0.68 * S },
      speed: [1.8 * S * speedBoost, 3.4 * S * speedBoost],
      gravity: 5.2 * S, drag: 2.2,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * S * (0.25 + 0.75 * p.u),
      size: [0.055 * S, 0.09 * S], aspect: [2.2, 3.8],
      sizeOver: fall(0.35), alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
    // Standing contact-seam micro-sparks (max life 0.5 divides PERIOD = 2)
    fx.sprites({
      name: 'sparks', at: OPEN, sprite: 'spark',
      rate: fx.p.sparks * 0.55 * n,
      life: [0.28, 0.5],
      from: { shape: 'ring', r: 0.72 * S },
      speed: [1.1 * S * speedBoost, 2.2 * S * speedBoost],
      gravity: 4.8 * S, drag: 2.0,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * S * (0.25 + 0.75 * p.u),
      size: [0.05 * S, 0.08 * S], aspect: [2.0, 3.5],
      sizeOver: particleSize, alphaOver: particleAlpha,
      color: ['core', 'accent', 'primary'], glow: 0.95,
      close: shrinkOut,
    });
    // Spring-back release click sparks on stop
    fx.sprites({
      name: 'sparks', when: 'stop', at: 0.02, sprite: 'spark',
      count: Math.max(5, fx.p.sparks * 0.85) * k, emit: 0.05,
      life: [0.18, 0.28],
      from: { shape: 'ring', r: 0.7 * S },
      speed: [1.9 * S * speedBoost, 3.5 * S * speedBoost],
      gravity: 5.4 * S, drag: 2.2,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * S * (0.25 + 0.75 * p.u),
      size: [0.055 * S, 0.09 * S], aspect: [2.2, 3.8],
      sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'primary', 'accent'], glow: 0.95,
    });
  }

  // ====================================================================
  // 6. MOTES: buoyant backlit dust motes rising from keycap gaps
  // ====================================================================
  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes', at: OPEN, sprite: 'mote',
      rate: fx.p.motes * n,
      life: [0.6, 1.0],
      from: { shape: 'ring', r: 0.85 * S },
      dir: UP, spread: 1.4, speed: [0.35 * S, 0.85 * S],
      // Buoyant backlit keypad dust rises gently (scaled by io.gravity)
      gravity: -1.1 * S, drag: 0.8,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.2 * S * (0.25 + 0.75 * p.u),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.3 },
      size: [0.065 * S, 0.115 * S],
      sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.72, 0.85], [1, 0]) : bump(0.35),
      alphaOver: pix ? undefined : fade(0.15, 0.38),
      color: ['core', 'accent', 'primary'], glow: 0.95,
      close: shrinkOut,
    });
    // Final dust motes lifting as the key springs up
    fx.sprites({
      name: 'motes', when: 'stop', sprite: 'flare',
      count: Math.max(4, fx.p.motes * 0.6) * k, emit: 0.06,
      life: [0.18, 0.28],
      from: { shape: 'ring', r: 0.75 * S },
      dir: UP, spread: 1.6, speed: [0.9 * S, 1.8 * S],
      gravity: -1.2 * S, drag: 1.2,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.2 * S * (0.25 + 0.75 * p.u),
      size: [0.08 * S, 0.13 * S],
      sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: ['core', 'accent'], glow: 1,
    });
  }

  // ====================================================================
  // SOUND & CAMERA FEEL
  // ====================================================================
  fx.sound('pop', { volume: 0.65, pitch: 0.92 });
  fx.sound('charge', { loop: true, volume: 0.22, pitch: 1.1 });
  fx.sound('pop', { when: 'stop', volume: 0.58, pitch: 1.22 });

  if (!calm) {
    const bumpAmt = Math.min(1.5, fx.p.sagDepth);
    fx.feel({ shake: 0.06 * bumpAmt, zoom: 0.01 });
    fx.feel({ when: 'stop', shake: 0.05 * bumpAmt });
  }
}

export default defineEffect({
  id: 'ui.rubber-dome-key-collapse',
  title: 'Rubber Dome Key Collapse',
  category: 'ui',
  source: 'rubber-dome-key-collapse/rubber-dome-pocket-sag',
  use: 'A backlit rubber dome bows inward inside a switch pocket with fold wrinkles, reactive skin sheen and click rings until springing back on stop; play on held keys or switches.',
  find: {
    en: [
      'rubber dome', 'key collapse', 'key press', 'keypad button', 'switch dome', 'silicone dome',
      'tactile click', 'backlit key', 'button hold', 'membrane switch', 'keycap press', 'contact pad',
    ],
    zh: ['橡胶穹顶按键', '按键按压', '键盘微动', '硅胶塌陷', '背光按键', '触控点击', '按住按钮', '按键回弹'],
  },
  events: ['ui.target', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 1.9,
  // At keySize 1.65, pressSpeed 3, sagDepth 2.0, clickRing & outward sparks stay inside 3.9.
  extentMax: 3.9,
  elemental: true,
  params: {
    sagDepth: {
      default: 1.0, min: 0.25, max: 2.0,
      about: 'How deeply the rubber dome bows inward and forms fold wrinkles under the resting finger.',
    },
    domeSheen: {
      default: 1.0, min: 0.2, max: 2.0,
      about: 'Strength of the curved specular sheen across the translucent silicone dome skin.',
    },
    pressSpeed: {
      default: 1, min: 1, max: 3,
      about: 'Number of pressure-sag breath cycles per 2 s loop; rounded to a whole number so the loop has no jump.',
    },
    keySize: {
      default: 1.0, min: 0.55, max: 1.65,
      about: 'Overall width of the key pocket, rubber dome and click rings in units.',
    },
    wrinkleRings: {
      default: 2, min: 1, max: 4,
      about: 'Number of concentric silicone fold rings that appear on the dome as it collapses; rounded to a whole number.',
    },
    backlight: {
      default: 1.0, min: 0.3, max: 2.0,
      about: 'Intensity of the keypad backlight glowing around the pocket rim and central contact pill.',
    },
    sparks: {
      default: 12, min: 0, max: 30,
      about: 'Tactile click sparks snapping out from under the keycap rim; 0 for none.',
    },
    motes: {
      default: 10, min: 0, max: 26,
      about: 'Backlit dust motes lifting out of the gaps around the keycap per second; 0 for none.',
    },
  },
  variants: {
    tactileCyan: {
      about: 'A crisp cyan backlit key switch with deep dome sag, sharp glossy sheen and lively click sparks.',
      colors: ['#48cae4', '#1d3557', '#ff70a6'],
      params: { sagDepth: 1.65, domeSheen: 1.7, sparks: 24, backlight: 1.5 },
    },
    amberVintage: {
      about: 'A warm retro amber terminal key with a wide pocket, heavy three-ring fold and slow deep breath.',
      colors: ['#ffb703', '#583101', '#ffd166'],
      speed: 0.7,
      params: { keySize: 1.35, wrinkleRings: 3, sagDepth: 1.5, motes: 18 },
      pitch: 0.8,
    },
    silentMembrane: {
      about: 'A quiet, soft-press office keypad dome with subtle backlight and no click sparks or dust motes.',
      params: { sagDepth: 0.55, backlight: 0.6, sparks: 0, motes: 0 },
      parts: { sparks: { off: true }, motes: { off: true } },
      volume: 0.45, shake: 0,
    },
    rapidTap: {
      about: 'A compact, fast-cycling arcade button dome in vivid lime and magenta with rapid pressure beats.',
      colors: ['#80ed99', '#22577a', '#ff4d6d'],
      params: { keySize: 0.72, pressSpeed: 3, wrinkleRings: 4, sparks: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
