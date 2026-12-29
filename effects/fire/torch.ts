import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { torchPlume } from '../../shapes/torch-flame.ts';

type Param = 'size' | 'height' | 'flicker' | 'sparks' | 'breeze' | 'smoke' | 'glowStrength';

const UP = Math.PI / 2;
/** One second: a whole number of frames in toon (15 fps) and pixel (12 fps) for a brisk, seamless torch loop. */
const PERIOD = 1;
/** Seconds the torch flame takes to gutter out after stop(). */
const RELEASE = 0.62;

function makeTorch(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.size * Math.sqrt(fx.intensity);
  const H = fx.p.height;
  const flk = calm ? Math.min(0.32, fx.p.flicker * 0.28) : fx.p.flicker;
  const wind = Math.max(-1.2, Math.min(1.2, fx.p.breeze + fx.look.wind * 0.055));
  const glowAmt = fx.p.glowStrength;
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const singleOuter = flat || fx.look.outline > 0.02;
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  const pulse = (u: number): number =>
    0.88 + 0.14 * Math.min(1.4, flk) * (0.65 * Math.sin(u * TAU + phase * TAU) + 0.35 * Math.cos(u * TAU * 2 + phase * TAU * 1.4));

  // ---- 1. Warm torchlight halo (soft themes only) & live flickering 3D point light.
  if (soft) {
    const haloR = 1.05 * S * (0.65 + 0.35 * glowAmt);
    fx.shape(glow, {
      name: 'glow',
      pos: [wind * 0.15 * S * H, 0.72 * S * H, -0.05],
      size: [u => haloR * pulse(u), u => haloR * 1.18 * H * pulse(u)],
      color: 'secondary',
      color2: 'primary',
      glow: 0.72,
      alpha: u => Math.min(0.65, (0.2 + 0.15 * glowAmt) * pulse(u)),
      p: { radius: 1, power: 1.95 },
      close: { size: keys([0, 1], [0.55, 0.35], [0.74, 0]), alpha: keys([0, 1], [0.68, 0]) },
    });
  }

  fx.light({
    name: 'glow',
    pos: [wind * 0.1 * S, 0.62 * S * H, 0],
    color: 'primary',
    radius: 4.0 * S + 1.0,
    intensity: u => (0.98 + 0.24 * flk * Math.sin(u * TAU + phase * TAU) + 0.12 * flk * Math.sin(u * TAU * 2 + phase * TAU * 2.1)) * (0.62 + 0.38 * glowAmt),
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- 2. Thin soot wisps trailing off the torch tip in wind (optional via smoke, 0 for none).
  if (fx.p.smoke > 0) {
    const smokeRate = (flat ? 4.2 : 6.0) * fx.p.smoke * fx.intensity;
    const smokeScale = Math.sqrt(S) / Math.sqrt(fx.look.chunk);
    fx.field({
      name: 'smoke',
      sprite: 'puff',
      dur: PERIOD,
      rate: smokeRate,
      life: [0.55, PERIOD],
      from3d: { shape: 'sphere', at: [wind * 0.38 * S * H, 1.38 * S * H, 0], r: 0.12 * S },
      dir: UP,
      spread: 0.32,
      tilt: 0.18,
      speed: [0.42 * S * H, 0.82 * S * H],
      gravity: [wind * 1.05 * S, 0.82 * S * H],
      gravityZ: 0.05,
      drag: 1.48,
      dragZ: 1.35,
      size: flat ? [0.11 * smokeScale, 0.17 * smokeScale] : [0.16 * smokeScale, 0.24 * smokeScale],
      sizeOver: flat
        ? keys([0, 0.4], [0.22, 0.88], [0.66, 0.8], [0.86, 0], [1, 0])
        : keys([0, 0.4], [0.28, 1], [1, 1.32]),
      rot: [0, TAU],
      spin: [-0.8, 0.8],
      color: fx.recoloured('smoke') ? ['secondary', 'primary', 'core'] : ['secondary', 'dark', 'dark'],
      alpha: flat ? 0.8 : 0.38,
      alphaOver: flat ? 1 : fade(0.16, 0.5),
      glow: 0.04,
      flow: { strength: calm ? 0.04 : 0.18 * S, scale: 0.55, scroll: 1.5, z: calm ? 0.03 : 0.15 * S },
      close: shrinkOut,
    });
  }

  // ---- 3. Compact 3D crossed-vane torch flame: outer whipping tongues + hot energetic inner core.
  const flameHalfH = 1.24 * S * H;
  const widthRoom = 0.6 + 0.44 * Math.abs(wind) + 0.28;
  const flameHalfW = 0.88 * S * widthRoom;
  const quadShiftX = wind * 0.26 * S * H;
  const uvAnchor = -quadShiftX / Math.max(flameHalfW, 0.01);
  const uvWidth = 0.4 / widthRoom;
  const uvWind = (wind * H) / widthRoom;
  const sinkTall = keys([0, 1], [0.55, 0]);
  const sinkQuad = keys([0, 1], [0.55, 0.9], [0.68, 0]);

  const outerVanes: readonly { facing: Vec3; sw: number; sh: number; ph: number; ink: number; glow: number; alpha: number }[] = singleOuter
    ? [{ facing: [0.5, 0, 0.866], sw: 1, sh: 1, ph: phase, ink: 1, glow: 0.5, alpha: 1 }]
    : [
      { facing: [0.5, 0, 0.866], sw: 1, sh: 1, ph: phase, ink: 1, glow: 0.5, alpha: 1 },
      { facing: [-0.5, 0, 0.866], sw: 0.92, sh: 0.95, ph: (phase + 0.46) % 1, ink: 0, glow: 0.42, alpha: 0.82 },
    ];

  const coreOff = fx.partOff('core');
  for (const vane of outerVanes) {
    const lw = flameHalfW * vane.sw;
    const lh = flameHalfH * vane.sh;
    fx.shape(torchPlume, {
      name: 'flame',
      facing: vane.facing,
      pos: [quadShiftX * vane.sh, lh * 0.76, 0],
      size: [lw, lh],
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      alpha: flat ? 1 : vane.alpha,
      glow: flat ? 0.12 : vane.glow,
      p: {
        tall: 1,
        width: uvWidth,
        wind: uvWind,
        anchor: uvAnchor,
        flicker: flk,
        bloom: flat ? 0 : glowAmt * 0.8,
        phase: vane.ph,
        ink: vane.ink,
        coreSize: coreOff || !singleOuter ? 1 : 0,
      },
      close: { p: { tall: sinkTall }, size: sinkQuad },
    });
  }

  // Hot energetic inner flickering core vane turned at a steep cross-angle for full 360° 3D thickness.
  // Uses only bright core/primary (no dark secondary rim) so it blends smoothly inside the outer flame without a bullseye ring.
  fx.shape(torchPlume, {
    name: 'core',
    facing: [0.92, 0, 0.39],
    pos: [quadShiftX * (singleOuter ? 0.68 : 0.76), flameHalfH * 0.54, 0.03 * S],
    size: [flameHalfW * 0.62, flameHalfH * 0.66],
    color: 'core',
    color2: 'primary',
    color3: 'primary',
    alpha: flat ? 1 : 0.86,
    glow: flat ? 0.15 : 0.58,
    p: {
      tall: 1,
      width: uvWidth * 0.82,
      wind: uvWind * (singleOuter ? 0.85 : 0.78),
      anchor: uvAnchor * 0.92,
      flicker: singleOuter ? flk : flk * 1.08,
      bloom: flat ? 0 : glowAmt * 0.65,
      phase: singleOuter ? phase : (phase + 0.23) % 1,
      ink: 0,
      coreSize: 1,
    },
    close: { p: { tall: sinkTall }, size: sinkQuad },
  });

  // ---- 4. Energetic rising 3D sparks crackling off the torch flame and streaming downwind.
  if (fx.p.sparks > 0) {
    const sparkRate = fx.p.sparks * fx.intensity;
    fx.field({
      name: 'sparks',
      sprite: 'spark',
      dur: PERIOD,
      rate: sparkRate,
      life: [0.42, PERIOD],
      from3d: { shape: 'sphere', at: [wind * 0.12 * S, 0.6 * S * H, 0], r: 0.22 * S },
      dir: UP,
      spread: 0.82,
      tilt: 0.42,
      speed: [0.92 * S, 1.85 * S],
      gravity: [wind * 1.25 * S, 1.22 * S * H],
      gravityZ: 0.1,
      drag: 1.58,
      dragZ: 1.3,
      size: [0.052 * Math.sqrt(S), 0.086 * Math.sqrt(S)],
      aspect: [1.6, 2.7],
      rot: 'velocity',
      sizeOver: flat ? keys([0, 0.65], [0.18, 1], [0.68, 0.5], [0.86, 0], [1, 0]) : keys([0, 0.55], [0.2, 1], [1, 0.1]),
      alphaOver: flat ? 1 : fade(0.06, 0.38),
      color: ['core', 'primary', 'secondary'],
      glow: 0.85,
      flow: { strength: calm ? 0.05 : 0.28 * S, scale: 0.55, scroll: 2.1, z: calm ? 0.04 : 0.24 * S },
      close: shrinkOut,
    });
  }

  // ---- 5. Stop beat: snappy shower of dying sparks and a small puff of soot when extinguished.
  if (fx.p.sparks > 0) {
    fx.sprites({
      name: 'sparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(2, Math.round(fx.p.sparks * 0.6 * fx.intensity)),
      emit: 0.12,
      life: [0.22, 0.38],
      from: { shape: 'disc', r: 0.18 * S, at: [0, 0.36 * S] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.36 * S, 0], r: 0.18 * S }, tilt: 0.32, dragZ: 1.5, flowZ: 0.22 },
      dir: UP,
      spread: 1.05,
      speed: [0.85 * S, 1.75 * S],
      gravity: [wind * 1.05 * S, 0.92 * S],
      drag: 1.9,
      size: [0.048 * Math.sqrt(S), 0.08 * Math.sqrt(S)],
      aspect: [1.6, 2.5],
      rot: 'velocity',
      sizeOver: flat ? keys([0, 0.7], [0.2, 1], [0.7, 0.45], [0.86, 0], [1, 0]) : keys([0, 0.6], [0.2, 1], [1, 0]),
      alphaOver: flat ? 1 : fade(0.06, 0.4),
      color: ['core', 'primary', 'secondary'],
      glow: 0.85,
    });
  }

  if (fx.p.smoke > 0) {
    const smokeScale = Math.sqrt(S) / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'smoke',
      when: 'stop',
      at: 0.04,
      sprite: 'puff',
      count: Math.max(2, Math.round((2 + 2 * fx.p.smoke) * fx.intensity)),
      emit: 0.1,
      life: [0.24, 0.38],
      from: { shape: 'disc', r: 0.14 * S, at: [0, 0.4 * S] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.4 * S, 0], r: 0.14 * S }, tilt: 0.2, dragZ: 1.4, flowZ: 0.15 },
      dir: UP,
      spread: 0.6,
      speed: [0.6 * S, 1.1 * S],
      gravity: [wind * 0.85 * S, 0.7 * S],
      drag: 1.65,
      size: flat ? [0.11 * smokeScale, 0.17 * smokeScale] : [0.15 * smokeScale, 0.24 * smokeScale],
      sizeOver: flat ? keys([0, 0.45], [0.25, 0.9], [0.7, 0.7], [0.86, 0], [1, 0]) : keys([0, 0.5], [0.3, 1.1], [1, 1.3]),
      rot: [0, TAU],
      spin: [-0.8, 0.8],
      color: fx.recoloured('smoke') ? ['secondary', 'primary', 'core'] : ['secondary', 'dark', 'dark'],
      alpha: flat ? 0.8 : 0.38,
      alphaOver: flat ? 1 : fade(0.14, 0.48),
      glow: 0.04,
    });
  }

  fx.sound('fire', { loop: true, pitch: 0.95, volume: Math.min(1, 0.3 + 0.2 * fx.p.size) });
  fx.sound('whoosh', { when: 'stop', pitch: 1.15, volume: 0.28 });
}

export default defineEffect({
  id: 'fire.torch',
  title: 'Torch',
  category: 'fire',
  use: 'A compact, energetic looping torch flame with crackling sparks and flickering light. Place at the head of a wall sconce or hand-held torch and stop to extinguish.',
  find: {
    en: ['torch', 'torch flame', 'torchlight', 'wall torch flame', 'hand torch'],
    zh: ['火把', '火炬', '火把火焰', '火光'],
  },
  events: ['fire.burn'],
  kind: 'flame',
  objects: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.05,
  extentMax: 3.65,
  center: [0, 0.95],
  elemental: true,
  params: {
    size: { default: 1, min: 0.55, max: 1.5, about: 'Overall scale of the torch flame, sparks and light halo.' },
    height: { default: 1, min: 0.7, max: 1.4, about: 'How tall the energetic torch flame stretches.' },
    flicker: { default: 1, min: 0.2, max: 1.85, about: 'How energetically the torch flame whips and flutters.' },
    sparks: { default: 20, min: 0, max: 36, about: 'Crackling sparks emitted from the torch flame per second; 0 for none.' },
    breeze: { default: 0.22, min: -0.9, max: 0.9, about: 'Sideways breeze bending the torch tail and sparks.' },
    smoke: { default: 0.65, min: 0, max: 1.8, about: 'Thin soot wisps trailing from the torch tip; 0 leaves clean flame.' },
    glowStrength: { default: 1, min: 0.35, max: 1.65, about: 'Warmth and reach of the flickering torchlight halo.' },
  },
  variants: {
    dungeon: {
      about: 'A smoky, warm amber dungeon torch with vigorous crackle and rich flickering shadows.',
      colors: ['#ff8a1f', '#b82a06', '#ffd26b'],
      params: { size: 1.12, flicker: 1.45, sparks: 24, smoke: 1.45, glowStrength: 1.25 },
    },
    windswept: {
      about: 'A torch held in a strong draft with its flame tail and sparks streaming sharply sideways.',
      params: { breeze: 0.85, flicker: 1.75, sparks: 28, height: 1.18, smoke: 1.1 },
    },
    arcane: {
      about: 'A crisp violet-cyan magical torch flame burning cleanly with zero smoke and bright sparks.',
      colors: ['#7c5cff', '#2b1e9c', '#7ef7ff'],
      params: { size: 1.05, height: 1.28, flicker: 1.2, sparks: 22, smoke: 0, glowStrength: 1.45 },
    },
    olympic: {
      about: 'A tall, bright golden ceremonial torch flame with a roaring plume and dense upward sparks.',
      colors: ['#ffaa22', '#e04208', '#fff299'],
      params: { size: 1.38, height: 1.36, flicker: 1.3, sparks: 32, smoke: 0.35, glowStrength: 1.5 },
      volume: 1.2,
    },
  },
  build(fx) {
    makeTorch(fx, false);
  },
  reduced(fx) {
    makeTorch(fx, true);
  },
});
