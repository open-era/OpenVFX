import { defineShape } from '../core/define.ts';

// Fold each point onto one half of the top arm. Two concentric profiles
// leave the scene visible through the socket, even after the lights go out.
export const ratingSocket = defineShape({
  name: 'rating-socket',
  about: 'A hollow five-point setting with a bevel and a travelling light cutoff.',
  params: { notch: 0.5, rim: 0.26, shade: 0, depth: 0.75, slant: 0.3, band: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float angle = abs(mod(atan(uv.x, uv.y + 0.00001) + 0.62831853, 1.25663706) - 0.62831853);
  vec2 q = length(uv) * vec2(sin(angle), cos(angle));
  vec2 arm = vec2(0.58778525, 0.80901699) * p_notch - vec2(0., 1.);
  vec2 normal = normalize(vec2(-arm.y, arm.x));
  float outer = 0.87;
  float inner = outer - p_rim;
  if (p_band < 0.5) {
    outer = inner + 0.04;
    inner -= 0.15;
  }
  vec2 a = q - vec2(0., outer);
  vec2 b = q - vec2(0., inner);
  float da = length(a - arm * clamp(dot(a, arm) / dot(arm, arm), 0., outer)) * sign(dot(a, normal));
  float db = length(b - arm * clamp(dot(b, arm) / dot(arm, arm), 0., inner)) * sign(dot(b, normal));
  float d = max(da, -db) - 0.024;
  float bevel = clamp((db + 0.024) / max(db - da + 0.048, 0.001), 0., 1.);
  float front = uv.y + p_slant * uv.x + mix(-1.32, 1.32, p_shade);
  float dim = smoothstep(-0.16, 0.16, front);
  float cut = smoothstep(0.33, 0.55, bevel);
  vec3 metal = mix(c1, mix(c0, c2, smoothstep(-0.45, 0.8, uv.y - uv.x)), cut);
  metal *= 0.93 + 0.17 * smoothstep(0.63, 0.87, bevel);
  if (p_band < 0.5) metal = mix(c1, c0, bevel) * (0.63 + 0.23 * bevel);
  if (p_band > 1.5) {
    float line = abs(front) - max(0.052, PIXEL * 0.55);
    return vec4(mix(c0, c1, bevel), fillw(max(d, line), 0.13));
  }
  // A thin reflective lip keeps a dark socket legible against a dark panel.
  float lip = smoothstep(0.56, 0.92, bevel);
  metal *= 1. - p_depth * dim * (0.84 - 0.34 * lip);
  return vec4(inked(metal, d * 2.5), fillw(d, 0.16));
}`,
});

// The recess band and the rim painted in one pass, recess under rim, so one shape layer draws the whole
// setting: the solid ring behind it is one draw item per socket within the effect's item budget. Colours
// follow the rim's order (c0 primary, c1 secondary, c2 accent); the recess swaps c0 and c1 as before.
export const ratingSocketStar = defineShape({
  name: 'rating-socket-star',
  about: 'A hollow five-point setting: the recess band and rim in one shape with a bevel and travelling cutoff.',
  params: { notch: 0.5, rim: 0.26, shade: 0, depth: 0.75, slant: 0.3 },
  glsl: `vec4 socketBand(vec2 uv, float band) {
  float angle = abs(mod(atan(uv.x, uv.y + 0.00001) + 0.62831853, 1.25663706) - 0.62831853);
  vec2 q = length(uv) * vec2(sin(angle), cos(angle));
  vec2 arm = vec2(0.58778525, 0.80901699) * p_notch - vec2(0., 1.);
  vec2 normal = normalize(vec2(-arm.y, arm.x));
  float outer = 0.87;
  float inner = outer - p_rim;
  if (band < 0.5) {
    outer = inner + 0.04;
    inner -= 0.15;
  }
  vec2 a = q - vec2(0., outer);
  vec2 b = q - vec2(0., inner);
  float da = length(a - arm * clamp(dot(a, arm) / dot(arm, arm), 0., outer)) * sign(dot(a, normal));
  float db = length(b - arm * clamp(dot(b, arm) / dot(arm, arm), 0., inner)) * sign(dot(b, normal));
  float d = max(da, -db) - 0.024;
  float bevel = clamp((db + 0.024) / max(db - da + 0.048, 0.001), 0., 1.);
  float front = uv.y + p_slant * uv.x + mix(-1.32, 1.32, p_shade);
  float dim = smoothstep(-0.16, 0.16, front);
  float cut = smoothstep(0.33, 0.55, bevel);
  vec3 metal = mix(c1, mix(c0, c2, smoothstep(-0.45, 0.8, uv.y - uv.x)), cut);
  metal *= 0.93 + 0.17 * smoothstep(0.63, 0.87, bevel);
  if (band < 0.5) metal = mix(c0, c1, bevel) * (0.63 + 0.23 * bevel);
  float lip = smoothstep(0.56, 0.92, bevel);
  metal *= 1. - p_depth * dim * (0.84 - 0.34 * lip);
  return vec4(inked(metal, d * 2.5), fillw(d, 0.16));
}
vec4 shape(vec2 uv) {
  // c0, c1, c2 are the rim's colours; the recess band used the same two roles swapped.
  vec4 rec = socketBand(uv, 0.);
  vec4 rimv = socketBand(uv, 1.);
  float ar = clamp(rec.a, 0., 1.), am = clamp(rimv.a, 0., 1.);
  if (uStyle.x > 0.5) { ar = pixelAlpha(ar); am = pixelAlpha(am); }
  float alpha = am + (1. - am) * ar;
  if (alpha < 1e-5) return vec4(0., 0., 0., 0.);
  vec3 prem = rimv.rgb * am + (1. - am) * rec.rgb * ar;
  return vec4(prem / alpha, alpha);
}`,
});
