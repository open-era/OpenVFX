import { clamp01, defineEffect, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Params = 'density' | 'area' | 'rise' | 'sway' | 'emberSize' | 'cinders' | 'flares' | 'flicker';

/** 3 s loop: a whole number of frames in toon (15 fps = 45) and pixel (12 fps = 36), so stepped themes never stutter. */
const PERIOD = 3;
/** Seconds after stop() while embers still in flight finish rising and burn out; no new embers start. */
const RELEASE = 1.5;
const UP = Math.PI / 2;
/** Air drag on lightweight embers so buoyant lift settles to a steady thermal climb rather than accelerating away. */
const DRAG = 2.4;

/**
 * Shared builder for normal and reduced-motion versions.
 * When `calm` is true, embers take twice as long to climb the same column with gentle drift instead of lively
 * zigzagging and rapid flicker, keeping the full silhouette and sound.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const area = fx.p.area;
  const density = fx.p.density;
  const span = area / 4;
  const rise = fx.p.rise * span;
  const sway = fx.p.sway * (calm ? 0.18 : 1);
  const scale = fx.p.emberSize;
  const flicker = fx.p.flicker * (calm ? 0.2 : 1);
  const k = fx.intensity * density * span;
  const soft = fx.look.edge > 0.2;
  // Soft themes blur small marks so their visible body shrinks; give them a fuller radius to match flat themes' weight.
  const softMote = 1 + 0.72 * fx.look.edge;
  const softCrisp = 1 + 0.35 * fx.look.edge;
  // Flat themes turn alpha dips into noisy dithered blocks; keep their twinkle mostly in size.
  const alphaTwinkle = 1 - fx.look.solid * 0.85;

  // Embers start along a low hot zone and climb through the full square, centred on the effect's origin.
  const spawnY = -1.78 * span;
  // Project a broad hot pocket to a low band in flat views. The 3D launch stays in
  // world axes as the camera turns; never put depth into the 2D mark buffer.
  const hearth = (y: number, width: number, height: number) => ({
    from: { shape: 'box' as const, w: width, h: height, at: [0, y] as const },
    flight: { from3d: { shape: 'sphere' as const, at: [0, y * 0.72, 0] as const, r: width * 0.46 } },
  });
  const fromLow = hearth(spawnY, area, 0.9 * span);
  const fromBand = hearth(spawnY + 0.3 * span, area * 0.94, 1.15 * span);

  // Reduced motion climbs over the full 3 s period at roughly half speed so it fills the same height calmly.
  const emberLife: readonly [number, number] = calm ? [1.9, PERIOD] : [1.0, PERIOD / 2];
  const pace = calm ? 0.52 : 1;

  // On stop, no new embers spawn; those already climbing shrink cleanly to 0 before the last stepped frame of release.
  const shrinkOut = { size: keys([0, 1], [0.38, 0.72], [0.78, 0]) };

  // Let the core apply the game's wind, lift and floor to the wandering path.
  const waver = (amount: number) => ({ amp: 0.42 * sway * amount, freq: calm ? 0.7 : 1.65 });
  const twinkle = (twinkleAmt: number) => (p: Particle): void => {
    if (twinkleAmt > 0 && flicker > 0) {
      const wave = 0.5 + 0.5 * Math.sin(p.age * (6 + p.r[3] * 8) + p.r[1] * TAU);
      p.size *= 1 + (wave - 0.5) * 0.34 * twinkleAmt * flicker;
      p.alpha *= clamp01(1 - (1 - wave) * 0.26 * twinkleAmt * flicker * alphaTwinkle);
    }
  };

  // ---- Soft base heat glow (soft-light themes only, so flat themes never get a grey patch or dithered band)
  if (soft) {
    const breathe = pulse(1);
    const baseA = fx.look.backdrop === 'light' ? 0.08 : 0.15;
    fx.shape(glow, {
      name: 'heatGlow',
      pos: [0, spawnY + 0.65 * span],
      size: [area * 0.6, 1.45 * span],
      color: 'secondary',
      color2: 'primary',
      glow: 0.85,
      alpha: (u) => baseA + 0.05 * breathe(u),
      p: { radius: 0.96, power: 2.4 },
      close: { alpha: keys([0, 1], [0.45, 0.3], [0.78, 0]) },
    });
  }

  // ---- Tumbling burnt cinders: glowing angular flakes drifting wider and cooling to dark as they climb
  const cinderRate = 11 * k * fx.p.cinders;
  if (cinderRate > 0) {
    fx.sprites({
      name: 'cinders',
      sprite: 'shard',
      rate: cinderRate,
      life: emberLife,
      ...fromBand,
      dir: UP,
      spread: 0.95 * Math.min(sway, 1),
      speed: [0.35 * rise * pace, 0.85 * rise * pace],
      gravity: -6.1 * rise * pace,
      drag: DRAG,
      size: [0.06 * scale * softCrisp, 0.1 * scale * softCrisp],
      aspect: [1.1, 1.5],
      rot: [0, TAU],
      spin: calm ? [-0.5, 0.5] : [-3.4, 3.4],
      sizeOver: keys([0, 0.25], [0.12, 1], [0.68, 0.88], [0.92, 0.45], [1, 0.12]),
      alpha: 0.92,
      alphaOver: fade(0.08, 0.26),
      color: ['core', 'primary', 'secondary', 'secondary', fx.recoloured('cinders') ? 'secondary' : 'dark'],
      glow: 0.6,
      wobble: waver(1.2), each: twinkle(0.5),
      close: shrinkOut,
    });
  }

  // ---- Main floating embers: luminous hot specks rising and zigzagging on the heat, cooling as they climb
  fx.sprites({
    name: 'embers',
    sprite: 'mote',
    rate: 26 * k,
    life: emberLife,
    ...fromLow,
    dir: UP,
    spread: 0.8 * Math.min(sway, 1),
    speed: [0.5 * rise * pace, 1.15 * rise * pace],
    gravity: -7.8 * rise * pace,
    drag: DRAG,
    size: [0.07 * scale * softMote, 0.128 * scale * softMote],
    sizeOver: keys([0, 0.22], [0.1, 1], [0.65, 0.9], [0.9, 0.46], [1, 0.12]),
    alpha: 1,
    alphaOver: fade(0.07, 0.24),
    color: ['core', 'primary', 'primary', 'secondary', fx.recoloured('embers') ? 'secondary' : 'dark'],
    glow: 1,
    wobble: waver(1.0), each: twinkle(1.0),
    close: shrinkOut,
  });

  // ---- Hot updraft sparks: finer elongated streaks darting and weaving rapidly through the rising heat
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    rate: 12 * k,
    life: calm ? [1.2, PERIOD / 2] : [0.75, PERIOD / 3],
    ...fromLow,
    dir: UP,
    spread: 0.65 * Math.min(sway, 1),
    speed: [0.85 * rise * pace, 1.55 * rise * pace],
    gravity: -11.8 * rise * pace,
    drag: DRAG,
    size: [0.048 * scale * softCrisp, 0.08 * scale * softCrisp],
    aspect: [2.0, 3.5],
    rot: 'velocity',
    sizeOver: keys([0, 0.25], [0.14, 1], [0.74, 0.82], [1, 0.12]),
    alpha: 0.96,
    alphaOver: fade(0.07, 0.28),
    color: ['core', 'core', 'primary', 'secondary'],
    glow: 1,
    wobble: waver(0.85), each: twinkle(0.8),
    close: shrinkOut,
  });

  // ---- Occasional flares: sparse rising embers that catch oxygen and flare into a bright hot star mid-climb
  const flareRate = 3.0 * k * fx.p.flares;
  if (flareRate > 0) {
    fx.sprites({
      name: 'flares',
      sprite: 'flare',
      rate: flareRate,
      life: [0.95, PERIOD / 2],
      ...fromBand,
      dir: UP,
      spread: 0.55 * Math.min(sway, 1),
      speed: [0.55 * rise * pace, 1.05 * rise * pace],
      gravity: -8.2 * rise * pace,
      drag: DRAG,
      size: [0.088 * scale * softCrisp, 0.132 * scale * softCrisp],
      rot: [0, TAU],
      spin: calm ? [-0.3, 0.3] : [-1.8, 1.8],
      sizeOver: keys([0, 0.12], [0.2, 0.38], [0.84, 0.32], [1, 0.08]),
      alpha: 1,
      alphaOver: fade(0.07, 0.24),
      color: ['primary', 'core', 'core', 'primary', 'secondary'],
      glow: 1,
      wobble: waver(0.9),
      each(p) {
        // Brief mid-climb oxygen flare: sharp bright swell lasting ~0.3 s so it reads clearly even at 12 fps.
        const peak = 0.34 + p.r[2] * 0.32;
        const dist = (p.u - peak) / 0.13;
        const burst = Math.exp(-dist * dist);
        p.size *= 1 + (calm ? 1.25 : 2.35) * burst;
        p.glow = clamp01(p.glow + 0.4 * burst);
      },
      close: shrinkOut,
    });
  }

  // ---- Warm flickering light for hosts with lighting
  fx.light({
    name: 'light',
    pos: [0, -0.35 * span],
    color: 'primary',
    intensity: (u) => (0.68 + 0.16 * Math.sin(u * TAU) + 0.08 * Math.cos(u * TAU * 3)) * Math.min(1.5, 0.65 + 0.35 * density),
    radius: Math.max(3, area * 1.15),
    close: { alpha: keys([0, 1], [0.5, 0.28], [0.78, 0]) },
  });

  // Gentle fire-crackle hiss pitched lower for glowing embers; loops cleanly and stops on stop().
  fx.sound('rain', { loop: true, pitch: 0.65, volume: Math.min(0.7, 0.22 + 0.22 * density) });
}

export default defineEffect({
  id: 'ambient.embers',
  title: 'Floating embers',
  category: 'ambient',
  use: 'Glowing embers drifting upward through the air near a fire, across a burning city or in an infernal place: place it over the hot area and stop it when the fire dies down.',
  find: {
    en: ['embers', 'floating embers', 'fire sparks', 'rising embers', 'burning air', 'cinders', 'campfire sparks', 'infernal', 'volcano ash'],
    zh: ['余烬', '飘散火星', '火星', '上升余烬', '火焰火星', '灰烬火星', '熔岩余烬'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 3.2,
  // The fastest updraft can carry the top of the widened band well past half the field.
  extentMax: 19,
  elemental: true,
  params: {
    density: { default: 1, min: 0.25, max: 2.5, about: 'How thickly embers fill the air: 0.25 is a few stray specks, 1 a steady drift, 2.5 a dense swarm.' },
    area: { default: 4, min: 1.5, max: 9, about: 'Width and depth in units. The launch band and climbing height scale with the field; ember size stays independent.' },
    rise: { default: 1, min: 0.45, max: 1.8, about: 'How briskly and how high the embers climb on the rising heat.' },
    sway: { default: 1, min: 0, max: 2.5, about: 'How strongly embers waver and zigzag side to side on the heat; 0 rises straight up.' },
    emberSize: { default: 1, min: 0.5, max: 2, about: 'Size of the glowing embers, sparks, cinders and flares.' },
    cinders: { default: 1, min: 0, max: 2.5, about: 'How many tumbling burnt cinder flakes rise and cool alongside the hot specks; 0 leaves none.' },
    flares: { default: 1, min: 0, max: 3, about: 'How often a rising ember catches air and flares brightly mid-climb; 0 removes flares.' },
    flicker: { default: 1, min: 0, max: 2, about: 'How lively the embers pulse and twinkle as they rise; 0 holds a steady glow.' },
  },
  variants: {
    inferno: {
      about: 'A fierce infernal updraft: dense, fast-climbing crimson and gold embers with frequent bright flares.',
      colors: ['#ff6b1a', '#a81200', '#ffe052', '#fff7d6'],
      glow: 1.35,
      params: { density: 2.1, rise: 1.55, sway: 1.4, flares: 2.4, cinders: 1.6 },
    },
    campfire: {
      about: 'A quiet campfire column: a narrow, gentle stream of warm amber sparks drifting up lazily.',
      colors: ['#ff9d2e', '#b8320a', '#ffd966'],
      params: { area: 2.15, density: 1.05, rise: 0.75, sway: 0.7, emberSize: 1.42, flares: 0.7, cinders: 0.6 },
    },
    soulfire: {
      about: 'Ghostly turquoise wisps and sparks meandering slowly upward with no burnt cinders.',
      colors: ['#28f0c8', '#0d6e7a', '#a6ffea'],
      glow: 1.3,
      params: { rise: 0.65, sway: 1.8, emberSize: 1.2, flares: 1.5, cinders: 0 },
      parts: { cinders: { off: true } },
    },
    ashStorm: {
      about: 'A burning city gale: a wide cloud of tumbling cinders and glowing embers swept sideways by wind.',
      colors: ['#ff5a1f', '#6e1c14', '#ffb84d'],
      wind: 2.6,
      params: { area: 7.5, density: 1.8, rise: 1.1, cinders: 2.2, flares: 1.2 },
    },
    forge: {
      about: 'Hot forge sparks: a tight, brisk shower of golden-white streaks and bright flares with no base haze.',
      colors: ['#ffbe33', '#cc4400', '#fff099'],
      particleSize: 1.15,
      params: { area: 2.2, density: 1.3, rise: 1.65, sway: 0.4, flares: 2.6, cinders: 0.4 },
      parts: { heatGlow: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
