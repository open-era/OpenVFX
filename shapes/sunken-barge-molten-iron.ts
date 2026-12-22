// Shapes for a sunken barge leaking molten iron: a spreading molten iron pool with a cooling crust, and the
// ragged glowing breach in the hull side that the iron pours out of.
import { defineShape } from '../core/define.ts';

/** A spreading ground pool of molten iron: bright hot core, dark cooling crust islands and a glowing shore lip. */
export const moltenPool = defineShape({
  name: 'molten-pool',
  about: 'A spreading ground pool of molten iron with a bright hot core, cooling crust islands and a glowing shore lip.',
  params: { radius: 1, irregular: 0.55, seed: 1.2, heat: 1, crust: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  if (p_radius < 0.01) return vec4(0.0);
  float ang = atan(uv.y, uv.x);
  float rim = 0.78 + p_irregular * (0.070 * sin(2.0 * ang + p_seed) + 0.052 * sin(3.0 * ang - 1.3 * p_seed)
    + 0.030 * sin(5.0 * ang + 0.9 * p_seed + 0.7) + 0.015 * sin(8.0 * ang + 2.3 * p_seed));
  float R = rim * p_radius;
  float rad = length(uv);
  float d = rad - R;
  float inner = clamp(rad / max(R, 1e-3), 0.0, 1.0);

  float heatK = clamp(p_heat, 0.0, 1.6);
  float crustK = clamp(p_crust, 0.0, 1.5);

  // Ragged cooling crust islands, thickening toward the shore.
  float n1 = sin(uv.x * 4.6 + p_seed) * sin(uv.y * 5.9 - 1.7 * p_seed);
  float n2 = sin(uv.x * 8.7 - 2.1 * p_seed + uv.y * 4.1) * sin(uv.y * 10.3 + p_seed);
  float ragged = 0.5 + 0.24 * n1 + 0.17 * n2 + 0.36 * inner;
  float crust = smoothstep(0.58, 0.92, ragged) * crustK;
  crust *= smoothstep(0.16, 0.42, inner + 0.08 * n1);

  // Molten body: white hot at the centre, deep at the shore.
  vec3 hot = mix(c0, c2, 0.86 * smoothstep(0.10, 0.80, 1.0 - inner) * min(1.0, heatK));
  vec3 col = mix(hot, c1, 0.78 * crust);
  // Bright shore lip just inside the edge.
  float lip = 1.0 - smoothstep(0.0, 0.070, abs(d + 0.060));
  col = mix(col, mix(c0, c2, 0.5 * min(1.0, heatK)), 0.55 * lip);
  // Dark crusted rim outside the edge.
  col = mix(col, c1, smoothstep(-0.015, 0.045, d));

  float a = max(fillw(d, 0.55), EDGE * 0.4 * halo(max(d, 0.0), 0.13));
  return vec4(inked(col, d), a);
}`,
});

/** A ragged glowing hole in the hull plating where molten iron leaks: hot mouth inside a dark crusted rim. */
export const breachHole = defineShape({
  name: 'breach-hole',
  about: 'A ragged glowing hole in the hull plating where molten iron leaks, hot at the mouth inside a dark rim.',
  params: { radius: 0.8, seed: 0.7, heat: 1, wobble: 0.3 },
  glsl: `
vec4 shape(vec2 uv) {
  if (p_radius < 0.01) return vec4(0.0);
  float ang = atan(uv.y, uv.x);
  float rim = p_radius * (0.78 + p_wobble * (0.16 * sin(2.0 * ang + p_seed) + 0.12 * sin(3.0 * ang - 1.7 * p_seed)
    + 0.08 * sin(5.0 * ang + 0.8 * p_seed + 1.1)));
  float rad = length(uv * vec2(1.0, 1.25));
  float d = rad - rim;
  float inner = clamp(rad / max(rim, 1e-3), 0.0, 1.0);
  float heatK = clamp(p_heat, 0.0, 1.6);
  vec3 mouth = mix(c0, c2, 0.6 * min(1.0, heatK));
  vec3 col = mix(mouth, c1, smoothstep(0.38, 0.94, inner));
  float a = max(fillw(d, 0.55), EDGE * 0.5 * halo(max(d, 0.0), 0.32));
  return vec4(inked(col, d), a);
}`,
});
