import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { backlitHand, fingerCore, torchBloom, torchBody, torchLeaks } from '../../shapes/flashlight-through-fingers.ts';

type Params =
  | 'handSize'
  | 'splay'
  | 'glow'
  | 'beamReach'
  | 'rays'
  | 'pulse'
  | 'sway'
  | 'motes'
  | 'flashlightSize';

const PERIOD = 2;
const OPEN = 0.24;
const RELEASE = 0.55;

function closeShut(e: number): number {
  if (e > 0.62) return 0;
  return 1 - ease.in(e / 0.62);
}

function closeGlow(e: number): number {
  if (e > 0.52) return 0;
  return 1 - ease.in(e / 0.52);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const handScale = fx.p.handSize;
  const splay = fx.p.splay;
  const glow = fx.p.glow;
  const beamReach = fx.p.beamReach;
  const rayCount = Math.round(fx.p.rays);
  const pulseDepth = calm ? 0 : fx.p.pulse;
  const swayAmp = calm ? 0 : fx.p.sway;
  const moteRate = fx.p.motes;
  const torchScale = fx.p.flashlightSize;

  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'bad' : 'core');

  const HAND_FIT = 1.14;
  const S = 1.28 * handScale * k;
  const F = 0.94 * torchScale * k;
  const handPos: Vec2 = [0, 0.30 * k];
  const torchPos: Vec2 = [0, -0.60 * k];
  const lensPos: Vec2 = [0, (-0.60 + 0.47 * 0.94 * torchScale) * k];
  const lampY = (lensPos[1] - handPos[1]) / (S / HAND_FIT);

  const bloomQuad = 1.98 * beamReach * k;
  const rayQuad = 2.45 * beamReach * k;
  const phase = fx.rand.angle();
  const pulseAt = (u: number): number => (calm ? 0.72 : 0.58 + 0.34 * (0.5 + 0.5 * Math.sin(TAU * u + phase)));
  const power = (u: number): number => 0.92 + pulseDepth * 0.28 * Math.sin(TAU * u + phase);
  const sway = (u: number): number => swayAmp * (0.25 + 0.75 * Math.sin(TAU * u + phase + 0.6));
  const breathe = (u: number): number => 1 + 0.012 * (power(u) - 0.92);

  const glowClose = { size: closeGlow };
  const bodyClose = { size: closeShut };

  // ---- 1. Pulsing red backlight pool behind the cupped hand
  fx.shape(torchBloom, {
    name: 'backlight', pos: lensPos,
    size: (u) => bloomQuad * (0.94 + 0.06 * power(u)),
    color: 'bad', color2: 'secondary', color3: hot('backlight'),
    glow: soft ? 0.78 : 0.06,
    p: { power, reach: 0.86 },
    close: glowClose,
  });

  // ---- 2. Escaping light shafts visible through the finger gaps and around the silhouette
  fx.shape(torchLeaks, {
    name: 'beam', pos: lensPos,
    size: (u) => rayQuad * (0.96 + 0.04 * power(u)),
    color: 'bad', color2: 'secondary', color3: hot('beam'),
    glow: soft ? 0.88 : 0.14,
    p: { rays: rayCount, reach: 0.98, power, phase: (u) => u + phase / TAU },
    close: glowClose,
  });

  fx.light({
    name: 'backlight', pos: lensPos,
    color: 'bad',
    intensity: (u) => (0.82 + 0.38 * glow) * (0.70 + 0.35 * Math.max(0, power(u))),
    radius: 2.0 * beamReach * k + 0.4,
    close: { alpha: keys([0, 1], [0.50, 0]) },
  });

  // ---- 3. Upright pocket torch below the hand (object part)
  fx.shape(torchBody, {
    name: 'flashlight', pos: torchPos, size: F,
    color: 'bad', color2: 'secondary', color3: hot('flashlight'),
    glow: soft ? 0.22 : 0,
    p: { power },
    close: bodyClose,
  });

  // ---- 4. Splayed hand backlit by the lens, with bright transmitted cores in the fingers (object part)
  fx.shape(backlitHand, {
    name: 'hand', pos: handPos, size: (u) => S * breathe(u),
    color: 'bad', color2: 'secondary', color3: hot('hand'),
    glow: soft ? 0.24 : 0,
    p: { splay, pulse: pulseAt, glow, lampY, sway },
    close: bodyClose,
  });
  fx.shape(fingerCore, {
    name: 'hand', pos: handPos, size: (u) => S * breathe(u),
    color: hot('hand'), color2: 'bad', color3: 'secondary',
    glow: soft ? 0.58 : 0.12,
    p: { splay, pulse: pulseAt, glow, lampY, sway },
    close: bodyClose,
  });

  // ---- 5. Dust motes catching the red beam (longest life 1 s divides the 2 s period)
  if (moteRate > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote',
      rate: moteRate * n,
      life: [0.5, 1],
      from: { shape: 'box', w: 1.9 * beamReach * k, h: 1.55 * k, at: [0, 0.42 * k] },
      dir: Math.PI / 2, spread: 1.55,
      speed: [0.18, 0.48],
      gravity: -0.28,
      drag: 0.85,
      wobble: calm ? undefined : { amp: 0.075, freq: 1.4 },
      size: [0.050 * k, 0.095 * k],
      sizeOver: keys([0, 0.24], [0.24, 1], [0.74, 0.84], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.30),
      rot: [-0.35, 0.35],
      spin: calm ? 0 : [-1.1, 1.1],
      color: own('motes') ? ['bad', 'secondary', 'core'] : [hot('motes'), 'bad', 'secondary'],
      glow: soft ? 0.92 : 0.18,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  fx.sound('click', { at: 0.02, pitch: 1.16, volume: 0.32 });
  fx.sound('hum', { loop: true, pitch: 0.76, volume: 0.20 });
  fx.sound('click', { when: 'stop', pitch: 0.90, volume: 0.28 });
}

export default defineEffect({
  id: 'light.flashlight-through-fingers',
  title: 'Red flashlight through fingers',
  category: 'light',
  use: 'Hold at a hand cupped over a pocket torch to show red light glowing through the translucent fingers and leaking out between them.',
  find: {
    en: [
      'flashlight glowing red through fingers',
      'red light shining through hand',
      'backlit fingers with red torch',
      'translucent hand over flashlight',
      'hand covering flashlight glow',
      'red torch shining through fingers',
    ],
    zh: ['手电筒红光透过手指', '红光穿透手指', '手电筒照手背', '手指透出红光'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.2,
  extentMax: 2.8,
  center: [0, 0.05],
  elemental: false,
  kind: 'lightcast',
  objects: ['flashlight', 'hand'],
  params: {
    handSize: { default: 1.06, min: 0.86, max: 1.24, about: 'Overall size of the hand cupped over the torch.' },
    splay: { default: 1, min: 0.68, max: 1.28, about: 'How far the four fingers fan apart to open gaps for the light.' },
    glow: { default: 1, min: 0.55, max: 1.4, about: 'Brightness of the red light passing through the fingers and palm.' },
    beamReach: { default: 1, min: 0.72, max: 1.34, about: 'Reach of the red backlight halo and escaping light shafts.' },
    rays: { default: 9, min: 4, max: 14, about: 'Number of red light shafts escaping around the hand.' },
    pulse: { default: 0.34, min: 0.08, max: 0.52, about: 'Depth of the slow breathing pulse in the red glow.' },
    sway: { default: 0.06, min: 0, max: 0.16, about: 'Gentle bend of the fingers as the hand shifts in the beam; 0 for a steady hand.' },
    motes: { default: 16, min: 0, max: 32, about: 'Lit dust motes drifting through the red beam per second; 0 for none.' },
    flashlightSize: { default: 1, min: 0.82, max: 1.18, about: 'Size of the pocket torch held beneath the hand.' },
  },
  variants: {
    warmFlood: {
      about: 'A broad amber-red flood spreads wide past a relaxed hand.',
      colors: ['#ff8a1f', '#a61b24', '#ffd36b', '#fff3c9'],
      params: { beamReach: 1.26, glow: 1.24, handSize: 1.08, splay: 1.12, rays: 11, motes: 24, pulse: 0.28 },
      speed: 0.92,
    },
    narrowCrimson: {
      about: 'A tight deep-crimson search torch throws few, sharp shafts around widely splayed fingers.',
      colors: ['#ff1f3d', '#3c1026', '#ff6f61', '#ffe3d8'],
      params: { beamReach: 0.78, glow: 1.3, rays: 5, splay: 1.2, motes: 6, flashlightSize: 0.9, pulse: 0.4 },
      parts: { backlight: { opacity: 0.78 } },
    },
    roseHaze: {
      about: 'A slow rose-pink haze pulses through an open hand amid dense drifting dust.',
      colors: ['#ff6186', '#7d234f', '#ffbd70', '#fff0da'],
      params: { beamReach: 1.28, glow: 1.18, splay: 1.26, rays: 14, motes: 32, pulse: 0.5, handSize: 1.14, sway: 0.1 },
      speed: 0.72,
    },
    pocketTorch: {
      about: 'A compact orange pocket torch gives a small cupped hand a tight, gentle glow.',
      colors: ['#ffae2b', '#7d2b1e', '#ffe17e', '#fff9e4'],
      params: { handSize: 0.88, flashlightSize: 0.84, beamReach: 0.82, rays: 6, motes: 8, glow: 0.86, pulse: 0.16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
