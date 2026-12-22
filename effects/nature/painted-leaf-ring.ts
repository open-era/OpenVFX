import { defineEffect, clamp01, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { paintedLeafRing } from '../../shapes/painted-leaf-ring.ts';

function draw(fx: Fx, calm: boolean) {
  const { count, radius, length, breadth, curl, turns, flecks, fling } = fx.p as Record<
    'count' | 'radius' | 'length' | 'breadth' | 'curl' | 'turns' | 'flecks' | 'fling', number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const Ln = length * k;
  const Wd = breadth * k;
  const seed = Math.floor(fx.rand.range(0, 47));
  const grow = calm ? () => 0.94 : (u: number) => ease.outCubic(clamp01((u - 0.03) / 0.56));
  const growLate = calm ? () => 0.94 : (u: number) => ease.outCubic(clamp01((u - 0.08) / 0.56));
  const rot = calm ? 0 : (u: number) => turns * TAU * ease.outCubic(clamp01((u - 0.03) / 0.66));
  const leafAlpha = calm
    ? keys([0, 0], [0.18, 1], [0.7, 1], [0.94, 0], [1, 0])
    : keys([0, 0], [0.04, 1], [0.72, 1], [0.94, 0], [1, 0]);

  // The painted ring frame under the leaves: a broad base ring and a thinner inner ring that widen with the wreath.
  const ringSize = R * 1.16 + 0.42 * k;
  const ringAlpha = calm
    ? keys([0, 0], [0.16, 1], [0.68, 1], [0.92, 0], [1, 0])
    : keys([0, 0], [0.1, 1], [0.7, 1], [0.93, 0], [1, 0]);
  const ringR = (u: number) => R * (calm ? 0.92 : 0.55 + 0.45 * grow(u));
  // Lay the painted wreath flat on the floor with raised rings, stacked leaf tiers and arcing flecks.
  fx.shape(ring, {
    name: 'paintRing', space: 'ground', pos: [0, 0, 0.025 * k], color: 'accent', color2: 'core', glow: 0.5,
    size: ringSize, alpha: ringAlpha,
    p: { radius: (u: number) => ringR(u) / ringSize, width: (0.19 * R) / ringSize, bloom: 0.6 },
  });
  fx.shape(ring, {
    name: 'paintRing', space: 'ground', pos: [0, 0, 0.055 * k], color: 'primary', color2: 'core', glow: 0.4,
    size: ringSize, alpha: keys([0, 0], [0.16, 1], [0.66, 1], [0.9, 0], [1, 0]),
    p: { radius: (u: number) => (ringR(u) * 0.8) / ringSize, width: (0.06 * R) / ringSize, bloom: 0.4 },
  });

  // Back ring of shorter, fuller leaves shifted by half a leaf spacing so the front leaves stand out.
  const Rb = R * 0.98;
  const Lb = Ln * 0.88;
  const Wb = Wd * 1.14;
  const qBack = Rb + Lb * 1.16 + Wb * 0.3;
  for (const [dz, top] of [[0.09, false], [0.14, true]] as const) {
    fx.shape(paintedLeafRing, {
      name: 'underLeaves', space: 'ground', pos: [0, 0, dz * k],
      color: 'accent', color2: 'primary', color3: 'core', glow: top ? 0.45 : 0,
      size: qBack, alpha: leafAlpha, rot,
      p: {
        count: Math.round(count), baseR: Rb / qBack, length: Lb / qBack, breadth: Wb / qBack,
        curl: Math.min(0.6, curl * 1.2), open: growLate, phase: 0.5, seed: seed + 17,
      },
    });
  }

  // Front ring of painted leaves.
  const qFront = R + Ln * 1.16 + Wd * 0.3;
  for (const [dz, top] of [[0.19, false], [0.25, true]] as const) {
    fx.shape(paintedLeafRing, {
      name: 'leaves', space: 'ground', pos: [0, 0, dz * k],
      color: 'primary', color2: 'secondary', color3: 'core', glow: top ? 0.55 : 0,
      size: qFront, alpha: leafAlpha, rot,
      p: {
        count: Math.round(count), baseR: R / qFront, length: Ln / qFront, breadth: Wd / qFront,
        curl, open: grow, phase: 0, seed,
      },
    });
  }

  // Paint flecks flicked outward and upward in 3D as the wreath opens.
  const pace = calm ? 0.5 : 1;
  fx.sprites({
    name: 'flecks', space: 'ground', sprite: 'mote', at: calm ? 0.24 : 0.28, emit: 0.5,
    count: Math.max(1, Math.round(flecks * fx.intensity)),
    life: [0.5, 0.95], from: { shape: 'ring', r: R * 0.9 },
    depthOffset: p => 0.14 * k + 0.55 * k * Math.sin(Math.PI * p.u) * (0.45 + 0.55 * p.r[2]),
    speed: [0.55 * fling * pace, 1.55 * fling * pace], drag: 2.4,
    gravity: 0.5 * (calm ? 0.4 : 1),
    size: [0.05 * k, 0.095 * k], sizeOver: fall(0.15, ease.out),
    color: ['core', 'primary', 'accent'], alphaOver: fall(0.2, ease.out), glow: 0.5,
  });

  fx.sound('whoosh', { at: 0.2, pitch: 1.12, volume: 0.16 });
  fx.sound('sparkle', { at: 0.55, pitch: 1.34, volume: 0.14 });
}

export default defineEffect({
  id: 'nature.painted-leaf-ring',
  title: 'Painted leaf ring',
  category: 'nature',
  use: 'Play around a character, pickup or point of interest when a painted wreath of leaves should unfurl into an open circle.',
  find: {
    en: ['painted leaf ring unfolding', 'unfolding leaf wreath', 'painted wreath opens', 'folk art leaf circle', 'blooming leaf garland'],
    zh: ['彩绘叶环展开', '手绘树叶花环', '叶片圆环绽放', '彩绘花环展开'],
  },
  events: ['spawn', 'reward.big'],
  timing: 'once',
  duration: 2.2,
  extent: 2.4,
  extentMax: 3.45,
  kind: 'rings',
  objects: [],
  elemental: true,
  params: {
    count: { default: 12, min: 6, max: 18, about: 'Leaves in each ring around the wreath.' },
    radius: { default: 0.85, min: 0.5, max: 1.25, about: 'Radius of the painted wreath ring.' },
    length: { default: 1.05, min: 0.65, max: 1.45, about: 'How far each leaf blade reaches from the ring.' },
    breadth: { default: 0.27, min: 0.16, max: 0.46, about: 'Half-width of each leaf blade at its widest.' },
    curl: { default: 0.28, min: 0, max: 0.55, about: 'Sideways curl of each leaf blade; 0 for straight blades.' },
    turns: { default: 0.4, min: 0, max: 1, about: 'Revolutions the wreath turns while it opens; 0 for no turn.' },
    flecks: { default: 22, min: 6, max: 44, about: 'Paint flecks flung off as the wreath opens.' },
    fling: { default: 1.35, min: 0.5, max: 2.2, about: 'Speed of the flung paint flecks.' },
  },
  variants: {
    autumn: {
      about: 'A russet and amber wreath with broad curling leaves for harvest and autumn scenes.',
      colors: ['#c9491f', '#6f2413', '#e8a52c', '#ffe6a4'],
      params: { count: 10, breadth: 0.4, curl: 0.44, length: 1.12, flecks: 30 }, speed: 1.1,
    },
    mini: {
      about: 'A small, quick wreath for pickups and small markers.',
      scale: 0.72, params: { count: 9, radius: 0.68, length: 0.8, breadth: 0.24, flecks: 14 }, speed: 1.3,
    },
    spring: {
      about: 'A bright green wreath of many slender leaves opening slowly like fresh shoots.',
      colors: ['#5fb83f', '#256e3c', '#c6e86a', '#f7ffd8'],
      params: { count: 16, length: 1.3, breadth: 0.26, curl: 0.3, turns: 0.65 }, speed: 0.85,
    },
    gilded: {
      about: 'A gold-leaf wreath with straight, formal blades and only a few glints for noble or reward moments.',
      colors: ['#c98a1a', '#6a3c0c', '#f4d77a', '#fff3cc'],
      params: { curl: 0.12, breadth: 0.34, flecks: 8, turns: 0.15 }, speed: 0.95,
    },
  },
  build(fx) {
    draw(fx, false);
  },
  reduced(fx) {
    draw(fx, true);
  },
});
