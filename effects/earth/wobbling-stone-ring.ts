import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Controls = 'count' | 'radius' | 'height' | 'stoneSize' | 'wobble' | 'turns' | 'dust' | 'grit';

const CLASSES = 4;
const PERIOD = 3;

function arrange(fx: Fx<Controls>, calm: boolean) {
  const { count, radius, height, stoneSize, wobble, turns, dust, grit } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = height * k;
  const S = stoneSize * k;
  const wob = wobble * (calm ? 0.25 : 1);
  const waves = calm ? 1 : 2;
  const drift = calm ? 0 : Math.round(turns);
  const start = fx.rand.range(0, TAU);
  const seedPhase = fx.rand.range(0, TAU);
  const per = Math.max(1, Math.round(count / CLASSES));
  const copies = Math.max(1, Math.round(per * fx.intensity));
  const total = CLASSES * copies;
  const wave = (u: number, phi: number, off: number) => Math.sin(waves * TAU * u + phi + off);
  const close = { size: keys([0, 1], [0.34, 1.07], [0.84, 0], [1, 0]) };
  const puffClose = { size: keys([0, 1], [0.4, 1], [0.85, 0], [1, 0]) };

  // A glowing rune circle on the floor beneath the hover breathes with the ring.
  const haloW = (u: number) => (R * 1.29 + S * 0.8) * (1 + 0.34 * wob * Math.sin(waves * TAU * u + seedPhase + 0.9));
  fx.shape(ring, {
    name: 'halo', space: 'ground', size: [haloW, u => haloW(u) * 0.5],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.68, alpha: 0.92, close,
    p: { radius: 0.79, width: u => 0.09 + 0.022 * Math.sin(waves * TAU * u + seedPhase + 0.4), bloom: 0.32 },
  });
  fx.shape(ring, {
    name: 'halo', space: 'ground', size: [u => haloW(u) * 0.72, u => haloW(u) * 0.36],
    color: 'secondary', color2: 'secondary', glow: 0.52, alpha: 0.75, close,
    p: { radius: 0.78, width: 0.07, bloom: 0.3 },
  });

  // Four interleaved phase classes make one ring of faceted stones that wobbles as it turns.
  for (let b = 0; b < CLASSES; b++) {
    const phi = TAU * b / CLASSES + seedPhase + fx.rand.range(-0.22, 0.22);
    const tier = Math.sin(TAU * b / CLASSES);
    const h = H + wob * 0.95 * tier;
    const base = start + (b + fx.rand.range(-0.14, 0.14)) * TAU / total;
    const sizeSeed = fx.rand.range(0.88, 1.12);
    const radiusSeed = fx.rand.range(0.96, 1.04);
    const tiltSeed = 0.17 + fx.rand.range(-0.13, 0.13);
    const rCurve = (u: number) => R * radiusSeed * (1 + 0.58 * wob * wave(u, phi, 0.6));
    const rotCurve = (u: number) => base + drift * TAU * u + wob * 0.42 * wave(u, phi, 1.7);
    const tiltCurve = (u: number) => tiltSeed + wob * 1.05 * wave(u, phi, 2.5);
    const sizeCurve = (u: number) => S * sizeSeed * (1 + 0.06 * wave(u, phi, 0.3));
    const spot = (u: number): [number, number] => {
      const a = rotCurve(u);
      const r = rCurve(u);
      return [Math.cos(a) * r, 0.866 * h + 0.5 * Math.sin(a) * r];
    };
    fx.mesh({
      name: 'stones', geometry: 'chunks', count: copies, variation: 0,
      pos: [0, 0, h], radius: rCurve, rot: rotCurve, tilt: tiltCurve, size: sizeCurve,
      speed: 0, lift: 0, gravity: 0, spin: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.12, close,
      fallback: {
        shape: disc, spec: {
          size: u => sizeCurve(u) / 0.78, pos: spot, color: 'primary', color2: 'secondary',
          p: { radius: 0.8, hole: -0.1, bloom: 0 }, close,
        },
      },
    });
  }

  // Buoyant dust released around the hovering ring.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: dust * fx.intensity, life: [0.5, 1],
    from: { shape: 'disc', r: R * 0.68, at: [0, 0.866 * H] },
    flight: { from3d: { shape: 'sphere', at: [0, H, 0], r: R * 0.68 }, tilt: 0.25, dragZ: 0.9, flowZ: 0.05 },
    speed: [0.06, 0.26], gravity: -0.11, drag: 0.55, wobble: { amp: 0.08, freq: 1.5 },
    size: [0.05, 0.11], aspect: [0.9, 1.35], rot: [0, TAU], spin: [-1.2, 1.2],
    color: ['core', 'accent', 'secondary'], alphaOver: fade(0.18, 0.5), glow: 0.78, close: puffClose,
  });

  // Small stone chips shed from the ring and fall toward the floor.
  for (let g = 0; g < CLASSES; g++) {
    const ang = start + TAU * g / CLASSES;
    const x = Math.cos(ang) * R * 0.94;
    const away = Math.sin(ang) * R * 0.94;
    fx.sprites({
      name: 'grit', sprite: 'shard', rate: (grit / CLASSES) * fx.intensity, life: [0.5, 1],
      from: { shape: 'disc', at: [x, 0.866 * H + 0.5 * away], r: 0.13 * k },
      flight: { from3d: { shape: 'sphere', at: [x, H, -away], r: 0.14 * k }, tilt: 0.1, dragZ: 0.3 },
      speed: [0.1, 0.45], gravity: 2.5, drag: 0.3,
      size: [0.04, 0.08], aspect: [1, 1.6], rot: [0, TAU], spin: [-3.5, 3.5],
      color: ['secondary', 'primary', 'core'], alphaOver: fade(0.12, 0.4), glow: 0.1, close: puffClose,
    });
  }

  fx.sound('hum', { loop: true, volume: 0.34, pitch: 0.78 });
  fx.sound('whoosh', { when: 'stop', volume: 0.34, pitch: 1.28 });
}

export default defineEffect({
  id: 'earth.wobbling-stone-ring',
  title: 'Wobbly ring of floating stones',
  category: 'earth',
  use: 'Place on a warded character or a hovering earth sigil while a ring of levitating stones rocks and turns above the floor.',
  find: {
    en: ['wobbly ring of floating stones', 'wobbling ring of levitating rocks', 'rocking hoop of hovering stones', 'floating stone orbit ring', 'earth ward stone ring'],
    zh: ['摇晃的悬浮石环', '漂浮石块环绕', '晃动岩石圈', '土系悬浮石环'],
  },
  events: ['buff.defense'],
  elemental: true,
  timing: 'sustained', duration: PERIOD, release: 0.7,
  center: [0, 0.8], extent: 2.15, extentMax: 2.9,
  kind: 'orbit', objects: [],
  params: {
    count: { default: 12, min: 4, max: 20, about: 'Number of floating stones in the ring, in steps of four.' },
    radius: { default: 1.22, min: 0.95, max: 1.5, about: 'Radius of the stone ring.' },
    height: { default: 1.26, min: 0.85, max: 1.7, about: 'Height the ring hovers above the floor.' },
    stoneSize: { default: 0.24, min: 0.17, max: 0.33, about: 'Radius of a typical floating stone.' },
    wobble: { default: 0.26, min: 0.08, max: 0.42, about: 'Strength of the rocking wobble in height, radius and stone tilt.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole revolutions the ring makes in each cycle.' },
    dust: { default: 22, min: 8, max: 46, about: 'Dust motes released around the ring each second.' },
    grit: { default: 14, min: 4, max: 30, about: 'Small stone chips shed by the ring each second.' },
  },
  variants: {
    pebbleSwarm: {
      about: 'A tight, fast ring of many small pebbles trailing plenty of dust.',
      params: { count: 20, radius: 1, height: 1, stoneSize: 0.17, wobble: 0.34, turns: 2, dust: 40, grit: 26 },
    },
    heavyBoulders: {
      about: 'A few great boulders rock slowly around a wide ring at waist height.',
      params: { count: 8, radius: 1.42, height: 0.9, stoneSize: 0.33, wobble: 0.4, turns: 1, dust: 12, grit: 6 },
      speed: 0.72,
    },
    solarHalo: {
      about: 'A bright golden ring hovers high above a wide glowing rune circle.',
      colors: ['#ffd35c', '#a04a12', '#fff2a8', '#fffbe6'],
      params: { count: 12, radius: 1.42, height: 1.68, stoneSize: 0.22, wobble: 0.2, turns: 1, dust: 30, grit: 10 },
    },
    stillWard: {
      about: 'A calm low ring of dark stones barely sways, a quiet defensive ward.',
      colors: ['#7fb0d8', '#263b5e', '#bfe6ff', '#f1fbff'],
      params: { count: 16, radius: 1.05, height: 0.95, stoneSize: 0.26, wobble: 0.1, turns: 1, dust: 10, grit: 4 },
      speed: 0.6,
    },
  },
  build(fx) { arrange(fx, false); },
  reduced(fx) { arrange(fx, true); },
});
