import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { fireTongue } from '../../shapes/fire-tongue.ts';

const period = 3;
const up = Math.PI / 2;
const close = { size: keys([0, 1], [0.32, 0]) };
const pinch = keys([0, 0], [0.08, 0.7], [0.2, 1], [0.38, 0.81], [0.75, -0.12], [1, 0]);

export default defineEffect({
  id: 'fire.drip-sputter',
  title: 'Torch sputtering under dripping water',
  category: 'fire',
  use: 'Place at the wick of a torch beneath a leak to make each falling bead knock the flame down before it catches again.',
  find: {
    en: ['torch flickers with dripping water', 'water drops hitting torch flame', 'wet torch sputtering', 'dripping cave fire', 'flame hissing and flaring back up'],
    zh: ['水滴落在火把上', '滴水的火把忽明忽暗', '火炬遇水冒蒸汽', '洞穴滴水火焰闪烁'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: period, release: 0.48,
  extent: 1.68, extentMax: 2.1, center: [0, 0.99],
  kind: 'flame', objects: [], elemental: true,
  params: {
    height: { default: 0.91, min: 0.62, max: 1.08, about: 'Height of the standing flame from its hot foot to its shoulder.' },
    width: { default: 0.76, min: 0.53, max: 1, about: 'Spread of the fire around the wick.' },
    sway: { default: 0.85, min: 0.24, max: 1.24, about: 'How far the flame tip bends between drips.' },
    dropSize: { default: 0.105, min: 0.072, max: 0.15, about: 'Radius of each falling bead.' },
    fallTime: { default: 0.48, min: 0.34, max: 0.56, about: 'Seconds a drop takes to reach the fire in normal gravity.' },
    quench: { default: 0.74, min: 0.36, max: 0.9, about: 'Fraction of flame height lost on contact.' },
    recovery: { default: 0.58, min: 0.38, max: 0.72, about: 'Seconds for the wick to flare back to full height.' },
    count: { default: 10, min: 5, max: 18, about: 'Beads scattered by each impact.' },
    steam: { default: 0.17, min: 0.1, max: 0.25, about: 'Size of the curls of vapour escaping on impact.' },
  },
  variants: {
    soaked: { about: 'Fat drops almost extinguish a short, struggling flame.',
      params: { height: 0.64, width: 0.59, dropSize: 0.15, quench: 0.9, recovery: 0.72, count: 16, steam: 0.24 },
      colors: ['#ff8334', '#a43119', '#8bddff', '#fff5bd'] },
    oilTorch: { about: 'A wide oil flame shrugs off a fine trickle and rekindles quickly.',
      params: { width: 1, height: 1.06, quench: 0.36, recovery: 0.4, dropSize: 0.078, count: 6 },
      colors: ['#ffb325', '#cc3010', '#3eabed', '#fff9ce'] },
    ghostLight: { about: 'A slow, narrow blue flame under a dripping vault gives off long pale wisps.',
      speed: 0.72, params: { height: 1.08, width: 0.54, sway: 1.1, steam: 0.25, fallTime: 0.56 },
      colors: ['#3ddcff', '#453db8', '#a7ffcf', '#f4ffff'] },
  },
  build(fx) {
    const { height, width, sway, dropSize, fallTime, quench, recovery, count, steam } = fx.p as
      Record<'height' | 'width' | 'sway' | 'dropSize' | 'fallTime' | 'quench' | 'recovery' | 'count' | 'steam', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.42 : 1;
    const phase = TAU * fx.rand.next();
    const source = 2.29;
    const contact = 0.89 * height * k;
    const gravity = 2 * (source - contact) / (fallTime * fallTime);
    const flight = fallTime / Math.sqrt(Math.max(0.01, fx.look.gravity));
    const drift = 0.5 * fx.look.wind * flight * flight;
    const wet = fx.look.gravity > 0 && flight <= 0.64;
    // Keep the fire's rhythm when a host replaces the water with its own rain.
    const audible = !fx.partOff('drops');
    const beats = [0.03, 0.88, 1.94].map((at, i) => {
      const x = (i === 1 ? -1 : 1) * fx.rand.range(0.08, 0.23) * width;
      const z = fx.rand.range(-0.12, 0.12) * width;
      return { at, x, z, hit: at + flight, lands: wet && Math.abs(x + drift) < 0.46 * width,
        weight: i === 1 ? 0.76 : 1 };
    });
    const dip = (u: number) => {
      let loss = 0;
      for (const b of beats) if (b.lands) loss += b.weight * pinch((u * period - b.hit + period) % period / recovery);
      return loss * quench * calm;
    };
    const burn = (u: number) => 1 - dip(u) + calm * (0.064 * Math.sin(11 * TAU * u + phase) + 0.041 * Math.sin(17 * TAU * u));
    const tall = (u: number) => height * k * Math.max(0.14, burn(u));
    const wide = (u: number) => width * k * (1 - 0.32 * dip(u));
    if (fx.look.edge > 0.2) {
      fx.shape(glow, { name: 'radiance', pos: u => [0, tall(u) * 0.51], size: [u => 1.36 * wide(u), u => 1.15 * tall(u)],
        color: 'primary', color2: 'secondary', glow: 1, alpha: u => 0.36 * burn(u), close });
    }
    fx.light({ name: 'radiance', pos: [0, contact], radius: 1.35 * k, color: 'primary',
      intensity: u => burn(u) * fx.intensity, close: { alpha: keys([0, 1], [0.65, 0]) } });
    fx.shape(disc, { name: 'coals', space: 'ground', size: [u => 0.61 * wide(u), u => 0.46 * wide(u)],
      color: 'secondary', color2: 'accent', glow: 0.42, p: { radius: 0.87, hole: -0.5, bloom: 0.32 }, close });
    fx.volume({ name: 'flame', material: 'fire', fallback: fireTongue, thickness: 0.85, density: 1.42,
      size: [u => 1.15 * wide(u), tall], pos: u => [0, 0.78 * tall(u)], turbulence: sway * calm, flow: 0.82 * calm,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.62,
      p: { tall: 1, spread: 0.91, wind: u => 0.21 * sway * calm * Math.sin(6 * TAU * u + phase),
        anchor: 0, flicker: sway * calm, bloom: 0.7, phase: phase / TAU },
      close: { p: { tall: keys([0, 1], [0.63, 0]) }, size: keys([0, 1], [0.61, 1], [0.65, 0]) } });

    for (const { at, x, z, hit, lands, weight } of beats) {
      const r = 1.36 * dropSize * weight * k / Math.sqrt(fx.look.chunk);
      // A bright pinpoint travels inside each stretched drop. Both use the same launch and forces.
      for (const glint of [false, true]) {
        const dx = x - (glint ? r * 0.26 : 0);
        const dy = source + (glint ? r * 0.24 : 0);
        fx.sprites({ name: 'drops', sprite: glint ? 'mote' : 'drop', at, count: 1, life: lands ? flight : fallTime,
          from: { shape: 'point', at: [dx, dy] }, flight: { from3d: { shape: 'sphere', at: [dx, dy, z], r: 0 } },
          gravity, speed: 0, size: glint ? r * 0.36 : r, rot: -up, aspect: glint ? 1.1 : 1.34,
          sizeOver: keys([0, 0], [0.23, 1], [0.91, 1], [1, 0.65]), color: glint ? 'core' : 'accent', glow: glint ? 0.6 : 0, close });
      }
      const impact = lands ? x + drift : x;
      const splashCount = lands ? count * fx.intensity : 0;
      const from = { shape: 'disc' as const, at: [impact, contact] as const, r: r * 0.85 };
      const from3d = { shape: 'sphere' as const, at: [impact, contact, z] as const, r: r * 0.85 };
      fx.sprites({ name: 'drops', at: hit, from, flight: { from3d, dragZ: 1.75 }, count: splashCount, sprite: 'drop',
        life: [0.23, 0.39], speed: [2.2 * calm, 4.1 * calm], gravity: 5.2, drag: 1.75,
        size: [0.32 * r, 0.73 * r], aspect: 1.45, rot: 'velocity', sizeOver: keys([0, 0.7], [0.19, 1], [1, 0]),
        color: ['core', 'accent', 'secondary'], glow: 0.24, close });
      fx.sprites({ name: 'drops', at: hit + 0.025, from, flight: { from3d, flowZ: 0.52 }, count: 0.65 * splashCount,
        sprite: 'puff', emit: 0.085, life: [0.31, 0.53], dir: up, spread: 2.25, speed: [0.85 * calm, 2.25 * calm],
        gravity: -1.9, drag: 1.45, wobble: { amp: 0.065, freq: 1.4 },
        size: [0.65 * steam * k, 1.26 * steam * k], sizeOver: keys([0, 0.1], [0.44, 1], [1, 1.3]),
        color: ['accent', 'core', 'secondary'], alpha: 0.62, alphaOver: fade(0.14, 0.63), close });
      if (audible && lands) fx.sound('drip', { at: hit, pitch: 1.35 - 0.35 * weight, volume: 0.38 * weight });
    }
    fx.sound('whoosh', { loop: true, pitch: 0.66, volume: 0.14 });
  },
});
