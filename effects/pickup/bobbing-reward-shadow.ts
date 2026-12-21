import { bump, clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { pulseShadow, rewardCrystal } from '../../shapes/bobbing-reward-shadow.ts';

type Params =
  | 'gemSize'
  | 'hover'
  | 'bob'
  | 'cycles'
  | 'shadowSize'
  | 'shadowPulse'
  | 'softness'
  | 'ringWidth'
  | 'sparkles'
  | 'glints'
  | 'escape';

/** Two seconds: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so the stepped themes loop cleanly. */
const PERIOD = 2;
/** Seconds the collection take-off takes after stop(); every part is gone before this ends. */
const RELEASE = 0.5;
const UP = Math.PI / 2;
/** Ground ring quad half-size as a multiple of shadowSize, leaving room for its glow and pulse. */
const RING_ROOM = 2;

function make(fx: Fx<Params>, calm: boolean): void {
  const { gemSize, hover, bob, cycles, shadowSize, shadowPulse, softness, ringWidth, sparkles, glints, escape } = fx.p as Record<Params, number>;
  const k = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.14 : 1;
  const turns = calm ? 1 : Math.max(1, Math.round(cycles));
  const phase = fx.rand.range(0, TAU);
  const tiltBase = fx.rand.range(-0.07, 0.07);

  // Vertical bob and the shadow that answers it: the shadow swells and darkens as the crystal dips, shrinks and
  // lightens as it rises, so the pulse always reads the crystal's height.
  const wave = (u: number): number => motion * Math.sin(phase + TAU * turns * u);
  const height = (u: number): number => hover + bob * wave(u);
  const near = (u: number): number => 0.5 - 0.5 * wave(u);
  const shadowScale = (u: number): number => 1 - 0.4 * shadowPulse * wave(u);
  const shadowDense = (u: number): number => 0.5 - 0.5 * shadowPulse * wave(u);
  const rock = (u: number): number => tiltBase + 0.075 * motion * Math.cos(phase + TAU * turns * u);
  const gleam = (u: number): number => -0.12 + 0.46 * motion * Math.cos(phase + TAU * turns * u + 0.4);
  const ringR = (u: number): number => (1.06 - 0.36 * shadowPulse * wave(u)) / RING_ROOM;
  const ringW = (u: number): number => ((0.105 + 0.035 * near(u)) * ringWidth) / RING_ROOM;

  // Closing curves: everything standing closes cleanly to zero well before the release ends, so flat styles leave
  // no ghost, hairline or pixel speck.
  const crystalClose = { size: keys([0, 0.26], [1, 0]) };
  const shadowClose = { size: keys([0, 0.62], [1, 0]) };
  const ringClose = { size: keys([0, 0.58], [1, 0]) };
  const moteClose = { size: keys([0, 0.62], [0.32, 0]) };

  // ---- 1. Pulsing ground shadow (`shadow`) and its ground halo and ring, all in ground space so it lies flat
  const depth = fx.recoloured('shadow', true);
  const ringColor: Role = depth ? 'primary' : 'accent';
  if (soft) {
    // Soft pool of ground light around the shadow, breathing with its pulse; the dark shadow sits on top of it.
    fx.shape(glow, {
      name: 'shadow',
      space: 'ground',
      pos: [0, 0],
      size: [(u) => shadowSize * shadowScale(u) * 1.45, (u) => shadowSize * shadowScale(u) * 1.45 * 0.62],
      color: 'secondary',
      color2: 'primary',
      glow: 0.85,
      alpha: (u) => clamp01(0.24 + 0.28 * shadowPulse * (0.5 - wave(u))),
      p: { radius: 0.96, power: 1.9 },
      close: shadowClose,
    });
  }
  fx.shape(pulseShadow, {
    name: 'shadow',
    space: 'ground',
    pos: [0, 0],
    size: [(u) => shadowSize * shadowScale(u), (u) => shadowSize * shadowScale(u) * 0.62],
    color: 'primary',
    color2: 'secondary',
    glow: 0,
    p: { soft: softness, dense: (u) => shadowDense(u) },
    close: shadowClose,
  });
  if (soft) {
    fx.shape(ring, {
      name: 'shadow',
      space: 'ground',
      pos: [0, 0],
      size: [shadowSize * RING_ROOM, shadowSize * RING_ROOM * 0.62],
      color: ringColor,
      color2: 'primary',
      glow: 0.85,
      alpha: (u) => clamp01(0.55 + 0.35 * (0.5 - wave(u))),
      p: { radius: (u) => ringR(u), width: (u) => ringW(u), bloom: 0.9 },
      close: ringClose,
    });
  } else {
    // Flat styles: a crisp solid ring that pulses with the shadow and thins shut cleanly.
    fx.shape(solidRing, {
      name: 'shadow',
      space: 'ground',
      pos: [0, 0],
      size: [shadowSize * RING_ROOM, shadowSize * RING_ROOM * 0.62],
      color: ringColor,
      color2: 'primary',
      p: { radius: (u) => ringR(u), width: (u) => ringW(u) },
      close: ringClose,
    });
  }

  // ---- 2. Hovering faceted reward crystal (`pickup`), with its soft halo in soft styles
  if (soft) {
    fx.shape(glow, {
      name: 'pickup',
      pos: (u) => [0, height(u)],
      size: (u) => gemSize * (2.0 + 0.22 * shadowPulse * (2 * near(u) - 1)),
      color: 'secondary',
      color2: 'accent',
      glow: 0.85,
      alpha: (u) => clamp01(0.34 + 0.14 * shadowPulse * (2 * near(u) - 1)),
      p: { radius: 0.92, power: 1.8 },
      close: { size: keys([0, 0.55], [1, 0]) },
    });
  }
  fx.shape(rewardCrystal, {
    name: 'pickup',
    pos: (u) => [0, height(u)],
    size: gemSize,
    rot: (u) => rock(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.35 : 0,
    p: { gleam: (u) => gleam(u) },
    close: crystalClose,
  });
  // A gentle light thrown by the hovering crystal for hosts that light their scene.
  fx.light({
    name: 'pickup',
    pos: [0, hover],
    color: 'primary',
    intensity: (u) => 0.55 + 0.25 * near(u),
    radius: gemSize * 3.5 + 1,
    close: { alpha: keys([0, 0.6], [1, 0]) },
  });

  // ---- 3. Rising sparkle motes (`sparkles`): a 3D volume around the crystal that lifts with the hover
  if (sparkles > 0) {
    fx.field({
      name: 'sparkles',
      sprite: 'mote',
      rate: sparkles * k,
      life: [0.5, 1],
      from3d: { shape: 'sphere', at: [0, hover, 0], r: gemSize * 1.25 },
      speed: [0.12, 0.45],
      gravity: -0.8,
      drag: 0.7,
      gravityZ: 0,
      flow: { strength: 0.22, scale: 0.55, scroll: 0.8, z: 0.12 },
      size: [0.05, 0.095],
      sizeOver: bump(0.35),
      alphaOver: fade(0.16, 0.36),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
      close: moteClose,
    });
  }

  // ---- 4. Twinkling glints (`glints`) flashing around the crystal in depth
  if (glints > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: glints * k,
      life: [0.25, 0.5],
      from: { shape: 'ring', r: gemSize * 0.95, at: [0, hover] },
      flight: { from3d: { shape: 'sphere', at: [0, hover, 0], r: gemSize * 1.05 }, tilt: 0.6, dragZ: 1.2, flowZ: 0.1 },
      dir: UP,
      spread: 1.8,
      speed: [0.1, 0.35],
      gravity: -0.5,
      drag: 1.4,
      size: [0.075, 0.135],
      sizeOver: bump(0.3),
      alphaOver: fade(0.12, 0.4),
      color: ['accent', 'core'],
      glow: 1,
      close: moteClose,
    });
  }

  // ---- 5. Collection: the crystal darts up and away (`pickup`), a quick flash and ring mark the take, and a burst
  // of glints (`burst`) scatters from where it hovered. Everything ends inside the release.
  const flightDur = RELEASE - 0.05;
  fx.shape(rewardCrystal, {
    name: 'pickup',
    when: 'stop',
    dur: flightDur,
    pos: (u) => {
      const e = ease.outCubic(u);
      return [0.78 * escape * e, hover + 1.3 * escape * e];
    },
    size: (u) => gemSize * keys([0, 0.16], [0.68, 1.08], [1, 0])(u),
    rot: (u) => tiltBase + 0.25 + 2.6 * ease.in(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.45 : 0,
    p: { gleam: (u) => -0.85 + 1.9 * ease.out(u) },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'pickup',
      when: 'stop',
      dur: 0.26,
      pos: [0, hover],
      size: (u) => gemSize * (1.6 + 1.8 * ease.outCubic(u)),
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => 0.7 * (1 - u) * (1 - u),
      p: { radius: 0.95, power: 1.5 },
    });
  }
  const stopRing = shadowSize * 2.35;
  if (flat) {
    fx.shape(solidRing, {
      name: 'shadow',
      when: 'stop',
      dur: 0.42,
      space: 'ground',
      pos: [0, 0],
      size: [stopRing, stopRing * 0.62],
      color: ringColor,
      color2: 'primary',
      p: {
        radius: (u) => 0.44 + 0.44 * ease.outCubic(u),
        width: (u) => 0.11 * ringWidth * (1 - ease.in(u)),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'shadow',
      when: 'stop',
      dur: 0.42,
      space: 'ground',
      pos: [0, 0],
      size: [stopRing, stopRing * 0.62],
      color: ringColor,
      color2: 'primary',
      glow: 0.85,
      alpha: (u) => 0.85 * (1 - u),
      p: { radius: (u) => 0.42 + 0.48 * ease.outCubic(u), width: (u) => 0.11 * ringWidth * (1 - ease.out(u)), bloom: 0.9 },
    });
  }
  fx.sprites({
    name: 'burst',
    when: 'stop',
    sprite: 'flare',
    count: Math.max(6, Math.round(16 * k)),
    emit: 0.05,
    life: [0.22, 0.4],
    from: { shape: 'disc', r: gemSize * 0.5, at: [0, hover] },
    flight: { from3d: { shape: 'sphere', at: [0, hover, 0], r: gemSize * 0.55 }, tilt: 0.55, dragZ: 1.5 },
    speed: [1.5, 3.4],
    gravity: -0.9,
    drag: 2.4,
    size: [0.09, 0.17],
    sizeOver: keys([0, 0.2], [0.7, 1], [1, 0]),
    alphaOver: fade(0.06, 0.25),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  fx.sound('sparkle', { loop: true, volume: 0.16, pitch: 1.15 });
  fx.sound('pickup', { when: 'stop', volume: 0.85 });
}

export default defineEffect({
  id: 'pickup.bobbing-reward-shadow',
  title: 'Bobbing reward pickup',
  category: 'pickup',
  use: 'Place on the floor under a collectible reward while it waits; the crystal bobs above a pulsing ground shadow and flies off when stopped on collection.',
  find: {
    en: ['bobbing pickup with pulsing shadow', 'hovering pickup shadow', 'floating reward item', 'bobbing collectible', 'hovering gem shadow', 'reward pickup pulsing shadow', 'floating item ground shadow', 'pickup hover shadow'],
    zh: ['上下浮动的拾取物和脉动阴影', '悬浮奖励物品', '浮动道具影子', '拾取物悬停阴影', '上下浮动的宝石', '奖励拾取脉动影子'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.1,
  center: [0, 1.4],
  extentMax: 3.9,
  elemental: true,
  kind: 'shadow',
  objects: ['pickup'],
  params: {
    gemSize: { default: 0.64, min: 0.42, max: 0.92, about: 'Half-height of the hovering reward crystal in units.' },
    hover: { default: 1.46, min: 0.95, max: 2.15, about: 'Height of the crystal above the floor at rest, in units.' },
    bob: { default: 0.26, min: 0.08, max: 0.5, about: 'How far each side of its resting height the crystal bobs, in units.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Whole bobs the crystal makes in each two-second loop; rounded to a whole number.' },
    shadowSize: { default: 0.78, min: 0.45, max: 1.15, about: 'Size of the pulsing ground shadow under the crystal, in units.' },
    shadowPulse: { default: 0.6, min: 0, max: 1, about: 'How strongly the ground shadow swells and darkens as the crystal dips; 0 holds it steady.' },
    softness: { default: 0.55, min: 0.15, max: 0.95, about: 'Softness of the shadow edge, from a crisp blob to a wide feathered penumbra.' },
    ringWidth: { default: 0.9, min: 0.45, max: 1.6, about: 'Thickness and glow of the pulsing ground ring around the shadow.' },
    sparkles: { default: 10, min: 0, max: 26, about: 'Rising sparkle motes per second around the crystal; 0 for none.' },
    glints: { default: 5, min: 0, max: 14, about: 'Twinkling glints flashing around the crystal per second; 0 for none.' },
    escape: { default: 1, min: 0.6, max: 1.6, about: 'How far the crystal flies up and away when collected, as a share of the usual flight.' },
  },
  variants: {
    golden: {
      about: 'A warm gold crystal over a deep slow shadow, for treasure and coin pickups.',
      colors: ['#ffd34d', '#9a5510', '#fff3b0'],
      params: { gemSize: 0.72, bob: 0.22, cycles: 1, shadowPulse: 0.75, shadowSize: 0.84 },
    },
    swift: {
      about: 'A small fast crystal bobbing quickly over a tight shadow with fewer sparkles.',
      colors: ['#7cf2d0', '#1d5c6e', '#f2ffff'],
      scale: 0.84,
      speed: 1.25,
      params: { gemSize: 0.5, bob: 0.36, cycles: 3, shadowSize: 0.6, sparkles: 7, glints: 4 },
    },
    heavy: {
      about: 'A large violet crystal bobbing slowly over a broad heavy shadow.',
      colors: ['#b07cff', '#3a1c6e', '#ffe6ff'],
      params: { gemSize: 0.84, hover: 1.72, bob: 0.42, cycles: 1, shadowSize: 1.0, shadowPulse: 0.95, sparkles: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
