import { defineShape } from '../core/define.ts';
import { slidingShade } from './sliding-shade.ts';

// Sample the same plank and shadow artwork on the curved sides and the deck.
const paint = slidingShade.glsl;
export const hullShade = defineShape({
  name: 'hull-shade',
  about: 'A planked hull with a curved waterline and shade wrapped over the rail.',
  params: { ...slidingShade.params, depth: 0.61 },
  glsl: `
#define shape paintHull
${paint}
#undef shape
#ifdef SHADER_TYPE
uniform vec4 uPos;
uniform vec3 uU;
uniform vec3 uV;
#endif
vec4 shape(vec2 uv) {
  vec2 flatUV = uv * vec2(1.1, 1.0 + 0.32 / p_depth);
#ifdef SHADER_TYPE
  // Intersect the view ray with an elliptical hull in units of half-length.
  float scale = max(0.0001, length(uU) / 1.1);
  vec3 point = (uU * uv.x + uV * uv.y) / scale;
  vec3 back = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec3 ray = isOrthographic ? -back : normalize(point + (uPos.xyz - cameraPosition) / scale);
  point += 0.68 * p_depth * (normalize(uV) - vec3(0., 1., 0.));
  vec2 radii = vec2(0.92, 0.54 * p_depth);
  vec2 v = ray.xz / radii;
  vec2 q = point.xz / radii;
  float a = max(dot(v, v), 0.00001);
  float b = dot(q, v);
  float h = b * b - a * (dot(q, q) - 1.0);
  float t = (-b - sqrt(max(0.0, h))) / a;
  vec3 side = point + t * ray;
  float x = clamp(side.x, -0.92, 0.92);
  float top = 0.48 + p_curve * x * x * (0.22 + 0.09 * x);
  vec2 st = vec2(x, side.y / p_depth);
  float light = 0.78 + 0.22 * abs(side.z / radii.y);
  float edge = -h / a;
  if (ray.y < -0.001 && (st.y > top || a < 0.0001)) {
    vec2 deck = point.xz + ray.xz * ((0.48 * p_depth - point.y) / ray.y);
    for (int i = 0; i < 3; i++) {
      x = clamp(deck.x, -0.92, 0.92);
      top = 0.48 + p_curve * x * x * (0.22 + 0.09 * x);
      deck = point.xz + ray.xz * ((top * p_depth - point.y) / ray.y);
    }
    edge = length(deck / radii) - 1.0;
    // Sample only the cap rail, not the row of portholes on the side.
    float across = deck.y / radii.y;
    float bottom = -0.68 + p_curve * x * x * (0.63 + 0.22 * x);
    st = vec2(x, top - (top - bottom) * (0.09 + 0.05 * across));
    float groove = abs(fract(across * 0.5 * p_boards + 0.5) - 0.5);
    light = mix(0.56 + across * 0.09 - 0.21 * fillw(groove - 0.06, 0.1), 1.0, step(-0.1, edge));
  }
  vec4 col = paintHull(st);
  col.a *= fillw(edge, 0.15);
  col.rgb *= light;
  return col;
#else
  return paintHull(flatUV);
#endif
}`,
});

export const keelShade = defineShape({
  name: 'keel-shade',
  about: 'The contact shadow under a hull, tapering towards its bow.',
  params: { curve: 1, reveal: 1, softness: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x / max(0.001, p_reveal);
    float reach = 0.83 - 0.1 * p_curve;
    float width = 0.68 - p_curve * x * x * (0.74 + 0.38 * x);
    float d = max(abs(x) - reach, abs(uv.y) - width * p_reveal);
    float contact = fillw(d + 0.12, 0.24);
    float shade = mix(fillw(d, 0.15), 1.0 - smoothstep(-0.15, 0.06 + p_softness, d), p_softness * 3.0);
    return vec4(mix(c0, c1, 0.7) * (0.36 - 0.18 * contact), shade * p_reveal);
  }`,
});
