import { defineEffect } from '../../core/index.ts';

function smooth(t: number) {
  const s = Math.max(0, Math.min(1, t));
  return s * s * (3 - 2 * s);
}

export default defineEffect({
  id: 'ambient.iron-dust-on-turf',
  title: 'Iron dust aligning on turf',
  category: 'ambient',
  use: 'Place on a grassy patch to reveal the direction of a buried magnetic field as iron filings turn and link into rows.',
  find: {
    en: ['iron dust aligned on turf', 'magnetic filings on grass', 'metal grains line up on a lawn', 'magnetized iron powder', 'field lines in grass'],
    zh: ['草坪上排列的铁粉', '草地上的铁屑', '磁场使铁粉对齐', '草地磁力线'],
  },
  events: ['charge.release'],
  timing: 'once', duration: 1.85, extent: 2.15, extentMax: 2.85,
  kind: 'grains', objects: ['turf'],
  params: {
    radius: { default: 1.65, min: 1.2, max: 2.12, about: 'Radius of the grassy patch in ground units.' },
    rows: { default: 5, min: 3, max: 7, about: 'Number of parallel chains that form in the dust.' },
    grains: { default: 10, min: 7, max: 14, about: 'Filings across the longest chain.' },
    bearing: { default: 0.36, min: -1.5, max: 1.5, about: 'Direction of the field in radians across the grass.' },
    thickness: { default: 0.108, min: 0.066, max: 0.135, about: 'Width of the iron flakes in ground units.' },
    bladeHeight: { default: 0.37, min: 0.21, max: 0.53, about: 'Length of the grass blades around the filings.' },
    settle: { default: 0.3, min: 0.16, max: 0.44, about: 'Fraction of the play each filing takes to turn into line.' },
  },
  variants: {
    lawn: {
      about: 'Fine silver powder settles on a short green lawn.',
      params: { bladeHeight: 0.23, grains: 14, thickness: 0.073, rows: 6 },
      colors: ['#92a8bd', '#465368', '#c6d9e7'], parts: { turf: { colors: ['#77b549', '#357342', '#b1dc58'] } },
    },
    compass: {
      about: 'Three thick chains swing north in tall grass to point out a hidden passage.',
      params: { bearing: 1.45, bladeHeight: 0.5, thickness: 0.11, grains: 7, rows: 3, settle: 0.42 },
    },
    rust: {
      about: 'Coarse red flakes snap diagonally across a small patch of dry grass.',
      colors: ['#c46b3a', '#743831', '#efb861'], speed: 1.25,
      params: { bearing: -0.76, radius: 1.35, grains: 8, settle: 0.17 },
    },
  },
  build(fx) {
    const { radius, rows, grains, bearing, thickness, bladeHeight, settle } = fx.p as Record<
      'radius' | 'rows' | 'grains' | 'bearing' | 'thickness' | 'bladeHeight' | 'settle', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const cos = Math.cos(bearing), sin = Math.sin(bearing);
    const motion = fx.reduced ? 0.16 : 1;
    const dur = fx.duration * 0.95;
    const tufts = Math.round(23 * k);
    // Shorter blades among the filings, with ragged clumps of longer grass at the margins.
    for (let i = 0; i < tufts; i++) {
      const a = i * 2.4 + fx.rand.range(-0.22, 0.22);
      const d = r * Math.sqrt((i + 0.5) / tufts) * fx.rand.range(0.84, 1.09);
      const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.81 - 0.11 * k;
      const tilt = fx.rand.range(-0.32, 0.32);
      const delay = fx.rand.range(0, 0.08);
      const grow = (u: number) => smooth((u - delay) / 0.12) * smooth((0.94 - delay - u) / 0.2);
      for (let leaf = -1; leaf <= 1; leaf++) {
        const h = bladeHeight * k * fx.rand.range(0.83, 1.18) * (leaf ? 0.78 : 1) * (0.48 + 0.64 * d / r);
        const lean = tilt + leaf * fx.rand.range(0.58, 0.94);
        fx.ribbon({
          name: 'turf', space: 'ground', dur, segments: 2,
          color: leaf === 1 ? ['secondary', 'secondary', 'accent'] : ['secondary', 'accent'],
          width: u => h * 0.39 * grow(u), taper: s => (1 - s) * (0.8 + 1.8 * s),
          path: (s, u) => {
            const length = s * h * grow(u);
            return [x + length * lean * (0.5 + 0.64 * s), y + length * (1 - s * 0.24 * Math.abs(lean))];
          },
        });
      }
    }

    // A front crosses the patch along the field. Each chip turns about its own centre
    // and slides sideways onto the nearest chain, then catches the light on one edge.
    const lines = Math.round(rows);
    for (let line = 0; line < lines; line++) {
      const offset = 1.18 * (line / (lines - 1) - 0.5);
      const span = Math.sqrt(0.74 - offset * offset);
      const count = Math.max(4, Math.round(grains * span * Math.sqrt(k)));
      const pitch = 2 * span / count;
      for (let j = 0; j < count; j++) {
        const along = pitch * (j + fx.rand.range(0.42, 0.58)) - span;
        const across = offset + fx.rand.range(-0.018, 0.018);
        const x = r * (cos * along - sin * across), y = r * (sin * along + cos * across);
        const dx = r * fx.rand.range(-0.16, 0.16) * motion, dy = r * fx.rand.range(-0.18, 0.18) * motion;
        const angle = bearing + fx.rand.range(-0.055, 0.055);
        const swivel = fx.rand.sign() * fx.rand.range(0.52, 1.55) * motion;
        const start = 0.2 + along * 0.12 + fx.rand.range(-0.02, 0.02) - Math.max(0, settle - 0.3) * (0.34 + 0.38 * along);
        const width = thickness * k * fx.rand.range(0.76, 1.22);
        const length = r * pitch * fx.rand.range(0.63, 0.93);
        const show = (u: number) => smooth((u - start * 0.33) / 0.13) * smooth((0.92 + along * 0.045 - u) / 0.17);
        const lock = (u: number) => smooth((u - start) / settle);
        const point = (s: number, u: number, edge: number): [number, number] => {
          const loose = 1 - lock(u);
          const theta = angle + swivel * loose;
          const l = (s - 0.5) * length * show(u) * (1 - 0.36 * loose);
          return [x + dx * loose + l * Math.cos(theta) - edge * Math.sin(theta),
            y + dy * loose + l * Math.sin(theta) + edge * Math.cos(theta)];
        };
        fx.ribbon({
          name: 'filings', space: 'ground', dur, segments: 2,
          color: ['secondary', 'primary', 'primary', 'primary'],
          path: (s, u) => point(s, u, 0), width: u => width * show(u),
          taper: s => s < 0.25 ? 0.66 + 1.36 * s : 1.1 - 0.4 * s,
        });
        fx.ribbon({
          name: 'facets', space: 'ground', dur, segments: 2, color: ['accent', 'core', 'core'],
          path: (s, u) => point(0.24 + 0.68 * s, u, 0.24 * width * show(u)),
          width: u => width * show(u) * (0.22 + 0.24 * lock(u) + 0.34 * motion * Math.exp(-650 * (u - start - settle) ** 2)),
          taper: s => 4 * s * (1 - s),
        });
      }
    }
    fx.sound('hit', { at: (0.2 + settle - 0.34 * Math.max(0, settle - 0.3)) * dur, pitch: 1.7, volume: 0.18 });
  },
});
