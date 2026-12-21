import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fleecePuddleRow, soakedFleece } from '../../shapes/water-fleece-drip-line.ts';

type Params =
  | 'count'
  | 'span'
  | 'fleeceDrop'
  | 'fleeceBreadth'
  | 'sag'
  | 'sway'
  | 'dripRate'
  | 'puddleRadius'
  | 'depth';

// Two seconds loops cleanly in both 15 fps (toon) and 12 fps (pixel); the longest particle life divides it.
const PERIOD = 2;
const RELEASE = 0.55;
const LINE_Y = 1.3;
const GROUND_Y = -1.32;
/** Fraction of the fleece quad height from its centre up to the line it hangs from. */
const ATTACH_UV = 0.84;

interface Hang {
  x: number;
  z: number;
  w: number;
  len: number;
  attach: number;
  lag: number;
  phase: number;
  tilt: number;
  rot: number;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, span, fleeceDrop, fleeceBreadth, sag, sway, dripRate, puddleRadius, depth } = fx.p;
  const n = Math.max(2, Math.round(count));
  const soft = fx.look.edge > 0.2;
  const lightBg = fx.look.backdrop === 'light';
  const swayNow = calm ? sway * 0.25 : sway;

  const halfSpan = span * 0.5;
  const spacing = span / n;
  const cordSag = 0.07 + 0.11 * sag;
  const lineHalf = halfSpan + 0.34;
  const lineAt = (x: number): number => {
    const s = Math.min(1, Math.max(0, (x + lineHalf) / (2 * lineHalf)));
    return LINE_Y - cordSag * 4 * s * (1 - s);
  };

  const closeFleece = { size: keys([0, 1], [0.22, 1], [1, 0]) };
  const closeLine = { size: keys([0, 1], [0.25, 1], [0.88, 0]), alpha: keys([0, 1], [0.35, 1], [0.85, 0]) };
  const closePuddle = { size: keys([0, 1], [0.18, 1], [1, 0]) };
  const closeParticles = { size: keys([0, 1], [0.25, 1], [1, 0]) };

  // Seeded layout of the hanging row: each fleece sits a little in front or behind the line.
  const hangs: Hang[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) * 0.5) * spacing + fx.rand.range(-0.04, 0.04) * spacing;
    const across = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    const z = across * depth + fx.rand.range(-0.12, 0.12) * depth;
    const w = Math.min(fleeceBreadth, spacing * 0.62) * fx.rand.range(0.88, 1.08);
    hangs.push({
      x,
      z,
      w,
      len: fleeceDrop * fx.rand.range(0.84, 1.06),
      attach: lineAt(x),
      lag: fx.rand.range(0, TAU),
      phase: fx.rand.next(),
      tilt: fx.rand.range(0.95, 1.05),
      rot: fx.rand.range(-0.07, 0.07),
    });
  }
  const order = [...hangs].sort((a, b) => a.z - b.z);
  let bottomSum = 0;
  for (const h of hangs) bottomSum += h.attach - h.len * 0.94 * (1 + h.z * 0.14);
  const meanBottom = bottomSum / n;
  const gap = Math.max(0.35, meanBottom - GROUND_Y);
  const fallTime = 0.45;
  const v0 = 0.4;
  const fallG = 2 * (gap - v0 * fallTime) / (fallTime * fallTime);

  // ---- 1. One row of ground puddles under the dripping fleeces, with slow ripple rings.
  const outerCenter = (n - 1) * spacing * 0.5;
  const puddlePad = puddleRadius * 1.08;
  fx.shape(fleecePuddleRow, {
    name: 'puddles',
    space: 'ground',
    pos: [0, GROUND_Y],
    size: [outerCenter + puddlePad, puddlePad],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft && !lightBg ? 0.22 : 0,
    p: {
      halfW: outerCenter + puddlePad,
      halfH: puddlePad,
      count: n,
      spread: outerCenter,
      radius: puddleRadius,
      ripple: 0.85,
      sheen: 0.7,
      phase: fx.rand.next(),
      seed: fx.rand.next(),
    },
    close: closePuddle,
  });

  // ---- 2. The line the soaked fleeces hang from, bowed under their weight.
  const linePoint = (s: number, u: number): [number, number] => {
    const t = Math.min(1, Math.max(0, s));
    const x = -lineHalf + 2 * lineHalf * t;
    const tremble = Math.sin(u * TAU + t * 2.4) * 0.012 * (calm ? 0.3 : 1);
    return [x, LINE_Y - cordSag * 4 * t * (1 - t) + tremble];
  };
  fx.ribbon({
    name: 'line',
    path: (s, u) => linePoint(s, u),
    head: 1,
    tail: 0,
    width: 0.075,
    taper: (s) => 0.55 + 0.45 * Math.pow(Math.sin(Math.min(1, Math.max(0, s)) * Math.PI), 0.3),
    color: ['secondary', 'primary', 'accent'],
    alpha: 1,
    glow: soft && !lightBg ? 0.32 : 0,
    segments: 28,
    close: closeLine,
  });

  // ---- 3. The row of soaked fleeces, far ones first, each bowing and dripping on its own beat.
  for (const h of order) {
    const depthScale = 1 + h.z * 0.14;
    const rx = (h.w / 0.68) * depthScale;
    const ry = (h.len / 1.70) * depthScale;
    const posY = h.attach - ATTACH_UV * ry;
    const shag = fx.rand.range(0.78, 1.0);
    fx.shape(soakedFleece, {
      name: 'fleeces',
      pos: [h.x, posY],
      size: [rx, ry],
      rot: h.rot,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft && !lightBg ? 0.16 : 0,
      p: {
        sag: (u) => sag * (0.9 + 0.1 * Math.sin(u * TAU + h.lag * 1.3)),
        flare: h.tilt,
        shag,
        wet: 0.55 + 0.4 * sag,
        sheen: 0.72,
        sway: (u) => Math.sin(u * TAU + h.lag) * swayNow * (0.78 + 0.22 * Math.sin(u * TAU * 2 + h.lag * 0.7)),
        phase: h.phase,
        drip: (u) => 0.5 - 0.5 * Math.cos(u * TAU + h.lag),
      },
      close: closeFleece,
    });
  }

  // ---- 4. Drops streaming from each soaked fleece belly into its puddle below.
  const rateEach = (dripRate / n) * fx.intensity;
  if (rateEach > 0) {
    for (const h of hangs) {
      const depthScale = 1 + h.z * 0.14;
      const bottomY = h.attach - h.len * 0.94 * depthScale;
      const halfDripW = h.w * 0.62 * depthScale;
      fx.sprites({
        name: 'drops',
        sprite: 'drop',
        rate: rateEach,
        life: [0.36, 0.5],
        from: { shape: 'line', from: [h.x - halfDripW, bottomY], to: [h.x + halfDripW, bottomY + 0.02] },
        flight: { from3d: { shape: 'sphere', at: [h.x, bottomY, h.z], r: Math.max(0.07, h.w * 0.45) }, tilt: 0.14, dragZ: 0.2 },
        dir: -Math.PI / 2,
        spread: 0.16,
        speed: [0.25, 0.55],
        gravity: fallG,
        drag: 0.08,
        size: [0.078, 0.13],
        aspect: [1.1, 1.5],
        rot: 'velocity',
        sizeOver: keys([0, 0.14], [0.18, 1], [0.84, 0.85], [1, 0]),
        alphaOver: fade(0.06, 0.24),
        color: ['core', 'primary', 'secondary'],
        glow: soft ? (lightBg ? 0.28 : 0.85) : 0.16,
        close: closeParticles,
      });
    }
  }

  fx.sound('rain', { loop: true, volume: 0.32, pitch: 0.9 + 0.1 * sag });
}

export default defineEffect({
  id: 'water.fleece-drip-line',
  title: 'Wet fleeces dripping in line',
  category: 'water',
  kind: 'drops',
  objects: ['line', 'fleeces'],
  use: 'Place along a drying line or wash yard to show a row of rain-soaked fleeces hung side by side, each bowing under its water load and dripping into its own puddle.',
  find: {
    en: ['wet fleeces dripping in line', 'soaked wool pelts on a line', 'drying wool fleeces dripping', 'row of dripping fleeces', 'washed fleeces hung to dry', 'wet wool line'],
    zh: ['湿羊毛滴成一排', '挂晒滴水羊毛', '淋湿的羊皮排排滴', '湿羊毛挂晒滴水'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 2.25,
  center: [0, -0.25],
  extentMax: 2.95,
  elemental: true,
  params: {
    count: { default: 4, min: 2, max: 5, about: 'How many soaked fleeces hang along the line.' },
    span: { default: 3.5, min: 2.4, max: 4.6, about: 'Width of the line the fleeces are strung across, in units.' },
    fleeceDrop: { default: 1.5, min: 1.1, max: 1.85, about: 'Hanging length of each soaked fleece from the line to its lowest dripping tip, in units.' },
    fleeceBreadth: { default: 0.46, min: 0.34, max: 0.6, about: 'Half-width of each woolly fleece, in units.' },
    sag: { default: 0.58, min: 0.15, max: 1, about: 'How heavily each soaked fleece bows and stretches under its water load.' },
    sway: { default: 0.18, min: 0.04, max: 0.45, about: 'Sideways wet sway of the hanging fleece bellies on the line.' },
    dripRate: { default: 20, min: 4, max: 46, about: 'Drops falling from the row of fleece bellies per second.' },
    puddleRadius: { default: 0.42, min: 0.26, max: 0.58, about: 'Radius of the puddle under each dripping fleece, in units.' },
    depth: { default: 0.5, min: 0.15, max: 0.85, about: 'Front-to-back stagger of the hanging row, so nearer fleeces and their drips stand out larger.' },
  },
  variants: {
    monsoon: {
      about: 'Five heavy sodden fleeces bow low and pour dense drips into wide puddles after a downpour.',
      colors: ['#6f8fb8', '#22324c', '#b9e6ff'],
      params: { count: 5, span: 4.3, fleeceDrop: 1.78, fleeceBreadth: 0.56, sag: 0.95, sway: 0.34, dripRate: 44, puddleRadius: 0.56, depth: 0.75 },
      speed: 1.12,
    },
    freshWashed: {
      about: 'Three freshly rinsed fleeces hang light and sparse, letting go a slow trickle into small puddles.',
      colors: ['#d9a441', '#6b4a1e', '#ffe9a8'],
      params: { count: 3, span: 2.6, fleeceDrop: 1.25, fleeceBreadth: 0.38, sag: 0.2, sway: 0.1, dripRate: 6, puddleRadius: 0.28, depth: 0.2 },
      speed: 0.82,
    },
    dryingLine: {
      about: 'Five narrow fleeces hang in a tight long row, half-dry and dripping gently onto a line of little puddles.',
      colors: ['#c97a4a', '#5a2c1c', '#ffd0a0'],
      params: { count: 5, span: 4.4, fleeceDrop: 1.2, fleeceBreadth: 0.36, sag: 0.32, sway: 0.12, dripRate: 14, puddleRadius: 0.3, depth: 0.35 },
    },
    icyRinse: {
      about: 'Four deep-bowed icy fleeces drip fast and cold into small glossy puddles in a wintry rinse.',
      colors: ['#7fc8e8', '#255378', '#e2fbff'],
      glow: 0.65,
      params: { count: 4, span: 3.1, fleeceDrop: 1.65, fleeceBreadth: 0.44, sag: 0.82, sway: 0.22, dripRate: 36, puddleRadius: 0.34, depth: 0.6 },
      speed: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
