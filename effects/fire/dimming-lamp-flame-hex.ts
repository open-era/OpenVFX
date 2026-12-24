import { bump, defineEffect, ease, fade, fall, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  dimmingLampFlame,
  hexedBrassLamp,
} from '../../shapes/fire-dimming-lamp-flame-hex.ts';

type Params =
  | 'lampSize'
  | 'brassTarnish'
  | 'sheenSpeed'
  | 'tintDrift'
  | 'flameHeight'
  | 'smokeCurl'
  | 'sootMotes'
  | 'tarnishFlakes';

// Two seconds: whole number of frames in stepped themes (30 at 15 fps, 24 at 12 fps) for seamless looping.
const PERIOD = 2;
const GROW = 0.28;
const RELEASE = 0.58;
const GONE = 0.88;
const UP = Math.PI / 2;

/** Closing scale curve over the release (0 at stop, 1 at end): shrinks smoothly to 0 by GONE with zero flat-theme ghosts. */
function closeScale(e: number): number {
  if (e >= GONE) return 0;
  return 1 - ease.inCubic(e / GONE);
}

/** Shared builder for full and reduced-motion plays. `calm` quiets smoke curl, particle spin and camera zoom while keeping the tarnish & dimming flame clear. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.lampSize;
  const k = Math.sqrt(fx.intensity);
  const quad = S * 1.15;
  const scale = Math.sqrt(S / 1.3);
  const chunk = fx.look.chunk;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const introAlpha = flat ? 1 : fade(0.16, 0);
  const closeAlpha = flat ? keys([0, 1], [GONE, 1], [0.98, 0], [1, 0]) : keys([0, 1], [GONE, 0], [1, 0]);
  const introSize = (u: number): number => quad * (0.28 + 0.72 * ease.outBack(u));

  // Seamless loop pace driven by sheenSpeed (whole cycles on default = 1.0; smooth continuous change across [0.5..2.0]).
  const speed = fx.p.sheenSpeed;
  const introPhase = (u: number): number => (1 + ((u - 1) * (GROW / PERIOD) * speed) % 1) % 1;
  const standPhase = (u: number): number => (u * speed) % 1;
  const dimCycles = Math.max(1, Math.round(speed));
  const dimPulse = (u: number): number => (calm ? 0.45 : 0.2 + 0.75 * pulse(dimCycles)(u));

  // ---- 1. Vintage curved brass oil lamp, glass chimney & creeping inward tarnish rings on the curved belly
  const lampBase = { tarnish: fx.p.brassTarnish, tint: fx.p.tintDrift, solid: flat ? 1 : 0 };
  fx.shape(hexedBrassLamp, {
    name: 'brassLamp',
    loop: false,
    dur: GROW,
    size: introSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: introAlpha,
    glow: flat ? 0.08 : 0.16,
    p: { ...lampBase, phase: introPhase },
  });
  fx.shape(hexedBrassLamp, {
    name: 'brassLamp',
    at: GROW,
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.08 : 0.16,
    p: { ...lampBase, phase: standPhase },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // ---- 2. Cursed dimming teardrop flame pinching inward inside the hurricane glass chimney
  const flameBase = { height: fx.p.flameHeight, tint: fx.p.tintDrift, solid: flat ? 1 : 0 };
  fx.shape(dimmingLampFlame, {
    name: 'lampFlame',
    loop: false,
    dur: GROW,
    size: introSize,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: introAlpha,
    glow: flat ? 0.14 : 0.86,
    p: { ...flameBase, phase: introPhase, dim: 0.2 },
  });
  fx.shape(dimmingLampFlame, {
    name: 'lampFlame',
    at: GROW,
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0.14 : 0.86,
    p: { ...flameBase, phase: standPhase, dim: dimPulse },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // ---- 3. Thin curling wick smoke threading out of the glass chimney mouth
  const curlAmt = (calm ? 0.4 : 1) * fx.p.smokeCurl;
  const smokeW = (flat ? 0.068 * chunk : 0.082) * scale;
  const smokeCloseAlpha = flat ? keys([0, 1], [0.42, 1], [0.46, 0], [1, 0]) : keys([0, 1], [0.45, 0], [1, 0]);
  fx.ribbon({
    name: 'wickSmoke',
    at: GROW * 0.4,
    segments: 20,
    path: (s, u): Vec2 => {
      const wave = Math.sin(s * 5.2 - u * TAU * dimCycles) * 0.11 * curlAmt * s;
      const drift = s * 0.06 * curlAmt;
      return [(wave + drift) * quad, (0.56 + s * (0.28 + 0.18 * curlAmt)) * quad];
    },
    width: (u) => smokeW * (0.85 + 0.25 * dimPulse(u)),
    taper: (s) => Math.sin(Math.min(1, s) * Math.PI) * 0.88 + 0.12,
    color: flat ? ['primary', 'core'] : ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : 0.82,
    glow: flat ? 0.12 : 0.65,
    close: {
      size: keys([0, 1], [0.44, 0]),
      alpha: smokeCloseAlpha,
    },
  });

  // ---- 4. Dim glowing soot wisps rising softly from the top of the glass chimney (negative rising gravity)
  const sootRate = fx.p.sootMotes * fx.intensity;
  const sootSizeOver = flat ? keys([0, 0.45], [0.22, 1], [0.76, 0.78], [1, 0]) : bump(0.36);
  const sootAlphaOver = flat ? undefined : bump(0.36);
  if (fx.p.sootMotes > 0) {
    fx.sprites({
      name: 'curseRings',
      sprite: 'mote',
      rate: sootRate,
      life: [0.45, 0.82],
      from: { shape: 'line', from: [-0.14 * quad, 0.56 * quad], to: [0.14 * quad, 0.56 * quad] },
      dir: UP,
      spread: 0.65,
      speed: [0.22 * scale, 0.55 * scale],
      drag: 1.5,
      gravity: -0.95 * scale,
      wobble: calm ? undefined : { amp: 0.06 * scale, freq: 1.5 },
      size: flat ? [0.04 * scale, 0.068 * scale] : [0.052 * scale, 0.095 * scale],
      sizeOver: sootSizeOver,
      alphaOver: sootAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0.16 : 0.9,
      close: { size: keys([0, 1], [0.38, 0]) },
    });
    // Final brief snuffed-wick sparkle puff on release.
    fx.sprites({
      name: 'curseRings',
      when: 'stop',
      sprite: 'flare',
      count: Math.max(4, fx.p.sootMotes * 0.35) * k,
      emit: 0.12,
      life: [0.18, 0.3],
      from: { shape: 'ring', r: 0.16 * quad, at: [0, 0.16 * quad] },
      dir: UP,
      spread: 1.2,
      speed: [0.3 * scale, 0.75 * scale],
      drag: 2.2,
      gravity: -0.65 * scale,
      size: [0.05 * scale, 0.09 * scale],
      sizeOver: fall(0.35),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: ['core', 'accent'],
      glow: flat ? 0.18 : 1,
    });
  }

  // ---- 5. Oxidized brass tarnish specks & dying ember flecks flaking off the curved lamp belly under real gravity
  const flakeRate = fx.p.tarnishFlakes * fx.intensity;
  const flakeSizeOver = flat ? keys([0, 0.5], [0.18, 1], [0.75, 0.8], [1, 0]) : fall(0.38);
  const flakeAlphaOver = flat ? undefined : fade(0.1, 0.4);
  if (fx.p.tarnishFlakes > 0) {
    fx.sprites({
      name: 'tarnishFlakes',
      sprite: 'shard',
      rate: flakeRate,
      life: [0.42, 0.76],
      from: { shape: 'box', w: 0.74 * quad, h: 0.32 * quad, at: [0, -0.35 * quad] },
      dir: -UP,
      spread: 1.2,
      speed: [0.16 * scale, 0.45 * scale],
      drag: 1.7,
      gravity: 1.85 * scale,
      size: [0.042 * (pix ? 0.85 : 1) * scale, 0.078 * (pix ? 0.85 : 1) * scale],
      aspect: pix ? [1, 1.35] : [1.4, 2.2],
      rot: pix ? 0 : [0, TAU],
      spin: calm || pix ? 0 : [-5, 5],
      sizeOver: flakeSizeOver,
      alphaOver: flakeAlphaOver,
      color: ['secondary', 'accent', 'primary'],
      glow: flat ? 0.14 : 0.62,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // ---- 6. Dimming warm oil-lamp light inside the glass chimney
  fx.light({
    name: 'light',
    pos: [0, 0.14 * quad],
    color: 'primary',
    intensity: (u) => (0.55 + 0.42 * fx.p.flameHeight) * (1.0 - 0.28 * dimPulse(u)),
    radius: S * 2.8,
    close: { alpha: keys([0, 1], [GONE, 0], [1, 0]) },
  });

  // ---- Sound & subtle feel
  fx.sound('whoosh', { at: 0.02, volume: 0.38, pitch: 1.15 });
  fx.sound('charge', { loop: true, volume: 0.28, pitch: 0.78 });
  fx.sound('sparkle', { when: 'stop', volume: 0.36, pitch: 0.84 });
  if (!calm) {
    fx.feel({ at: 0.03, zoom: 0.008 });
  }
}

export default defineEffect({
  id: 'fire.dimming-lamp-flame-hex',
  title: 'Dimming Lamp Flame Hex',
  category: 'fire',
  kind: 'creep',
  objects: ['brassLamp'],
  use: 'A curved brass oil lamp holds a warm flame reflection on its belly while concentric rings of dark tarnish creep steadily inward and the chimney flame pinches under a slow hex.',
  find: {
    en: ['dimming lamp', 'brass lamp hex', 'lamp tarnish', 'cursed flame', 'oil lamp', 'wick smoke', 'flame hex'],
    zh: ['黯火油灯诅咒', '铜灯锈环', '黯淡灯焰', '油灯诅咒', '灯芯余烟'],
  },
  events: ['fire.burn', 'debuff.curse'],
  timing: 'sustained',
  duration: PERIOD,
  attack: GROW,
  release: RELEASE,
  extent: 2.0,
  // At lampSize 1.85 and smokeCurl 1.8 the curved brass lamp, chimney smoke, rising soot and falling tarnish flakes stay within 3.15 units.
  extentMax: 3.15,
  elemental: true,
  source: 'dimming-lamp-flame-hex/hexed-lamp-brass-sheen',
  params: {
    lampSize: { default: 1.3, min: 0.75, max: 1.85, about: 'Half-size of the vintage brass oil lamp and glass chimney in units.' },
    brassTarnish: { default: 1.0, min: 0.25, max: 1.85, about: 'How far the creeping concentric tarnish rings advance inward across the brass belly.' },
    sheenSpeed: { default: 1.0, min: 0.5, max: 2.0, about: 'Pace at which the flame reflection shimmers and tarnish rings creep inward.' },
    tintDrift: { default: 1.0, min: 0.2, max: 1.85, about: 'How strongly the warm reflection greys and shifts toward cold cursed patina at its edges.' },
    flameHeight: { default: 1.0, min: 0.5, max: 1.65, about: 'Height and fullness of the dimming teardrop flame inside the glass chimney.' },
    smokeCurl: { default: 1.0, min: 0.25, max: 1.8, about: 'Sway and rise of the thin curling wick smoke threading out of the chimney top.' },
    sootMotes: { default: 14, min: 0, max: 32, about: 'Rate of dim glowing soot wisps rising from the glass chimney rim; 0 for none.' },
    tarnishFlakes: { default: 10, min: 0, max: 24, about: 'Rate of oxidized tarnish specks and cooling ember flecks flaking off the lamp belly; 0 for none.' },
  },
  variants: {
    dawnLantern: {
      about: 'A low peach flame dims behind pale blue glass as the lantern fades into morning light.',
      colors: ['#90c9eb', '#354c72', '#ffbf9c'],
      speed: 0.68,
      glow: 0.43,
      volume: 0.25,
      params: { lampSize: 1.52, brassTarnish: 0.25, tintDrift: 0.48, flameHeight: 0.83, sootMotes: 0, tarnishFlakes: 0 },
      parts: {
        wickSmoke: { off: true },
        lampFlame: { colors: ['#ffac59', '#fff3cb', '#ffc786'] },
      },
    },
    verdigrisCurse: {
      about: 'Antique bronze lamp overtaken by deep cold verdigris tarnish rings and a pinched cool-white flame bead.',
      colors: ['#90e0ef', '#2b5856', '#ffd166'],
      params: { brassTarnish: 1.65, tintDrift: 1.7, flameHeight: 0.65, sootMotes: 24 },
    },
    hearthAmber: {
      about: 'Warm gilded brass tavern lamp resisting the hex with a tall lively flame, brisk golden sheen and sparse tarnish.',
      colors: ['#ffb703', '#6c3c1b', '#fb8500'],
      params: { brassTarnish: 0.4, sheenSpeed: 1.7, flameHeight: 1.55, tarnishFlakes: 4 },
    },
    dyingVioletWick: {
      about: 'Nocturnal curse draining the chimney to a pale violet ember with heavy curling smoke and slow ghostly rings.',
      colors: ['#c77dff', '#3c096c', '#e0aaff'],
      speed: 0.72,
      params: { brassTarnish: 1.55, smokeCurl: 1.65, sootMotes: 26, flameHeight: 0.6 },
    },
    quietSconce: {
      about: 'Compact bedside oil lamp with no rising chimney smoke ribbon, gentle tarnish and hushed audio.',
      params: { lampSize: 0.9, brassTarnish: 0.7, sootMotes: 6, tarnishFlakes: 4 },
      parts: { wickSmoke: { off: true } },
      volume: 0.6,
    },
    keeperLantern: {
      about: 'Tall watchman storm lantern with broad brass belly, bold creeping rings, high smoke plume and abundant flecks.',
      params: { lampSize: 1.68, brassTarnish: 1.5, smokeCurl: 1.6, tarnishFlakes: 20 },
    },
    swayingSootFlame: {
      about: 'A warm oil flame sways under a swaying wick smoke ribbon while dark soot wisps rise steadily from the chimney.',
      colors: ['#ff9e3d', '#4a2a14', '#ffd27a'],
      params: { smokeCurl: 1.75, sootMotes: 30, flameHeight: 1.2, brassTarnish: 0.5, tarnishFlakes: 3 },
    },
    slowOilFlicker: {
      about: 'A plain honey-gold oil lamp flame breathes in a slow, steady flicker with faint tarnish, a slim wisp of smoke and few falling flecks.',
      colors: ['#ffbe6b', '#5c3418', '#ff8a2a'],
      speed: 0.5,
      glow: 0.72,
      volume: 0.72,
      params: { lampSize: 1.2, brassTarnish: 0.35, sheenSpeed: 0.5, tintDrift: 0.45, flameHeight: 1.1, smokeCurl: 0.5, sootMotes: 6, tarnishFlakes: 2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
