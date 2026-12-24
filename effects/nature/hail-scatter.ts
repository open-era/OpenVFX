import { clamp01, defineEffect, fade, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hailSwift } from '../../shapes/hail-swift.ts';

type Controls = 'count' | 'wingspan' | 'beats' | 'reach' | 'curl' | 'stones' | 'pellet' | 'chips';

function scatter(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.round(p.count * k));
  const ice = p.pellet * Math.sqrt(k) / Math.sqrt(fx.look.chunk);
  const arc = calm ? 0 : p.curl;
  const offset = fx.rand.angle();
  const turn = Math.PI * 2;

  // A shower accelerates through the resting flock before the first wing beat.
  fx.sprites({
    name: 'hail', sprite: 'mote', count: p.stones * fx.intensity, emit: 0.52,
    from: { shape: 'box', w: 3.35, h: 0.28, at: [0.14, calm ? 1.1 : 2.04] },
    gravity: calm ? 11 : 48, dir: Math.PI, spread: 0.22, speed: [0.5, 1.35],
    life: [0.37, 0.43], size: [0.78 * ice, 1.36 * ice], sizeOver: fade(0.09, 0.16),
    color: ['accent', 'core', 'primary'], glow: 0.28,
  });
  fx.sprites({
    name: 'sleet', sprite: 'spark', count: p.stones * 0.55 * fx.intensity, emit: 0.38,
    from: { shape: 'box', w: 2.6, h: 0.2, at: [0.12, calm ? 1 : 2] },
    gravity: calm ? 12 : 54, dir: Math.PI, spread: 0.12, speed: [0.6, 1.6],
    life: [0.32, 0.39], size: [0.31 * ice, 0.56 * ice], aspect: [2.3, 4.6],
    sizeOver: fade(0.2, 0.24), color: 'primary', glow: 0.3,
  });
  fx.sprites({
    name: 'splinters', sprite: 'shard', at: 0.28, emit: 0.41, count: p.chips * fx.intensity,
    from: { shape: 'box', w: 2.2, h: 0.16, at: [0, -0.55] },
    dir: Math.PI / 2, spread: 2.6, speed: calm ? [0.8, 1.8] : [1.6, 4.6], gravity: 19,
    spin: [-8, 8], life: [0.23, 0.42], size: [0.48 * ice, 0.94 * ice], sizeOver: fall(0.25),
    color: ['core', 'accent', 'secondary'], glow: 0.15,
  });

  for (let i = 0; i < n; i++) {
    const bearing = offset + turn * (i + fx.rand.range(-0.31, 0.31)) / n;
    const near = i % 2 === 0;
    const perch = (near ? 0.94 : 0.42) * fx.rand.range(0.8, 1.14);
    const span = p.wingspan * (near ? 0.7 : 0.55) * fx.rand.range(0.94, 1.09);
    const distance = p.reach * (near ? 1 : 0.72) * fx.rand.range(0.79, 1.06);
    const lift = (1 - Math.min(1, Math.abs(arc) / 3)) * fx.rand.range(0.34, 0.83);
    const start = fx.rand.range(0, 0.065);
    const dur = fx.rand.range(1.21, 1.43);
    const beat = turn * fx.rand.range(0.92, 1.08) * dur * p.beats * (calm ? 0.28 : 1);
    const phase = fx.rand.angle();
    const depart = fx.rand.range(0.12, 0.23);
    const flight = (u: number) => clamp01((u - depart) / (1 - depart));
    const angle = (u: number) => bearing + arc * flight(u) + 0.09 * Math.sin(phase + u * 5);
    const envelope = keys([0, 0], [0.08, 0.82], [depart, 0.72], [depart + 0.12, 1], [0.64, 0.92], [0.83, 0.62], [1, 0]);
    fx.shape(hailSwift, {
      name: 'flock', at: start, dur,
      pos: u => {
        const t = flight(u);
        const r = perch + (distance - perch) * (calm ? 0.38 * t : t * (1.55 - 0.55 * t));
        const climb = lift * t * (calm ? 0.24 : 1);
        return [r * Math.cos(angle(u)), (r - climb * 0.86) * Math.sin(angle(u)) + climb - 0.18 * (1 - t)];
      },
      size: u => span * envelope(u),
      rot: u => angle(u) - Math.PI / 2 + Math.atan(arc * (0.25 + flight(u))),
      color: near ? 'secondary' : 'primary', color2: near ? 'primary' : 'accent', color3: 'core', glow: 0,
      p: {
        beat: u => Math.sin(phase + beat * u) * (calm ? 0.36 : 1),
        bank: u => 0.09 * Math.cos(phase + u * 6),
      },
    });
  }
  fx.sound('hit', { at: 0.28, volume: 0.29, pitch: 1.7 });
  fx.sound('whoosh', { at: 0.32, volume: 0.48, pitch: 1.28 });
  fx.sound('whoosh', { at: 0.56, volume: 0.24, pitch: 1.6 });
}

export default defineEffect({
  id: 'nature.hail-scatter', title: 'Birds scattering from hail', category: 'nature',
  use: 'Play at the centre of a resting flock when a sudden hail shower sends the birds flying apart.',
  find: {
    en: ['birds scattering from hail', 'flock startled by hailstones', 'birds fleeing an ice storm', 'startled flock taking flight'],
    zh: ['冰雹惊飞鸟群', '群鸟四散', '冰雹中惊起的飞鸟', '鸟群躲避冰雹'],
  },
  events: ['weather.thunder'], timing: 'once', duration: 1.55,
  extent: 2.85, extentMax: 3.65, kind: 'flock', objects: [], elemental: true,
  params: {
    count: { default: 9, min: 5, max: 15, about: 'Number of birds that take flight.' },
    wingspan: { default: 0.94, min: 0.66, max: 1.28, about: 'Width of a bird with both wings open in units.' },
    beats: { default: 3.7, min: 1.8, max: 5.4, about: 'Wing beats per second during the escape.' },
    reach: { default: 2.52, min: 1.72, max: 3.34, about: 'How far the leading birds travel from the centre in units.' },
    curl: { default: 0.28, min: -2.5, max: 5.6, about: 'Turn of each escape path in radians, negative to bank clockwise.' },
    stones: { default: 35, min: 12, max: 62, about: 'Number of hailstones and the accompanying density of sleet.' },
    pellet: { default: 0.105, min: 0.065, max: 0.155, about: 'Radius of the ice pellets and scale of their fragments.' },
    chips: { default: 23, min: 8, max: 48, about: 'Number of ice splinters kicked up beneath the flock.' },
  },
  variants: {
    blackSpiral: {
      about: 'A flock of black birds wheels outward in a spiral without the hail shower.',
      params: { curl: 5.5, count: 12, reach: 2.94, wingspan: 1.22 },
      colors: ['#41465a', '#090b16', '#8590ab', '#e6f3ff'], speed: 0.78,
      parts: { hail: { off: true }, sleet: { off: true }, splinters: { off: true } },
      sounds: { hit: false },
    },
    whiteout: {
      about: 'A dense barrage of large ice pellets chases a handful of broad-winged birds into the distance.',
      params: { stones: 60, pellet: 0.145, chips: 45, count: 5, wingspan: 1.26, reach: 3.25 },
      colors: ['#73cffa', '#225798', '#b3edff', '#f5ffff'],
    },
    dusk: {
      about: 'A tight flock banks clockwise through a sparse sunset shower.',
      params: { stones: 13, chips: 9, curl: -2.2, reach: 1.92, count: 13, wingspan: 0.73, beats: 2.3 },
      colors: ['#ff9d63', '#713666', '#ec5479', '#ffe2a6'], speed: 0.84,
    },
    silverSpiral: {
      about: 'A silver flock wheels outward while climbing in a spiral, without the hail shower.',
      params: { curl: 1.7, count: 13, reach: 3.2, wingspan: 1.16, beats: 3.2 },
      colors: ['#d7dde4', '#6b7684', '#f7fafc', '#ffffff'], speed: 0.72, stretch: [0.9, 1.25],
      parts: { hail: { off: true }, sleet: { off: true }, splinters: { off: true } },
      sounds: { hit: false },
    },
    whitePetals: {
      about: 'A white flock startles upward through a drifting shower of white petals instead of hailstones.',
      params: { count: 10, wingspan: 1.02, beats: 4.3, reach: 2.68, curl: 0.9, stones: 46, pellet: 0.135, chips: 40 },
      colors: ['#ffffff', '#e7eef8', '#bcd2e8', '#fffdf7'], speed: 0.9,
      parts: {
        hail: { sprite: 'petal', size: 2.8, speed: 0.72, glow: 0.3 },
        sleet: { off: true },
        splinters: { sprite: 'petal', size: 2.4, density: 1.2, glow: 0.35 },
      },
    },
    dustyBranch: {
      about: 'A brown flock bursts off a dry branch in warm clouds of drifting dust instead of hail.',
      params: { count: 10, wingspan: 1.02, beats: 4.0, reach: 2.66, curl: 0.6, stones: 30, pellet: 0.12, chips: 26 },
      colors: ['#8f7350', '#4a3827', '#c2ab84', '#efe1c6'], speed: 0.9,
      parts: {
        hail: {
          sprite: 'smoke', size: 2.2, speed: 0.55, glow: 0.08, density: 0.95, colors: ['#c4aa82', '#8a6f4a', '#d6c19d', '#e8d8b8'],
        },
        sleet: { off: true },
        splinters: {
          sprite: 'smoke', size: 2.2, speed: 0.7, glow: 0.08, density: 1, colors: ['#bfa47b', '#866b46', '#d1bc97', '#e4d3b2'],
        },
      },
    },
  },
  build(fx) { scatter(fx, false); },
  reduced(fx) { scatter(fx, true); },
});
