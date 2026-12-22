import { TAU, defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Params =
  | 'potScale'
  | 'trickleWidth'
  | 'trickleSway'
  | 'fillLevel'
  | 'ripples'
  | 'dripRate'
  | 'bubbleRate'
  | 'steamRate'
  | 'nozzleHeat';

const PERIOD = 2;
const RELEASE = 0.56;
const ATTACK = 0.28;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

// Solid pot turned around the up axis: flared rim around a flat mouth that the glue pool sits in.
const POT_PROFILE: readonly Vec2[] = [
  [0, 0], [0.28, 0], [0.40, 0.06], [0.54, 0.24], [0.61, 0.48],
  [0.60, 0.70], [0.63, 0.78], [0.69, 0.80], [0.58, 0.86],
];
// Flat ear handle cut from a simple outline, attached to the pot's right flank.
const HANDLE_OUTLINE: readonly Vec2[] = [
  [0.00, -0.13], [0.14, -0.15], [0.26, -0.08], [0.30, 0.04], [0.24, 0.15], [0.10, 0.19],
  [0.00, 0.15], [0.06, 0.09], [0.15, 0.08], [0.20, 0.02], [0.17, -0.05], [0.05, -0.06],
];
// Bench dispenser stand cut from an L-shaped outline: a post on the floor with an arm reaching over the pot.
const ARM_OUTLINE: readonly Vec2[] = [
  [-0.80, 0.00], [-0.68, 0.00], [-0.68, 1.60], [0.40, 1.60], [0.40, 1.72], [-0.80, 1.72],
];
// Heated dispensing nozzle hanging from the arm end, narrow tip at the bottom.
const NOZZLE_PROFILE: readonly Vec2[] = [
  [0.05, 0.0], [0.075, 0.08], [0.11, 0.15], [0.15, 0.17], [0.15, 0.30], [0.10, 0.34],
];

function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.potScale;
  const W = fx.p.trickleWidth * S;
  const swayAmt = fx.p.trickleSway;
  const fill = fx.p.fillLevel;
  const rip = fx.p.ripples;
  const dripRate = fx.p.dripRate * fx.intensity;
  const bubbleRate = fx.p.bubbleRate * fx.intensity;
  const steamRate = fx.p.steamRate * fx.intensity;
  const heat = fx.p.nozzleHeat;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.range(0, TAU);
  const fracPhase = fx.rand.next();
  const spillX = (-0.72 + fx.rand.range(-0.06, 0.06)) * S;
  const spillY = (0.20 + fx.rand.range(-0.08, 0.08)) * S;
  const spillR = fx.rand.range(0.9, 1.15);

  // Standing geometry in effect units: pot on the floor, trickle landing in its mouth, nozzle above.
  const tipX = 0.22 * S;
  const tipY = 1.30 * S;
  const poolTop = 0.86 * S;
  const poolY = poolTop + 0.012 * S;
  const hitX = 0.16 * S;
  const poolRvis = (0.24 + 0.33 * fill) * S;
  const poolSize = poolRvis / 0.82;

  const closeBase = keys([0, 1], [0.1, 1.03], [0.82, 0]);
  const closeStand = (e: number): number => {
    const v = closeBase(e);
    return flat && v < 0.22 ? 0 : v;
  };
  const closeShrink = keys([0, 1], [0.42, 0]);

  // ---- 1. Ground contact marks: a warm pool of light under the pot and a small glue spill at its foot
  fx.shape(glow, {
    name: 'contact', space: 'ground', pos: [0, 0],
    size: [0.95 * S, 0.55 * S],
    color: 'accent', color2: 'core', glow: 0.85, alpha: 0.34,
    p: { radius: 1, power: 1.9 },
    close: { size: closeStand },
  });
  fx.shape(disc, {
    name: 'contact', space: 'ground', pos: [spillX, spillY],
    size: [0.22 * S * spillR, 0.145 * S * spillR],
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.24 : 0, alpha: 1,
    p: { radius: 0.82, hole: -0.1, bloom: 0.35 },
    close: { size: closeStand },
  });

  // ---- 2. The pot: turned solid vessel with a flat ear handle
  fx.mesh({
    name: 'pot', geometry: { kind: 'lathe', profile: POT_PROFILE, segments: 18 }, size: S,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.45, emissive: 0.06, fallback: 'none',
    close: { size: closeStand },
  });
  fx.mesh({
    name: 'pot', geometry: { kind: 'extrude', outline: HANDLE_OUTLINE, depth: 0.09, bevel: 0.015 },
    size: S, pos: [0.57 * S, 0, 0.42 * S],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.45, emissive: 0.06, fallback: 'none',
    close: { size: closeStand },
  });

  // ---- 3. The bench dispenser: L-shaped stand and heated nozzle hanging over the pot mouth
  fx.mesh({
    name: 'spout', geometry: { kind: 'extrude', outline: ARM_OUTLINE, depth: 0.11, bevel: 0.02 },
    size: S, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.35, emissive: 0.05, fallback: 'none',
    close: { size: closeStand },
  });
  fx.mesh({
    name: 'spout', geometry: { kind: 'lathe', profile: NOZZLE_PROFILE, segments: 14 },
    size: S, pos: [tipX, 0, tipY],
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.7, emissive: 0.22, fallback: 'none',
    close: { size: closeStand },
  });

  // ---- 4. Glue pool sitting in the pot mouth, with rings spreading from the landing point
  fx.shape(disc, {
    name: 'pool', space: 'ground', pos: [0, 0, poolY],
    size: poolSize,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.18 : 0,
    p: { radius: 0.82, hole: -0.1, bloom: 0.5 },
    close: { size: closeStand },
  });
  const ripScale = 0.6 + 0.4 * (rip / 1.8);
  const ripFrac = (u: number): number => ((u * 3 + fracPhase) % 1 + 1) % 1;
  fx.shape(ring, {
    name: 'pool', space: 'ground', pos: [hitX, 0, poolY + 0.004 * S],
    size: poolSize,
    color: 'accent', color2: 'primary', glow: soft ? 0.35 : 0,
    p: {
      radius: (u) => 0.14 + 0.48 * ripScale * ripFrac(u),
      width: (u) => 0.07 * (0.55 + 0.45 * rip / 1.8) * (1 - 0.78 * ripFrac(u)),
      bloom: 1,
    },
    close: { size: closeStand },
  });

  // ---- 5. The trickle: a viscous ribbon bending through space from the nozzle tip into the pool
  const sway = swayAmt * 0.105 * S * (calm ? 0.35 : 1);
  const streamPath = (s: number, u: number): [number, number, number] => {
    const env = Math.sin(Math.PI * s);
    const x = tipX + (hitX - tipX) * s + sway * env * Math.sin(TAU * u + s * 3.1 + phase);
    const y = tipY + (poolY - tipY) * s + sway * 0.22 * env * Math.cos(TAU * 2 * u + s * 2.3 + phase);
    const z = sway * 1.5 * env * Math.cos(TAU * u + s * 2.6 + phase);
    return [x, y, z];
  };
  fx.ribbon({
    name: 'trickle', segments: 18,
    width: (u) => W * (0.86 + 0.14 * Math.sin(TAU * 2 * u + phase)),
    taper: (s) => 0.72 + 0.42 * s,
    path: streamPath,
    color: ['core', 'primary', 'accent'], glow: soft ? 0.45 : 0,
    close: { size: keys([0, 1], [0.5, 0]), alpha: keys([0, 1], [0.5, 0]) },
  });

  // Glue beads sliding down the trickle under real gravity, fanning out in depth
  if (dripRate > 0) {
    fx.sprites({
      name: 'trickle', sprite: 'mote', rate: dripRate,
      life: [0.3, 0.4],
      from: { shape: 'box', w: W * 0.5, h: 0.03 * S, at: [tipX, tipY + 0.01 * S] },
      flight: { from3d: { shape: 'sphere', at: [tipX, tipY, 0], r: 0.018 * S }, dragZ: 0.12, flowZ: 0.02 },
      dir: DOWN, spread: 0.08,
      speed: [0.02 * S, 0.12 * S],
      gravity: 4.9 * S, drag: 0.12,
      size: [0.036 * S, 0.056 * S], aspect: [1.5, 2.2], rot: 'velocity',
      sizeOver: keys([0, 0.12], [0.35, 1], [0.86, 1], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.82 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.09 * S,
      close: { size: closeShrink },
    });
  }

  // Small glossy splashes kicked up where the stream meets the surface
  const splashRate = Math.max(2, 2.5 + 0.55 * fx.p.dripRate) * fx.intensity;
  fx.sprites({
    name: 'trickle', sprite: 'mote', rate: splashRate,
    life: [0.2, 0.4],
    from: { shape: 'disc', r: 0.045 * S, at: [hitX, poolY + 0.01 * S] },
    flight: { from3d: { shape: 'sphere', at: [hitX, poolY + 0.01 * S, 0], r: 0.04 * S }, dragZ: 1.4 },
    dir: UP, spread: 1.35,
    speed: [0.32 * S, 0.78 * S],
    gravity: 5.6 * S, drag: 1.4,
    size: [0.022 * S, 0.038 * S], aspect: [1.2, 1.9], rot: 'velocity',
    sizeOver: keys([0, 0.2], [0.28, 1], [0.75, 0.75], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.78 : 0,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.16 * S,
    close: { size: closeShrink },
  });

  // ---- 6. Bubbles lifting and popping across the glue pool
  if (bubbleRate > 0) {
    fx.sprites({
      name: 'bubbles', sprite: 'mote',
      rate: bubbleRate * (calm ? 0.55 : 1),
      life: [0.3, 0.5],
      from: { shape: 'disc', r: poolRvis * 0.72, at: [0, poolY + 0.01 * S] },
      flight: { from3d: { shape: 'sphere', at: [0, poolY, 0], r: poolRvis * 0.72 }, dragZ: 0.6, flowZ: 0.03 },
      dir: UP, spread: 0.35,
      speed: [0.08 * S, 0.22 * S],
      gravity: -1.1 * S, drag: 0.7,
      size: [0.026 * S, 0.05 * S],
      sizeOver: keys([0, 0.3], [0.35, 1], [0.8, 1], [1, 0]),
      wobble: calm ? undefined : { amp: 0.03 * S, freq: 2.2 },
      color: ['core', 'primary', 'secondary'], glow: soft ? 0.85 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.08 * S,
      close: { size: closeShrink },
    });
  }

  // ---- 7. Hot vapour puffs rising and cooling off the glue surface
  if (steamRate > 0) {
    fx.sprites({
      name: 'steam', sprite: 'puff',
      rate: steamRate * (calm ? 0.55 : 1),
      life: [0.5, 1],
      from: { shape: 'box', w: poolRvis * 1.05, h: 0.06 * S, at: [0, poolY + 0.05 * S] },
      flight: { from3d: { shape: 'sphere', at: [0, poolY + 0.04 * S, 0], r: poolRvis * 0.8 }, dragZ: 0.6, flowZ: 0.04 },
      dir: UP, spread: 0.4,
      speed: [0.22 * S, 0.5 * S],
      gravity: -1.5 * S, drag: 0.7,
      size: [0.095 * S, 0.155 * S],
      sizeOver: keys([0, 0.22], [0.3, 0.78], [0.75, 1.08], [1, 0]),
      alpha: flat ? 0.78 : 0.32,
      alphaOver: pix ? undefined : fade(0.16, 0.42),
      wobble: calm ? undefined : { amp: 0.06 * S, freq: 1.3 },
      color: ['core', 'accent', 'secondary'], glow: soft ? 0.42 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.34 * S,
      close: { size: closeShrink },
    });
  }

  // ---- 8. Heated nozzle halo and light
  const heatSize = 0.6 + 0.45 * heat;
  fx.shape(glow, {
    name: 'heat', pos: [tipX, 1.50 * S, 0],
    size: [0.14 * S * heatSize, 0.11 * S * heatSize],
    color: 'accent', color2: 'core', glow: 0.7,
    alpha: flat ? 0.06 : 0.05 + 0.04 * heat,
    p: { radius: 1, power: 2 },
    close: { size: closeStand },
  });
  fx.light({
    name: 'heat', pos: [tipX, 1.42 * S],
    color: 'accent',
    intensity: (u) => (0.28 + 0.22 * heat) * (calm ? 1 : 0.92 + 0.1 * Math.sin(TAU * u + phase)),
    radius: (0.9 + 0.35 * heat) * S,
    close: { alpha: keys([0, 1], [0.46, 0]) },
  });

  fx.sound('hiss', { loop: true, volume: 0.26, pitch: 0.82 });
  fx.sound('bubble', { at: 0.3, loop: true, volume: 0.14, pitch: 0.95 });
  fx.sound('drip', { when: 'stop', volume: 0.32, pitch: 0.9 });
}

export default defineEffect({
  id: 'liquid.hot-glue-trickle-pot',
  title: 'Hot glue trickling into a pot',
  category: 'liquid',
  kind: 'liquid',
  objects: ['pot', 'spout'],
  use: 'Play over a workbench where a heated bench dispenser trickles molten glue into an open pot while the pool ripples, bubbles and steams.',
  find: {
    en: ['hot glue trickles into pot', 'hot glue dripping into pot', 'glue dispenser pouring into pot', 'molten glue stream into cauldron', 'workshop glue pot filling', 'hot melt glue drip pot'],
    zh: ['热熔胶滴入锅中', '热熔胶流入胶锅', '滴胶入锅', '热熔胶注入锅', '熬胶锅滴胶', '热熔胶涓流入锅'],
  },
  events: ['fire.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.6,
  extentMax: 2.15,
  center: [0, 1.0],
  elemental: true,
  params: {
    potScale: { default: 1, min: 0.72, max: 1.35, about: 'Overall scale of the glue pot, dispenser stand and falling trickle.' },
    trickleWidth: { default: 0.11, min: 0.06, max: 0.17, about: 'Width of the molten glue stream falling from the nozzle.' },
    trickleSway: { default: 0.7, min: 0, max: 1.2, about: 'Sideways sway and depth curl of the falling stream; 0 for a straight drop.' },
    fillLevel: { default: 0.78, min: 0.3, max: 1, about: 'How full and wide the molten glue pool sits inside the pot mouth.' },
    ripples: { default: 1, min: 0.3, max: 1.8, about: 'Size and reach of the rings spreading across the pool where the trickle lands.' },
    dripRate: { default: 8, min: 0, max: 16, about: 'Glue beads sliding down the trickle per second; 0 for none.' },
    bubbleRate: { default: 5, min: 0, max: 12, about: 'Bubbles rising and popping on the glue pool per second; 0 for none.' },
    steamRate: { default: 6, min: 0, max: 14, about: 'Hot vapour puffs rising off the glue pool per second; 0 for none.' },
    nozzleHeat: { default: 0.85, min: 0.2, max: 1.4, about: 'Warmth of the heated nozzle: glow size, light strength and heat halo.' },
  },
  variants: {
    amberResin: {
      about: 'A thick amber resin pour with a broad slow stream, fuller pot and stronger ripples.',
      colors: ['#e89a24', '#6b3410', '#ffd66b', '#fff3d0'],
      params: { trickleWidth: 0.12, trickleSway: 0.3, fillLevel: 0.95, ripples: 1.45, dripRate: 9 },
      speed: 0.85,
    },
    milkCraft: {
      about: 'Milky white craft glue trickling gently into the pot with cool, quiet steam.',
      colors: ['#f2eee2', '#8fa3b5', '#d7e8f4', '#ffffff'],
      params: { trickleWidth: 0.105, fillLevel: 0.7, bubbleRate: 8, steamRate: 9, nozzleHeat: 0.45 },
      volume: 0.75,
    },
    fastFill: {
      about: 'A quick, heavy fill with a wide stream, dense falling beads and lively bubbles.',
      params: { trickleWidth: 0.13, trickleSway: 0.75, dripRate: 15, bubbleRate: 11, steamRate: 10, ripples: 1.5, fillLevel: 0.9 },
      speed: 1.35,
    },
    slowWorkshop: {
      about: 'A sluggish workshop trickle in a low, half-full pot with slow bubbles and light steam.',
      params: { potScale: 1.12, trickleWidth: 0.065, trickleSway: 0.25, fillLevel: 0.38, ripples: 0.5, dripRate: 3, bubbleRate: 2, steamRate: 3 },
      speed: 0.72,
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
});
