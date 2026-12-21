import { defineShape } from '../core/define.ts';

// The water and the rock share a ragged outer contour, but each can stand alone.
const contour = `float shelfContour(vec2 q) {
  vec2 a = abs(q);
  float d = pow(dot(a*a, a*a), 0.25) - 0.895;
  return d + 0.053 * (vnoise(q * 5.0 + p_phase) - 0.5) + 0.018 * sin(q.x * 29.0 + q.y * 17.0);
}`;

export const cliffWater = defineShape({
  name: 'cliff-water',
  about: 'Shafts of refracted light fall short as the sea floor gives way to deep water.',
  params: { ledge: 0, falloff: 1, rays: 1, sway: 0.1, phase: 0 },
  glsl: `${contour}
vec4 shape(vec2 uv) {
  float d = shelfContour(uv);
  float t = U * 6.2831853 + p_phase;
  float down = 0.91 - uv.y;
  float farSide = smoothstep(-0.28, 0.68, uv.x - p_ledge + down * 0.19);
  float dim = exp(-p_falloff * (0.86 * down + farSide * (0.58 + down * 0.94)));
  float x = uv.x - down * 0.32 + p_sway * sin(t + uv.x * 5.0) + p_phase;
  float beam = sin(x * 13.0 + 0.7 * sin(21.0 * x - t)) * 0.5 + 0.5;
  float split = 0.5 + 0.5 * cos(41.0 * x + 1.3 * sin(t + 8.0 * x));
  float light = beam * beam * (0.38 + 0.62 * split) + 0.16 * pow(split, 5.0);
  float ripple = vnoise(vec2(uv.x * 9.0 + 0.6 * cos(t), uv.y * 45.0 + sin(t)));
  light += smoothstep(0.52, 0.83, ripple) * smoothstep(0.43, 0.85, uv.y);
  // Leave a band of coloured water between the lit surface and the abyss.
  float shelfLight = smoothstep(0.16, 0.68, dim);
  float trench = smoothstep(0.02, 0.3, dim);
  vec3 water = mix(c1, c0, shelfLight);
  water = mix(water, c2, clamp(p_rays * light * (0.21 + 0.64 * dim), 0.0, 0.94));
  water *= 0.085 + 0.74 * trench + 0.17 * shelfLight;
  return vec4(inked(water, d * 2.0), fillw(d, 0.32));
}`,
});

export const cliffShelf = defineShape({
  name: 'cliff-shelf',
  about: 'A shallow sunlit shelf with moving caustics, broken lip and steep shadowed rock facets.',
  params: { ledge: 0, crags: 1, caustics: 1, phase: 0 },
  glsl: `${contour}
vec4 shape(vec2 uv) {
  float x = uv.x - p_ledge;
  float t = U * 6.2831853 + p_phase;
  float rim = 0.075 - 0.19 * x + p_crags * (0.038 * sin(12.0*x + p_phase) + 0.024 * sin(33.0*x));
  float y = uv.y - rim;
  float rock = vnoise(vec2(uv.y * 11.0, p_phase));
  float wall = x - 0.13 * y + 0.10 * smoothstep(0.10, 0.19, -y) - 0.065 * smoothstep(0.43, 0.5, -y);
  wall += p_crags * (0.12 * (rock - 0.5) + 0.019 * sin(49.0 * uv.y));
  float d = max(shelfContour(uv), max(y, wall));
  float stratum = y + 0.19 - 0.045 * x + 0.038 * sin(9.0*x + p_phase);
  float facet = vnoise(vec2(x * 18.0 - y * 3.0, y * 3.2 + p_phase));
  float cleft = abs(fract(x * 6.0 - y * 1.4 + 0.31 * rock + facet * 0.3) - 0.5);
  float shade = floor(5.0 * facet) * 0.11 + 0.14 * smoothstep(0.02, 0.055, cleft);
  vec3 face = mix(c1, c0, 0.69 + shade * 0.45) * (0.45 + shade) * smoothstep(-1.44, -0.22, y);
  face += c0 * 0.65 * smoothstep(-0.075, 0.0, wall) * smoothstep(-0.9, -0.1, y);
  vec2 q = vec2(uv.x * 9.0, uv.y * 24.0);
  float a = sin(q.x + 0.74*sin(t + q.y)) + cos(q.y - 0.78*cos(t - q.x));
  float b = sin(1.7*q.x - t + cos(q.y)) + cos(q.y*1.5 + sin(t));
  float lace = 1.0 - smoothstep(0.025, 0.21, min(abs(a), abs(b)));
  vec3 sand = mix(c0, c2, 0.24 + 0.3 * facet) * (0.69 + 0.24 * rock);
  sand = mix(sand, c2, clamp(p_caustics * (lace * 0.82 + 0.19 * sin(q.x + t)), 0.0, 1.0));
  float edge = 1.0 - smoothstep(0.001, 0.024, abs(stratum));
  vec3 rgb = mix(face, sand, smoothstep(-0.007, 0.007, stratum));
  rgb = mix(rgb, c2, 0.74 * edge);
  return vec4(inked(rgb, d * 3.5), fillw(d, 0.1));
}`,
});
