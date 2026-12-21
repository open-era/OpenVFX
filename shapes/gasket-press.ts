import { defineShape } from '../core/define.ts';

// A shallow bevel shows the thickness of the pane even where the scene shows through.
export const sealPane = defineShape({
  name: 'seal-pane',
  about: 'Oblique glass with a polished front edge and paired window reflections.',
  params: { depth: 0.5, bevel: 0.055, shine: 0, slide: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - uv.y * 0.19, uv.y / p_depth);
  vec2 b = abs(q) - vec2(0.79, 0.78);
  float top = (length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.055) * p_depth;
  float z = clamp(-uv.y, 0.0, p_bevel);
  vec2 lower = uv + vec2(0.0, z);
  vec2 v = abs(vec2(lower.x - lower.y * 0.19, lower.y / p_depth)) - vec2(0.79, 0.78);
  float d = min(top, (length(max(v, 0.0)) + min(max(v.x, v.y), 0.0) - 0.055) * p_depth);
  float x = uv.x - 0.58 * uv.y + p_shine + p_slide;
  float streak = min(abs(x + 0.54) - 0.061, abs(x + 0.42) - 0.014);
  streak = min(streak, min(abs(x - 0.58) - 0.028, abs(x - 0.67) - 0.009));
  float mirror = fillw(streak, 0.12);
  float edge = stroke(top, 0.029) + stroke(d, 0.016);
  float side = smoothstep(-0.004, 0.004, top);
  vec3 glass = mix(c0, c1, 0.24 + 0.15 * uv.x);
  glass = mix(glass, c0, mirror);
  glass = mix(glass, c1, max(side, min(edge, 1.0)));
  float gleam = smoothstep(0.62, 0.82, abs(q.x)) * smoothstep(0.55, 0.76, abs(q.y));
  glass = mix(glass, c2, 0.8 * gleam);
  float a = max(max(side, min(edge, 1.0)), mirror * 0.64);
  a = EDGE > 0.2 ? 0.16 + 0.82 * a : step(0.48, a);
  return vec4(glass, fillw(d, 0.15) * a);
}`,
});

export const sealFoot = defineShape({
  name: 'seal-foot',
  about: 'The narrow footprint at the glass widens into a continuous pressure rim.',
  params: { depth: 0.5, radius: 0.46, spread: 0.1, load: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float dist = abs(length(vec2(uv.x, uv.y / p_depth)) - p_radius);
  float d = (dist - p_spread) * p_depth;
  float lip = smoothstep(0.66, 0.99, dist / max(p_spread, 0.001));
  vec3 shade = mix(c0 * 0.42, mix(c1, c2, lip), p_load * lip);
  return vec4(shade, fillw(d, 0.15) * smoothstep(0.0, 0.025, p_spread));
}`,
});

// Project the two cylindrical walls separately. The hole is the intersection of the
// openings at the top and bottom, so the far inside wall remains visible at a low angle.
export const sealRubber = defineShape({
  name: 'seal-rubber',
  about: 'Moulded annular seal with a rolling shoulder, recessed crown and compression fold.',
  params: { depth: 0.5, radius: 0.46, spread: 0.1, height: 0.22, shine: 0, load: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(uv.x, uv.y / p_depth);
  vec2 b = vec2(uv.x, (uv.y - p_height) / p_depth);
  float base = length(a);
  float crown = length(b);
  float r = p_radius + p_spread;
  float bore = p_radius - p_spread;
  float outside = length(vec2(uv.x, clamp(0.0, b.y, a.y))) - r;
  float inside = bore - max(base, crown);
  float d = max(outside, inside) * p_depth;
  float band = (crown - p_radius) / p_spread;
  float face = fillw((abs(band) - 1.0) * p_spread * p_depth, 0.12);
  float x = uv.x / r;
  float y = sqrt(max(0.0, r * r - uv.x * uv.x)) * p_depth;
  float h = clamp((uv.y + y) / p_height, 0.0, 1.0);
  float key = 1.0 - smoothstep(0.02, 0.42, abs(x + 0.44 + p_shine));
  float kicker = 1.0 - smoothstep(0.0, 0.16, abs(x - 0.76 + p_shine));
  float fold = 1.0 - smoothstep(0.025, 0.10, abs(h - 0.34 - p_load * 0.1));
  vec3 wall = mix(c0, c1, 0.16 + 0.30 * h + 0.19 * key);
  wall *= (0.28 + 0.32 * h + 0.13 * key + 0.11 * kicker) * (1.0 - 0.57 * fold);
  if (crown < bore) wall = mix(c0, c1, 0.12) * (0.23 + 0.16 * key + 0.12 * base);
  float roll = 1.0 - band * band;
  float groove = 1.0 - smoothstep(0.04, 0.16, abs(band + 0.22));
  float rim = 1.0 - smoothstep(0.04, 0.23, abs(band - 0.69));
  vec3 rubber = mix(c0, c1, 0.32 + 0.47 * clamp(roll, 0.0, 1.0));
  rubber *= (0.50 + 0.25 * key + 0.13 * kicker - b.y * 0.18) * (1.0 - 0.57 * groove);
  rubber = mix(rubber, c2, rim * (0.32 + 0.43 * key + 0.21 * kicker));
  rubber = mix(rubber, c0, 0.78 * (1.0 - smoothstep(-0.79, -0.34, band)));
  return vec4(inked(mix(wall, rubber, face), 3.2 * d), fillw(d, 0.16));
}`,
});

/**
 * One arc block of the moulded rubber ring as a solid: local X points radially outward, Y tangentially,
 * Z is height. `radius` is the ring's local mid radius, `thick` the radial half-thickness, `height` the wall
 * height. Blocks are placed around the ring by fx.mesh (count and radius), so each one is a small closed solid.
 */
export function sealArcSlice(radius: number, thick: number, height: number, halfArc: number, steps = 2) {
  const positions: number[] = [];
  const indices: number[] = [];
  const rings: number[][] = [];
  const section: readonly (readonly [number, number])[] = [[-thick, 0], [-thick, height], [thick, height], [thick, 0]];
  for (let k = 0; k <= steps; k += 1) {
    const phi = -halfArc + (2 * halfArc * k) / steps;
    const cx = radius * (Math.cos(phi) - 1);
    const cy = radius * Math.sin(phi);
    const ring: number[] = [];
    for (const [dr, z] of section) {
      ring.push(positions.length / 3);
      positions.push(cx + dr, cy, z);
    }
    rings.push(ring);
  }
  const quad = (a: number, b: number, c: number, d: number): void => { indices.push(a, b, c, a, c, d); };
  for (let k = 0; k < steps; k += 1) {
    const r0 = rings[k]!;
    const r1 = rings[k + 1]!;
    for (let e = 0; e < 4; e += 1) {
      const e2 = (e + 1) % 4;
      quad(r0[e]!, r1[e]!, r1[e2]!, r0[e2]!);
    }
  }
  const first = rings[0]!;
  const last = rings[steps]!;
  quad(first[0]!, first[1]!, first[2]!, first[3]!);
  quad(last[0]!, last[3]!, last[2]!, last[1]!);
  return { kind: 'custom' as const, positions, indices };
}
