import { defineEffect, keys } from '../../core/index.ts';
import type { MeshSpec } from '../../core/index.ts';
import { knobMetal, knobSpark, knobSweep } from '../../shapes/knob-glint.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Pt = [number, number, number];
type Geo = { positions: number[]; indices: number[] };

const TAU = Math.PI * 2;

function tri(g: Geo, a: Pt, b: Pt, c: Pt): void {
  const i = g.positions.length / 3;
  g.positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  g.indices.push(i, i + 1, i + 2);
}

function quad(g: Geo, a: Pt, b: Pt, c: Pt, d: Pt): void {
  tri(g, a, b, c); tri(g, a, c, d);
}

/** Solid turned dial in local space: right x, away y (front is -y), up z, radius 1 centred on the origin. */
function solid(g: Geo, tag: string): MeshSpec['geometry'] {
  // The tag names the content so frame digests notice a parameter that reshapes the solid.
  const geometry = Object.assign(Object.create({ toString: () => tag }), {
    kind: 'custom' as const, positions: g.positions, indices: g.indices,
  });
  return geometry as MeshSpec['geometry'];
}

function knobSolids(teeth: number, bevel: number): { skirt: MeshSpec['geometry']; bevel: MeshSpec['geometry']; face: MeshSpec['geometry']; groove: MeshSpec['geometry']; inlay: MeshSpec['geometry'] } {
  const n = Math.max(6, Math.round(teeth));
  const cols = 2 * n;
  const rOut = 1;
  const rIn = 0.955;
  const rimR = 0.94;
  const edge = rimR - bevel;
  const yBack = 0.2;
  const yFront = -0.16;
  const yFace = yFront - 0.8 * bevel;
  const skirt: Geo = { positions: [], indices: [] };
  const bevelGeo: Geo = { positions: [], indices: [] };
  const faceGeo: Geo = { positions: [], indices: [] };
  const at = (i: number, total: number, r: number, y: number): Pt => {
    const a = (i / total) * TAU;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const knurlR = (i: number): number => (i % 2 === 0 ? rOut : rIn);
  for (let i = 0; i < cols; i++) {
    const j = (i + 1) % cols;
    // Knurled skirt wall, from the back plate to the front rim.
    const bi = at(i, cols, knurlR(i), yBack), bj = at(j, cols, knurlR(j), yBack);
    const fi = at(i, cols, knurlR(i), yFront), fj = at(j, cols, knurlR(j), yFront);
    quad(skirt, bi, bj, fj, fi);
    // Flat front rim shoulder between the knurl and the bevel foot.
    const ii = at(i, cols, rimR, yFront), ij = at(j, cols, rimR, yFront);
    quad(skirt, fi, fj, ij, ii);
  }
  // Polished sloping bevel ring and the flat face disc inside it.
  const segs = 48;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const oi = at(i, segs, rimR, yFront), oj = at(j, segs, rimR, yFront);
    const ni = at(i, segs, edge, yFace), nj = at(j, segs, edge, yFace);
    quad(bevelGeo, oi, oj, nj, ni);
  }
  const center: Pt = [0, yFace, 0];
  for (let i = 0; i < segs; i++) tri(faceGeo, center, at(i, segs, edge, yFace), at(i + 1, segs, edge, yFace));

  // Raised pointer bar along local +x on the face: a dark groove and a bright inlay. The batch tilts to the pointer angle.
  const r0 = 0.29;
  const r1 = Math.max(r0 + 0.1, edge - 0.12);
  const bar = (halfW: number, yb: number, yf: number): MeshSpec['geometry'] => {
    const g: Geo = { positions: [], indices: [] };
    const corners = (y: number): [Pt, Pt, Pt, Pt] => [
      [r0, y, -halfW], [r1, y, -halfW], [r1, y, halfW], [r0, y, halfW],
    ];
    const front = corners(yf), back = corners(yb);
    tri(g, front[0], front[1], front[2]);
    tri(g, front[0], front[2], front[3]);
    for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]] as const) {
      tri(g, back[i], back[j], front[j]);
      tri(g, back[i], front[j], front[i]);
    }
    return solid(g, `bar:${halfW.toFixed(3)}`);
  };
  const groove = bar(0.079, yFace, yFace - 0.022);
  const inlay = bar(0.042, yFace - 0.022, yFace - 0.05);
  return {
    skirt: solid(skirt, `knurl:${n}`),
    bevel: solid(bevelGeo, `bevel:${bevel.toFixed(3)}`),
    face: solid(faceGeo, `face:${bevel.toFixed(3)}`),
    groove,
    inlay,
  };
}

function dial(fx: Builder, calm: boolean) {
  const { radius, teeth, bevel, pointer, span, glint, offset, pace } = fx.p as Record<'radius' | 'teeth' | 'bevel' | 'pointer' | 'span' | 'glint' | 'offset' | 'pace', number>;
  const phase = offset + fx.rand.range(-0.18, 0.18);
  const angle = (u: number) => {
    const turn = 2 * Math.PI * u;
    return phase - (calm ? 0.07 * Math.sin(turn) : turn - pace * Math.sin(turn));
  };
  const orbit = 0.68 * (0.94 - bevel * 0.46);
  const size = radius * Math.sqrt(fx.intensity) / 0.68;
  const R = size * 0.68;
  const close = { size: keys([0, 1], [0.22, 0.94], [0.68, 0.14], [0.84, 0], [1, 0]) };
  const base = { dur: 2, size, close };
  const solids = knobSolids(teeth, bevel);
  const lift = R * (0.185 + 0.37 * bevel);
  const centreY = R;
  const spin = -pointer;
  const baseMesh = { size: R, pos: [0, 0, R] as [number, number, number], dur: 2, close, tilt: spin };
  fx.mesh({
    ...baseMesh, name: 'knob', geometry: solids.skirt,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.25, emissive: 0.02,
    fallback: 'none',
  });
  fx.mesh({
    ...baseMesh, name: 'knob', geometry: solids.bevel,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.45, emissive: 0.1,
    fallback: 'none',
  });
  fx.mesh({
    ...baseMesh, name: 'knob', geometry: solids.face,
    color: 'primary', color2: 'accent', color3: 'accent', rim: 0.45, emissive: 0.05,
    fallback: {
      shape: knobMetal,
      spec: { ...base, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { teeth: Math.round(teeth), bevel, pointer, angle } },
    },
  });
  fx.mesh({
    ...baseMesh, name: 'knob', geometry: solids.groove,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.15, emissive: 0,
    fallback: 'none',
  });
  fx.mesh({
    ...baseMesh, name: 'knob', geometry: solids.inlay,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.3,
    fallback: 'none',
  });
  fx.shape(knobSweep, {
    ...base, name: 'reflection', color: 'primary', color2: 'accent', color3: 'core', glow: 0.34,
    pos: [0, centreY, lift], facing: [0, 0, 1],
    p: { angle, span, radius: orbit, width: bevel * 0.52 },
  });
  fx.shape(knobSpark, {
    ...base, name: 'glint', color: 'primary', color2: 'core', color3: fx.recoloured('glint') ? 'primary' : 'light', glow: 0.48,
    pos: [0, centreY, lift + 0.012 * R], facing: [0, 0, 1],
    p: {
      angle, radius: orbit, haze: fx.look.solid > 0 ? 0 : 0.62,
      reach: u => glint * (calm ? 0.66 + 0.08 * Math.cos(2 * Math.PI * u)
        : 0.86 + 0.14 * Math.cos(4 * Math.PI * u)),
    },
  });
  fx.sound('sparkle');
}

export default defineEffect({
  id: 'light.knob-glint',
  title: 'Circling glint on a metal knob',
  category: 'light',
  use: 'Place at the centre of a rotary control to draw attention to a knob the player can turn.',
  find: {
    en: ['circling glint on metal knob', 'rotary dial highlight', 'chrome volume control', 'shine around a bevel', 'polished knob sparkle'],
    zh: ['金属旋钮环绕闪光', '音量旋钮高光', '表盘边缘反光', '镀铬旋钮闪亮'],
  },
  events: ['ui.ready'],
  timing: 'loop', duration: 2, release: 0.4, attack: 0,
  center: [0, 1], extent: 1.35, extentMax: 2.35,
  kind: 'sweep', objects: ['knob'],
  params: {
    radius: { default: 1, min: 0.68, max: 1.32, about: 'Radius of the knurled outside edge in game units.' },
    teeth: { default: 32, min: 12, max: 48, about: 'Number of grip ridges cut around the skirt.' },
    bevel: { default: 0.15, min: 0.09, max: 0.24, about: 'Fraction of the radius polished into a sloping rim.' },
    pointer: { default: 1.22, min: -0.65, max: 3.85, about: 'Indicator angle in radians measured from the right.' },
    span: { default: 1.45, min: 0.55, max: 2.8, about: 'Length of the trailing reflection in radians.' },
    glint: { default: 0.26, min: 0.16, max: 0.34, about: 'Reach of the four points of the glint relative to its frame.' },
    offset: { default: 2.28, min: 0, max: 5.8, about: 'Starting angle of the highlight in radians.' },
    pace: { default: 0.32, min: 0.02, max: 0.72, about: 'How much the reflection slows as it returns to its starting point.' },
  },
  variants: {
    brass: { about: 'A broad brass bevel and slow gleam for an old radio.', colors: ['#e4a952', '#693911', '#ffedaf'], speed: 0.64, params: { bevel: 0.23, teeth: 18, span: 2.45 } },
    steel: { about: 'A fine steel grip and short sharp reflection for an instrument panel.', colors: ['#9cb8cc', '#25354b', '#ebfaff'], params: { teeth: 46, bevel: 0.1, glint: 0.18, span: 0.75, pointer: 2.7 } },
    spotlight: { about: 'A large sparkling sweep without the knob for highlighting an existing control.', parts: { knob: { off: true } }, params: { glint: 0.34, span: 2.65, bevel: 0.21 }, speed: 1.24 },
  },
  build(fx) { dial(fx, false); },
  reduced(fx) { dial(fx, true); },
});
