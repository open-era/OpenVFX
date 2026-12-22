import { defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { iceHeave, iceHeaveGlint } from '../../shapes/ice-heave.ts';

type Controls = 'radius' | 'height' | 'span' | 'depth' | 'riseTime' | 'facets' | 'shine' | 'count' | 'glint';
const duration = 1.6;
const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

function domeHeight(rNorm: number, span: number, height: number): number {
  const foot = Math.max(0, 1 - (rNorm * rNorm) / (span * span));
  return height * foot * foot;
}

function makeMoundProfile(span: number, height: number, baseH: number): Vec2[] {
  const outer = Math.min(0.94, span * 0.98);
  const pts: Vec2[] = [[0, 0], [outer, 0], [outer, baseH * 0.35]];
  const rings = 5;
  for (let i = rings - 1; i >= 1; i -= 1) {
    const t = outer * (i / rings);
    pts.push([t, baseH * 0.35 + domeHeight(t, span, height)]);
  }
  pts.push([0, baseH * 0.35 + height]);
  return pts;
}

function heave(fx: Fx<Controls>, calm: boolean) {
  const { radius, height, span, depth, riseTime, facets, shine, count, glint } = fx.p;
  const r = radius * Math.sqrt(fx.intensity);
  const seed = fx.rand.range(0, 9);
  const size = (u: number) => r * smooth(u / 0.17) * smooth((0.96 - u) / 0.24);
  const rise = (u: number) => height * (calm ? 0.67 : 1) * smooth((u - 0.09) / riseTime) * smooth((0.83 - u) / 0.33);
  const riseNorm = (u: number) => Math.max(0, Math.min(1, rise(u) / Math.max(0.01, height)));
  const moundScale = (u: number) => size(u) * (0.35 + 0.65 * riseNorm(u));
  const sweep = (u: number) => calm ? -0.17 : 2.9 * (u - 0.46);
  const slabH = 0.055 + 0.16 * depth;
  const field = { rise, span, depth, seed, pitch: facets, sweep, gloss: shine };
  const flat = fx.look.solid > 0;
  const cool = (name: string) => flat && !fx.look.element && !fx.recoloured(name);
  const highlight = (name: string) => cool(name) && fx.look.backdrop === 'light' ? 'light' : 'core';
  const facetShare = 1 - Math.max(0, Math.min(1, (facets - 3) / 7));

  // Base frozen slab lying cleanly on the ground plane (y = 0) so stretch styles scale the ice sheet evenly.
  fx.shape(disc, {
    name: 'surface',
    space: 'ground',
    dur: duration,
    pos: [0, 0, 0.02],
    size: u => size(u) * 0.94,
    color: cool('surface') ? 'accent' : 'secondary',
    color2: cool('surface') ? 'accent' : 'primary',
    glow: flat ? 0 : 0.14,
    alpha: flat ? 1 : u => 0.92 * smooth(u / 0.14) * smooth((0.96 - u) / 0.22),
    p: { radius: 0.96, hole: -0.1, bloom: flat ? 0 : 0.25 },
  });

  // Heaving 3D bell dome swelling up from the centre of the slab as pressure builds; Canvas2D keeps iceHeave fallback.
  const moundProfile = makeMoundProfile(span, height, slabH);
  fx.mesh({
    name: 'surface',
    dur: duration,
    geometry: { kind: 'lathe', segments: 16, profile: moundProfile },
    size: moundScale,
    rot: seed * 0.35,
    color: cool('surface') ? 'accent' : 'primary',
    color2: cool('surface') ? 'accent' : 'secondary',
    color3: highlight('surface'),
    emissive: flat ? 0.1 : 0.26,
    rim: flat ? 0.5 : 0.88,
    fallback: {
      shape: iceHeave,
      spec: {
        dur: duration, size, glow: 0,
        color: cool('surface') ? 'accent' : 'secondary',
        color2: cool('surface') ? 'accent' : 'primary',
        color3: highlight('surface'),
        p: { ...field, pass: 0 },
      },
    },
  });

  // Faceted crystal cap riding the mound with sharp low-segment cuts tied to `facets` and leading with accent.
  const facetSegs = Math.max(4, Math.min(14, Math.round(facets * 1.4)));
  fx.mesh({
    name: 'facets',
    dur: duration,
    geometry: { kind: 'lathe', segments: facetSegs, profile: moundProfile },
    size: u => moundScale(u) * (flat ? 0.96 : 1.022),
    rot: seed * 0.55 + 0.18,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: flat ? 1 : u => 0.46 * smooth(u / 0.17) * smooth((0.96 - u) / 0.24),
    emissive: flat ? 0.12 + 0.06 * facetShare : 0.28 + 0.14 * facetShare,
    rim: 0.68 + 0.26 * facetShare,
    fallback: {
      shape: iceHeave,
      spec: {
        dur: duration, size, glow: 0,
        color: cool('facets') ? 'accent' : 'primary',
        color2: 'accent', color3: 'core',
        p: { ...field, pass: 1 },
      },
    },
  });

  // Curved reflection ribbon gliding straight over the 3D dome crest with the sweep.
  fx.ribbon({
    name: 'reflection',
    dur: duration,
    segments: 20,
    path: (s, u) => {
      const ms = moundScale(u);
      const xc = Math.max(-0.58, Math.min(0.58, 0.36 * sweep(u)));
      const arch = Math.min(0.92, span * 0.94);
      const xn = xc + (s - 0.5) * 0.28;
      const zn = (s - 0.5) * 1.45 * arch;
      const rn = Math.hypot(xn, zn);
      const y = (slabH * 0.35 + domeHeight(rn, span, height) * 0.96) * ms + 0.02 * ms;
      return [xn * ms, y, zn * ms];
    },
    width: u => (0.08 + 1.05 * shine) * size(u) * (0.25 + 0.75 * riseNorm(u)),
    taper: s => Math.sin(Math.PI * s) ** 0.7,
    color: ['accent', highlight('reflection'), 'accent'],
    alpha: flat ? 1 : u => smooth(u / 0.14) * smooth((0.86 - u) / 0.2),
    glow: flat ? 0 : 0.58,
  });

  // Place each crystal glint directly on the rising 3D dome surface facing the viewer.
  const n = Math.ceil(count * Math.min(1, fx.intensity) * (calm ? 0.5 : 1));
  for (let i = 0; i < n; i++) {
    const lane = (i + fx.rand.range(0.21, 0.79)) / n;
    const x = (lane - 0.5) * 1.48;
    const ang = -Math.PI * (0.14 + 0.72 * lane);
    const radFrac = Math.min(span * 0.76, Math.abs(x) * 0.58 + fx.rand.range(0.08, 0.28));
    const gx = Math.cos(ang) * radFrac;
    const gz = -Math.sin(ang) * radFrac;
    const gh = domeHeight(Math.hypot(gx, gz), span, height);
    const peak = 0.46 + x * 0.35 + fx.rand.range(-0.055, 0.055);
    const reach = glint * fx.rand.range(0.65, 1.19);
    fx.shape(iceHeaveGlint, {
      name: 'glints', dur: duration, glow: flat ? 0 : 0.7, color: 'core', color2: 'primary',
      size: u => size(u) * reach * (calm ? 0.65 * smooth(u / 0.32) : smooth(1 - Math.abs(u - peak) / 0.155)),
      pos: u => {
        const ms = moundScale(u);
        return [gx * ms, (slabH * 0.35 + gh + 0.08) * ms, gz * ms];
      },
    });
  }
  fx.sound('sweep', { at: 0.08, pitch: 0.68, volume: 0.33 });
  fx.sound('sparkle', { at: duration * (0.09 + riseTime), pitch: 1.22, volume: 0.41 });
}

export default defineEffect({
  id: 'ice.surface-bulge',
  title: 'Shimmering ice surface bulge',
  category: 'ice',
  use: 'Place over a frozen surface where pressure from below lifts a gleaming mound and lets it settle.',
  find: {
    en: ['shimmering ice surface bulge', 'frozen ground heave', 'ice sheet swelling', 'bowing frost', 'ice dome shimmer'],
    zh: ['冰面闪光隆起', '冰层鼓包', '冰面变形', '冰晶起伏'],
  },
  events: ['spell.cast'],
  timing: 'once', duration, elemental: true,
  extent: 2.75, center: [0, 0.35], extentMax: 4.1,
  kind: 'deform', objects: [],
  params: {
    radius: { default: 2.4, min: 1.4, max: 3.3, about: 'Half-width of the deforming patch in world units.' },
    height: { default: 0.84, min: 0.42, max: 1, about: 'Maximum lift of the crest as a share of the radius.' },
    span: { default: 0.74, min: 0.48, max: 0.96, about: 'Fraction of the sheet that bends upward.' },
    depth: { default: 0.18, min: 0.1, max: 0.26, about: 'Apparent depth of the unbent surface.' },
    riseTime: { default: 0.29, min: 0.16, max: 0.41, about: 'Fraction of the play spent lifting the ice.' },
    facets: { default: 6, min: 3, max: 10, about: 'Number of crystal cuts across each half of the surface.' },
    shine: { default: 0.15, min: 0.07, max: 0.32, about: 'Width of the travelling band of reflected light.' },
    count: { default: 7, min: 3, max: 12, about: 'Number of glints caught across the sheet.' },
    glint: { default: 0.145, min: 0.08, max: 0.22, about: 'Length of each star point relative to the radius.' },
  },
  variants: {
    surfaceDeform: {
      about: 'A smooth flexible surface bulges and deforms under pressure without the crystal cuts or stars.',
      parts: { facets: { off: true }, glints: { off: true } }, colors: ['#7996b5', '#344161', '#a6becf', '#d5e3e7'],
      params: { height: 0.7, span: 0.91, riseTime: 0.21, shine: 0.28 },
    },
    glacier: {
      about: 'A deep blue ridge rises slowly in a broad glacier with large planes of ice.',
      params: { radius: 3.1, facets: 3.5, span: 0.58, height: 1, riseTime: 0.41, count: 4 },
      colors: ['#3796cc', '#122d69', '#5ee5ff', '#edffff'], speed: 0.74,
    },
    quicksilver: {
      about: 'A shallow silvery swell ripples quickly under a flurry of small glints.',
      params: { height: 0.46, depth: 0.13, facets: 9, count: 12, glint: 0.11, shine: 0.09 },
      colors: ['#c9caec', '#545b91', '#86aece', '#fff9ff'], speed: 1.45,
    },
  },
  build(fx) { heave(fx, false); },
  reduced(fx) { heave(fx, true); },
});
