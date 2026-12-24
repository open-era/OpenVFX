import { defineShape } from '../core/define.ts';

export const coldCrate = defineShape({
  name: 'cold-crate',
  about: 'An open slatted packing case with a recessed mouth, cross braces and studded rim.',
  params: { brace: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float body = max(q.x - 0.88, abs(uv.y + 0.09) - 0.73);
  float lip = max(q.x - 0.95, abs(uv.y - 0.61) - 0.115);
  float mouth = max(q.x + 0.53 * (uv.y - 0.71) - 0.93, abs(uv.y - 0.75) - 0.16);
  float d = min(min(body, lip), mouth);
  vec2 face = vec2(q.x, abs(uv.y + 0.10));
  float groove = abs(fract(uv.x * 3.25 + 0.5) - 0.5);
  vec3 wood = mix(c0, c1, 0.14 + 0.15 * uv.y + 0.08 * sin(floor(uv.x * 3.25 + 0.5) * 3.7));
  wood *= 0.54 + 0.46 * smoothstep(0.02, 0.065, groove);
  float plank = min(abs(face.x * 0.74 - face.y) - p_brace, min(0.735 - face.x, 0.535 - face.y));
  vec3 edge = mix(c0, c1, 0.48 + 0.25 * uv.y);
  vec3 rgb = mix(wood, edge, fillw(plank, 0.11));
  rgb *= 1.0 - 0.45 * stroke(plank, 0.023);
  float opening = max(q.x + 0.55 * (uv.y - 0.71) - 0.82, abs(uv.y - 0.77) - 0.085);
  rgb = mix(rgb, c0 * 0.48, fillw(opening, 0.12));
  rgb = mix(rgb, edge * 0.84, fillw(lip, 0.15));
  rgb = mix(rgb, c2, 0.75 * stroke(uv.y - 0.69, 0.028));
  float stud = length(vec2(q.x - 0.802, abs(uv.y + 0.05) - 0.65)) - 0.036;
  rgb = mix(rgb, c2, fillw(stud, 0.04));
  return vec4(inked(rgb, d * 1.8), fillw(d, 0.15));
}`,
});

export const rimMist = defineShape({
  name: 'rim-mist',
  about: 'A low mound of vapour with overlapping eddies rolling out from the centre.',
  params: { phase: 0, curl: 0.4, seed: 1, lobes: 4 },
  glsl: `vec4 shape(vec2 uv) {
  float a = p_phase;
  vec2 drift = vec2(cos(a), sin(a));
  vec2 cell = uv * vec2(p_lobes, 1.55) + vec2(p_seed, 0.0);
  float roll = vnoise(cell + drift * 0.72);
  float crease = fbm(cell * 1.8 + drift.yx + roll * p_curl);
  float h = 0.57 + p_curl * 0.64 * (roll - 0.43) + 0.18 * (crease - 0.5);
  float d = length(vec2(uv.x, uv.y * 0.94)) - mix(h, 0.85, abs(uv.x));
  d += 0.05 * sin(uv.x * p_lobes * 3.5 + roll * 5.0 + a);
  float lightness = clamp(0.54 + 0.4 * uv.y + 0.45 * (crease - 0.5) + 0.25 * roll, 0.0, 1.0);
  if (EDGE < 0.2) lightness = floor(lightness * 4.0) / 4.0;
  vec3 rgb = mix(mix(c1, c0, smoothstep(0.05, 0.62, lightness)), c2, smoothstep(0.54, 0.99, lightness));
  float coverage = EDGE < 0.2 ? fill(d) : (1.0 - smoothstep(-0.36, 0.08, d)) * (0.62 + 0.38 * crease);
  return vec4(inked(rgb, d * 1.8), coverage);
}`,
});

/* ---- Solid crate geometry for the 3D scene ----
 * Local axes are right, away, up and the mesh `size` is the effect's height parameter, so every coordinate is in
 * card heights: x is the card's horizontal measure (scaled by width/height), z is height above the floor divided by
 * height. The shell is a hollow open-top box with corner posts and side battens; the rim is a raised frame around
 * the mouth. Both silhouettes stay inside the painted crate's opaque area so the 2D drawing covers them exactly.
 */
export type CrateGeometry = { kind: 'custom'; positions: number[]; indices: number[] };
type Box = readonly [number, number, number, number, number, number];

function boxMesh(boxes: readonly Box[]): CrateGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [x0, x1, y0, y1, z0, z1] of boxes) {
    const base = positions.length / 3;
    positions.push(
      x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0,
      x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1,
    );
    const q = (a: number, b: number, c: number, d: number): void => {
      indices.push(base + a, base + b, base + c, base + a, base + c, base + d);
    };
    q(4, 5, 6, 7); // up
    q(0, 3, 2, 1); // down
    q(1, 2, 6, 5); // right
    q(0, 4, 7, 3); // left
    q(2, 3, 7, 6); // away
    q(0, 1, 5, 4); // toward the viewer
  }
  return { kind: 'custom', positions, indices };
}

/** Open-topped slatted packing case: floor slab, four walls, corner posts and three side battens per flank. */
export function crateShell(k: number): CrateGeometry {
  const w = 0.78 * k, d = 0.43 * k, t = 0.075 * k, post = 0.032 * k;
  const bot = -0.82, top = 0.64;
  const boxes: Box[] = [
    [-w, w, -d, d, bot, bot + 0.11],
    [-w, w, -d, -d + t, bot, top],
    [-w, w, d - t, d, bot, top],
    [-w, -w + t, -d + t, d - t, bot, top],
    [w - t, w, -d + t, d - t, bot, top],
  ];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      boxes.push([
        sx > 0 ? w : -(w + post), sx > 0 ? w + post : -w,
        sy > 0 ? d : -(d + post), sy > 0 ? d + post : -d, bot, top,
      ]);
    }
  }
  for (const sx of [-1, 1]) {
    for (const off of [-0.24, 0, 0.24]) {
      const y = off * k, half = 0.035 * k, lip = 0.028 * k;
      boxes.push([
        sx > 0 ? w : -(w + lip), sx > 0 ? w + lip : -w,
        y - half, y + half, bot + 0.06, top - 0.05,
      ]);
    }
  }
  return boxMesh(boxes);
}

/** Raised rim frame around the mouth of the case, wider and deeper than the walls. */
export function crateRim(k: number): CrateGeometry {
  const w = 0.835 * k, d = 0.46 * k, t = 0.10 * k;
  const lo = 0.52, hi = 0.86;
  return boxMesh([
    [-w, w, -d, -d + t, lo, hi],
    [-w, w, d - t, d, lo, hi],
    [-w, -w + t, -d + t, d - t, lo, hi],
    [w - t, w, -d + t, d - t, lo, hi],
  ]);
}
