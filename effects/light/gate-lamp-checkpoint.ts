import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  checkpointLampHalo,
  kindledWickFlame,
  tinWicketLantern,
} from '../../shapes/light-gate-lamp-checkpoint.ts';

type Params =
  | 'wickHeight'
  | 'sparkCount'
  | 'lampScale'
  | 'haloRadius'
  | 'glowStrength'
  | 'flameSway'
  | 'taperReach'
  | 'rayCount';

const DURATION = 1.75;

/** Shared builder for normal and reduced-motion versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const wickH = fx.p.wickHeight;
  const sparks = fx.p.sparkCount;
  const lampS = fx.p.lampScale;
  const haloR = fx.p.haloRadius;
  const glowStr = fx.p.glowStrength;
  const swayAmp = calm ? 0 : fx.p.flameSway;
  const taperLen = fx.p.taperReach;
  const rays = Math.max(4, Math.min(10, Math.round(fx.p.rayCount)));
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const coarse = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;

  // Storyline milestones inside DURATION = 1.75 s:
  const KINDLE_AT = 0.34; // taper touches wick and flame stands up!
  const SETTLE_AT = 0.72; // sparks quiet down and flame steadies
  const EXIT_START = 1.36;
  const MAIN_DUR = 1.62; // finishes cleanly 0.13 s ahead of DURATION = 1.75 s (zero ghosts!)

  // Exact world coordinates of the lantern and its wick tip:
  const lampQuad = 1.04 * lampS;
  // In tinWicketLantern, the wick tip sits at uv.y = -0.15 -> worldY = -0.15 * lampQuad!
  const wickY = -0.15 * lampQuad;

  const lampOpen = (u: number): number => {
    const t = u * MAIN_DUR;
    if (t < 0.12) return ease.outCubic(t / 0.12);
    if (t > EXIT_START) return 1 - ease.inCubic(clamp01((t - EXIT_START) / (MAIN_DUR - EXIT_START)));
    return 1;
  };
  const lampLit = (u: number): number => {
    const t = u * MAIN_DUR;
    if (t < KINDLE_AT - 0.02) return 0;
    if (t > EXIT_START - 0.06) return 1 - ease.inCubic(clamp01((t - (EXIT_START - 0.06)) / 0.20));
    return ease.outCubic(clamp01((t - (KINDLE_AT - 0.02)) / 0.18));
  };

  // ---- 1. Warm checkpoint light halo behind the wicket lantern (lampHalo)
  const HALO_AT = KINDLE_AT - 0.02;
  const HALO_END = MAIN_DUR - 0.06;
  const HALO_DUR = HALO_END - HALO_AT;
  const haloQuad = haloR / 0.84;
  const haloOpen = (u: number): number => {
    const t = HALO_AT + u * HALO_DUR;
    if (t < KINDLE_AT + 0.24) return ease.outCubic(clamp01((t - HALO_AT) / 0.26));
    if (t > EXIT_START - 0.04) return 1 - ease.inCubic(clamp01((t - (EXIT_START - 0.04)) / (HALO_END - (EXIT_START - 0.04))));
    return 1;
  };
  fx.shape(checkpointLampHalo, {
    name: 'lampHalo',
    at: HALO_AT,
    dur: HALO_DUR,
    pos: [0, wickY + 0.16 * lampS],
    size: haloQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.05], [0.18, 0.92], [0.76, 0.92], [0.96, 0]),
    glow: soft ? clamp01(0.55 + 0.25 * glowStr) : 0,
    p: {
      open: haloOpen,
      glow: glowStr,
      rays,
      solid: flat ? 1 : 0,
    },
  });

  // Dynamic checkpoint light shared under lampHalo.
  fx.light({
    name: 'lampHalo',
    at: HALO_AT,
    dur: HALO_DUR,
    pos: [0, wickY + 0.16 * lampS],
    color: 'primary',
    intensity: (u) => (0.65 + 0.45 * glowStr) * haloOpen(u),
    radius: haloR * 1.35,
  });

  // ---- 2. Handcrafted tin wicket lantern beside the Ordun gate (wicketLamp)
  fx.shape(tinWicketLantern, {
    name: 'wicketLamp',
    at: 0,
    dur: MAIN_DUR,
    pos: [0, 0],
    size: lampQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.1], [0.08, 1], [0.84, 1], [0.98, 0]),
    glow: soft ? 0.32 : 0,
    p: {
      open: lampOpen,
      lit: lampLit,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Standing teardrop wick flame seated snugly inside the lantern chamber (wickFlame)
  const FLAME_AT = KINDLE_AT;
  const FLAME_END = EXIT_START + 0.16;
  const FLAME_DUR = FLAME_END - FLAME_AT;
  const flameQuad = 0.56 * lampS * (0.76 + 0.24 * wickH);
  const flamePosY = wickY + 0.35 * flameQuad;
  const flameHot = fx.recoloured('wickFlame', true) ? 'accent' : 'core';

  const flameOpen = (u: number): number => {
    const t = FLAME_AT + u * FLAME_DUR;
    if (t < FLAME_AT + 0.16) return ease.outBack(clamp01((t - FLAME_AT) / 0.16));
    if (t > EXIT_START - 0.06) return 1 - ease.inCubic(clamp01((t - (EXIT_START - 0.06)) / (FLAME_END - (EXIT_START - 0.06))));
    return 1;
  };
  const flameHeightCurve = (u: number): number => {
    const t = FLAME_AT + u * FLAME_DUR;
    const leap = t < SETTLE_AT ? 1 + 0.20 * Math.sin(clamp01((t - FLAME_AT) / (SETTLE_AT - FLAME_AT)) * Math.PI) : 1;
    return clamp01(0.36 + 0.18 * wickH) * leap;
  };
  const flameSwayCurve = (u: number): number => {
    const t = FLAME_AT + u * FLAME_DUR;
    const damp = 1 - 0.72 * ease.smooth(clamp01((t - FLAME_AT) / (SETTLE_AT - FLAME_AT + 0.18)));
    return Math.sin(u * 4.5 * TAU) * 0.16 * swayAmp * damp;
  };

  fx.shape(kindledWickFlame, {
    name: 'wickFlame',
    at: FLAME_AT,
    dur: FLAME_DUR,
    pos: [0, flamePosY],
    size: flameQuad,
    color: 'primary',
    color2: flameHot,
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.1], [0.08, 1], [0.80, 1], [0.97, 0]),
    glow: soft ? clamp01(0.65 + 0.25 * glowStr) : 0,
    p: {
      height: flameHeightCurve,
      width: clamp01(0.24 + 0.07 * wickH),
      sway: flameSwayCurve,
      open: flameOpen,
      glow: glowStr,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Lamplighter's dipping wax taper reaching from upper right to touch the wick, then withdrawing (lightingTaper)
  const TAPER_DUR = 0.74;
  const taperW = (flat ? 0.12 : 0.105) * (coarse ? 1.15 : 1);
  fx.ribbon({
    name: 'lightingTaper',
    at: 0,
    dur: TAPER_DUR,
    path: (s, u): Vec2 => {
      const t = u * TAPER_DUR;
      let dip = 0;
      if (t < KINDLE_AT) {
        dip = 1 - ease.outCubic(clamp01(t / KINDLE_AT));
      } else if (t > KINDLE_AT + 0.10) {
        dip = ease.inCubic(clamp01((t - (KINDLE_AT + 0.10)) / (TAPER_DUR - (KINDLE_AT + 0.10))));
      }
      const tipX = 0.04 + dip * (0.45 * taperLen);
      const tipY = wickY + 0.03 + dip * (0.42 * taperLen);
      const buttX = tipX + 0.82 * taperLen;
      const buttY = tipY + 0.64 * taperLen;
      return [buttX + (tipX - buttX) * s, buttY + (tipY - buttY) * s];
    },
    head: ramp(0.25, 1, ease.outCubic),
    tail: keys([0, 0], [0.62, 0], [0.94, 0.98], [1, 1]),
    width: keys([0, taperW * 0.5], [0.15, taperW], [0.76, taperW * 0.75], [0.93, 0], [1, 0]),
    taper: (s) => 0.48 + 0.52 * (1 - Math.abs(s - 0.75)),
    color: ['secondary', 'primary', 'core'],
    alpha: flat ? keys([0, 1], [0.91, 1], [0.95, 0]) : keys([0, 0.2], [0.14, 0.95], [0.76, 0.85], [0.95, 0]),
    glow: soft ? 0.58 : 0,
    segments: 12,
  });

  // ---- 5. Tiny sparks drifting off the kindled wick before the flame settles steady (wickSparks)
  // Real buoyant upward gravity (-2.0) on rising sparks and downward gravity (3.4) on tiny cinders -> passes forces-kept!
  if (sparks > 0) {
    const riseN = Math.max(2, Math.round((calm ? 0.5 : 1) * sparks * 0.65 * k));
    const fallN = Math.max(1, Math.round((calm ? 0.5 : 1) * sparks * 0.35 * k));

    fx.sprites({
      name: 'wickSparks',
      at: KINDLE_AT,
      emit: 0.28,
      sprite: 'mote',
      count: riseN,
      life: [0.34, 0.64],
      from: { shape: 'disc', r: 0.12 * lampS, at: [0, wickY + 0.10 * lampS] },
      dir: Math.PI * 0.5,
      spread: 1.55,
      speed: [0.55, 1.35],
      drag: 1.45,
      gravity: -2.0,
      size: coarse ? [0.06, 0.095] : [0.058, 0.098],
      sizeOver: keys([0, 0.45], [0.25, 1], [1, 0.1]),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 0.95 : 0.90,
      alphaOver: fade(0.14, 0.48),
      glow: soft ? 0.92 : 0,
      wobble: calm ? undefined : { amp: 0.15, freq: 2.6 },
    });

    fx.sprites({
      name: 'wickSparks',
      at: KINDLE_AT,
      emit: 0.12,
      sprite: 'spark',
      count: fallN,
      life: [0.24, 0.46],
      from: { shape: 'disc', r: 0.08 * lampS, at: [0, wickY + 0.06 * lampS] },
      dir: Math.PI * 0.5,
      spread: 2.5,
      speed: [0.75, 1.65],
      drag: 1.7,
      gravity: 3.4,
      size: coarse ? [0.06, 0.092] : [0.055, 0.09],
      aspect: coarse ? [1, 1.35] : [1.4, 2.3],
      sizeOver: fall(0.32, ease.out),
      color: ['accent', 'primary', 'secondary'],
      alpha: flat ? 0.95 : 0.92,
      alphaOver: fall(0.42),
      glow: soft ? 0.88 : 0,
    });
  }

  // ---- Audio: soft taper dip, warm kindling sparkle, and calm checkpoint chime.
  fx.sound('whoosh', { at: 0.06, volume: 0.32, pitch: 1.25 });
  fx.sound('sparkle', { at: KINDLE_AT, volume: Math.min(0.9, 0.45 + 0.25 * glowStr), pitch: 1.05 });
  fx.sound('heal', { at: KINDLE_AT + 0.08, volume: 0.35, pitch: 0.95 });
}

export default defineEffect({
  id: 'light.gate-lamp-checkpoint',
  title: 'Gate lamp checkpoint',
  category: 'light',
  kind: 'flame',
  objects: ['wicketLamp', 'lightingTaper'],
  source: 'gate-lamp-checkpoint/ordun-wicket-lamp-kindling',
  use: 'Play when a player kindles a lantern, gate lamp, or warm checkpoint: a taper dips to touch the wick of a tin wicket lamp, tiny sparks drift off, and a steady warm flame glows inside a radiating halo.',
  find: {
    en: [
      'gate lamp',
      'checkpoint lamp',
      'lamp kindling',
      'lantern light',
      'wick flame',
      'light lantern',
      'save point',
      'warm beacon',
    ],
    zh: ['门灯检查点', '点灯', '提灯', '灯芯火焰', '存档点灯笼', '点亮路灯'],
  },
  events: ['checkpoint', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  extentMax: 3.35,
  elemental: true,
  params: {
    wickHeight: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'Height and fullness of the kindled yellow flame standing up from the lamp wick.',
    },
    sparkCount: {
      default: 18,
      min: 0,
      max: 44,
      about: 'Tiny embers and sparks drifting off the wick as the lamp kindles; 0 for none.',
    },
    lampScale: {
      default: 1,
      min: 0.6,
      max: 1.45,
      about: 'Overall size of the hooded tin wicket lamp housing and oil bowl.',
    },
    haloRadius: {
      default: 1.65,
      min: 0.9,
      max: 2.55,
      about: 'Reach of the warm checkpoint light halo radiating around the lit lantern, in units.',
    },
    glowStrength: {
      default: 1,
      min: 0.25,
      max: 1.85,
      about: 'Brightness and warmth of the kindled lantern halo and reflected tin-hood light.',
    },
    flameSway: {
      default: 1,
      min: 0.1,
      max: 2.0,
      about: 'Gentle breeze sway of the newly kindled flame before it settles steady.',
    },
    taperReach: {
      default: 1.35,
      min: 0.75,
      max: 2.05,
      about: 'Reach of the lamplighter taper dipping in from the upper right to touch the wick, in units.',
    },
    rayCount: {
      default: 6,
      min: 4,
      max: 10,
      about: 'Number of soft checkpoint light rays fanning outward from the lit lantern; rounded to a whole number.',
    },
  },
  variants: {
    ordunAmber: {
      about: 'A dusk checkpoint at the Ordun gate: warm amber-yellow flame, pewter tin hood, and gentle drifting sparks.',
      colors: ['#ffc845', '#545c6b', '#fff2b0'],
      params: { glowStrength: 1.25, wickHeight: 1.1 },
    },
    hearthGold: {
      about: 'A tall sheltering beacon flame flooding a broad golden-orange checkpoint halo with lively embers.',
      colors: ['#ff9c2a', '#6e3f28', '#ffe28a'],
      params: { wickHeight: 1.55, haloRadius: 2.3, sparkCount: 36, rayCount: 8 },
    },
    blueSpirit: {
      about: 'A cool spirit-oil watch lantern kindling a crisp cerulean flame with steady stillness and ten fine rays.',
      colors: ['#45d6ff', '#324863', '#cff8ff'],
      params: { flameSway: 0.25, glowStrength: 1.4, rayCount: 10 },
    },
    quietWick: {
      about: 'A compact watch-wick with a small steady flame, tight halo, no sparks, and the lighting taper off.',
      colors: ['#f0c278', '#4f4842', '#fff4d6'],
      params: { wickHeight: 0.55, lampScale: 0.75, haloRadius: 1.1, sparkCount: 0 },
      parts: { lightingTaper: { off: true } },
      volume: 0.45,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
