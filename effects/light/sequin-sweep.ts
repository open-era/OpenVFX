import { defineEffect, fade } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { foilRows, foilStar } from '../../shapes/sequin-sweep.ts';

type Controls = 'radius' | 'columns' | 'rows' | 'drape' | 'aperture' | 'slant' | 'beam' | 'travel' | 'glints' | 'flare';

function illuminate(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, columns, rows, drape, aperture, slant, beam, travel, glints, flare } = fx.p as Record<Controls, number>;
    const span = radius * Math.sqrt(fx.intensity);
    const across = Math.round(columns);
    const courses = Math.round(rows);
    const pitch = 1.78 / across;
    const seed = fx.rand.range(0, Math.PI * 2);
    const envelope = fade(0.16, 0.24);
    const open = (u: number) => envelope(Math.min(1, u / 0.96));
    const front = (u: number) => {
      const t = Math.max(-1, Math.min(1, (u - 0.47) * 2 / travel));
      return (calm ? 0.085 : 1.14) * (t + 0.075 * Math.sin(Math.PI * t));
    };
    const lattice = { columns: across, rows: courses, pitch, drape, aperture, seed, slant, front, open,
      beam: calm ? beam * 1.48 : beam };
    // Close the cups in place, rather than scaling the cloth out from under the highlights.
    const size = (u: number) => span * Math.min(1, Math.max(0, (0.96 - u) * 22));
    const alpha = fx.look.solid > 0 ? 1 : open;

    // Split the draped curtain into 3 whole-sequin panels wrapping a smooth 3D bow curve in depth
    // (keeps draw items within the 16-item budget even at max glints).
    const foldAmp = Math.max(0.14, Math.min(0.32, drape * 4.4));
    const foldZ = (x: number): number => foldAmp * Math.cos(1.85 * x);
    const foldSlope = (x: number): number => -foldAmp * 1.85 * Math.sin(1.85 * x);
    const strips = 3;
    const xBound = 0.94;
    const margin = pitch * 0.65;
    for (let k = 0; k < strips; k++) {
      const b0 = -xBound + (2 * xBound * k) / strips;
      const b1 = -xBound + (2 * xBound * (k + 1)) / strips;
      const z0 = foldZ(b0);
      const z1 = foldZ(b1);
      const xm = (b0 + b1) * 0.5;
      const zm = (z0 + z1) * 0.5;
      const dx = b1 - b0;
      const dz = z1 - z0;
      const chord = Math.hypot(dx, dz) || dx;
      const nx = -dz / chord;
      const nz = dx / chord;
      const xHalfLocal = dx * 0.5 + margin;
      // Match strip width to the tilted chord projection so seams align cleanly in 3D without slicing any disc.
      const xHalf3d = Math.hypot(xHalfLocal, xHalfLocal * (dz / dx));
      const xMin = k === 0 ? -2 : b0;
      const xMax = k === strips - 1 ? 2 : b1;
      const stripSize = [
        (u: number) => size(u) * xHalf3d,
        size,
      ] as const;
      const stripParams = { ...lattice, xCenter: xm, xHalf: xHalfLocal, xMin, xMax };
      fx.shape(foilRows, {
        name: 'sequins', size: stripSize, alpha,
        pos: [span * xm, 0, span * zm],
        facing: [nx, 0, nz],
        color: 'secondary', color2: 'primary', color3: 'accent',
        glow: 0, p: { ...stripParams, reflection: 0 },
      });
      fx.shape(foilRows, {
        name: 'gleam', size: stripSize, alpha,
        pos: [span * xm + nx * 0.02, 0, span * zm + nz * 0.02],
        facing: [nx, 0, nz],
        color: 'primary', color2: 'accent', color3: 'core',
        glow: calm ? 0.06 : 0.15, p: { ...stripParams, reflection: 1 },
      });
    }

    // Choose a different row for each catch along the sweep, with a slight bias to the upper lip.
    const count = Math.round(glints * Math.sqrt(fx.intensity) * (calm ? 0.5 : 1));
    const start = Math.floor(fx.rand.next() * courses);
    for (let i = 0; i < count; i++) {
      const row = (start + Math.round(i * courses * 0.618)) % courses;
      const n = across - row % 2;
      const column = Math.floor((i + 0.5) * n / count);
      const x = (column + 0.5 - n / 2) * pitch;
      const y = (row + 0.5 - courses / 2) * pitch * 0.88 + drape * Math.sin(4.2 * x + seed);
      const z = foldZ(x);
      const sl = foldSlope(x);
      const nl = Math.hypot(sl, 1) || 1;
      const gnx = -sl / nl;
      const gnz = 1 / nl;
      const reach = span * pitch * flare * fx.rand.range(0.81, 1.24);
      const turn = fx.rand.range(-0.34, 0.34);
      const catchLight = (u: number) => {
        const distance = Math.abs(front(u) - x + slant * y);
        const weight = Math.max(0, 1 - distance / (calm ? 0.7 : 0.16 + beam * 0.43));
        return open(u) * weight * weight * (3 - 2 * weight);
      };
      fx.shape(foilStar, { name: 'glints',
        pos: [span * x + gnx * 0.05, span * (y + pitch * 0.24), span * z + gnz * 0.05],
        facing: [gnx, 0, gnz],
        size: u => reach * catchLight(u) * (calm ? 0.58 : 1), rot: turn,
        color: fx.recoloured('glints') ? 'primary' : 'light', color2: 'accent', glow: 0.68, p: { waist: 0.29 } });
    }
    fx.sound('sparkle', { at: 0.28, pitch: 1.12, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'light.sequin-sweep', category: 'light', title: 'Light sweeping across sequins',
  use: 'Centre on a costume or curtain to sweep a band of light across curved rows of stitched sequins.',
  find: {
    en: ['light sweeping across sequins', 'sequin fabric shimmer', 'stage light on a sequined dress', 'sparkling rows of reflective discs', 'paillettes catching the light'],
    zh: ['灯光扫过亮片', '亮片礼服闪光', '舞台灯下的亮片幕布', '成排亮片反光'],
  },
  events: ['chest.open'], kind: 'sweep', objects: ['sequins'], elemental: true,
  timing: 'once', duration: 1.8, extent: 2.72, extentMax: 4.4,
  params: {
    radius: { default: 2.6, min: 1.7, max: 3.6, about: 'Half-width of the display including space for the star tips.' },
    columns: { default: 11, min: 8, max: 15, about: 'Sequins in a full row, with one fewer in each inset row.' },
    rows: { default: 6, min: 3, max: 8, about: 'Number of staggered rows of foil.' },
    drape: { default: 0.068, min: 0, max: 0.13, about: 'Depth of the folds as a share of the radius, 0 for straight rows.' },
    aperture: { default: 0.18, min: 0.09, max: 0.3, about: 'Radius of the stitch hole relative to its disc.' },
    slant: { default: 0.43, min: -0.65, max: 0.68, about: 'Sideways lean of the reflection per unit of height.' },
    beam: { default: 0.34, min: 0.2, max: 0.54, about: 'Half-width of the light in display radii.' },
    travel: { default: 0.82, min: 0.54, max: 0.94, about: 'Fraction of the play spent crossing the fabric.' },
    glints: { default: 12, min: 5, max: 19, about: 'Number of bright catches along the pass.' },
    flare: { default: 1, min: 0.54, max: 1.36, about: 'Star ray length in sequin spacings.' },
  },
  variants: {
    goldFringe: { about: 'A quick golden wink runs along three rows of oversized hem sequins.',
      colors: ['#f9a337', '#753129', '#ffe087', '#fffcea'], params: { rows: 3, columns: 8, beam: 0.26, glints: 8 }, speed: 1.32 },
    midnight: { about: 'A broad silver reflection crosses a densely sewn blue evening gown.',
      colors: ['#579bde', '#252052', '#a6f2fc', '#f4fcff'], params: { rows: 8, columns: 14, beam: 0.49, slant: -0.53, flare: 0.78 }, speed: 0.78 },
    footlights: { about: 'A narrow pink spotlight sets off large star glints on loose folds.',
      colors: ['#f4358f', '#631c70', '#ffa99e', '#fff2da'], params: { drape: 0.13, beam: 0.21, glints: 18, flare: 1.33, travel: 0.69 } },
  },
  build: illuminate(false), reduced: illuminate(true),
});
