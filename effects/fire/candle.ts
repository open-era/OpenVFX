import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { candleTeardrop } from '../../shapes/candle-flame.ts';

type Param = 'size' | 'height' | 'breath' | 'draft' | 'halo' | 'smoke' | 'motes';

const UP = Math.PI / 2;
/** Two seconds: a whole number of drawings in toon (30 at 15 fps) and pixel (24 at 12 fps) for calm breathing. */
const PERIOD = 2;
/** Seconds the candle flame takes to pinch out and release a final smoke curl on stop(). */
const RELEASE = 0.65;

function makeCandle(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.size * Math.sqrt(fx.intensity);
  const H = fx.p.height;
  const br = calm ? Math.min(0.24, fx.p.breath * 0.24) : fx.p.breath;
  const draft = Math.max(-0.9, Math.min(0.9, fx.p.draft + fx.look.wind * 0.04));
  const haloAmt = fx.p.halo;
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const singleOuter = flat || fx.look.outline > 0.02;
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  const breathe = (u: number): number =>
    0.94 + 0.07 * Math.min(1.5, br) * (0.7 * Math.sin(u * TAU + phase * TAU) + 0.3 * Math.sin(u * TAU * 2 + phase * TAU * 1.6));

  // ---- 1. Gentle candlelight pool on the floor (space: 'ground') + soft ambient halo + live fx.light.
  if (soft) {
    const poolR = 0.96 * S * (0.64 + 0.36 * haloAmt);
    fx.shape(glow, {
      name: 'halo',
      space: 'ground',
      pos: [0, 0, 0.01],
      size: [u => poolR * breathe(u), u => poolR * breathe(u)],
      color: 'secondary',
      color2: 'primary',
      glow: 0.6,
      alpha: u => Math.min(0.62, (0.18 + 0.15 * haloAmt) * breathe(u)),
      p: { radius: 1, power: 2.0 },
      close: { size: keys([0, 1], [0.55, 0.35], [0.74, 0]), alpha: keys([0, 1], [0.68, 0]) },
    });
    fx.shape(glow, {
      name: 'halo',
      pos: [draft * 0.14 * S * H, 0.68 * S * H, -0.05],
      size: [u => poolR * 1.12 * breathe(u), u => poolR * 1.24 * H * breathe(u)],
      color: 'secondary',
      color2: 'primary',
      glow: 0.72,
      alpha: u => Math.min(0.64, (0.2 + 0.16 * haloAmt) * breathe(u)),
      p: { radius: 1, power: 2.0 },
      close: { size: keys([0, 1], [0.55, 0.35], [0.74, 0]), alpha: keys([0, 1], [0.68, 0]) },
    });
  }

  fx.light({
    name: 'halo',
    pos: [0, 0.6 * S * H, 0],
    color: 'primary',
    radius: 3.2 * S + 0.8,
    intensity: u => (0.68 + 0.12 * br * Math.sin(u * TAU + phase * TAU)) * (0.55 + 0.45 * haloAmt),
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- 2. Delicate curling smoke wisp drifting off the candle tip (0 for clean smokeless flame).
  if (fx.p.smoke > 0) {
    const wispRate = (flat ? 3.8 : 5.8) * fx.p.smoke * fx.intensity;
    const wispScale = Math.sqrt(S) / Math.sqrt(fx.look.chunk);
    fx.field({
      name: 'wisp',
      sprite: 'puff',
      dur: PERIOD,
      rate: wispRate,
      life: [1.0, PERIOD],
      from3d: { shape: 'sphere', at: [draft * 0.24 * S * H, 1.36 * S * H, 0], r: 0.055 * S },
      dir: UP,
      spread: 0.22,
      tilt: 0.12,
      speed: [0.16 * S * H, 0.32 * S * H],
      gravity: [draft * 0.65 * S, 0.36 * S * H],
      gravityZ: 0.03,
      drag: 1.4,
      dragZ: 1.3,
      size: flat ? [0.08 * wispScale, 0.124 * wispScale] : [0.1 * wispScale, 0.16 * wispScale],
      sizeOver: flat
        ? keys([0, 0.4], [0.28, 0.88], [0.68, 0.78], [0.86, 0], [1, 0])
        : keys([0, 0.38], [0.3, 0.95], [1, 1.38]),
      rot: [0, TAU],
      spin: [-0.45, 0.45],
      color: fx.recoloured('wisp') ? ['secondary', 'primary', 'core'] : ['secondary', 'dark', 'dark'],
      alpha: flat ? 0.8 : 0.42,
      alphaOver: flat ? 1 : fade(0.2, 0.5),
      glow: 0.03,
      flow: { strength: calm ? 0.02 : 0.09 * S, scale: 0.5, scroll: 0.95, z: calm ? 0.02 : 0.07 * S },
      close: shrinkOut,
    });
  }

  // ---- 3. Smooth 3D crossed-vane teardrop candle flame + luminous inner heart.
  const flameHalfH = 1.02 * S * H;
  const widthRoom = 0.5 + 0.36 * Math.abs(draft) + 0.24;
  const flameHalfW = 0.8 * S * widthRoom;
  const quadShiftX = draft * 0.2 * S * H;
  const uvAnchor = -quadShiftX / Math.max(flameHalfW, 0.01);
  const uvWidth = 0.38 / widthRoom;
  const uvDraft = (draft * H) / widthRoom;
  const sinkTall = keys([0, 1], [0.54, 0]);
  const sinkQuad = keys([0, 1], [0.54, 0.88], [0.68, 0]);

  const outerVanes: readonly { facing: Vec3; sw: number; sh: number; ph: number; ink: number; glow: number; alpha: number }[] = singleOuter
    ? [{ facing: [0.5, 0, 0.866], sw: 1, sh: 1, ph: phase, ink: 1, glow: 0.48, alpha: 1 }]
    : [
      { facing: [0.5, 0, 0.866], sw: 1, sh: 1, ph: phase, ink: 1, glow: 0.48, alpha: 1 },
      { facing: [-0.5, 0, 0.866], sw: 0.95, sh: 0.98, ph: (phase + 0.22) % 1, ink: 0, glow: 0.4, alpha: 0.8 },
    ];

  const heartOff = fx.partOff('heart');
  for (const vane of outerVanes) {
    const lw = flameHalfW * vane.sw;
    const lh = flameHalfH * vane.sh;
    fx.shape(candleTeardrop, {
      name: 'flame',
      facing: vane.facing,
      pos: [quadShiftX * vane.sh, lh * 0.78, 0],
      size: [lw, lh],
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      alpha: flat ? 1 : vane.alpha,
      glow: flat ? 0.1 : vane.glow,
      p: {
        tall: 1,
        width: uvWidth,
        draft: uvDraft,
        anchor: uvAnchor,
        breath: br,
        bloom: flat ? 0 : haloAmt * 0.82,
        phase: vane.ph,
        ink: vane.ink,
        coreSize: heartOff || !singleOuter ? 1 : 0,
      },
      close: { p: { tall: sinkTall }, size: sinkQuad },
    });
  }

  // Inner luminous teardrop heart on a steep cross-plane for rich 360° 3D thickness.
  // Uses only bright core/primary (no dark secondary rim) so it grades smoothly into the luminous heart with zero onion-ring seam.
  fx.shape(candleTeardrop, {
    name: 'heart',
    facing: [0.94, 0, 0.34],
    pos: [quadShiftX * (singleOuter ? 0.68 : 0.75), flameHalfH * 0.56, 0.02 * S],
    size: [flameHalfW * 0.62, flameHalfH * 0.64],
    color: 'core',
    color2: 'primary',
    color3: 'primary',
    alpha: flat ? 1 : 0.85,
    glow: flat ? 0.14 : 0.56,
    p: {
      tall: 1,
      width: uvWidth * 0.84,
      draft: uvDraft * (singleOuter ? 0.84 : 0.76),
      anchor: uvAnchor * 0.92,
      breath: singleOuter ? br : br * 0.9,
      bloom: flat ? 0 : haloAmt * 0.6,
      phase: singleOuter ? phase : (phase + 0.12) % 1,
      ink: 0,
      coreSize: 1,
    },
    close: { p: { tall: sinkTall }, size: sinkQuad },
  });

  // ---- 4. Tiny warm 3D dust motes drifting softly upward in the candle's warm air current.
  if (fx.p.motes > 0) {
    fx.field({
      name: 'motes',
      sprite: 'mote',
      dur: PERIOD,
      rate: fx.p.motes * fx.intensity,
      life: [1.0, PERIOD],
      from3d: { shape: 'sphere', at: [0, 0.68 * S * H, 0], r: 0.44 * S },
      dir: UP,
      spread: 0.76,
      tilt: 0.36,
      speed: [0.14 * S, 0.3 * S],
      gravity: [draft * 0.55 * S, 0.38 * S * H],
      gravityZ: 0.04,
      drag: 1.4,
      dragZ: 1.3,
      size: [0.046 * Math.sqrt(S), 0.072 * Math.sqrt(S)],
      sizeOver: flat ? keys([0, 0.55], [0.2, 1], [0.7, 0.55], [0.88, 0], [1, 0]) : keys([0, 0.4], [0.28, 1], [0.76, 0.72], [1, 0]),
      alphaOver: flat ? 1 : fade(0.16, 0.42),
      color: ['core', 'primary', 'secondary'],
      glow: 0.85,
      flow: { strength: calm ? 0.03 : 0.14 * S, scale: 0.6, scroll: 0.9, z: calm ? 0.02 : 0.13 * S },
      close: shrinkOut,
    });
  }

  // ---- 5. Snuff-out beat on stop(): a slender final smoke curl lifts as the flame pinches out.
  if (fx.p.smoke > 0) {
    const wispScale = Math.sqrt(S) / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'wisp',
      when: 'stop',
      at: 0.05,
      sprite: 'puff',
      count: Math.max(2, Math.round((2 + 1.8 * fx.p.smoke) * fx.intensity)),
      emit: 0.12,
      life: [0.24, 0.4],
      from: { shape: 'point', at: [draft * 0.12 * S, 0.62 * S * H] },
      flight: { from3d: { shape: 'sphere', at: [draft * 0.12 * S, 0.62 * S * H, 0], r: 0.06 * S }, tilt: 0.14, dragZ: 1.35, flowZ: 0.08 },
      dir: UP,
      spread: 0.35,
      speed: [0.3 * S, 0.58 * S],
      gravity: [draft * 0.55 * S, 0.42 * S],
      drag: 1.5,
      size: flat ? [0.078 * wispScale, 0.124 * wispScale] : [0.1 * wispScale, 0.16 * wispScale],
      sizeOver: flat ? keys([0, 0.45], [0.25, 0.9], [0.7, 0.7], [0.86, 0], [1, 0]) : keys([0, 0.48], [0.32, 1.05], [1, 1.35]),
      rot: [0, TAU],
      spin: [-0.5, 0.5],
      color: fx.recoloured('wisp') ? ['secondary', 'primary', 'core'] : ['secondary', 'dark', 'dark'],
      alpha: flat ? 0.8 : 0.42,
      alphaOver: flat ? 1 : fade(0.16, 0.48),
      glow: 0.03,
    });
  }

  fx.sound('fire', { loop: true, pitch: 1.35, volume: Math.min(0.45, 0.16 + 0.12 * fx.p.size) });
  fx.sound('hiss', { when: 'stop', pitch: 1.4, volume: 0.2 });
}

export default defineEffect({
  id: 'fire.candle',
  title: 'Candle',
  category: 'fire',
  use: 'A delicate, serene looping candle flame with a warm halo, gentle smoke wisp and soft light. Place at the candle wick tip and stop to snuff it out.',
  find: {
    en: ['candle', 'candle flame', 'candle light', 'candlelight', 'wax candle flame'],
    zh: ['蜡烛', '烛火', '烛光', '蜡烛火焰'],
  },
  events: ['fire.burn'],
  kind: 'flame',
  objects: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.95,
  extentMax: 3.45,
  center: [0, 0.85],
  elemental: true,
  params: {
    size: { default: 1, min: 0.55, max: 1.5, about: 'Overall scale of the candle flame, halo and drifting motes.' },
    height: { default: 1, min: 0.72, max: 1.42, about: 'How tall the delicate teardrop flame stretches.' },
    breath: { default: 1, min: 0.15, max: 1.8, about: 'How gently the candle flame breathes and sways.' },
    draft: { default: 0.08, min: -0.75, max: 0.75, about: 'Gentle draught bending the teardrop flame and smoke wisp sideways.' },
    halo: { default: 1, min: 0.35, max: 1.65, about: 'Warmth and reach of the ambient candlelight halo and ground pool.' },
    smoke: { default: 0.65, min: 0, max: 1.8, about: 'Delicate smoke wisp curling from the tip; 0 leaves a clean smokeless flame.' },
    motes: { default: 12, min: 0, max: 22, about: 'Tiny warm dust motes drifting up in the candlelight per second; 0 for none.' },
  },
  variants: {
    birthday: {
      about: 'A bright, lively golden birthday candle flame burning cleanly with zero smoke and festive motes.',
      colors: ['#ff9e1a', '#e03c00', '#fff078'],
      params: { size: 0.86, height: 0.96, breath: 0.55, halo: 1.25, smoke: 0, motes: 16 },
      volume: 0.6,
    },
    drafty: {
      about: 'A restless candle flame leaning hard in a breeze with lively sway and curling smoke.',
      params: { draft: 0.72, breath: 1.75, height: 1.18, smoke: 1.55, halo: 0.8 },
    },
    ritual: {
      about: 'A tall, solemn crimson-gold taper flame with a deep broad halo and steady breath.',
      colors: ['#ff5430', '#9e1424', '#ffd073'],
      params: { size: 1.32, height: 1.4, breath: 0.3, halo: 1.55, smoke: 0.9, motes: 14 },
    },
    ghostLight: {
      about: 'An eerie pale cyan spirit candle burning without smoke amid drifting luminous motes.',
      colors: ['#5ee8ff', '#2758d9', '#d6fff7'],
      params: { size: 1.06, height: 1.24, breath: 1.2, halo: 1.45, smoke: 0, motes: 18 },
    },
  },
  build(fx) {
    makeCandle(fx, false);
  },
  reduced(fx) {
    makeCandle(fx, true);
  },
});
