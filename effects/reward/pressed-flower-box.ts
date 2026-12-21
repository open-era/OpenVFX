import { defineEffect, ease } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { lidClosed, lidOpen, pressedSprig, shiftingSand, trayFront, trayTop } from '../../shapes/pressed-flower-box.ts';

function stepBetween(u: number, start: number, end: number) {
  return ease.smooth(Math.max(0, Math.min(1, (u - start) / (end - start))));
}

// 3D-first: the keepsake case rests on the scene floor. Its solid body is a low stepped box (a lower body with a
// wider rim stepped out above it) whose top face lies flat: the painted mount face lies flat on the box top with
// the pressed flowers flat on it, the painted front wall stands at its front edge, and the lid is a plate that
// lies flat across the top while closed and stands upright at the back hinge line once open. The solid body is
// kept low so its squashed flat-view silhouette stays under the painted top art, and the 2D sheet's x and y map
// straight onto the floor plane (x right, y away) with heights chosen so the flat projection is the unchanged
// drawing, while the 45 degree view turns the case and shows its solid body.
type Box = [number, number, number, number, number, number];

/** Append a closed box in mesh-local axes [right, away, up], every face wound outward. */
function pushBox(positions: number[], indices: number[], [x0, x1, a0, a1, u0, u1]: Box): void {
  const base = positions.length / 3;
  positions.push(
    x0, a0, u0, x1, a0, u0, x1, a1, u0, x0, a1, u0,
    x0, a0, u1, x1, a0, u1, x1, a1, u1, x0, a1, u1,
  );
  const local = [
    0, 3, 2, 0, 2, 1,
    4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4,
    3, 7, 6, 3, 6, 2,
    0, 4, 7, 0, 7, 3,
    1, 2, 6, 1, 6, 5,
  ];
  for (const i of local) indices.push(base + i);
}

function solid(...boxes: Box[]) {
  const positions: number[] = [], indices: number[] = [];
  for (const b of boxes) pushBox(positions, indices, b);
  return { kind: 'custom' as const, positions, indices };
}

// Layout in shape units, multiplied by the play's size curve: the art's top face lies on the floor plane
// (x right, y away from the viewer), the front wall stands at its front edge (z = +FRONT_Z) and the lid is
// hinged on the back edge (y = +HINGE_Y).
const HINGE_Y = 0.078;
const FRONT_Z = 0.62;
const EDGE_Y = 0.62;
const BOX_H = 0.09;
const BODY_H = 0.064;
const BOX_W = 0.66;
const RIM_W = 0.67;

// Solid stepped case body: a narrower lower body and a wider rim stepped out above it, resting on the floor.
const caseBody = solid(
  [-BOX_W, BOX_W, -0.62, 0.08, 0, BODY_H],
  [-RIM_W, RIM_W, -0.62, 0.08, BODY_H, BOX_H],
);

export default defineEffect({
  id: 'reward.pressed-flower-box',
  title: 'Pressed flower box',
  category: 'reward',
  use: 'Place at a keepsake pickup to lift a hinged lid and reveal dried flowers pressed flat on a mount.',
  find: {
    en: ['box opens revealing pressed flowers', 'pressed flower keepsake', 'herbarium case', 'dried blossoms in a box'],
    zh: ['打开盒子露出压花', '干花标本盒', '压花纪念盒', '花朵标本展示'],
  },
  events: ['chest.open'],
  timing: 'once', duration: 2.4, extent: 2.15, extentMax: 2.65,
  kind: 'figure', objects: ['case', 'lid'],
  params: {
    size: { default: 2.05, min: 1.5, max: 2.45, about: 'Overall size of the keepsake and its contents.' },
    depth: { default: 0.18, min: 0.12, max: 0.28, about: 'Height of the front wall below the tray.' },
    rim: { default: 0.082, min: 0.055, max: 0.116, about: 'Thickness of the bevel around the paper.' },
    lift: { default: 0.65, min: 0.38, max: 0.78, about: 'Projected height of the raised lid.' },
    opening: { default: 0.72, min: 0.46, max: 0.98, about: 'Seconds for the lid to swing up.' },
    stamp: { default: 0.17, min: 0.09, max: 0.23, about: 'Size of the diamond inlay on the lid.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of pressed specimens mounted side by side.' },
    petals: { default: 7, min: 5, max: 10, about: 'Petals around the central flower head.' },
    bloom: { default: 0.57, min: 0.42, max: 0.69, about: 'Radius of each preserved flower relative to its stem.' },
    sand: { default: 0, min: 0, max: 1, about: 'Depth of sand swept away before opening, 0 for none.' },
  },
  variants: {
    buried: {
      about: 'Sand parts to uncover a buried box before its lid opens.',
      params: { sand: 1, depth: 0.24, lift: 0.56, opening: 0.62 },
      colors: ['#bc7540', '#563522', '#e8bc70', '#fff2bb'],
      parts: { flowers: { off: true }, sand: { colors: ['#edc17e', '#ad692e', '#fff1b1'] } },
    },
    violets: {
      about: 'A small violet case holding four five-petalled flowers.',
      params: { count: 4, petals: 5, size: 1.72, rim: 0.065, lift: 0.42 },
      colors: ['#866da8', '#443557', '#b79bea', '#fff4d7'],
    },
    heirloom: {
      about: 'A deep, slow-opening lacquer box displays a pair of large crimson blooms.',
      params: { count: 2, petals: 9, bloom: 0.68, opening: 0.96, depth: 0.26, stamp: 0.22 },
      colors: ['#c57942', '#66323b', '#ef5066', '#ffe3ad'],
    },
  },
  build(fx) {
    const { size, depth, rim, lift, opening, stamp, count, petals, bloom, sand } = fx.p as Record<
      'size' | 'depth' | 'rim' | 'lift' | 'opening' | 'stamp' | 'count' | 'petals' | 'bloom' | 'sand', number>;
    const dur = fx.duration;
    const start = 0.3 + 0.48 * sand;
    const reach = size * Math.sqrt(fx.intensity);
    const scale = (u: number) => reach * (0.6 + 0.4 * stepBetween(u, 0, 0.085)) * (1 - stepBetween(u, 0.76, 0.97));
    const swing = (u: number) => stepBetween(u * dur, start, start + opening);
    const openingUp = (u: number) => stepBetween(swing(u), 0.44, 0.6);
    const phase = fx.rand.angle();
    const tilt = 0.046 * Math.sin(phase);
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const body = { dur, size: scale, rot: tilt, glow: 0 };

    // Solid stepped case body on the floor. Its flat-view silhouette stays under the painted top and lid art.
    fx.mesh({
      name: 'case', dur, size: scale, tilt: -tilt, variation: 0, geometry: caseBody,
      color: 'dark', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: 0, fallback: 'none',
    });

    // Painted case: the mount face lies flat on the box top and the front wall stands at its front edge. Both
    // evaluate the original tray art through the layer's placement and tilt, so the 2D composite is exact.
    const casePaint = { ...body, name: 'case', color: 'secondary' as const, color2: 'primary' as const, color3: 'core' as const };
    const faceP = { depth, rim, shade: (u: number) => 1 - swing(u), ax: 0, ay: 0 };
    fx.shape(trayTop, {
      ...casePaint, space: 'ground', facing: 'floor',
      pos: (u: number): Vec3 => [0, 0, (BOX_H + 0.004) * scale(u)],
      size: [(u: number) => 0.86 * scale(u), (u: number) => 0.66 * scale(u)],
      p: { ...faceP, sx: 0.86, sy: 0.66 },
    });
    fx.shape(trayFront, {
      ...casePaint, space: 'ground', facing: 'upright',
      pos: (u: number): Vec3 => [0, -FRONT_Z * scale(u), (BOX_H - (FRONT_Z - EDGE_Y)) * scale(u)],
      size: [(u: number) => 0.89 * scale(u), (u: number) => 0.34 * scale(u)],
      p: { ...faceP, ax: -st * FRONT_Z, ay: -ct * FRONT_Z, sx: 0.89, sy: 0.34 },
    });

    // Everything on the paper stays fixed relative to the mount, including during the exit. Pressed flowers lie
    // flat on the mount face just above it, each at its own slight height.
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const a = fx.rand.angle();
      const slot = (i + 0.5) / n - 0.5;
      const x = slot * 1.3 + 0.015 * Math.sin(a);
      const y = -0.265 + (i % 2 === 0 ? -0.024 : 0.024) + 0.009 * Math.cos(a);
      const r = Math.min(0.31, 0.91 / n) * (1 + 0.047 * Math.sin(a));
      fx.shape(pressedSprig, {
        name: 'flowers', dur, glow: 0, space: 'ground', facing: 'floor',
        color: i % 2 ? 'secondary' : 'accent', color2: i % 2 ? 'primary' : 'secondary', color3: 'core',
        pos: (u: number): Vec3 => [
          scale(u) * (x * Math.cos(tilt) - y * Math.sin(tilt)),
          scale(u) * (y * Math.cos(tilt) + x * Math.sin(tilt)),
          (BOX_H + 0.010 + i * 0.004) * scale(u),
        ],
        size: u => scale(u) * r, rot: tilt - slot * 0.61 + 0.16 * Math.cos(a),
        p: { phase: a, petals: Math.round(petals) + i % 2, radius: bloom, bend: 0.23 * Math.sin(a) },
      });
    }

    // Painted lid: closed share lies flat over the mount; open share stands upright at the back hinge line.
    const lidPaint = { ...body, name: 'lid', color: 'secondary' as const, color2: 'accent' as const, color3: 'primary' as const };
    const lidP = { lift: swing, height: lift, stamp, ax: 0, ay: 0, split: (u: number) => 1 - openingUp(u) };
    fx.shape(lidClosed, {
      ...lidPaint, space: 'ground', facing: 'floor',
      pos: (u: number): Vec3 => [0, 0, (BOX_H + 0.03) * scale(u)],
      size: [(u: number) => 0.88 * scale(u), (u: number) => 0.76 * scale(u)],
      p: { ...lidP, sx: 0.88, sy: 0.76 },
    });
    fx.shape(lidOpen, {
      ...lidPaint, space: 'ground', facing: 'upright',
      pos: (u: number): Vec3 => [0, HINGE_Y * scale(u), (BOX_H - HINGE_Y + HINGE_Y * ct) * scale(u)],
      size: [(u: number) => 0.83 * scale(u), (u: number) => 0.77 * scale(u)],
      p: { ...lidP, ax: st * HINGE_Y, ay: ct * HINGE_Y, sx: 0.83, sy: 0.77 },
    });

    if (sand > 0) {
      fx.shape(shiftingSand, {
        ...body, name: 'sand', space: 'ground', facing: 'floor',
        pos: (u: number): Vec3 => [0, 0, (BOX_H + 0.05) * scale(u)],
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { cover: sand, gap: u => 1.22 * stepBetween(u * dur, 0.12, start - 0.04) },
      });
    }
    fx.sound('pop', { at: start, volume: 0.36, pitch: 0.76 });
    fx.sound('sparkle', { at: start + opening * 0.67, volume: 0.22, pitch: 1.18 });
    fx.signal('revealed', start + opening * 0.67);
  },
});
