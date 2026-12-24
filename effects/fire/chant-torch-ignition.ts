import { bump, defineEffect, ease, fade, keys, lerp, pulse, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { chantTorchRow, syllablePopRing } from '../../shapes/fire-chant-torch-ignition.ts';

type Param =
  | 'syllableRate'
  | 'flameHeight'
  | 'sparkCount'
  | 'torchCount'
  | 'hallSpan'
  | 'flicker'
  | 'smokeAmount'
  | 'popScale';

const UP = Math.PI / 2;
/** 5/3 s is a whole number of frames at both 12 fps (pixel: 20) and 15 fps (toon: 25), so stepped themes loop seamlessly. */
const PERIOD = 5 / 3;
const RELEASE = 0.55;
const ATTACK = 0.75;

/** Clean shrink-close curve on stop: stays solid and clears by 82% of RELEASE so stepped themes end spotless. */
function closeIn(e: number): number {
  if (e < 0.14) return 1 + 0.05 * ease.out(e / 0.14);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.68)));
}

/** Shared builder for normal and reduced-motion (`calm`) sustained plays. */
function buildChantTorches(fx: Fx<Param>, calm: boolean): void {
  const { syllableRate, flameHeight, hallSpan, flicker, popScale } = fx.p;
  const torchCount = Math.round(fx.p.torchCount);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const wScale = hallSpan * (0.9 + 0.1 * k);
  const hScale = hallSpan * 0.82 * (0.9 + 0.1 * k);
  // Higher syllableRate lights the row faster and drives more rhythmic chant pulses per sustained cycle.
  const igniteDur = Math.max(0.36, Math.min(1.2, ATTACK / Math.max(0.55, syllableRate)));
  const chantCycles = Math.max(1, Math.min(3, Math.round(syllableRate * 1.45)));
  const flk = calm ? Math.min(0.18, flicker * 0.35) : flicker;

  const flatClose = {
    size: (e: number) => {
      const s = closeIn(e);
      return flat && s < 0.32 ? 0 : Math.max(0, s);
    },
  };
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const riseSize = pix ? keys([0, 0.4], [0.18, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.75, 0.82], [1, 0.14]);
  const riseAlpha = pix ? undefined : fade(0.12, 0.36);

  // ---- 1. Opening sequence (`loop: false`): torches ignite one by one left-to-right as each syllable lands.
  fx.shape(chantTorchRow, {
    name: 'torches',
    loop: false,
    dur: igniteDur,
    size: [wScale, hScale],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.72 : 0.1,
    alpha: (u: number) => (u < 1 ? 1 : 0),
    p: {
      torches: torchCount,
      lit: calm ? 1 : ramp(0.06, 1, ease.out),
      phase: 0,
      height: flameHeight,
      flicker: flk,
      cycles: chantCycles,
      shrink: 1,
      px,
    },
  });

  // Per-syllable warm ignition pop rings marching down the hall as each torch catches fire.
  const popSize = (0.34 + 0.24 * popScale) * hallSpan * 0.55 * (0.9 + 0.1 * k);
  for (let i = 0; i < torchCount; i++) {
    const u = torchCount > 1 ? i / (torchCount - 1) : 0.5;
    const tx = lerp(-0.6, 0.6, u) * wScale;
    const ty = -0.1 * hScale;
    const beatAt = (i / torchCount) * igniteDur * 0.78;
    const beatDur = Math.max(0.24, Math.min(0.42, igniteDur * 0.45));
    fx.shape(syllablePopRing, {
      name: 'chantPulses',
      loop: false,
      at: beatAt,
      dur: beatDur,
      pos: [tx, ty],
      size: [popSize, popSize],
      color: 'accent',
      color2: own('chantPulses') ? 'accent' : 'core',
      color3: 'primary',
      glow: soft ? 0.95 : 0.14,
      alpha: flat ? 1 : keys([0, 0.9], [0.3, 1], [1, 0]),
      p: {
        prog: calm ? 0.4 : ramp(0, 1, ease.outCubic),
        scale: popScale,
        star: 1,
        shrink: (t: number) => (flat && t > 0.85 ? 0 : 1),
        px,
      },
    });
    if (i < 4) {
      fx.sound('sparkle', { at: beatAt, pitch: 0.92 + i * 0.11, volume: 0.35 });
    }
  }

  // Glowing chant ribbon weaving left-to-right across the torch cups during ignition.
  fx.ribbon({
    name: 'chantRibbon',
    loop: false,
    dur: igniteDur * 1.04,
    path: (s) => {
      const x = lerp(-0.62, 0.62, s) * wScale;
      const y = (-0.12 + 0.08 * Math.sin(s * Math.PI * (torchCount - 1) * 2)) * hScale;
      return [x, y];
    },
    head: calm ? 1 : ramp(0.05, 1, ease.out),
    tail: calm ? 0 : keys([0, 0], [0.5, 0], [1, 1]),
    width: keys([0, 0.07 * hallSpan * 0.5], [0.35, 0.11 * hallSpan * 0.5], [0.85, 0.03 * hallSpan * 0.5], [1, 0]),
    taper: (s: number) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.4,
    color: own('chantRibbon') ? ['accent', 'primary'] : soft ? ['accent', hot('chantRibbon'), 'primary'] : 'accent',
    alpha: flat ? 1 : keys([0, 0.85], [0.75, 0.85], [1, 0]),
    glow: soft ? 0.85 : 0.12,
    segments: 24,
  });

  // ---- 2. Sustained loop (`at: igniteDur`, repeating seamlessly every PERIOD = 5/3 s)

  // Wide elliptical rhythmic chant aura ring drawn behind the burning torches so flames stay crisp in front.
  fx.shape(syllablePopRing, {
    name: 'chantPulses',
    at: igniteDur,
    pos: [0, 0.04 * hScale],
    size: [wScale * (0.86 + 0.14 * popScale), hScale * (0.58 + 0.12 * popScale)],
    color: 'accent',
    color2: own('chantPulses') ? 'accent' : 'core',
    color3: 'primary',
    glow: soft ? 0.72 : 0.08,
    alpha: flat ? 1 : (u: number) => 0.16 + 0.36 * pulse(1)(u),
    p: {
      prog: (u: number) => (calm ? 0.42 : (u * chantCycles) % 1),
      scale: popScale,
      star: 0,
      shrink: 1,
      px,
    },
    close: flatClose,
  });

  fx.shape(chantTorchRow, {
    name: 'torches',
    at: igniteDur,
    size: [wScale, hScale],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.72 : 0.1,
    alpha: 1,
    p: {
      torches: torchCount,
      lit: 1,
      phase: (u: number) => (calm ? 0 : u),
      height: flameHeight,
      flicker: flk,
      cycles: chantCycles,
      shrink: 1,
      px,
    },
    close: flatClose,
  });

  // Subtle steady glowing chant thread pulsing seamlessly along the sconce bar while lit.
  const ribbonClose = {
    size: keys([0, 1], [0.52, 0]),
    alpha: keys([0, 1], [0.52, 0]),
  };
  fx.ribbon({
    name: 'chantRibbon',
    at: igniteDur,
    path: (s) => [lerp(-0.6, 0.6, s) * wScale, -0.14 * hScale + 0.03 * hScale * Math.sin(s * Math.PI * 2)],
    head: 1,
    tail: 0,
    width: (u: number) => (0.045 + 0.025 * flk * pulse(1)(u)) * hallSpan * 0.5,
    taper: (s: number) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.5,
    color: own('chantRibbon') ? ['primary', 'accent'] : soft ? ['primary', 'accent', hot('chantRibbon')] : 'accent',
    alpha: flat ? 1 : (u: number) => 0.32 + 0.28 * flk * pulse(1)(u),
    glow: soft ? 0.78 : 0.1,
    segments: 20,
    close: ribbonClose,
  });

  // ---- 3. Buoyant rising ember sparks & curling warm torch smoke (real negative gravity!)
  if (fx.p.sparkCount >= 1) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: fx.p.sparkCount * n,
      life: [0.65, 1.15],
      from: { shape: 'line', from: [-0.58 * wScale, -0.02 * hScale], to: [0.58 * wScale, -0.02 * hScale] },
      dir: UP,
      spread: 0.42,
      speed: [0.65 * flameHeight * k, 1.35 * flameHeight * k],
      gravity: -2.2 * flameHeight,
      drag: 0.45,
      size: [0.07, 0.13],
      sizeOver: riseSize,
      alphaOver: riseAlpha,
      wobble: { amp: 0.14 * flk, freq: 1.6 },
      color: own('sparks') ? ['primary', 'accent'] : soft ? [hot('sparks'), 'accent', 'primary'] : ['accent', 'primary'],
      glow: soft ? 0.95 : 0.14,
      close: shrinkOut,
    });
  }

  if (fx.p.smokeAmount >= 1) {
    fx.sprites({
      name: 'smoke',
      sprite: 'puff',
      rate: fx.p.smokeAmount * n,
      life: [0.7, 1.18],
      from: { shape: 'line', from: [-0.54 * wScale, 0.25 * hScale * flameHeight], to: [0.54 * wScale, 0.25 * hScale * flameHeight] },
      dir: UP,
      spread: 0.42,
      speed: [0.6 * flameHeight * k, 1.2 * flameHeight * k],
      gravity: -1.4 * flameHeight,
      drag: 0.75,
      size: [0.075, 0.14],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.72, 0.78], [1, 0]) : keys([0, 0.38], [0.24, 1], [0.78, 0.88], [1, 0.16]),
      alphaOver: pix ? undefined : fade(0.15, 0.45),
      wobble: { amp: 0.12, freq: 1.0 },
      color: own('smoke') ? ['secondary', 'primary'] : ['secondary', 'primary'],
      glow: soft ? 0.28 : 0,
      close: shrinkOut,
    });
  }

  // Warm flickering torchlight pool swelling during ignition and breathing steadily while sustained.
  fx.light({
    name: 'light',
    loop: false,
    dur: igniteDur,
    pos: [0, 0.15 * hScale],
    color: 'accent',
    intensity: (u: number) => lerp(0.35, 1.35, ease.out(u)) * k,
    radius: Math.max(3.6, hallSpan * 2.4),
  });
  fx.light({
    name: 'light',
    at: igniteDur,
    pos: [0, 0.15 * hScale],
    color: 'accent',
    intensity: (u: number) => (1.15 + 0.35 * flk * pulse(1)(u)) * k,
    radius: Math.max(3.6, hallSpan * 2.4),
  });

  // ---- 4. Clean stop ending (`when: 'stop'`): last lift of embers and soft snuff-out smoke curl, finishing before RELEASE.
  const stopShrink = keys([0, 1], [0.68, 0.88], [1, 0]);
  if (fx.p.sparkCount >= 1) {
    fx.sprites({
      name: 'sparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(4, Math.round(fx.p.sparkCount * 0.5)) * n,
      emit: 0.08,
      life: [0.18, 0.28],
      from: { shape: 'line', from: [-0.55 * wScale, 0.02 * hScale], to: [0.55 * wScale, 0.02 * hScale] },
      dir: UP,
      spread: 0.55,
      speed: [1.8 * flameHeight * k, 3.0 * flameHeight * k],
      gravity: -2.0,
      drag: 1.1,
      size: [0.07, 0.12],
      sizeOver: stopShrink,
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: own('sparks') ? ['primary', 'accent'] : ['accent', 'primary'],
      glow: soft ? 0.9 : 0.12,
    });
  }
  if (fx.p.smokeAmount >= 1) {
    fx.sprites({
      name: 'smoke',
      when: 'stop',
      sprite: 'puff',
      count: Math.max(4, Math.round(fx.p.smokeAmount * 0.5)) * n,
      emit: 0.1,
      life: [0.2, 0.3],
      from: { shape: 'line', from: [-0.55 * wScale, 0.1 * hScale], to: [0.55 * wScale, 0.1 * hScale] },
      dir: UP,
      spread: 0.5,
      speed: [1.2 * k, 2.2 * k],
      gravity: -1.4,
      drag: 1.4,
      size: [0.11, 0.18],
      sizeOver: stopShrink,
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: own('smoke') ? ['secondary', 'primary'] : ['secondary', 'primary'],
      glow: 0,
    });
  }

  fx.sound('whoosh', { at: 0, pitch: 0.9, volume: 0.45 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.72, volume: 0.38 });
}

export default defineEffect({
  id: 'fire.chant-torch-ignition',
  title: 'Chant Torch Ignition',
  category: 'fire',
  kind: 'lamprow',
  objects: ['torches'],
  use: 'Light a row of dungeon sconces, temple braziers, or ritual hall torches one by one in rhythm with a spoken chant, holding a warm flickering glow until stopped.',
  find: {
    en: ['chant torch', 'torch ignition', 'wall sconces', 'braziers', 'sequential fire', 'ritual torches', 'kindling'],
    zh: ['吟唱点火', '火把依次点燃', '壁灯火炬', '仪式火盆', '持续火焰'],
  },
  events: ['fire.burn', 'buff.attack', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.7,
  center: [0, 0.35],
  extentMax: 4.8,
  elemental: true,
  params: {
    syllableRate: {
      default: 1,
      min: 0.6,
      max: 2,
      about: 'Cadence of the spoken chant lighting torches one by one and driving cyclic flame pulses.',
    },
    flameHeight: {
      default: 1,
      min: 0.55,
      max: 1.55,
      about: 'Height of the torch flame tongues and how high rising ember sparks climb.',
    },
    sparkCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Rising ember sparks drifting upward from the lit torches per second; 0 for none.',
    },
    torchCount: {
      default: 4,
      min: 3,
      max: 5,
      about: 'Number of wall-mounted torch sconces lighting down the hall; rounded to a whole number.',
    },
    hallSpan: {
      default: 1.85,
      min: 1.35,
      max: 2.45,
      about: 'Half-width of the stone sconce row along the hall wall, in units.',
    },
    flicker: {
      default: 0.55,
      min: 0.1,
      max: 1,
      about: 'Depth of the living flame sway and cyclic chant-rhythm glow pulse.',
    },
    smokeAmount: {
      default: 9,
      min: 0,
      max: 22,
      about: 'Curling warm smoke wisps lifting off the torch tips per second; 0 for none.',
    },
    popScale: {
      default: 1,
      min: 0.5,
      max: 1.5,
      about: 'Size of the warm syllable ignition pop rings flaring when each torch catches light.',
    },
  },
  variants: {
    hearthAmber: {
      about: 'Classic warm tallow-and-amber torchlight with steady golden flames, soft rising smoke, and brisk four-syllable count.',
      colors: ['#ff6e24', '#4d3a32', '#ffe07a'],
      params: { syllableRate: 1.25, flameHeight: 1.05, sparkCount: 16, smokeAmount: 10 },
    },
    soulLantern: {
      about: 'Solemn turquoise-and-indigo ritual flames with five tall spirit torches lighting slowly along a wide wall.',
      colors: ['#3cf2d8', '#223366', '#d4fffa'],
      params: { torchCount: 5, syllableRate: 0.68, flameHeight: 1.4, hallSpan: 2.25, popScale: 1.35 },
    },
    forgeBlaze: {
      about: 'Roaring crimson-and-white furnace braziers with towering flames, dense rising sparks, and lively flicker.',
      colors: ['#ff3030', '#3d2838', '#fff0a8'],
      speed: 1.15,
      params: { flameHeight: 1.5, sparkCount: 30, flicker: 0.95, hallSpan: 2.3 },
    },
    quietVigil: {
      about: 'Calm violet-and-gold candlelit vigil over three close sconces with rising sparks and smoke switched off.',
      colors: ['#c07cff', '#342c5c', '#ffe49e'],
      params: { torchCount: 3, hallSpan: 1.45, flameHeight: 0.72, flicker: 0.2, sparkCount: 0, smokeAmount: 0 },
      parts: { sparks: { off: true }, smoke: { off: true } },
    },
    cinderRelay: {
      about: 'Rapid five-beat chant racing across short sconces with bright peach-gold ignition pop rings.',
      colors: ['#ff9c38', '#423654', '#fff4b8'],
      params: { torchCount: 5, syllableRate: 1.9, flameHeight: 0.82, popScale: 1.45, sparkCount: 22 },
    },
  },
  source: 'chant-torch-ignition/quellan-count-kindling',
  build(fx) {
    buildChantTorches(fx, false);
  },
  reduced(fx) {
    buildChantTorches(fx, true);
  },
});
