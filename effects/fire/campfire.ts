import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { campfireCoals, campfireCrown } from '../../shapes/campfire-flame.ts';

type Param = 'size' | 'height' | 'spread' | 'flicker' | 'embers' | 'smoke' | 'breeze' | 'glowStrength';

const UP = Math.PI / 2;
/** Two seconds: a whole number of drawings in toon (30 at 15 fps) and pixel (24 at 12 fps) for a seamless loop. */
const PERIOD = 2;
/** Seconds the campfire takes to die down after stop(). */
const RELEASE = 0.72;

function makeCampfire(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.size * Math.sqrt(fx.intensity);
  const H = fx.p.height;
  const spread = fx.p.spread;
  const flk = calm ? Math.min(0.32, fx.p.flicker * 0.28) : fx.p.flicker;
  const wind = Math.max(-1.1, Math.min(1.1, fx.p.breeze + fx.look.wind * 0.05));
  const glowAmt = fx.p.glowStrength;
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  const pulse = (u: number): number =>
    0.9 + 0.1 * Math.min(1.4, flk) * (0.65 * Math.sin(u * TAU + phase * TAU) + 0.35 * Math.sin(u * TAU * 3 + phase * TAU * 1.7));

  // ---- 1. Warm pulsing firelight on the ground (soft themes) + live 3D flickering point light.
  if (soft) {
    const poolR = 1.32 * S * Math.sqrt(spread) * (0.65 + 0.35 * glowAmt);
    fx.shape(glow, {
      name: 'glow',
      space: 'ground',
      pos: [0, 0, 0.01],
      size: [u => poolR * pulse(u), u => poolR * pulse(u)],
      color: 'secondary',
      color2: 'primary',
      glow: 0.62,
      alpha: u => Math.min(0.68, (0.2 + 0.16 * glowAmt) * pulse(u)),
      p: { radius: 1, power: 2.0 },
      close: { size: keys([0, 1], [0.55, 0.35], [0.76, 0]), alpha: keys([0, 1], [0.68, 0]) },
    });
    fx.shape(glow, {
      name: 'glow',
      pos: [wind * 0.16 * S * H, 0.68 * S * H, -0.04],
      size: [1.18 * S * Math.sqrt(spread) * (0.68 + 0.32 * glowAmt), 1.2 * S * H * (0.68 + 0.32 * glowAmt)],
      color: 'secondary',
      color2: 'primary',
      glow: 0.72,
      alpha: u => Math.min(0.62, (0.16 + 0.13 * glowAmt) * pulse(u)),
      p: { radius: 1, power: 1.95 },
      close: { size: keys([0, 1], [0.55, 0.35], [0.76, 0]), alpha: keys([0, 1], [0.68, 0]) },
    });
  }

  fx.light({
    name: 'glow',
    pos: [0, 0.58 * S * H, 0],
    color: 'primary',
    radius: 4.4 * S + 1.2,
    intensity: u => (0.95 + 0.22 * flk * Math.sin(u * TAU + phase * TAU) + 0.1 * flk * Math.cos(u * TAU * 3 + phase * TAU)) * (0.6 + 0.4 * glowAmt),
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- 2. Hot coal bed resting flat on the floor (space: 'ground'), nestled right beneath the curved flame base.
  const coalR = 1.04 * S * Math.sqrt(spread) * (0.86 + 0.14 * glowAmt);
  fx.shape(campfireCoals, {
    name: 'coalBed',
    space: 'ground',
    pos: [0, 0, 0.025],
    size: [coalR, coalR * (flat ? 0.72 : 0.88)],
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0.1 : 0.48,
    p: { radius: 0.72, heat: 0.78 + 0.36 * glowAmt, pulse: calm ? 0.08 : 0.26, phase },
    close: { size: keys([0, 1], [0.45, 0.72], [0.74, 0]) },
  });

  // ---- 3. Soft curling smoke plume rising above the flames in 3D, obeying wind and gravity.
  if (fx.p.smoke > 0) {
    const smokeRate = (flat ? 4.8 : 7.0) * fx.p.smoke * fx.intensity;
    const smokeScale = Math.sqrt(S) / Math.sqrt(fx.look.chunk);
    fx.field({
      name: 'smoke',
      sprite: 'puff',
      dur: PERIOD,
      rate: smokeRate,
      life: [1.0, PERIOD],
      from3d: { shape: 'sphere', at: [wind * 0.36 * S * H, 1.2 * S * H, 0], r: 0.28 * S * Math.sqrt(spread) },
      dir: UP,
      spread: 0.36,
      tilt: 0.2,
      speed: [0.38 * S * H, 0.72 * S * H],
      gravity: [wind * 0.85 * S, 0.68 * S * H],
      gravityZ: 0.04,
      drag: 1.45,
      dragZ: 1.35,
      size: flat ? [0.14 * smokeScale, 0.22 * smokeScale] : [0.22 * smokeScale, 0.34 * smokeScale],
      sizeOver: flat
        ? keys([0, 0.38], [0.22, 0.92], [0.66, 0.86], [0.85, 0.28], [0.92, 0], [1, 0])
        : keys([0, 0.42], [0.28, 1], [1, 1.35]),
      rot: [0, TAU],
      spin: [-0.6, 0.6],
      color: fx.recoloured('smoke') ? ['secondary', 'primary', 'core'] : ['secondary', 'dark', 'dark'],
      alpha: flat ? 0.82 : 0.42,
      alphaOver: flat ? 1 : fade(0.16, 0.5),
      glow: 0.04,
      flow: { strength: calm ? 0.04 : 0.18 * S, scale: 0.65, scroll: 1.1, z: calm ? 0.03 : 0.15 * S },
      close: shrinkOut,
    });
  }

  // ---- 4. Sculpted 3D crossed-vane campfire flames: intersecting upright flame crowns in world space.
  const flameHalfH = 1.24 * S * H;
  const widthRoom = 0.88 * spread + 0.42 * Math.abs(wind) + 0.36;
  const flameHalfW = 1.28 * S * widthRoom;
  const quadShiftX = wind * 0.26 * S * H;
  const uvAnchor = -quadShiftX / Math.max(flameHalfW, 0.01);
  const uvSpread = spread / widthRoom;
  const uvWind = (wind * H) / widthRoom;
  const sinkTall = keys([0, 1], [0.56, 0]);
  const sinkQuad = keys([0, 1], [0.56, 0.9], [0.68, 0]);

  const vanes: readonly { facing: Vec3; ox: number; oz: number; sw: number; sh: number; ph: number; tempo: number; ink: number; glow: number; alpha: number }[] = [
    { facing: [0.82, 0, 0.57], ox: 0.14 * S * spread, oz: -0.11 * S * spread, sw: 0.88, sh: 0.9, ph: (phase + 0.67) % 1, tempo: 2, ink: 0, glow: 0.38, alpha: 0.82 },
    { facing: [0, 0, 1], ox: 0, oz: 0, sw: 1, sh: 1, ph: phase, tempo: 2, ink: 1, glow: 0.48, alpha: 1 },
    { facing: [-0.82, 0, 0.57], ox: -0.14 * S * spread, oz: 0.12 * S * spread, sw: 0.85, sh: 0.86, ph: (phase + 0.33) % 1, tempo: 1, ink: 0, glow: 0.38, alpha: 0.82 },
  ];

  for (const vane of vanes) {
    const lw = flameHalfW * vane.sw;
    const lh = flameHalfH * vane.sh;
    fx.shape(campfireCrown, {
      name: 'flames',
      facing: vane.facing,
      pos: [quadShiftX * vane.sh + vane.ox, lh * 0.68, vane.oz],
      size: [lw, lh],
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      alpha: flat ? 1 : vane.alpha,
      glow: flat ? 0.1 : vane.glow,
      p: {
        tall: 1,
        spread: uvSpread,
        wind: uvWind,
        anchor: uvAnchor,
        flicker: flk,
        bloom: flat ? 0 : glowAmt * 0.78,
        phase: vane.ph,
        tempo: vane.tempo,
        ink: vane.ink,
      },
      close: { p: { tall: sinkTall }, size: sinkQuad },
    });
  }

  // ---- 5. Rising 3D glowing embers lifting cleanly above the campfire crown in the breeze.
  if (fx.p.embers > 0) {
    const emberRate = fx.p.embers * fx.intensity;
    fx.field({
      name: 'embers',
      sprite: 'mote',
      dur: PERIOD,
      rate: emberRate,
      life: [0.85, PERIOD],
      from3d: { shape: 'cone', at: [0, 0.24 * S, 0], r: 0.6 * S * Math.sqrt(spread), h: 0.7 * S * H },
      dir: UP,
      spread: 0.72,
      tilt: 0.38,
      speed: [0.62 * S, 1.22 * S],
      gravity: [wind * 0.95 * S, 1.12 * S * H],
      gravityZ: 0.06,
      drag: 1.48,
      dragZ: 1.3,
      size: [0.056 * Math.sqrt(S), 0.094 * Math.sqrt(S)],
      sizeOver: flat ? keys([0, 0.55], [0.16, 1], [0.7, 0.55], [0.88, 0], [1, 0]) : keys([0, 0.45], [0.22, 1], [0.75, 0.68], [1, 0]),
      alphaOver: flat ? 1 : fade(0.08, 0.42),
      color: ['core', 'primary', 'secondary'],
      glow: 0.82,
      flow: { strength: calm ? 0.05 : 0.28 * S, scale: 0.65, scroll: 1.7, z: calm ? 0.04 : 0.24 * S },
      close: shrinkOut,
    });
  }

  // ---- 6. Extinguish beat on stop(): a small flutter of rising embers and one final puff of smoke.
  if (fx.p.embers > 0) {
    fx.sprites({
      name: 'embers',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(2, Math.round(fx.p.embers * 0.55 * fx.intensity)),
      emit: 0.14,
      life: [0.24, 0.4],
      from: { shape: 'disc', r: 0.48 * S * Math.sqrt(spread), at: [0, 0.16 * S] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.18 * S, 0], r: 0.42 * S * Math.sqrt(spread) }, tilt: 0.26, dragZ: 1.4, flowZ: 0.2 },
      dir: UP,
      spread: 0.92,
      speed: [0.75 * S, 1.5 * S],
      gravity: [wind * 0.8 * S, 0.85 * S],
      drag: 1.9,
      size: [0.054 * Math.sqrt(S), 0.088 * Math.sqrt(S)],
      sizeOver: flat ? keys([0, 0.7], [0.2, 1], [0.74, 0.45], [0.88, 0], [1, 0]) : keys([0, 0.6], [0.2, 1], [1, 0]),
      alphaOver: flat ? 1 : fade(0.06, 0.45),
      color: ['core', 'primary', 'secondary'],
      glow: 0.82,
    });
  }

  if (fx.p.smoke > 0) {
    const smokeScale = Math.sqrt(S) / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'smoke',
      when: 'stop',
      at: 0.05,
      sprite: 'puff',
      count: Math.max(3, Math.round((3 + 2 * fx.p.smoke) * fx.intensity)),
      emit: 0.12,
      life: [0.26, 0.42],
      from: { shape: 'disc', r: 0.36 * S * Math.sqrt(spread), at: [0, 0.24 * S] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.24 * S, 0], r: 0.32 * S * Math.sqrt(spread) }, tilt: 0.2, dragZ: 1.35, flowZ: 0.16 },
      dir: UP,
      spread: 0.65,
      speed: [0.6 * S, 1.15 * S],
      gravity: [wind * 0.75 * S, 0.65 * S],
      drag: 1.6,
      size: flat ? [0.14 * smokeScale, 0.22 * smokeScale] : [0.2 * smokeScale, 0.32 * smokeScale],
      sizeOver: flat ? keys([0, 0.45], [0.24, 0.92], [0.7, 0.72], [0.88, 0], [1, 0]) : keys([0, 0.5], [0.32, 1.1], [1, 1.3]),
      rot: [0, TAU],
      spin: [-0.7, 0.7],
      color: fx.recoloured('smoke') ? ['secondary', 'primary', 'core'] : ['secondary', 'dark', 'dark'],
      alpha: flat ? 0.82 : 0.42,
      alphaOver: flat ? 1 : fade(0.14, 0.48),
      glow: 0.04,
    });
  }

  fx.sound('fire', { loop: true, pitch: 0.72, volume: Math.min(1, 0.38 + 0.22 * fx.p.size) });
  fx.sound('hiss', { when: 'stop', pitch: 0.92, volume: 0.32 });
}

export default defineEffect({
  id: 'fire.campfire',
  title: 'Campfire',
  category: 'fire',
  use: 'A looping campfire flame over a pulsing bed of hot coals with rising embers and smoke. Place on the ground at the fire pit centre and stop to extinguish.',
  find: {
    en: ['campfire', 'bonfire', 'camp fire', 'fire pit', 'wood fire', 'hearth fire'],
    zh: ['篝火', '营火', '火堆', '火坑'],
  },
  events: ['fire.burn'],
  kind: 'flame',
  objects: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.65,
  extentMax: 4.95,
  center: [0, 1.1],
  elemental: true,
  params: {
    size: { default: 1, min: 0.55, max: 1.55, about: 'Overall scale of the campfire flames, coal bed and smoke.' },
    height: { default: 1, min: 0.65, max: 1.4, about: 'How tall the campfire tongues stretch above the coal bed.' },
    spread: { default: 1, min: 0.65, max: 1.4, about: 'Width of the glowing coal bed and layered flame cluster.' },
    flicker: { default: 1, min: 0.2, max: 1.8, about: 'How lively the campfire flames dance and sway.' },
    embers: { default: 18, min: 0, max: 36, about: 'Glowing embers rising from the campfire per second; 0 for none.' },
    smoke: { default: 1, min: 0, max: 2, about: 'Density of the curling smoke plume above the campfire; 0 leaves clean fire.' },
    breeze: { default: 0.12, min: -0.85, max: 0.85, about: 'Sideways breeze leaning the flames, embers and smoke.' },
    glowStrength: { default: 1, min: 0.35, max: 1.65, about: 'Warmth and reach of the coal bed and pulsing firelight.' },
  },
  variants: {
    bonfire: {
      about: 'A roaring tall bonfire with wide blazing tongues, dense smoke and a thick shower of embers.',
      colors: ['#ff7a14', '#c92200', '#ffd85c'],
      params: { size: 1.42, height: 1.32, spread: 1.32, flicker: 1.5, embers: 34, smoke: 1.7, glowStrength: 1.48 },
      volume: 1.3,
    },
    dying: {
      about: 'A low, late-night campfire dying down over deep coals with slow smoke and few embers.',
      colors: ['#e85212', '#8c1808', '#ffad42'],
      params: { size: 0.72, height: 0.7, spread: 0.85, flicker: 0.45, embers: 6, smoke: 1.45, glowStrength: 0.68 },
      volume: 0.6,
    },
    spiritFire: {
      about: 'A mystical teal-blue campfire burning cleanly without smoke over luminous coals.',
      colors: ['#2ce8c2', '#1a4cff', '#c4fffa'],
      params: { size: 1.06, height: 1.24, flicker: 1.35, embers: 24, smoke: 0, glowStrength: 1.35 },
    },
    windy: {
      about: 'A gust-whipped campfire leaning sharply sideways with streaming embers and drifting smoke.',
      params: { breeze: 0.82, flicker: 1.72, embers: 28, smoke: 1.35, height: 0.92 },
    },
  },
  build(fx) {
    makeCampfire(fx, false);
  },
  reduced(fx) {
    makeCampfire(fx, true);
  },
});
