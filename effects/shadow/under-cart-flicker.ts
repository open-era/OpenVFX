import { defineEffect } from '../../core/index.ts';
import type { Fx, MeshSpec, ShapeSpec, Vec2, Vec3 } from '../../core/index.ts';
import { cartNocturne } from '../../shapes/under-cart-flicker.ts';

const period = 4;
const close = { size: (u: number) => Math.pow(Math.max(0, 1 - u * 1.2), 2) };

// 3D-first: the handcart's painted side stands upright in space on the floor while the lamplight pool and the
// scurrying shadows lie flat on the floor around it. The cart's bed and top rail are solid extruded parts just
// behind the painted plate, giving the main subject real width so it turns and shows thickness at 45 degrees.
// Flat hosts keep the painted plate face-on at z = 0 and project the solids' cutouts; those cutouts sit well
// inside the opaque painted wood, so the 2D sheet is unchanged. The stage rises by LIFT so the drawn floor line
// (uv y = -0.32 at the default half span) touches the host floor at y = 0, and the declared centre rises with it
// so flat previews keep the picture exactly where it was.
const UV_FLOOR = -0.32;
const BASE_SPAN = 2.2;
const LIFT = -UV_FLOOR * BASE_SPAN;
const SOLID_DEPTH = 0.1715; // cart width across the axle, in drawing uv units
const SOLID_BEHIND = 0.004; // gap between the painted plate and the near face of the solids

function point(x: number, y: number): Vec2 {
  return [Number(x.toFixed(5)), Number(y.toFixed(5))];
}

function layers(size: number, count: number, reach: number, depth: number, wheel: number, height: number,
  flutter: number, beats: number, runs: number, shade: number): ShapeSpec[] {
  const common = {
    dur: period, size, close, glow: 0,
    p: {
      count: Math.round(count), reach, depth, wheel, height, flutter, shade,
      beat: (u: number) => u * Math.PI * 2 * Math.round(beats),
      step: (u: number) => u * Math.PI * 2 * Math.round(runs),
    },
  };
  // Ground layers use ground-local [right, away, height]; away = LIFT lands the drawing's pool and shadows on the
  // floor around the cart's plane, and keeps their flat 2D screen offset at LIFT to cancel the centre rise.
  const flatPos: Vec3 = [0, LIFT, 0];
  const cartPos: Vec3 = [0, LIFT, 0];
  return [
    { ...common, name: 'lamplight', color: 'primary', color2: 'accent', color3: 'core', space: 'ground',
      pos: flatPos, p: { ...common.p, layer: 0 } },
    { ...common, name: 'shadows', color: 'secondary', color2: 'primary', color3: 'accent', space: 'ground',
      pos: flatPos, p: { ...common.p, layer: 1 } },
    { ...common, name: 'cart', color: 'primary', color2: 'secondary', color3: 'accent', facing: 'upright',
      pos: cartPos, p: { ...common.p, layer: 2 } },
  ];
}

/** The solid cart parts behind the painted side: bed slab and top rail, both one cart width deep. */
function cartSolids(p: Record<string, number>, span: number): MeshSpec[] {
  const wheel = p.wheel!;
  const height = p.height!;
  const sill = UV_FLOOR + wheel * 1.94;
  // Bed: a trapezoid inside the painted bed plank, inset from its soft edge.
  const z0 = sill + 0.085;
  const z1 = sill + height - 0.045;
  const bedHalf = (z: number): number =>
    0.56 + 0.11 * Math.max(0, Math.min(1, (z - sill) / height)) - 0.1;
  const bed: Vec2[] = [
    point(-bedHalf(z0), z0), point(bedHalf(z0), z0), point(bedHalf(z1), z1), point(-bedHalf(z1), z1),
  ];
  // Top rail: a plank inside the painted lip band, narrower than the bed's top so its flat cutout stays hidden.
  const top = sill + height;
  const lipHalf = 0.58;
  const lipHalfY = 0.018;
  const lip: Vec2[] = [
    point(-lipHalf, top - lipHalfY), point(lipHalf, top - lipHalfY),
    point(lipHalf, top + lipHalfY), point(-lipHalf, top + lipHalfY),
  ];
  const away = span * SOLID_DEPTH / 2 + SOLID_BEHIND;
  const solid = (outline: Vec2[], bevel: number): MeshSpec => ({
    name: 'cart', dur: period, close, size: span,
    geometry: { kind: 'extrude', outline, depth: SOLID_DEPTH, bevel },
    pos: [0, away, LIFT],
    variation: 0, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0, fallback: 'none',
  });
  return [solid(bed, 0.018), solid(lip, 0.006)];
}

function make(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean): void {
  const p = fx.p as Record<string, number>;
  const span = p.size! * Math.sqrt(fx.intensity);
  const shade = fx.recoloured('shadows', true) ? 0.65 : 0.085;
  const list = layers(span, p.count!, p.reach!, p.depth!, p.wheel!, p.height!,
    calm ? p.flutter! * 0.12 : p.flutter!, calm ? 1 : p.beats!, calm ? 1 : p.runs!, shade);
  fx.shape(cartNocturne, list[0]!);
  fx.shape(cartNocturne, list[1]!);
  for (const solid of cartSolids(p, span)) fx.mesh(solid);
  fx.shape(cartNocturne, list[2]!);
  fx.sound('hit', { volume: 0.08, pitch: 1.35 });
}

export default defineEffect({
  id: 'shadow.under-cart-flicker',
  title: 'Flickering shadows under a cart',
  category: 'shadow',
  use: 'Place at the middle of a handcart to show tiny long-tailed silhouettes slipping between its wheels in unsteady lamplight.',
  find: {
    en: ['flickering dark silhouettes under cart', 'shadows scurrying beneath a wagon', 'mice under handcart', 'cart wheel shadows in lamplight'],
    zh: ['手推车下闪烁的黑影', '车轮之间窜动的鼠影', '灯光下的板车阴影'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: period, release: 0.48,
  center: [0, LIFT], extent: 2.2, extentMax: 2.55,
  kind: 'shadow', objects: ['cart'],
  params: {
    size: { default: 2.2, min: 1.65, max: 2.55, about: 'Half span of the handcart and its patch of light.' },
    count: { default: 3, min: 1, max: 4, about: 'Number of long-tailed shadows in the light.' },
    reach: { default: 0.87, min: 0.7, max: 0.94, about: 'How far the light spills beyond the wheels.' },
    depth: { default: 0.31, min: 0.22, max: 0.44, about: 'Depth of the light pool and spread of the tracks across it.' },
    wheel: { default: 0.218, min: 0.17, max: 0.255, about: 'Wheel radius and clearance under the cart.' },
    height: { default: 0.36, min: 0.24, max: 0.52, about: 'Height of the slatted sides above the bed.' },
    flutter: { default: 0.74, min: 0.18, max: 1, about: 'How sharply the shadows stretch when the lamp flickers.' },
    beats: { default: 7, min: 3, max: 10, about: 'Light fluctuations in one four-second cycle.' },
    runs: { default: 2, min: 1, max: 3, about: 'Side-to-side scurries in one cycle.' },
  },
  variants: {
    stray: { about: 'A single large shadow creeps under a low barrow in a quiet alley.', params: { count: 1, wheel: 0.17, height: 0.24, runs: 1, flutter: 0.32 }, speed: 0.76 },
    torchlit: { about: 'Four quick shadows crowd under a tall wagon in a broad amber torch beam.', colors: ['#ffb947', '#923f39', '#ffe39c'], params: { height: 0.51, count: 4, depth: 0.42, runs: 3, beats: 9 } },
    moonlit: { about: 'A pair of shadows moves through a thin strip of cool moonlight between tall wheels.', colors: ['#83c8f7', '#383862', '#c4ebfd'], params: { count: 2, wheel: 0.25, depth: 0.225, beats: 3, reach: 0.73 } },
    mineCart: { about: 'A low iron tub rolls through a warm mine-lamp pool with two steady shadows at its wheels.', colors: ['#d4b88c', '#333137', '#ffbd5c'], params: { count: 2, height: 0.26, wheel: 0.2, depth: 0.38, reach: 0.86, flutter: 0.5, beats: 5, runs: 1 }, speed: 1.15 },
  },
  build(fx) {
    make(fx as Fx, false);
  },
  reduced(fx) {
    make(fx as Fx, true);
  },
});
