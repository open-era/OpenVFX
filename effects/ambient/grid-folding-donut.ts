import { defineEffect } from '../../core/index.ts';

const PI = Math.PI;
const duration = 3.6;

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

// Each thread keeps its coordinates on the sheet. First join the long edges,
// then curve the tube's axis into a circle, keeping the open arc centred.
function weave(radius: number, tube: number, columns: number, rows: number, stroke: number,
  tilt: number, join: number, bank: number, intensity: number, calm: boolean, lean: number, twist: number) {
  const nx = Math.round(columns);
  const ny = Math.round(rows);
  const strands = [];
  const weight = stroke * Math.sqrt(intensity);
  let last = -1;
  let roll = 0, bend = 0, arc = 0, spine = 0, offset = 0, extent = 0;
  let ct = 1, st = 0, cb = 1, sb = 0, spin = 0;

  function project(x: number, y: number, u: number): [number, number, number] {
    if (last !== u) {
      last = u;
      roll = calm ? 1 : smooth((u / join - 0.14) / 0.48);
      bend = calm ? 1 : smooth((u / join - 0.46) / 0.54);
      arc = PI * bend;
      spine = (1 - bend) * 1.44 / Math.max(0.0001, arc) + bend;
      offset = spine * (1 + Math.cos(arc)) * 0.5;
      const pitch = 0.18 + (tilt - 0.18) * bend;
      ct = Math.cos(pitch);
      st = Math.sin(pitch);
      // Each sheet settles at its own slight lean and turns a little more or less as it closes (the seed).
      const angle = (bank + lean) * (0.5 + 0.5 * bend);
      cb = Math.cos(angle);
      sb = Math.sin(angle);
      spin = calm ? 0 : 0.42 * twist * smooth((u - join + 0.1) / 0.31);
      const release = smooth((u - 0.8) / 0.16);
      extent = radius * (1 - release) * (0.8 + 0.2 * smooth(u / 0.1));
    }
    const v = PI * y * roll;
    const radial = roll === 0 ? 0.86 * y : (0.86 * (1 - roll) / (PI * roll) + tube) * Math.sin(v);
    const depth = tube * (Math.cos(v) - 1 + roll);
    const a = arc * x + spin;
    const px = bend === 0 ? 1.44 * x : (spine + radial) * Math.sin(a);
    const ry = (spine + radial) * Math.cos(a) - offset;
    // The sheet rolls into a tube around the depth axis, then the tube's axis bends into a
    // ring in its own plane. Pitch turns that ring out of the screen plane and bank spins
    // it around the view axis, so the wire sculpture keeps real depth at every moment.
    const py = ry * ct - depth * st;
    const pz = ry * st + depth * ct;
    return [extent * (px * cb - py * sb), extent * (px * sb + py * cb), extent * pz];
  }

  const alpha = (u: number) => 1 - smooth((u - 0.92) / 0.04);
  const width = (u: number) => weight * smooth(u / 0.07) * (1 - smooth((u - 0.85) / 0.11));
  // The back of the tube is finer than the near weave. Shortening one of
  // each pair of joining edges avoids double-bright lines along the weld.
  for (let j = 0; j <= ny; j++) {
    const y = 2 * j / ny - 1;
    const border = j === 0 || j === ny;
    const far = Math.abs(y) > 0.5;
    strands.push({
      name: border ? 'seams' : 'rails', dur: duration, alpha, segments: 20, taper: () => 1,
      path: (s: number, u: number) => project(2 * s - 1, y, u),
      width: (u: number) => width(u) * (border ? 1.55 : far ? 0.7 : 1.05)
        * (j === 0 ? (calm ? 0 : 1 - smooth((u / join - 0.53) / 0.09)) : 1),
      color: border ? 'accent' as const : far ? 'secondary' as const : 'primary' as const,
      glow: border ? 0.45 : 0.18,
    });
  }
  for (let i = 0; i <= nx; i++) {
    const x = 2 * i / nx - 1;
    const end = i === 0 || i === nx;
    strands.push({
      name: end ? 'cuffs' : 'ribs', dur: duration, alpha, segments: 12,
      path: (s: number, u: number) => project(x, 2 * s - 1, u),
      width: (u: number) => width(u) * (end ? 1.7 - 0.75 * (calm ? 1 : smooth((u - join) / 0.08)) : 1.08)
        * (i === 0 ? (calm ? 0 : 1 - smooth((u / join - 0.95) / 0.05)) : 1),
      taper: (s: number) => end ? 1 : 0.62 + 0.56 * Math.sin(PI * s),
      color: end ? 'core' as const : ['secondary', 'accent', 'secondary'] as const,
      glow: end ? 0.6 : 0.14,
    });
  }
  return strands;
}

export default defineEffect({
  id: 'ambient.grid-folding-donut',
  title: 'Flat grid folding into a donut',
  category: 'ambient',
  use: 'Centre the wire grid on a puzzle or portal as a flat map rolls up and closes into a torus.',
  find: {
    en: ['flat grid folding donut', 'wireframe torus', 'plane curls into a cylinder', 'topology morph', 'mesh wraps into a doughnut', 'joining opposite edges'],
    zh: ['平面网格折成甜甜圈', '线框环面', '网格卷成圆筒', '拓扑变形', '对边粘合'],
  },
  events: ['spell.cast'],
  timing: 'once', duration, extent: 2.65, extentMax: 3.5,
  kind: 'deform', objects: [],
  params: {
    radius: { default: 1.45, min: 1, max: 1.85, about: 'Radius of the finished ring along the tube axis.' },
    tube: { default: 0.34, min: 0.23, max: 0.44, about: 'Tube radius as a fraction of the ring radius.' },
    columns: { default: 16, min: 10, max: 20, about: 'Number of cells along the curling spine.' },
    rows: { default: 8, min: 5, max: 10, about: 'Number of cells around the tube.' },
    stroke: { default: 0.068, min: 0.043, max: 0.09, about: 'Line width in units before the seams are reinforced.' },
    tilt: { default: 0.68, min: 0.38, max: 0.94, about: 'Viewing angle in radians from face-on at closure.' },
    join: { default: 0.68, min: 0.54, max: 0.77, about: 'Fraction of the play when the two cuffs meet.' },
    bank: { default: -0.21, min: -0.5, max: 0.5, about: 'Angle of the joined ring on screen in radians.' },
  },
  variants: {
    blueprint: { about: 'Fine blue drafting lines form a broad, nearly face-on loop.', colors: ['#40bcff', '#2053b1', '#7affec'], params: { tilt: 0.4, tube: 0.24, columns: 20, stroke: 0.05 } },
    bracelet: { about: 'A chunky gold lattice fastens like a tilted bracelet.', colors: ['#ffad34', '#b24a27', '#ffe78c'], params: { columns: 10, rows: 6, tube: 0.42, tilt: 0.88, bank: 0.42, stroke: 0.084 } },
    quickLink: { about: 'A small sparse grid closes early for a quick link cue.', speed: 1.55, params: { radius: 1.08, join: 0.55, columns: 12, rows: 5, bank: 0.16 } },
  },
  build(fx) {
    const { radius, tube, columns, rows, stroke, tilt, join, bank } = fx.p as Record<'radius' | 'tube' | 'columns' | 'rows' | 'stroke' | 'tilt' | 'join' | 'bank', number>;
    for (const strand of weave(radius, tube, columns, rows, stroke, tilt, join, bank, fx.intensity, false, fx.rand.range(-0.1, 0.1), fx.rand.range(0.8, 1.2))) fx.ribbon(strand);
    fx.sound('hit', { at: join * duration, volume: 0.38 });
    fx.signal('joined', join * duration);
  },
  reduced(fx) {
    const { radius, tube, columns, rows, stroke, tilt, join, bank } = fx.p as Record<'radius' | 'tube' | 'columns' | 'rows' | 'stroke' | 'tilt' | 'join' | 'bank', number>;
    for (const strand of weave(radius, tube, columns, rows, stroke, tilt, join, bank, fx.intensity, true, fx.rand.range(-0.1, 0.1), 1)) fx.ribbon(strand);
    fx.sound('hit', { at: join * duration, volume: 0.38 });
    fx.signal('joined', join * duration);
  },
});
