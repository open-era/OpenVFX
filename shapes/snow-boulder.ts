import { defineShape } from '../core/define.ts';

/** Height of the rock's foot above its origin, as a share of its drawn height. */
export const SNOW_BOULDER_FOOT = 0.86;

/** Flat hosts foreshorten solid silhouettes by cos 30 degrees; the rear crag divides its height by this. */
const FLAT_HEIGHT = Math.sqrt(0.75);

// The drawing's supporting planes meet at these nine corners in shape coordinates (right, up):
// the four crown slopes 0.77+0.16x, 0.72-0.32x, 1.65+2.12x and 1.33-1.49x, the foot line
// -0.86+0.11x and the steep flank planes -x-0.94-0.09y, x-0.89+0.16y, -x-0.5y-1.16, x-0.55y-1.18.
// They run counterclockwise around the silhouette, so the outline is a simple convex polygon.
const BOULDER_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.9141, -0.2879], [-0.8917, -0.5366], [-0.6919, -0.9361], [0.7525, -0.7772], [0.9554, -0.4085],
  [0.8892, 0.0051], [0.5214, 0.5532], [-0.1042, 0.7533], [-0.4490, 0.6982],
];

type Vec2 = readonly [number, number];
/** A solid in the engine's local axes: right, away, up. */
export type BoulderSolid =
  | { kind: 'extrude'; outline: Vec2[]; depth: number; bevel: number }
  | { kind: 'custom'; positions: number[]; indices: number[] };

/** Depth of the solid rock in effect units: chunky enough to read as a boulder from every side. */
export const snowBoulderDepth = (radius: number): number => 1.25 * radius;

/** Chamfer on the front and back rims, kept below the outline's tightest corner at every parameter value. */
const snowBoulderBevel = (radius: number, height: number): number => 0.1 * Math.min(radius, height * 1.6);

/** Where the taller rear crag sits behind the front rock, in effect units away from the viewer. */
const snowBoulderCrestAway = (radius: number): number => 0.46 * radius;

const cross = (a: Vec2, b: Vec2): number => a[0] * b[1] - a[1] * b[0];

/**
 * Extrude a simple convex outline into a solid whose local depth is shifted by `away`.
 * Flat 2D hosts project a mesh's authored `pos` depth across the ground plane, which would lift
 * a part placed behind the play plane; baking the depth offset into the geometry keeps the part
 * on its drawn ground while standing it at its real depth in space. Triangles are wound
 * counterclockwise from outside with chamfered rims, the same way as the engine's extrusion.
 */
function extrudeAt(outlineIn: readonly Vec2[], depth: number, bevel: number, away: number): BoulderSolid {
  const p: Vec2[] = outlineIn.map(([x, z]) => [x, z]);
  let area = 0;
  for (let i = 0; i < p.length; i += 1) {
    const a = p[i]!, b = p[(i + 1) % p.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  if (area < 0) p.reverse();
  const n = p.length;
  const h = depth / 2;
  const edge = h - bevel;
  // Unit inward normals of each edge; the inset polygon is the intersection of offset lines.
  const inward = p.map(([x, z], i) => {
    const b = p[(i + 1) % n]!;
    const dx = z - b[1], dz = b[0] - x;
    const len = Math.hypot(dx, dz) || 1;
    return [dx / len, dz / len] as Vec2;
  });
  const inset: Vec2[] = bevel > 0 ? p.map(([x, z], i) => {
    const a = inward[(i + n - 1) % n]!, b = inward[i]!;
    const d = bevel / (1 + a[0] * b[0] + a[1] * b[1]);
    return [x + d * (a[0] + b[0]), z + d * (a[1] + b[1])];
  }) : p;
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    positions.push(x, y + away, z);
    return positions.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number): void => { indices.push(a, b, c); };
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const [ax, az] = p[i]!, [bx, bz] = p[j]!, [cx, cz] = inset[i]!, [dx, dz] = inset[j]!;
    // Straight side wall between the chamfered rims.
    const a1 = add(ax, edge, az), b1 = add(bx, edge, bz), b2 = add(bx, -edge, bz), a2 = add(ax, -edge, az);
    tri(a1, b1, b2); tri(a1, b2, a2);
    if (bevel > 0) {
      // Front chamfer (toward the viewer) and back chamfer.
      const af = add(ax, -edge, az), bf = add(bx, -edge, bz), df = add(dx, -h, dz), cf = add(cx, -h, cz);
      tri(af, bf, df); tri(af, df, cf);
      const cb = add(cx, h, cz), db = add(dx, h, dz), bb = add(bx, edge, bz), ab = add(ax, edge, az);
      tri(cb, db, bb); tri(cb, bb, ab);
    }
  }
  // Convex caps as fans over the inset outline: front faces -away, back faces +away.
  const f0 = add(inset[0]![0], -h, inset[0]![1]);
  for (let i = 1; i < n - 1; i += 1) {
    const fi = add(inset[i]![0], -h, inset[i]![1]), fj = add(inset[i + 1]![0], -h, inset[i + 1]![1]);
    tri(f0, fi, fj);
  }
  const b0 = add(inset[0]![0], h, inset[0]![1]);
  for (let i = 1; i < n - 1; i += 1) {
    const bi = add(inset[i]![0], h, inset[i]![1]), bj = add(inset[i + 1]![0], h, inset[i + 1]![1]);
    tri(bj, bi, b0);
  }
  return { kind: 'custom', positions, indices };
}

/**
 * The front boulder as a solid rock: the drawn silhouette cut through real depth with chamfered
 * rims, at true scale so falling snow rests on its crown at the drawn surface height.
 */
export function snowBoulderSolid(radius: number, height: number): BoulderSolid {
  const foot = height * SNOW_BOULDER_FOOT;
  return {
    kind: 'extrude',
    outline: BOULDER_OUTLINE.map(([x, y]): Vec2 => [x * radius, foot + y * height]),
    depth: snowBoulderDepth(radius),
    bevel: snowBoulderBevel(radius, height),
  };
}

/**
 * The rear crag of the boulder: the same crown outline standing behind the front rock and taller
 * in depth, so a real ridge rises above the painted front face from the front view. Its height is
 * divided by the flat host foreshortening so its silhouette stays inside the drawn outline there.
 */
export function snowBoulderCrest(radius: number, height: number): BoulderSolid {
  const foot = height * SNOW_BOULDER_FOOT;
  const outline = BOULDER_OUTLINE.map(([x, y]): Vec2 => [x * radius, (foot + y * height) / FLAT_HEIGHT]);
  return extrudeAt(outline, 1.0 * radius, snowBoulderBevel(radius, height), snowBoulderCrestAway(radius));
}

/** The original faceted drawing of the boulder, painted on the front plane of the solid and used flat in 2D hosts. */
export const snowBoulder = defineShape({
  name: 'snow-boulder',
  about: 'Broken granite with a broad crown, stepped facets and mineral seams.',
  params: { grain: 0, tint: 0.45 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y;
    vec2 stone = uv * vec2(1.9, 1.0) + p_grain;
    float chips = vnoise(stone * 17.0) - 0.5;
    float strata = vnoise(stone * 5.0) - 0.5;
    float crown = min(min(0.77 + 0.16*x, 0.72 - 0.32*x), min(1.65 + 2.12*x, 1.33 - 1.49*x));
    float edge = max(max(y - crown, -0.86-y + 0.11*x), max(-x-0.94-0.09*y, x-0.89+0.16*y));
    edge = max(edge, max(-0.5*y-x-1.16, x-0.55*y-1.18));
    edge += 0.035*chips + 0.018*strata;
    float rift = x - 0.32 + 0.32*y + 0.14*abs(y+0.23) + 0.045*strata;
    float ledge = y - 0.23 + 0.55*abs(x+0.13) + 0.13*x + 0.08*strata;
    float split = x + 0.47 - 0.31*y - 0.22*abs(y+0.37) + 0.04*strata;
    vec3 rock = mix(c0*0.46, c1*0.36, step(0.0,rift));
    rock = mix(rock,c1*0.58,step(split,0.0));
    rock = mix(rock,c2*0.74,step(0.0,ledge));
    rock = mix(rock,c0*0.68,step(0.0,ledge)*step(0.0,rift));
    float toe = step(y,-0.52+0.16*x-0.15*abs(x+0.37)+0.09*strata);
    rock *= 1.0 - 0.44*toe;
    float seam = abs(y+0.32-0.27*x+0.19*abs(x+0.25)+0.08*strata);
    rock *= 1.0 + 0.28*strata + 0.26*chips + 0.55*step(seam,0.017)*step(x,0.25);
    rock *= 1.0-0.52*step(abs(rift),0.012)*step(y,0.27);
    float grey = 0.28*rock.r + 0.57*rock.g + 0.15*rock.b;
    rock = mix(vec3(grey),rock,p_tint);
    return vec4(inked(rock,edge),fillw(edge,0.23));
  }`,
});
