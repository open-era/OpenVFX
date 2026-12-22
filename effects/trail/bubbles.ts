import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';

type Params = 'rate' | 'minSize' | 'maxSize' | 'rise' | 'wobble' | 'spread' | 'wake' | 'travel';

/** Two seconds: 30 drawings in 15 fps toon and 24 in 12 fps pixel, so stepped themes loop cleanly. */
const PERIOD = 2;
/** Seconds the trail takes to clear after stop(): every rising bubble pops or shrinks away before this ends. */
const RELEASE = 0.55;

/**
 * Built-in swimming path for standalone previews, periodic over PERIOD with y >= 0 everywhere so a game's
 * floor under the origin is never crossed. Games that move the effect themselves set travel to 0.
 */
function swimPath(age: number, travel: number, calm: boolean): readonly [number, number] {
  if (travel <= 0) return [0, 0];
  const amp = calm ? travel * 0.45 : travel;
  const theta = (TAU * age) / PERIOD;
  const x = -amp * Math.cos(theta);
  // Gentle vertical undulation strictly above y = 0.
  const y = amp * 0.15 * (1 - Math.sin(theta));
  return [x, y];
}

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const rate = fx.p.rate;
  const minSize = fx.p.minSize;
  const maxSize = Math.max(minSize + 0.05, fx.p.maxSize);
  const midSize = minSize + (maxSize - minSize) * 0.45;
  const rise = fx.p.rise;
  const wobble = calm ? fx.p.wobble * 0.25 : fx.p.wobble;
  const spread = fx.p.spread;
  const wake = fx.p.wake;
  const travel = fx.p.travel;
  const k = fx.intensity;

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  // Flat outlined styles (such as toon) outline both sides of a hollow ring; giving medium bubbles a filled disc
  // and keeping large rings bold preserves vivid colour fill alongside crisp comic outlines.
  const outlinedFlat = flat && fx.look.outline > 0;

  // Depth of the turbulent release plume in effect units. Bubbles are born in a ball of water around the release
  // point (flight.from3d) and fan farther through depth as they rise, so the trail fills a volume behind the mover.
  const depth = 1.5 * spread * (calm ? 0.78 : 1);
  const fan = (scale: number, sway = 0): ((p: Readonly<Particle>) => number) =>
    (p) => (p.r[1] - 0.5) * depth * scale * (0.42 + 0.58 * p.u) +
      sway * wobble * Math.sin(p.age * 1.9 + p.r[0] * TAU) * p.u;

  // Move along a smooth underwater figure when played standalone so previews show a trailing wake.
  if (travel > 0) {
    fx.motion((age) => swimPath(age, travel, calm));
  }

  // Flat themes have no see-through paint: keep alpha at 1 and glow at 0 so bubbles pop cleanly by size with no dither.
  const bubbleGlow = flat ? 0 : 0.88;
  const fizzGlow = flat ? 0 : 0.9;
  const popGlow = flat ? 0 : 0.95;
  const popSize = keys([0, 0.3], [0.1, 1], [0.76, 1.05], [0.88, 1.22], [1, 0]);
  const fizzSize = keys([0, 0.35], [0.14, 1], [0.74, 0.88], [1, 0]);
  const spiralSize = keys([0, 0.38], [0.14, 1], [0.8, 0.92], [1, 0]);
  const burstSize = keys([0, 0.3], [0.22, 1.18], [0.68, 0.75], [1, 0]);
  const shrinkClose = { size: keys([0, 1], [0.42, 0]) };

  // Live speed multiplier from the game (handle.set('speed', n)), defaulting to 1.
  const scaleLive = (p: { size: number }): void => {
    const flow = Math.max(0.25, Math.min(2.5, fx.input('speed', 1)));
    if (flow !== 1) p.size *= 0.65 + 0.35 * flow;
  };

  // ---- 1. Hydrodynamic slipstream ribbon trailing the moving body
  if (wake > 0) {
    fx.trail({
      name: 'wake',
      length: calm ? 0.35 : 0.48,
      // Gentle surging width ripple over u so the slipstream breathes with swimming kicks and responds to part speed.
      width: (u) => (0.16 + 0.08 * maxSize) * wake * (0.82 + 0.28 * Math.sin(u * TAU * 2)),
      color: ['secondary', 'secondary', 'primary'],
      alpha: flat ? 1 : 0.56,
      glow: flat ? 0 : 0.72,
      segments: 22,
      close: { size: keys([0, 1], [0.36, 0]), alpha: keys([0, 1], [0.36, 1], [0.44, 0]) },
    });
  }

  // ---- 2. Aerated foam / micro-bubble body (themed 'mote' marks) filling the wake core in secondary
  fx.sprites({
    name: 'foam',
    sprite: 'mote',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.14 * spread }, flowZ: 0.1 },
    depthOffset: fan(0.85, 0.07),
    rate: rate * 0.58 * k,
    life: [0.55, 1],
    from: { shape: 'disc', r: 0.14 * spread },
    dir: Math.PI,
    spread: 1.8,
    speed: [0.2, 0.65],
    gravity: -2.1 * rise,
    drag: 1.75,
    size: [minSize * 0.92, midSize * 0.98],
    sizeOver: fizzSize,
    alpha: flat ? 1 : 0.78,
    alphaOver: flat ? 1 : fade(0.06, 0.28),
    wobble: { amp: 0.11 * wobble, freq: 2.8 },
    color: 'secondary',
    glow: fizzGlow,
    each: scaleLive,
    close: shrinkClose,
  });

  // ---- 3. Hero rising bubbles: larger ones have stronger upward buoyancy and race ahead of smaller ones
  // In outlined flat styles (e.g. toon), a hollow ring mark is narrower than its double-sided ink outline and turns
  // almost solid ink, so outlined flat styles use filled comic-outlined discs while soft and pixel styles use hollow rings.
  fx.sprites({
    name: 'bubbles',
    sprite: outlinedFlat ? 'disc' : 'ring',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.14 * spread }, flowZ: 0.12 },
    depthOffset: fan(1, 0.06),
    rate: rate * 0.44 * k,
    life: [0.7, 1],
    from: { shape: 'disc', r: 0.14 * spread },
    dir: Math.PI,
    spread: 1.5,
    speed: [0.25, 0.85],
    gravity: -4.6 * rise,
    drag: 1.6,
    size: [midSize * 1.05, maxSize * 1.1],
    sizeOver: popSize,
    alphaOver: flat ? 1 : fade(0.05, 0.16),
    wobble: { amp: 0.16 * wobble, freq: 2.2 },
    color: ['primary', 'primary', 'core'],
    glow: bubbleGlow,
    each: scaleLive,
    close: shrinkClose,
  });
  fx.sprites({
    name: 'bubbles',
    sprite: outlinedFlat ? 'disc' : 'ring',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.16 * spread }, flowZ: 0.1 },
    depthOffset: fan(0.9, 0.05),
    rate: rate * 0.44 * k,
    life: [0.65, 1],
    from: { shape: 'disc', r: 0.16 * spread },
    dir: Math.PI,
    spread: 1.9,
    speed: [0.2, 0.7],
    gravity: -2.7 * rise,
    drag: 1.7,
    size: [minSize * 1.18, midSize * 1.15],
    sizeOver: popSize,
    alphaOver: flat ? 1 : fade(0.06, 0.2),
    wobble: { amp: 0.13 * wobble, freq: 2.6 },
    color: 'secondary',
    glow: bubbleGlow,
    each: scaleLive,
    close: shrinkClose,
  });

  // ---- 4. Tiny spiralling vortex bubbles (vivid accent colour so 3-colour palettes shine clearly)
  fx.sprites({
    name: 'spirals',
    sprite: outlinedFlat ? 'disc' : 'ring',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.12 * spread }, flowZ: 0.22 },
    depthOffset: fan(0.95, 0.16),
    rate: rate * 0.36 * k,
    life: [0.75, 1],
    from: { shape: 'ring', r: 0.12 * spread },
    dir: Math.PI * 0.5,
    spread: 2.4,
    speed: [0.35, 0.9],
    gravity: -1.65 * rise,
    drag: 1.5,
    size: [minSize * 0.95, Math.max(minSize * 1.35, midSize * 0.95)],
    sizeOver: spiralSize,
    alphaOver: flat ? 1 : fade(0.06, 0.22),
    wobble: { amp: (calm ? 0.12 : 0.26) * wobble, freq: calm ? 2.2 : 5.4 },
    color: 'accent',
    glow: fizzGlow,
    each: scaleLive,
    close: shrinkClose,
  });
  fx.sprites({
    name: 'spirals',
    sprite: 'mote',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.1 * spread }, flowZ: 0.2 },
    depthOffset: fan(0.85, 0.14),
    rate: rate * 0.28 * k,
    life: [0.7, 1],
    from: { shape: 'ring', r: 0.1 * spread },
    dir: Math.PI * 0.5,
    spread: 2.6,
    speed: [0.3, 0.85],
    gravity: -1.4 * rise,
    drag: 1.5,
    size: [minSize * 0.82, minSize * 1.2],
    sizeOver: spiralSize,
    alphaOver: flat ? 1 : fade(0.08, 0.24),
    wobble: { amp: (calm ? 0.1 : 0.28) * wobble, freq: calm ? 2.0 : 5.8 },
    color: 'accent',
    glow: fizzGlow,
    each: scaleLive,
    close: shrinkClose,
  });

  // ---- 5. Bubble-pop glints & burst sparks near the upper rising plume (themed 'flare' & 'spark')
  fx.sprites({
    name: 'pops',
    sprite: 'flare',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0.48 * rise, 0], r: 0.2 * spread }, flowZ: 0.08 },
    depthOffset: fan(0.9, 0.06),
    rate: rate * 0.34 * k,
    life: [0.32, 0.5],
    from: { shape: 'box', w: 0.45 * spread, h: 0.25 * spread, at: [0, 0.48 * rise] },
    dir: Math.PI * 0.5,
    spread: 1.8,
    speed: [0.25, 0.7],
    gravity: -1.75 * rise,
    drag: 2.4,
    size: [minSize * 1.05, midSize * 1.25],
    sizeOver: burstSize,
    spin: calm ? 0 : [-4, 4],
    alphaOver: flat ? 1 : fade(0.05, 0.32),
    color: ['accent', 'core'],
    glow: popGlow,
    close: shrinkClose,
  });
  fx.sprites({
    name: 'pops',
    sprite: 'spark',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0.56 * rise, 0], r: 0.17 * spread }, flowZ: 0.08 },
    depthOffset: fan(0.85, 0.05),
    rate: rate * 0.24 * k,
    life: [0.28, 0.5],
    from: { shape: 'box', w: 0.38 * spread, h: 0.22 * spread, at: [0, 0.56 * rise] },
    dir: Math.PI * 0.5,
    spread: 2.6,
    speed: [0.5, 1.3],
    gravity: -1.5 * rise,
    drag: 3.2,
    size: [minSize * 0.82, minSize * 1.15],
    aspect: [1.5, 2.5],
    sizeOver: burstSize,
    alphaOver: flat ? 1 : fade(0.05, 0.32),
    color: ['accent', 'primary'],
    glow: popGlow,
    close: shrinkClose,
  });

  // ---- Opening kick-off cluster (loop: false), visible immediately on frame 1
  fx.sprites({
    name: 'bubbles',
    loop: false,
    sprite: outlinedFlat ? 'disc' : 'ring',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.24 * spread }, flowZ: 0.12 },
    depthOffset: fan(0.95, 0.05),
    count: Math.round(9 * Math.sqrt(k)),
    emit: 0.01,
    life: [0.45, 0.75],
    from: { shape: 'disc', r: 0.24 * spread },
    dir: Math.PI * 0.5,
    spread: 2.4,
    speed: [0.45, 1.35],
    gravity: -3.8 * rise,
    drag: 2.0,
    size: [midSize * 0.95, maxSize * 1.05],
    sizeOver: keys([0, 0.75], [0.1, 1], [0.8, 1.15], [1, 0]),
    alphaOver: flat ? 1 : fade(0.02, 0.2),
    wobble: { amp: 0.14 * wobble, freq: 2.4 },
    color: ['primary', 'core'],
    glow: bubbleGlow,
  });
  fx.sprites({
    name: 'foam',
    loop: false,
    sprite: 'mote',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.2 * spread }, flowZ: 0.1 },
    depthOffset: fan(0.85, 0.04),
    count: Math.round(7 * Math.sqrt(k)),
    emit: 0.01,
    life: [0.35, 0.6],
    from: { shape: 'disc', r: 0.2 * spread },
    dir: Math.PI * 0.5,
    spread: 2.6,
    speed: [0.35, 1.0],
    gravity: -2.2 * rise,
    drag: 2.2,
    size: [minSize, midSize],
    sizeOver: keys([0, 0.75], [0.12, 1], [1, 0]),
    alphaOver: flat ? 1 : fade(0.02, 0.25),
    color: ['secondary', 'primary'],
    glow: fizzGlow,
  });

  // ---- Ending pop cluster when stopped (fans out as final bubbles drift up and pop inside RELEASE = 0.55 s)
  fx.sprites({
    name: 'bubbles',
    when: 'stop',
    sprite: outlinedFlat ? 'disc' : 'ring',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0.18, 0], r: 0.28 * spread }, flowZ: 0.08 },
    depthOffset: fan(0.9),
    count: Math.round(7 * Math.sqrt(k)),
    emit: 0.05,
    life: [0.18, 0.28],
    from: { shape: 'box', w: 0.7 * spread, h: 0.22 * spread, at: [0, 0.18] },
    dir: Math.PI * 0.5,
    spread: 1.4,
    speed: [0.45, 1.15],
    gravity: -3.4 * rise,
    drag: 2.0,
    size: [minSize * 1.15, maxSize * 0.95],
    sizeOver: keys([0, 0.55], [0.25, 1.15], [0.78, 0.95], [1, 0]),
    alphaOver: flat ? 1 : fade(0.04, 0.25),
    color: ['primary', 'secondary'],
    glow: bubbleGlow,
  });
  fx.sprites({
    name: 'pops',
    when: 'stop',
    sprite: 'flare',
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0.42 * rise, 0], r: 0.28 * spread }, flowZ: 0.08 },
    depthOffset: fan(0.85),
    at: 0.04,
    count: Math.round(6 * Math.sqrt(k)),
    emit: 0.06,
    life: [0.15, 0.22],
    from: { shape: 'box', w: 0.75 * spread, h: 0.3 * spread, at: [0, 0.42 * rise] },
    dir: Math.PI * 0.5,
    spread: 2.0,
    speed: [0.3, 0.95],
    gravity: -1.8 * rise,
    drag: 2.6,
    size: [minSize * 1.05, midSize * 1.15],
    sizeOver: keys([0, 0.35], [0.3, 1.18], [1, 0]),
    alphaOver: flat ? 1 : fade(0.05, 0.3),
    color: ['accent', 'core'],
    glow: popGlow,
  });

  // ---- Soft underwater caustic shimmer
  fx.light({
    name: 'light',
    color: 'primary',
    intensity: (u) => (soft ? 0.58 : 0.42) + 0.18 * Math.sin(u * TAU * 2),
    radius: 2.1 + 0.55 * spread,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- Underwater fizz, launch whoosh, and final pop
  fx.sound('whoosh', { volume: 0.35, pitch: 1.25 });
  fx.sound('rain', { loop: true, volume: 0.28, pitch: 1.45 });
  fx.sound('pop', { when: 'stop', volume: 0.55, pitch: 1.2 });
  if (!calm) {
    fx.feel({ shake: 0.025 });
  }
}

export default defineEffect({
  id: 'trail.bubbles',
  title: 'Bubble trail',
  category: 'trail',
  kind: 'bubbles',
  objects: [],
  use: 'Follow a diver, fish, submarine or torpedo underwater so mixed-size bubbles stream behind it, wobble, rise (the larger ones faster) and pop.',
  find: {
    en: ['bubble trail', 'underwater trail', 'diver bubbles', 'torpedo wake', 'fish bubbles', 'swimming bubbles', 'rising bubbles', 'aquatic trail'],
    zh: ['气泡拖尾', '水下气泡', '鱼雷尾流', '潜水气泡', '上浮气泡', '水底轨迹'],
  },
  events: [],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.03,
  extent: 1.85,
  center: [0, 0.68],
  extentMax: 3.1,
  elemental: true,
  params: {
    rate: { default: 34, min: 10, max: 65, about: 'Bubbles released per second behind the mover.' },
    minSize: { default: 0.085, min: 0.055, max: 0.15, about: 'Radius of the smallest bubbles in units.' },
    maxSize: { default: 0.26, min: 0.16, max: 0.38, about: 'Radius of the largest rising bubbles in units; larger bubbles rise faster than smaller ones.' },
    rise: { default: 1, min: 0.4, max: 2, about: 'Buoyancy multiplier controlling how quickly bubbles rise toward the surface.' },
    wobble: { default: 1, min: 0.2, max: 2.2, about: 'Side-to-side sway and corkscrew spiral amplitude as bubbles rise.' },
    spread: { default: 1, min: 0.3, max: 2.2, about: 'Width of the turbulent release zone behind the mover, as a multiplier.' },
    wake: { default: 1, min: 0, max: 2.2, about: 'Width of the shimmering water slipstream ribbon behind the mover; 0 for none.' },
    travel: { default: 1.15, min: 0, max: 1.9, about: 'Half-width of the built-in swimming path in units for standalone previews; 0 stays on the game\'s own position.' },
  },
  variants: {
    torpedo: {
      about: 'A fast, churning cavitation wake behind a torpedo, with dense bubbles and a broad bright slipstream.',
      colors: ['#63e6ff', '#1b7dff', '#e8ffff'],
      speed: 1.3,
      params: { rate: 60, wake: 2, spread: 0.55, rise: 1.5, minSize: 0.07, maxSize: 0.24 },
    },
    diver: {
      about: 'Calm scuba bubbles: larger wobbling rings rising cleanly with no slipstream ribbon.',
      speed: 0.85,
      params: { rate: 18, minSize: 0.11, maxSize: 0.34, wobble: 1.8, wake: 0, rise: 1.25 },
      parts: { wake: { off: true } },
    },
    fish: {
      about: 'A quick, playful trail of small darting bubbles left by a nimble fish.',
      speed: 1.25,
      volume: 0.6,
      params: { rate: 28, minSize: 0.075, maxSize: 0.19, spread: 0.65, wake: 0.9, rise: 0.85 },
    },
    toxic: {
      about: 'Acidic green and purple bubbles rising slowly through murky poison water.',
      colors: ['#8dff2e', '#6f28d9', '#e5ff70'],
      pitch: 0.78,
      params: { rate: 40, maxSize: 0.3, wobble: 1.7, rise: 0.75 },
    },
    lava: {
      about: 'Superheated magma vent bubbles surging upward in fiery orange, crimson and gold.',
      colors: ['#ff881a', '#c91c1c', '#ffe359'],
      pitch: 0.85,
      params: { rate: 48, rise: 1.8, maxSize: 0.28, wake: 1.5 },
    },
    buoyant: {
      about: 'A dense, fast-rising column of big airy bubbles that buoys a floating fish upward with no slipstream.',
      colors: ['#7feaff', '#2496ff', '#f2ffff'],
      speed: 1.1,
      params: { rate: 58, minSize: 0.1, maxSize: 0.34, rise: 2, wobble: 0.8, spread: 0.6, wake: 0, travel: 0.2 },
      parts: { wake: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
