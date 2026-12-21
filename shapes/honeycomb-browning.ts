import { defineShape } from '../core/define.ts';

export const agingComb = defineShape({
  name: 'aging-comb',
  about: 'A cut comb with bevelled wax walls and a slow stain that pools inside each cell first.',
  params: { seed: 1, rows: 7, wall: 0.17, blotches: 0.5, progress: 0, depth: 0.7, gloss: 1, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // The nearer of two staggered grids gives both the hexagon and a stable address for its wax.
  vec2 pitch = vec2(1.0, 1.7320508);
  float scale = p_rows * 0.61;
  vec2 q = uv * scale;
  vec2 a = mod(q + pitch * 0.5, pitch) - pitch * 0.5;
  vec2 b = mod(q, pitch) - pitch * 0.5;
  vec2 v = dot(a,a) < dot(b,b) ? a : b;
  vec2 id = floor((q - v) / pitch * 2.0 + 0.5) * pitch * 0.5;
  vec2 centre = id / scale;
  float grain = hash21(id + p_seed);
  float stain = hash21(id.yx + p_seed * 2.3);
  float edge = length(centre * vec2(1.0, 1.22)) - 0.755 + (grain - 0.5) * 0.14;
  if (edge > 0.0) return vec4(0.0);

  vec2 av = abs(v);
  float hex = max(av.x, dot(av, vec2(0.5, 0.8660254)));
  float h = mix(hex, length(v), 0.23);
  float aperture = 0.5 * (1.0 - p_wall) + (grain - 0.5) * 0.045;
  float bevel = h - aperture;
  float distanceToFront = 0.5 + dot(centre, vec2(0.39, -0.28)) + (stain - 0.5) * 0.32 * p_blotches;
  float front = p_progress * 1.34 - 0.17 - distanceToFront;
  float age = smoothstep(-0.19, 0.18, front + 0.17 * (0.32 - h));
  float dry = age * p_depth;
  float lightSide = dot(v, vec2(-0.86, 1.32));
  float grainShade = 0.91 + 0.15 * grain;
  float edgeScale = 1.0 / scale;

  if (p_layer < 0.5) {
    float waxAge = smoothstep(-0.16, 0.18, front - 0.065) * p_depth;
    vec3 wax = mix(mix(c0, c2, 0.38), mix(c0, c1, 0.31) * 0.62, waxAge);
    float lip = smoothstep(-0.045, 0.04, bevel);
    float groove = smoothstep(0.45, 0.505, h);
    float relief = mix(0.46, 1.0 + 0.32 * lightSide, lip) - 0.22 * groove;
    float d = (hex - 0.555) * edgeScale;
    return vec4(inked(wax * grainShade * relief, d * scale), fillw(d, edgeScale * 0.18));
  }
  if (p_layer < 1.5) {
    // A recessed pool reflects the lower rim; its upper edge lies in the wall's shadow.
    float pool = smoothstep(-0.13, 0.02, bevel - 0.1 * v.y);
    vec3 honey = mix(c0, c1, 0.08 + 0.15 * grain + 0.28 * dry);
    honey = mix(honey, c2, (0.11 + 0.16 * stain) * (1.0 - age));
    float shade = (0.96 - 0.4 * v.y - 0.43 * pool) * grainShade;
    return vec4(honey * shade * (1.0 - 0.74 * dry), fillw(bevel * edgeScale, edgeScale * 0.4));
  }
  // Each curved reflection breaks into a longer crescent and a small companion glint.
  vec2 t = v / aperture;
  float arc = max(abs(length(t) - 0.68) - 0.145 * p_gloss, 0.45 + 0.18 * grain - dot(t, vec2(-0.63, -0.78)));
  float fleck = length(t - vec2(0.38, -0.52)) - 0.14 * p_gloss;
  float shine = min(arc, fleck) + 0.028 * dry;
  return vec4(mix(c0, c2, 0.18 + 0.55 * dry) * (1.0 - 0.39 * dry), fillw(shine * aperture * edgeScale, 0.08 * edgeScale));
}`,
});
