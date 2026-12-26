import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'rate' | 'size' | 'speed' | 'spread' | 'spacing' | 'lift' | 'streak';

function emit(fx: Fx<Params>, calm: boolean): void {
  const { rate, size, speed, spread, spacing, lift, streak } = fx.p;
  const flat = fx.look.solid > 0;
  const radius = size * (flat ? 0.68 : 1.48);
  const velocity = speed * (calm ? 0.5 : 1);
  const cone = spread * (calm ? 0.65 : 1);
  const rise = -lift * (calm ? 0.45 : 1);
  const ports = spacing === 0 ? [0] : [-1, 1];
  const flux = rate * fx.intensity / ports.length;
  const close = { size: keys([0, 1], [0.3, 0]) };
  const cool = keys([0, 0.5], [0.08, 1], [0.66, 0.94], [0.98, 0]);

  for (const side of ports) {
    const from = { shape: 'disc' as const, r: size * 0.58, at: [0, side * spacing * 0.5] as const };
    const dir = Math.PI - side * cone * 0.12;

    // The larger coals tumble slowly and keep drifting after the jets disperse.
    fx.sprites({
      name: 'coals', sprite: 'mote', world: true, from, dir,
      flight: { from3d: { shape: 'sphere', at: [0, side * spacing * 0.5, 0], r: size * 0.58 }, dragZ: 1.4, flowZ: 0.16 },
      depthOffset: p => (p.r[3] - 0.5) * 0.65 * p.u,
      rate: flux, life: [0.72, 1], speed: [0.65 * velocity, velocity],
      spread: cone, drag: 0.62, gravity: rise, rot: [0, TAU], spin: calm ? 0 : [-4, 4],
      size: [0.67 * radius, 1.34 * radius], aspect: [1, 1.4], sizeOver: cool,
      color: ['core', 'primary', 'accent', 'secondary', 'secondary'], glow: 0.56, close,
      each(p) {
        if (!calm) p.size *= 0.9 + 0.16 * Math.cos(TAU * (p.r[0] + 2 * p.u));
      },
    });

    // Hot streaks point down the exhaust and contract to sparks as they cool.
    fx.sprites({
      name: 'jets', sprite: 'spark', world: true, from, dir,
      flight: { from3d: { shape: 'sphere', at: [0, side * spacing * 0.5, 0], r: size * 0.58 }, dragZ: 2.2, flowZ: 0.05 },
      depthOffset: p => (p.r[3] - 0.5) * 0.3 * p.u,
      rate: flux * 0.72, life: [0.31, 0.5], speed: [velocity, 1.42 * velocity],
      spread: cone * 0.42, drag: 1, gravity: rise * 0.28,
      size: [radius * 0.46, radius * 0.83], aspect: [streak * 0.7, streak],
      sizeOver: keys([0, 0.45], [0.13, 1], [0.5, 0.72], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.76,
      close: { size: keys([0, 1], [0.18, 0]) },
      each(p) { p.aspect = 1 + (p.aspect - 1) * (1 - p.u); },
    });

    fx.sprites({
      name: 'cinders', sprite: 'shard', world: true, from, dir,
      flight: { from3d: { shape: 'sphere', at: [0, side * spacing * 0.5, 0], r: size * 0.58 }, dragZ: 1.6, flowZ: 0.1 },
      depthOffset: p => (p.r[3] - 0.5) * 0.55 * p.u,
      rate: flux * 0.87, life: [0.68, 1], speed: [0.55 * velocity, velocity * 1.06],
      spread: cone * 1.32, gravity: rise * 1.35, drag: 0.68,
      wobble: calm ? undefined : { amp: cone * 0.16, freq: 1.3 },
      size: [radius * 0.44, radius * 0.79], sizeOver: cool,
      rot: [0, TAU], spin: calm ? 0 : [-7, 7],
      color: ['primary', 'accent', 'accent', 'secondary'], glow: 0.52,
      close: { size: keys([0, 1], [0.13, 0.9], [0.4, 0]) },
    });
  }
  fx.sound('whoosh', { loop: true, volume: 0.22, pitch: 0.74 });
}

export default defineEffect({
  id: 'trail.ship-embers',
  title: 'Ship ember trail',
  category: 'trail',
  use: 'Attach to the stern of a ship facing right to shed glowing embers from twin engines as it flies.',
  find: {
    en: ['bright embers trail behind ship', 'thruster sparks', 'glowing exhaust trail', 'spacecraft cinders'],
    zh: ['飞船余烬拖尾', '引擎火花', '炽热尾流'],
  },
  events: ['buff.speed'],
  timing: 'sustained',
  duration: 1, release: 0.65, attack: 0.14,
  center: [-1.55, 0], extent: 2.1, extentMax: 4,
  kind: 'spray', objects: [], elemental: true,
  params: {
    rate: { default: 38, min: 22, max: 62, about: 'Coals shed each second, with sparks and chips in proportion.' },
    size: { default: 0.115, min: 0.08, max: 0.17, about: 'Half width of a typical ember in world units.' },
    speed: { default: 4.8, min: 2.6, max: 6.6, about: 'Exit speed of the fastest coals in units per second.' },
    spread: { default: 0.42, min: 0.2, max: 0.94, about: 'Width of the coal spray in radians.' },
    spacing: { default: 0.54, min: 0, max: 1.1, about: 'Distance between engines, with 0 for a single stream.' },
    lift: { default: 0.7, min: 0, max: 2.3, about: 'How quickly the embers rise, with 0 for no buoyancy.' },
    streak: { default: 3.1, min: 1.5, max: 4.8, about: 'Length of the hottest sparks in spark widths.' },
  },
  variants: {
    running: {
      about: 'Follow a running player at the heels with a short spray of rising orange embers.',
      colors: ['#ff941a', '#c83519', '#ffcc40'],
      params: { spacing: 0, lift: 2.1, speed: 3.3, rate: 35, size: 0.14, spread: 0.78, streak: 1.6 },
    },
    afterburner: {
      about: 'Stretch the sparks into tight blue streaks for a ship under full thrust.',
      colors: ['#61efff', '#484bff', '#c4a6ff'],
      params: { speed: 6.4, spread: 0.22, streak: 4.7, rate: 54, lift: 0 },
    },
    furnace: {
      about: 'Scatter heavy red coals in a wide fan behind an overheating engine.',
      colors: ['#ff5121', '#b82234', '#ffae19'],
      params: { spread: 0.9, size: 0.16, rate: 28, spacing: 0.28, lift: 1.7 },
      parts: { jets: { off: true } },
    },
    submarineSilt: {
      about: 'A submarine stirs up a widening trail of fine silt that glows turquoise and fades to deep teal.',
      colors: ['#65efdc', '#2387a0', '#36c5bd'],
      speed: 0.52, density: 2.4, glow: 1.28,
      params: { spacing: 0, lift: 0.12, speed: 4.95, spread: 0.6, rate: 59, size: 0.085 },
      parts: { jets: { off: true }, coals: { size: 0.63 } },
    },
    jetpack: {
      about: 'Twin fiery orange-gold jetpack thrusters blasting tight sparks and glowing exhaust cinders behind a boosting character.',
      colors: ['#ff8a1f', '#d93814', '#ffe478'],
      glow: 1.25,
      params: { spacing: 0.34, speed: 5.8, spread: 0.32, streak: 4.2, rate: 56, size: 0.12, lift: 0.35 },
    },
  },
  build(fx) { emit(fx, false); },
  reduced(fx) { emit(fx, true); },
});
