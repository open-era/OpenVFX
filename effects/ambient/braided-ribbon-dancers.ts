import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { braidDancer, braidFloor, braidKnot } from '../../shapes/ambient-braided-ribbon-dancers.ts';

type Control = 'span' | 'sag' | 'sway' | 'depth' | 'weaves' | 'strand' | 'dancerHeight' | 'swayCycles' | 'tassel' | 'motes';

/** Both versions share one builder; `calm` is the reduced-motion one: the dancers barely rock and the braid barely sways. */
function make(fx: Fx<Control>, calm: boolean): void {
  const span = fx.p.span;
  const sag = fx.p.sag;
  const sway = fx.p.sway;
  const depth = fx.p.depth;
  const weaves = Math.max(2, Math.round(fx.p.weaves));
  const strand = fx.p.strand;
  const H = fx.p.dancerHeight;
  const cycles = Math.max(1, Math.round(fx.p.swayCycles));
  const tassel = fx.p.tassel;
  const moteRate = fx.p.motes;

  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const amp = calm ? 0.22 : 1;
  const phase = TAU * fx.rand.next();
  const weaveShift = fx.rand.range(0, TAU / 3);

  // The dancers stand upright on the floor at x = +-span/2, left one a little toward the viewer and right one a little
  // back, so the braid strung between them runs through space on a slight diagonal.
  const halfW = 0.46 * H;
  const halfH = 0.5 * H;
  const zD = 0.26;
  const closeRibbon = { size: keys([0, 1], [0.18, 0.94], [0.58, 0]), alpha: keys([0, 1], [0.22, 1], [0.58, 0]) };
  const closeShape = { size: keys([0, 1], [0.16, 0.94], [0.56, 0]) };
  // The floor shape's pools are laid out in effect units inside its quad, so the same curve scales them with the quad.
  const shrinkPool = keys([0, 1], [0.2, 1], [0.56, 0]);

  const beat = (side: number, u: number): number => TAU * cycles * u + phase + (side > 0 ? 0.85 : 0);
  const rot = (side: number, u: number): number => side * 0.06 * amp * Math.sin(beat(side, u));
  const shift = (side: number, u: number): number => 0.035 * amp * Math.sin(beat(side, u) + 0.9);

  // World position of the hand that holds the ribbon end; the shape's raised hand sits at local uv (0.80, 0.62).
  const grip = (side: number, u: number): Vec3 => {
    const r = rot(side, u);
    const cx = side * span * 0.5 + shift(side, u);
    const lx = -side * 0.80 * halfW;
    const ly = 0.62 * halfH;
    return [cx + Math.cos(r) * lx - Math.sin(r) * ly, 0.5 * H + Math.sin(r) * lx + Math.cos(r) * ly, -side * zD];
  };

  // The braid's centreline: pinned at the two grips, sagging in the middle and swaying in x, y and depth.
  const center = (s: number, u: number): Vec3 => {
    const a = grip(-1, u);
    const b = grip(1, u);
    const e = Math.sin(Math.PI * s);
    const w = TAU * cycles * u + phase;
    const sx = sway * amp * e * (0.62 * Math.sin(w - 2.3 * s) + 0.22 * Math.sin(2 * w - 3.1 * s + 0.6));
    const sy = -sag * Math.pow(e, 1.05)
      + amp * e * ((0.32 * sway + 0.52 * depth) * Math.sin(w - 1.75 * s + 0.4) + 0.12 * depth * Math.sin(2 * w - 3 * s));
    const sz = depth * amp * e * (Math.sin(w - 1.15 * s) + 0.22 * Math.sin(2 * w - 2.6 * s + 1.3));
    return [a[0] + (b[0] - a[0]) * s + sx, a[1] + (b[1] - a[1]) * s + sy, a[2] + (b[2] - a[2]) * s + sz];
  };

  // Strand k of the three-strand plait: offset around the centreline's normal plane in up and depth.
  const strandPoint = (idx: number, s: number, u: number): Vec3 => {
    const p = center(s, u);
    const h = 0.005;
    const p0 = center(Math.max(0, s - h), u);
    const p1 = center(Math.min(1, s + h), u);
    let tx = p1[0] - p0[0];
    let ty = p1[1] - p0[1];
    let tz = p1[2] - p0[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    // Up-ish normal perpendicular to the tangent, then the depth normal across both.
    let ux = -ty;
    let uy = tx;
    const ul = Math.hypot(ux, uy) || 1;
    ux /= ul;
    uy /= ul;
    const dxn = -tz * uy;
    const dyn = tz * ux;
    const dzn = tx * uy - ty * ux;
    const rB = strand * 0.85 * Math.pow(Math.sin(Math.PI * s), 0.42);
    const th = TAU * weaves * s + (idx * TAU) / 3 + weaveShift;
    const sn = Math.sin(th) * rB;
    const cs = Math.cos(th) * rB;
    return [p[0] + ux * sn + dxn * cs, p[1] + uy * sn + dyn * cs, p[2] + dzn * cs];
  };

  // 1. Floor contact: small pools under the dancers and a slim pool under the sagging braid, following its sway.
  const footX = 0.195 * H;
  const footY = footX * 0.44;
  const poolSoft = footY * 1.05;
  const floorX = span * 0.5 + footX + poolSoft + 0.12;
  const floorY = Math.max(zD + footY + poolSoft, depth * 1.25 + footY * 0.46 + poolSoft * 0.7) + 0.12;
  fx.shape(braidFloor, {
    name: 'shadows',
    space: 'ground',
    pos: [0, 0],
    size: [floorX, floorY],
    color: 'secondary',
    color2: 'primary',
    glow: soft ? 0.1 : 0,
    p: {
      sep: span * 0.5,
      dz: zD,
      footX,
      footY,
      len: Math.max(0.3, Math.abs(grip(1, 0)[0] - grip(-1, 0)[0]) * 0.95),
      bx: (u: number) => (grip(-1, u)[0] + grip(1, u)[0]) * 0.5,
      bz: (u: number) => -center(0.5, u)[2],
      soft: poolSoft,
    },
    close: {
      size: shrinkPool,
      p: { sep: shrinkPool, dz: shrinkPool, footX: shrinkPool, footY: shrinkPool, len: shrinkPool, bx: shrinkPool, bz: shrinkPool, soft: shrinkPool },
    },
  });

  // 2. The two dancers, upright in the scene at opposite ends of the braid.
  for (const side of [-1, 1]) {
    fx.shape(braidDancer, {
      name: 'dancers',
      facing: 'upright',
      pos: (u: number): Vec3 => [side * span * 0.5 + shift(side, u), 0.5 * H, -side * zD],
      rot: (u: number) => rot(side, u),
      size: [halfW, halfH],
      color: side < 0 ? 'primary' : 'secondary',
      color2: 'accent',
      color3: 'core',
      glow: soft ? 0.03 : 0,
      p: { flip: -side, swing: (u: number) => Math.sin(beat(side, u) + 0.5) * amp },
      close: closeShape,
    });
  }

  // 3. The braid: three woven strands, each with its own role gradient along the band.
  const strandColors: readonly (readonly Role[])[] = [
    ['secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary'],
    ['primary', 'accent', 'core', 'primary', 'secondary', 'accent', 'primary'],
    ['accent', 'secondary', 'primary', 'core', 'primary', 'secondary', 'accent'],
  ];
  for (let idx = 0; idx < 3; idx++) {
    fx.ribbon({
      name: 'braid',
      path: (s: number, u: number) => strandPoint(idx, s, u),
      segments: 60,
      width: strand,
      taper: (s: number) => 0.5 + 0.5 * Math.pow(Math.sin(Math.PI * s), 0.35),
      color: strandColors[idx]!,
      glow: soft ? 0.3 : 0.15,
      close: closeRibbon,
    });
  }

  // 4. Tassels hanging from each grip, swinging with the braid.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const sgn = j === 0 ? -1 : 1;
      fx.ribbon({
        name: 'tassels',
        path: (s: number, u: number): Vec3 => {
          const g = grip(side, u);
          const w = TAU * cycles * u + phase + (side > 0 ? 0.8 : 0) + j * 1.3;
          const len = tassel * (j === 0 ? 0.82 : 1);
          const x = g[0] + sgn * 0.085 * s
            + amp * s * (0.14 * tassel + 0.22 * sway) * (Math.sin(w - s * 2.2) + 0.22 * Math.sin(2 * w - s * 1.4));
          const z = g[2] + sgn * 0.05 * s + amp * s * (0.18 * tassel + 0.2 * depth) * Math.sin(w + 0.9 - s * 1.9);
          return [x, g[1] - len * (0.62 * s + 0.38 * s * s), z];
        },
        segments: 12,
        width: strand * 0.78,
        taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.45) * (1.12 - 0.5 * s),
        color: ['accent', 'core', 'accent'],
        glow: soft ? 0.32 : 0.1,
        close: closeRibbon,
      });
    }
  }

  // 5. The wrapped knots that bind the three strands at each grip.
  const knotSize = strand * 1.5;
  for (const side of [-1, 1]) {
    fx.shape(braidKnot, {
      name: 'grips',
      facing: 'upright',
      pos: (u: number): Vec3 => grip(side, u),
      size: knotSize,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: soft ? 0.35 : 0.1,
      p: { glint: (u: number) => 0.5 + 0.5 * Math.sin(TAU * cycles * u + phase + side + weaveShift), flip: -side },
      close: closeShape,
    });
  }

  // 6. Glitter motes drifting off the braid through the volume between the dancers, rising on buoyant gravity.
  if (moteRate > 0) {
    const across = Math.abs(grip(1, 0)[0] - grip(-1, 0)[0]);
    fx.field({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate * fx.intensity,
      life: [0.5, 1],
      from3d: { shape: 'box', at: [0, 0.82 * H, 0], w: across * 1.08 + 0.3, h: 0.55 * H, d: 0.9 },
      speed: [0.04, 0.16],
      gravity: -0.14,
      drag: 0.55,
      flow: { strength: 0.07, scale: 0.55, scroll: 0.9, z: 0.04 },
      size: [0.038 * k, 0.075 * k],
      sizeOver: keys([0, 0.18], [0.2, 1], [0.74, 0.86], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 0.9], [0.68, 0.85], [1, 0]),
      color: ['accent', 'core', 'primary'],
      glow: 0.8,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  fx.sound('wind', { loop: true, pitch: 1.1, volume: 0.16 });
}

export default defineEffect({
  id: 'ambient.braided-ribbon-dancers',
  title: 'Braided ribbon between dancers',
  category: 'ambient',
  use: 'Place on the floor midway between two dancers to hang a three-strand braided ribbon from their raised hands as it sways and billows.',
  find: {
    en: ['braided ribbon swaying between dancers', 'three strand braid held at both ends', 'woven ribbon dance duet', 'plait between two dancers', 'festival braid garland'],
    zh: ['舞者之间摇曳的编织彩带', '双人拉着的三股辫丝带', '舞者手中的辫带', '飘动的编织长带'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.6,
  extent: 2.95,
  extentMax: 3.6,
  center: [0, 1.0],
  kind: 'strips',
  objects: ['dancers'],
  params: {
    span: { default: 3.6, min: 2.6, max: 4.4, about: 'Distance between the two dancers in units.' },
    sag: { default: 0.42, min: 0.1, max: 0.8, about: 'How far the middle of the braid hangs below the hands.' },
    sway: { default: 0.34, min: 0.08, max: 0.62, about: 'Sideways swing of the middle of the braid in units.' },
    depth: { default: 0.5, min: 0.15, max: 0.9, about: 'How far the braid bows toward and away from the viewer, lifting its middle.' },
    weaves: { default: 4, min: 3, max: 7, about: 'Number of braid crossings along the span, rounded to a whole number.' },
    strand: { default: 0.14, min: 0.085, max: 0.19, about: 'Full width of each braided strand in units.' },
    dancerHeight: { default: 1.95, min: 1.6, max: 2.4, about: 'Height of each dancer from the floor to the crown.' },
    swayCycles: { default: 1, min: 1, max: 3, about: 'Whole sway cycles per loop, rounded to a whole number.' },
    tassel: { default: 0.5, min: 0.2, max: 0.75, about: 'Length of the tassels hanging from each grip in units.' },
    motes: { default: 12, min: 0, max: 30, about: 'Glitter motes drifting off the braid per second; 0 for none.' },
  },
  variants: {
    festival: {
      about: 'A lively festival garland in hot pink and gold, woven tighter and swaying faster with plenty of glitter.',
      colors: ['#ff3d6e', '#9c1749', '#ffc247', '#fff3c9'],
      params: { weaves: 7, swayCycles: 2, motes: 26, tassel: 0.64, sway: 0.56, sag: 0.38 },
    },
    silkDuet: {
      about: 'A slow, long aqua duet with a deep sagging braid, slender strands and a few drifting motes.',
      colors: ['#7fe3ff', '#2d5f9e', '#d6b4ff', '#f4fbff'],
      speed: 0.7,
      params: { span: 4, sag: 0.72, sway: 0.5, depth: 0.74, weaves: 4, strand: 0.11, dancerHeight: 2.2, swayCycles: 1, tassel: 0.68, motes: 4 },
    },
    puppetShow: {
      about: 'Small bright paper-cut dancers hold a short green and gold braid with a quick sway and no motes.',
      colors: ['#8dff9a', '#1f6b4f', '#ffe066', '#f7fff0'],
      scale: 0.72,
      params: { span: 2.7, sag: 0.3, dancerHeight: 1.72, weaves: 4, tassel: 0.26, motes: 0 },
    },
    nightBraid: {
      about: 'A deep violet night braid with a wide bowing sway, thick strands and dense golden glitter.',
      colors: ['#9b7bff', '#32206e', '#ffcf5a', '#fff4d6'],
      params: { swayCycles: 3, weaves: 6, depth: 0.84, motes: 22, tassel: 0.58, sway: 0.6, strand: 0.18 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
