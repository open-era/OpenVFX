import { defineShape } from '../core/index.ts';

// One shelf row at a time. Local X runs along the board and local Y is measured in effect units above its top;
// p_shift moves the row baseline inside the quad so the same layer sits on its shelf in the 2D projection and in space.
export const shelfLight = defineShape({
  name: 'breathing-shelf-light',
  about: 'Shallow display board light: the pool on a shelf tier and the glint along its front lip.',
  params: { layer: 0, sx: 1, sy: 1, span: 1.8, gap: 1.06, reach: 0.68, spread: 0.76, depth: 0.78, lag: 0, side: 1, shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv - vec2(0.0, p_shift);
    float x = q.x * p_sx / p_span;
    float y = q.y * p_sy / p_gap;
    float t = U - p_lag + 0.05 * PLAY;
    float wave = 0.5 - 0.5 * cos(6.2831853 * t);
    float breath = 1.0 - p_depth * (1.0 - wave * wave * (3.0 - 2.0 * wave));
    float centre = p_side * (0.08 + 0.1 * PLAY);
    float dx = abs(x - centre);
    float px = PIXEL / p_gap;
    if (p_layer < 0.5) {
      float radius = p_spread * (0.65 + 0.35 * breath);
      float v = max(y - 0.025, 0.0) / (p_reach * (0.52 + 0.48 * breath));
      float dist = length(vec2(dx / radius, v));
      float base = fillw(0.018 - y, 0.06);
      if (EDGE <= 0.2) {
        float rim = abs(x - centre) / radius;
        float d = max(rim - 0.84, v - 0.28 * (1.0 - rim * rim * rim * rim));
        return vec4(mix(c0, c1, smoothstep(0.06, 0.24, v)), base * fillw(d, 0.1));
      }
      float pool = (1.0 - smoothstep(0.0, 1.0, dist)) * base;
      return vec4(mix(c0, c1, smoothstep(0.05, 0.82, dist)), pool * (0.14 + 0.46 * breath));
    }
    float lengthLit = p_spread * (0.43 + 0.55 * breath);
    float band = max(0.5 * px, 0.024 + 0.032 * breath);
    float d = max(dx - lengthLit, abs(y - 0.03) - band);
    vec3 glint = mix(c0, c1, smoothstep(0.0, lengthLit, dx));
    float light = fillw(d, 0.035);
    if (EDGE > 0.2) {
      float taper = 1.0 - smoothstep(0.58, 1.08, dx / lengthLit);
      light = max(light, halo(max(d, 0.0), 0.11) * 0.5) * (0.42 + 0.51 * breath) * taper;
    }
    return vec4(glint, light);
  }`,
});
