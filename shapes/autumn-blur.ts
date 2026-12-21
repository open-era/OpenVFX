import { defineShape } from '../core/define.ts';

// A defocused palmate leaf: five tapering lobes share a heel. The convolution
// softens the notches before it erases the leaf's directional silhouette.
export const autumnBlur = defineShape({
  name: 'autumn-blur',
  about: 'A broad lobed leaf with a blurred contour and a backlit edge.',
  params: { blur: 0.23, turn: 0, light: 0.6 },
  glsl: `float lobe(vec2 q, vec2 tip, float breadth) {
  float t = clamp(dot(q, tip) / dot(tip, tip), 0.0, 1.0);
  return length(q - tip*t) - breadth * (1.0 - t*t);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * (1.0 + p_turn), uv.y + 0.24);
  vec2 f = vec2(abs(q.x), q.y);
  float d = min(lobe(q, vec2(0.0, 0.94), 0.21),
                min(lobe(f, vec2(0.53, 0.55), 0.185), lobe(f, vec2(0.61, 0.08), 0.16)));
  float b = p_blur;
  float rounded = length((uv - vec2(0.0, 0.055))*vec2(1.0, 1.08)) - 0.44;
  float defocus = mix(d, rounded, 0.95*b);
  float soft = halo(max(0.0, defocus + 0.38*b), 1.72*b) * (1.0 - smoothstep(0.82, 0.99, length(uv)));
  float slope = clamp(0.42 + 0.65*uv.y - 0.31*uv.x, 0.0, 1.0);
  vec3 leaf = mix(c1, c0, slope);
  float edge = halo(abs(defocus + 0.06), 0.15 + 0.85*b);
  vec3 lit = mix(leaf, c2, p_light * (0.24 + 0.62*edge) * slope);
  if (EDGE < 0.2) return vec4(inked(lit, d - b*0.19), fill(d - b*0.19));
  vec2 lens = uv - vec2(0.31, -0.23);
  float spot = length(lens * vec2(1.12, 1.0)) - 0.29;
  float disc = halo(max(0.0, spot), 0.14) * (0.33 + 0.18*halo(spot, 0.06)) * p_light;
  float body = soft * (0.64 + 0.30*edge);
  float cover = disc + body * (1.0 - disc);
  return vec4(mix(lit, c2, disc / max(0.001, cover)), cover);
}`,
});
