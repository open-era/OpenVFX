import { defineEffect, ease } from '../../core/index.ts';
import type { MeshSpec, ShapeSpec } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { raisedCup } from '../../shapes/raised-cup.ts';
import { cupRipple } from '../../shapes/water-raised-cup-ring.ts';

// 3D-first: the cup is a set of real solids standing on the floor. Every height is raised by LIFT so the
// foot of the settled cup sits on the floor at effect y = 0, and the effect centre is raised with it so the
// 2D sheet keeps its framing. Local height z = p.y - Z_REF maps the drawing's vertical coordinate to the
// solid's local up axis; the height plane of the rim is then H_BASE at rest.
const LIFT = 1.36;
const Z_REF = 0.44;
const H_BASE = LIFT - 0.16;
type Pt = [number, number];

/** The cup's solids (lathe body, rolled lip, accent belts, loop handle) built from the drawn cup's outline. */
function cupSolids(width: number, taper: number) {
  // Half-width of the drawn tapered body at height y (in the drawing's own p-space, before scaling).
  const w = (y: number): number => 0.606 - taper * Math.min(1, Math.max(0, (0.58 - y) / 1.28)) ** 2;
  const local = (x: number, y: number): Pt => [x * width, y - Z_REF];
  // Outer wall, foot and rounded bottom corners, bottom to top.
  const bodyRaw: Pt[] = [
    [0, -0.76], [0.16, -0.758], [0.30, -0.749], [0.385, -0.729], [0.425, -0.692], [0.433, -0.66],
    [w(-0.5), -0.5], [w(-0.3), -0.3], [w(-0.1), -0.1], [w(0.1), 0.1], [w(0.3), 0.3], [w(0.45), 0.45],
    [0.605, 0.485], [0.600, 0.52], [0.586, 0.55], [0.548, 0.585], [0.491, 0.60],
  ];
  const body: Pt[] = bodyRaw.map(([r, y]) => local(r, y));
  // Rolled lip: the drawn opening ellipse as a rounded rim solid around the mouth.
  const lip: Pt[] = [0.53, 0.55, 0.58, 0.60, 0.62, 0.65, 0.68, 0.71, 0.74, 0.77, 0.795, 0.815].map((y) => {
    const t = (y - 0.60) / 0.2152;
    return local(y >= 0.814 ? 0 : 0.635 * Math.sqrt(Math.max(0, 1 - t * t)), y);
  });
  // An open band round the cup's wall: a short ring of outward-facing quads with smooth radial normals,
  // slightly proud of the body. Its flat silhouette is the convex hull of the ring, a band across the cup.
  const bandSolid = (y0: number, r0: number, y1: number, r1: number) => {
    const segments = 18;
    const positions: number[] = [], normals: number[] = [], indices: number[] = [];
    const z0 = y0 - Z_REF, z1 = y1 - Z_REF;
    const d = Math.hypot(z1 - z0, r0 - r1), nr = (z1 - z0) / d, nz = (r0 - r1) / d;
    for (let i = 0; i < segments; i += 1) {
      const a = (i / segments) * Math.PI * 2, b = ((i + 1) / segments) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const base = i * 4;
      positions.push(
        r0 * width * ca, r0 * width * sa, z0, r0 * width * cb, r0 * width * sb, z0,
        r1 * width * cb, r1 * width * sb, z1, r1 * width * ca, r1 * width * sa, z1,
      );
      normals.push(nr * ca, nr * sa, nz, nr * cb, nr * sb, nz, nr * cb, nr * sb, nz, nr * ca, nr * sa, nz);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return { kind: 'custom' as const, positions, normals, indices };
  };
  // The two accent bands painted across the cup, now raised bands round its belly.
  const belt1 = bandSolid(0.24, 0.600, 0.345, 0.606);
  const belt2 = bandSolid(-0.52, 0.486, -0.475, 0.496);
  const foot = bandSolid(-0.63, 0.456, -0.56, 0.468);
  // Loop handle: a C-shaped outline cut from the drawn ring, attached to the wall at its top and bottom.
  const R = 0.315;
  const tube = 0.085;
  const grip = (theta: number, rad: number): Pt => {
    const c = Math.cos(theta), s = Math.sin(theta);
    return local(0.587 + (rad * c + 0.165 * rad * s) / 1.48, 0.025 + (rad * s) / 0.87);
  };
  const a0 = (262 * Math.PI) / 180;
  const a1 = (458 * Math.PI) / 180;
  const steps = 16;
  const handle: Pt[] = [];
  for (let i = 0; i <= steps; i += 1) handle.push(grip(a0 + ((a1 - a0) * i) / steps, R + tube));
  for (let i = steps; i >= 0; i -= 1) handle.push(grip(a0 + ((a1 - a0) * i) / steps, R - tube));
  return {
    body: { kind: 'lathe' as const, profile: body, segments: 14 },
    lip: { kind: 'lathe' as const, profile: lip, segments: 14 },
    belt1,
    belt2,
    foot,
    handle: { kind: 'extrude' as const, outline: handle, depth: 0.16 * width, bevel: 0.03 * width },
  };
}

export default defineEffect({
  id: 'water.raised-cup-bounce',
  title: 'Droplets bouncing over a raised cup',
  category: 'water',
  use: 'Place at the raised rim when a toast jolts a drink and sends beads hopping back into the cup.',
  find: {
    en: ['droplets bounce over raised cup', 'toast splash', 'drink sloshing in a lifted mug', 'water drops hopping above the rim'],
    zh: ['举杯时水滴弹起', '杯口水珠跳动', '干杯溅水', '杯中饮料晃动'],
  },
  events: ['water.splash', 'victory'],
  timing: 'once', duration: 1.9, elemental: true,
  extent: 1.72, extentMax: 2.16, center: [0, -0.16 + LIFT],
  kind: 'spray', objects: ['cup'],
  params: {
    width: { default: 1, min: 0.8, max: 1.24, about: 'Width of the cup and its liquid surface.' },
    taper: { default: 0.17, min: 0.055, max: 0.29, about: 'How far the walls curve in towards the foot.' },
    raise: { default: 0.48, min: 0.2, max: 0.72, about: 'Distance the cup travels into the toast.' },
    count: { default: 5, min: 3, max: 12, about: 'Number of beads thrown up by the drink.' },
    radius: { default: 0.103, min: 0.072, max: 0.14, about: 'Radius of the largest liquid beads.' },
    height: { default: 1.19, min: 0.68, max: 1.56, about: 'Height of the first leap above the rim.' },
    rebound: { default: 0.58, min: 0.39, max: 0.73, about: 'Fraction of speed retained when a bead hits the drink.' },
    spread: { default: 0.43, min: 0.24, max: 0.48, about: 'Half-span of the fan across the cup opening.' },
  },
  variants: {
    cheers: { about: 'A brisk toast sends a wide fan of fine droplets high into the air.', params: { count: 12, height: 1.54, spread: 0.48, radius: 0.073, raise: 0.7 }, speed: 1.14 },
    cocoa: { about: 'A stout mug of cocoa tosses three heavy drops in a lazy hop.', colors: ['#c06e42', '#592437', '#ffc369', '#fff5de'], params: { width: 1.21, taper: 0.06, height: 0.75, count: 3, radius: 0.14, rebound: 0.41 }, speed: 0.84 },
    fizz: { about: 'A narrow fruit punch cup sends a cluster of springy pink beads straight up.', colors: ['#f6588b', '#852470', '#ffa134', '#fff9c6'], params: { width: 0.82, taper: 0.28, rebound: 0.72, spread: 0.29, count: 5 } },
  },
  build(fx) {
    const { width, taper, raise, count, radius, height, rebound, spread } = fx.p as Record<
      'width' | 'taper' | 'raise' | 'count' | 'radius' | 'height' | 'rebound' | 'spread', number>;
    const calm = fx.reduced;
    const rise = raise * (calm ? 0.25 : 1);
    const phase = fx.rand.range(-0.55, 0.55);
    const unit = (v: number) => Math.min(1, Math.max(0, v));
    const scale = (u: number) => ease.outCubic(unit(u / 0.065)) * ease.outCubic(unit((0.93 - u) / 0.27));
    const rim = (u: number) => {
      const lift = unit(u / 0.12);
      return -rise * (1 - lift * lift * (3 - 2 * lift)) - 0.16 * (1 - scale(u));
    };
    const sway = (u: number) => (calm ? 0.025 : 0.13) * Math.sin(23 * u + phase) * Math.exp(-4 * u);

    // The cup stands on the floor in space: solid handle, body (with the drawn face as its Canvas fallback),
    // two accent belts and a rolled lip. Its rise is a lift along the height axis of the ground frame.
    const solids = cupSolids(width, taper);
    // The body geometry carries the taper itself; a small size share lets layout and scaling see it as well.
    const taperK = 1 + 0.12 * (taper - 0.17);
    const cupPos: [number, number, number] = [0, 0, H_BASE - rise];
    const cupLift = rise * 16;
    const fallbackSpec: ShapeSpec = {
      name: 'cup', pos: (u: number): [number, number] => [0.13 * width * scale(u), LIFT + rim(u) - 0.6 * scale(u)],
      size: [(u: number) => width * scale(u), (u: number) => scale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { taper }, glow: 0,
    };
    const bodyFallback: NonNullable<MeshSpec['fallback']> = { shape: raisedCup, spec: fallbackSpec };
    const meshSize = (u: number) => scale(u) * taperK;
    fx.mesh({
      name: 'cup', geometry: solids.handle, pos: cupPos, size: meshSize, lift: cupLift, drag: 16, variation: 0,
      color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.45, emissive: 0.12, fallback: 'none',
    });
    fx.mesh({
      name: 'cup', geometry: solids.body, pos: cupPos, size: meshSize, lift: cupLift, drag: 16, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.12, fallback: bodyFallback,
    });
    fx.mesh({
      name: 'cup', geometry: solids.foot, pos: cupPos, size: meshSize, lift: cupLift, drag: 16, variation: 0,
      color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.35, emissive: 0.12, fallback: 'none',
    });
    fx.mesh({
      name: 'cup', geometry: solids.belt2, pos: cupPos, size: meshSize, lift: cupLift, drag: 16, variation: 0,
      color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.35, emissive: 0.16, fallback: 'none',
    });
    fx.mesh({
      name: 'cup', geometry: solids.belt1, pos: cupPos, size: meshSize, lift: cupLift, drag: 16, variation: 0,
      color: 'accent', color2: 'accent', color3: 'secondary', rim: 0.35, emissive: 0.25, fallback: 'none',
    });
    fx.mesh({
      name: 'cup', geometry: solids.lip, pos: cupPos, size: meshSize, lift: cupLift, drag: 16, variation: 0,
      color: 'accent', color2: 'accent', color3: 'secondary', rim: 0.4, emissive: 0.2, fallback: 'none',
    });
    // The drink's surface rests at the cup's mouth, facing the camera at the rim's height in space.
    fx.shape(disc, {
      name: 'drink', pos: (u: number) => [0, LIFT + rim(u) - 0.022 * scale(u), 0], facing: 'camera', rot: sway,
      size: [u => 0.57 * width * scale(u), u => 0.151 * scale(u)],
      color: 'primary', color2: 'accent', glow: 0.05, p: { radius: 0.92, hole: -0.1, bloom: 0 },
    });
    // The first ripple comes from the lift, the second from the returning spray.
    const peak = height * (calm ? 0.36 : 1);
    const g = 27;
    const flight = Math.sqrt(8 * peak / g);
    for (const at of [0.21, 0.26 + flight * 0.84, 0.26 + flight * (0.9 + rebound)]) {
      fx.shape(cupRipple, {
        name: 'ripples', at, dur: 0.29, size: [1.0 * width, 0.244], pos: [0, LIFT - 0.015, 0], facing: 'camera',
        color: 'core', color2: 'primary', glow: 0.16,
        p: { radius: u => 0.12 + 0.81 * ease.outCubic(u), width: u => 0.27 * (1 - u), bloom: 0 },
      });
    }
    // Each bead collides with the meniscus once, then merges on its next landing. The sim runs in the
    // lifted space: the meniscus plane sits at the rim height LIFT.
    const n = Math.max(1, Math.round(count * fx.intensity));
    const beads = Array.from({ length: n }, (_, i) => {
      const lane = ((i + fx.rand.range(0.22, 0.78)) / n) * 2 - 1;
      const reach = lane * spread * width;
      const lift = peak * (1 - 0.64 * Math.abs(lane)) * fx.rand.range(0.92, 1.04) * (i % 2 ? 0.9 : 1);
      const r = radius * fx.rand.range(0.72, 1.08) * (1.63 - 0.85 * fx.look.solid);
      return { x: reach * 0.78, y: LIFT, r, vx: 0.22 * reach / Math.sqrt(8 * lift / g),
        vy: Math.sqrt(2 * lift * g), delay: fx.rand.range(0, 0.11), bounce: 0, absorbed: -1 };
    });
    fx.sim({
      name: 'droplets', at: 0.21,
      init: () => beads.map(b => ({ ...b })),
      step(drops, dt, t, _rng, io) {
        for (const b of drops) {
          if (t >= b.delay && b.absorbed < 0) {
            b.x += (b.vx + 0.5 * io.wind * dt) * dt;
            b.vx += io.wind * dt;
            b.y += (b.vy - 0.5 * g * io.gravity * dt) * dt;
            b.vy -= g * io.gravity * dt;
            if (io.floor && b.y <= io.floor.y + LIFT && b.vy < 0) {
              b.y = io.floor.y + LIFT;
              b.vy *= -io.floor.bounce;
              b.vx *= 1 - io.floor.friction;
            } else if (b.y <= LIFT && b.vy < 0 && Math.abs(b.x) < 0.54 * width) {
              b.y = LIFT;
              if (b.bounce++) b.absorbed = t;
              else {
                b.vy *= -rebound;
                b.vx *= -0.75;
              }
            }
          }
        }
      },
      draw(drops, pen, t, io) {
        const total = Math.round(drops.length * io.density);
        for (let i = 0; i < total; i++) {
          const b = drops[Math.floor((i + 0.5) * drops.length / total)]!;
          const r = b.r * unit((t - b.delay) / 0.05) * unit((1.37 - t) / 0.16)
            * (b.absorbed < 0 ? 1 : unit(1 - (t - b.absorbed) / 0.078));
          if (r > 0) {
            const squash = unit(1 - Math.abs(b.y - LIFT) / (1.55 * b.r));
            const size = r * (1 + 0.33 * squash);
            const aspect = 1 + 0.05 * Math.min(8, Math.abs(b.vy)) - 0.79 * squash;
            const x = b.x, y = b.y + 0.28 * r;
            pen.mark({ x, y, size, aspect, rot: Math.PI / 2, sprite: 'disc', color: 'primary', glow: 0.05 });
            pen.mark({ x: x - 0.22 * r, y: y + 0.3 * size * aspect, size: r * 0.35, sprite: 'disc', color: 'core', glow: 0.14 });
          }
        }
      },
    });
    fx.sound('hit', { at: 0.21, volume: 0.22, pitch: 1.5 });
    fx.sound('hit', { at: 0.26 + flight * 0.84, volume: 0.1, pitch: 1.88 });
  },
});
