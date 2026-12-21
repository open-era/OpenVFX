import { defineShape } from '../core/define.ts';

// A fourth-power aperture follows the viewport, including the sides of a wide screen.
export const vignetteExposure = defineShape({
  name: 'vignette-exposure',
  about: 'A soft camera aperture with separate exposure, inner reflection and peripheral shadow masks.',
  params: { layer: 0, radius: 0.64, feather: 0.46, x: 0, y: 0, depth: 1, bleach: 0, exposure: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_x, p_y) * (1.0 - uv * uv);
  vec2 sq = q * q;
  float r = mix(length(q), sqrt(length(sq)), 0.23);
  float d = (r - p_radius) / p_feather;
  float shade = smoothstep(-0.4, 0.72, d);
  vec3 col = mix(c0, c1, smoothstep(0.12, 0.74, r));
  col = mix(col, c2, smoothstep(0.66, 1.04, r));
  if (p_layer < 0.5) {
    float whitePoint = max(max(col.r, col.g), col.b);
    float low = min(min(col.r, col.g), col.b);
    float neutral = 1.0 - smoothstep(0.02, 0.22, whitePoint - low);
    vec3 exposed = col * mix(1.0, p_exposure, neutral);
    return vec4(clamp(mix(exposed, vec3(whitePoint * 1.48), p_bleach), 0.0, 1.0), 1.0 - shade);
  }
  if (p_layer < 1.5) {
    float shoulder = halo(abs(d + 0.52), 0.94);
    return vec4(col, shoulder * (1.0 - shade));
  }
  return vec4(col * p_depth, shade);
}`,
});
