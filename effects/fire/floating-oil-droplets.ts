import { defineEffect, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';

export default defineEffect({
  id: 'fire.floating-oil-droplets',
  title: 'Floating oil fire droplets',
  category: 'fire',
  use: 'Play in mid-air over a burning oil spill or around a fire spell: dark oily droplets float up wreathed in flame and burst into showers of burning sparks.',
  find: {
    en: ['floating oil fire droplets bursting', 'oily fire drops', 'burning oil droplets', 'floating fire drops', 'oil drop burst', 'burning oil drops', 'floating burning drops'],
    zh: ['漂浮油火滴', '油滴燃烧爆裂', '火焰油滴', '浮空火滴', '油火飞溅', '燃烧油滴'],
  },
  events: ['explode.small', 'hit.heavy'],
  timing: 'once',
  duration: 2.8,
  extent: 2.5,
  extentMax: 4.2,
  center: [0, 1.6],
  kind: 'drops',
  objects: [],
  elemental: true,
  params: {
    drops: { default: 9, min: 4, max: 14, about: 'How many oily fire drops float in the air.' },
    size: { default: 0.42, min: 0.28, max: 0.58, about: 'Radius of each oily drop in units.' },
    rise: { default: 0.42, min: 0.16, max: 0.7, about: 'How fast the drops lift upward as they float, in units per second.' },
    flame: { default: 1, min: 0.45, max: 1.65, about: 'How tall and thick the flame carried on each drop is; 1 is the plain flame.' },
    burst: { default: 12, min: 6, max: 22, about: 'How many burning sparks and oil beads each drop throws when it bursts.' },
    spread: { default: 1.1, min: 0.55, max: 1.65, about: 'Radius of the volume in units in which the drops float.' },
    sway: { default: 1, min: 0.3, max: 2, about: 'How far the drops and their flames bob and sway sideways.' },
    blast: { default: 1, min: 0.55, max: 1.45, about: 'Speed of the burst puffs and sparks flung out when a drop pops.' },
  },
  variants: {
    denseCloud: {
      about: 'A crowded cluster of many small drops, each bursting into a thick spray of sparks.',
      params: { drops: 13, spread: 1.4, burst: 18, size: 0.36, rise: 0.48 },
      speed: 1.1,
    },
    slowTrickle: {
      about: 'A few large lazy drops that rise slowly with long tall flames and small gentle bursts.',
      params: { drops: 5, size: 0.52, rise: 0.2, flame: 1.45, burst: 7, sway: 1.5, blast: 0.7 },
      speed: 0.9,
    },
    sparkBurst: {
      about: 'Small quick drops that pop hard into wide showers of bright sparks and oily beads.',
      params: { drops: 10, size: 0.34, rise: 0.5, flame: 0.7, burst: 20, blast: 1.4 },
    },
    blueFlame: {
      about: 'Cold blue burning oil: sharp blue flames with small white-hot bursts.',
      colors: ['#3cb8ff', '#1533b8', '#ffe36b', '#f3fbff'],
      params: { flame: 1.35, size: 0.4, burst: 16 },
    },
  },
  build(fx) {
    const { drops, size, rise, flame, burst, spread, sway, blast } = fx.p as Record<
      'drops' | 'size' | 'rise' | 'flame' | 'burst' | 'spread' | 'sway' | 'blast', number>;
    const calm = fx.reduced === true;
    const k = Math.sqrt(fx.intensity);
    const motion = calm ? 0.5 : 1;
    const big = size * k;
    const smoke: Role[] = fx.recoloured('bursts') ? ['secondary', 'primary', 'secondary'] : ['secondary', 'dark', 'dark'];
    // The drops and their flames share one floating volume and one lift, so the flames ride on the drops.
    const dropY = 1.55;
    const lift = rise * 1.6;
    const wobble = { amp: sway * 0.14 * motion, freq: 2.3 };

    // Ambient embers lifting through the same volume, a three-dimensional cloud.
    fx.field({
      name: 'embers', sprite: 'mote', count: Math.max(1, Math.round(64 * fx.intensity)), emit: 1.6,
      from3d: { shape: 'sphere', at: [0, dropY + 0.15, 0], r: 0.8 * spread + 0.22 },
      speed: [0.06, 0.5], gravity: -0.34, gravityZ: 0.06, drag: 0.4, dragZ: 0.5,
      life: [0.5, 1.0], size: [0.035 * k, 0.075 * k],
      sizeOver: u => Math.min(1, u * 7) * (1 - u * u),
      color: ['core', 'primary', 'accent', 'secondary'], glow: 0.9,
    });

    // ---- The floats: dark oily drops, and the flames they carry, rising through the volume.
    fx.sprites({
      name: 'drops', sprite: 'drop', count: Math.max(1, Math.round(drops * fx.intensity)), at: 0, emit: 0.45,
      life: [1.05, 1.65],
      from: { shape: 'disc', r: spread * 0.9, at: [0, dropY] },
      flight: { from3d: { shape: 'sphere', at: [0, dropY, 0], r: spread * 0.85 }, dragZ: 0.5, flowZ: 0.12 },
      speed: [0.05, 0.28], drag: 0.5, gravity: -lift, wobble,
      size: [big * 0.95, big * 1.3], aspect: [0.92, 1.15], rot: [-1.7, -1.35],
      sizeOver: keys([0, 0.12], [0.08, 1], [0.8, 1.12], [0.9, 1.22], [0.97, 0.62], [1, 0]),
      color: 'secondary', glow: 0.5,
    });
    fx.sprites({
      name: 'flames', sprite: 'drop', count: Math.max(1, Math.round(drops * (0.8 + 0.9 * flame) * fx.intensity)),
      at: 0, emit: 0.45, life: [0.8, 1.35],
      from: { shape: 'disc', r: spread * 0.45, at: [0, dropY + 0.2] },
      flight: { from3d: { shape: 'sphere', at: [0, dropY + 0.2, 0], r: spread * 0.45 }, dragZ: 0.6, flowZ: 0.1 },
      speed: [0.03, 0.22], drag: 0.5, gravity: -lift, wobble: { amp: sway * 0.2 * motion, freq: 3.0 },
      size: [big * (0.26 + 0.12 * flame), big * (0.46 + 0.18 * flame)],
      aspect: [2.0 + 0.5 * flame, 2.9 + 0.7 * flame], rot: [-2.05, -1.25],
      sizeOver: keys([0, 0.15], [0.12, 1], [0.55, 0.92], [0.82, 0.55], [1, 0]),
      color: ['primary', 'secondary'], glow: 0.85,
    });
    fx.sprites({
      name: 'flames', sprite: 'drop', count: Math.max(1, Math.round(drops * (0.85 + 0.65 * flame) * fx.intensity)),
      at: 0, emit: 0.45, life: [0.65, 1.15],
      from: { shape: 'disc', r: spread * 0.4, at: [0, dropY + 0.26] },
      flight: { from3d: { shape: 'sphere', at: [0, dropY + 0.26, 0], r: spread * 0.4 }, dragZ: 0.6, flowZ: 0.1 },
      speed: [0.02, 0.16], drag: 0.5, gravity: -lift * 1.05, wobble: { amp: sway * 0.16 * motion, freq: 3.4 },
      size: [big * (0.2 + 0.09 * flame), big * (0.34 + 0.14 * flame)],
      aspect: [2.0 + 0.5 * flame, 2.9 + 0.65 * flame], rot: [-2.0, -1.3],
      sizeOver: keys([0, 0.12], [0.14, 1], [0.6, 0.8], [1, 0]),
      color: 'accent', glow: 1,
    });

    // ---- The bursts: fire puffs, dark smoke, hot sparks and oily beads thrown from the drops as they pop.
    fx.field({
      name: 'bursts', sprite: 'puff', count: Math.max(1, Math.round(drops * 0.9 * fx.intensity)), at: 0.95, emit: 0.85,
      from3d: { shape: 'sphere', at: [0, dropY + 0.55, 0], r: spread * 0.8 },
      speed: [0.15, 0.55], gravity: -0.35, gravityZ: 0.06, drag: 0.8, dragZ: 0.8,
      life: [0.5, 0.68], size: [big * 1.05, big * 1.8],
      sizeOver: u => (0.45 + 0.75 * (1 - (1 - u) * (1 - u))) * (1 - u * u * u),
      color: smoke, glow: 0.18,
    });
    fx.field({
      name: 'bursts', sprite: 'puff', count: Math.max(1, Math.round(drops * 2.2 * fx.intensity)), at: 0.92, emit: 0.9,
      from3d: { shape: 'sphere', at: [0, dropY + 0.45, 0], r: spread * 0.8 },
      speed: [0.5, 1.5 * blast], gravity: -0.25, gravityZ: 0.06, drag: 1.3, dragZ: 1.3,
      life: [0.32, 0.5], size: [big * 1.0, big * 1.8],
      sizeOver: u => (0.4 + 0.75 * (1 - (1 - u) * (1 - u))) * (1 - u * u * u),
      color: ['core', 'primary', 'secondary'], glow: 0.9,
    });
    fx.field({
      name: 'bursts', sprite: 'spark', count: Math.max(1, Math.round(burst * 2 * fx.intensity)), at: 0.92, emit: 0.9,
      from3d: { shape: 'sphere', at: [0, dropY + 0.45, 0], r: spread * 0.8 },
      speed: [1.0 * blast, 2.8 * blast], gravity: 2.4, gravityZ: 0.4, drag: 1.4, dragZ: 1.4,
      life: [0.28, 0.55], size: [0.055 * k, 0.1 * k], aspect: [2, 3.4], rot: 'velocity',
      sizeOver: u => Math.min(1, u * 6) * (1 - u * u),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
    fx.field({
      name: 'bursts', sprite: 'drop', count: Math.max(1, Math.round(burst * 0.6 * fx.intensity)), at: 0.95, emit: 0.85,
      from3d: { shape: 'sphere', at: [0, dropY + 0.4, 0], r: spread * 0.78 },
      speed: [0.8 * blast, 2.0 * blast], gravity: 2.6, gravityZ: 0.35, drag: 1.1, dragZ: 1.1,
      life: [0.45, 0.68], size: [big * 0.2, big * 0.42], aspect: [1.05, 1.5], rot: 'velocity',
      sizeOver: u => (0.55 + 0.5 * u) * (1 - u * u * u),
      color: ['secondary', 'primary'], glow: 0.5,
    });

    // Warm light from the burning oil, strongest while the drops float and pop.
    fx.light({
      name: 'flames', dur: fx.duration, color: 'primary', pos: [0, 1.55], radius: 3.2 + spread,
      intensity: u => 1.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))),
    });

    fx.sound('fire', { volume: 0.45 });
    for (let i = 0; i < 4; i++) {
      fx.sound('pop', { at: 1.05 + i * 0.27 + fx.rand.range(-0.05, 0.05), pitch: fx.rand.range(0.85, 1.3), volume: 0.14 });
    }
  },
});
