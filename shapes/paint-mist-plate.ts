// Shapes for ambient.paint-mist-plate: a billowing wreath of coloured paint mist that churns around a plate,
// and the wet paint puddle with spattered droplets it leaves on the floor.
import { defineShape } from '../core/define.ts';

export const paintCloud = defineShape({
  name: 'paint-cloud',
  about: 'A billowing wreath of coloured paint mist with spiral arms that turn around a plate once per loop.',
  params: { swirl: 1, density: 1, phase: 0, thin: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float a = 6.2831853 * U;
  float ca = cos(a), sa = sin(a);
  float swirl = clamp(p_swirl, 0.2, 2.5);
  float dens = clamp(p_density, 0.2, 2.0);
  float thin = clamp(p_thin, 0.0, 1.0);
  vec2 q = uv * vec2(0.98, 1.12);
  // Rotating noise frame: the eddies turn once per loop and close on themselves.
  vec2 rq = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca);
  float n = fbm(rq * 2.25 + vec2(p_phase * 7.3, 2.1));
  float detail = vnoise(rq * 5.1 + vec2(3.7 - p_phase * 5.0, 1.4));
  float ang = atan(q.y, q.x);
  float arm = 0.5 + 0.5 * sin(2.0 * ang + 3.1 * length(q) - a + p_phase * 6.2831853);
  float reach = (0.46 + 0.075 * dens) * (0.90 + 0.07 * swirl) * (0.86 + 0.14 * arm);
  reach += 0.16 * (n - 0.5) + 0.05 * (detail - 0.5);
  reach = min(reach, 0.80);
  float d = (length(q) - reach) * 1.1;
  d += 0.28 * (1.0 - thin);
  float lit = clamp(0.48 + 0.38 * (n - 0.5) + 0.26 * (0.5 - uv.y), 0.0, 1.0);
  if (EDGE < 0.2) {
    // Flat themes: solid cel-shaded paint mist with an ink rim and bright spiral crests.
    float cover = fillw(d, 0.16);
    float body = smoothstep(0.32, 0.48, lit + 0.18 * arm);
    float crest = smoothstep(0.56, 0.72, lit + 0.24 * arm);
    vec3 col = mix(c0, c1, body);
    col = mix(col, c2, crest * 0.9);
    return vec4(inked(col, d * 1.2), cover);
  }
  // Soft themes: thick see-through vapour with a darker belly and bright swirled crests.
  float cover = 1.0 - smoothstep(-0.06, 0.15, d);
  float alpha = cover * clamp(0.36 + 0.44 * n + 0.16 * dens + 0.14 * arm, 0.0, 0.94) * smoothstep(0.0, 0.3, thin);
  vec3 col = mix(c0, c1, smoothstep(0.20, 0.58, lit + 0.16 * arm));
  col = mix(col, c2, smoothstep(0.54, 0.90, lit * 0.75 + 0.36 * arm));
  float belly = smoothstep(-0.5, 0.12, d);
  col = mix(c0 * 0.82, col, 0.74 + 0.26 * belly);
  return vec4(col, alpha);
}`,
});

export const paintPool = defineShape({
  name: 'paint-pool',
  about: 'A wet puddle of spilled paint with irregular lobed edges and satellite droplets.',
  params: { spread: 1, phase: 0, thin: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float thin = clamp(p_thin, 0.0, 1.0);
  vec2 q = uv * vec2(1.0, 1.12);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float n = fbm(q * 2.6 + vec2(p_phase * 11.0, 3.1));
  float lobes = 0.5 + 0.5 * sin(3.0 * ang + 1.7 + p_phase * 6.2831853);
  float edge = 0.50 + 0.09 * lobes + 0.20 * (n - 0.5) + 0.06 * sin(5.0 * ang + 2.1);
  edge *= 0.80 + 0.24 * clamp(p_spread, 0.2, 2.0);
  float d = r - edge;
  // Satellite droplets flung out around the puddle.
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float da = fi * 1.2566 + p_phase * 6.2831853 + 0.6;
    float dr = (0.64 + 0.14 * sin(fi * 2.3 + p_phase * 17.0)) * (0.78 + 0.26 * clamp(p_spread, 0.2, 2.0));
    vec2 c = vec2(cos(da), sin(da) * 1.14) * dr;
    d = min(d, length(q - c) - (0.074 - 0.011 * fi));
  }
  d = max(d, r - 0.78);
  d += 0.30 * (1.0 - thin);
  float pool = smoothstep(-0.34, 0.05, -d);
  float rim = smoothstep(-0.20, -0.02, d) * smoothstep(0.02, -0.04, d);
  if (EDGE < 0.2) {
    vec3 col = mix(c2, c1, smoothstep(-0.42, -0.06, d) * 0.85);
    col = mix(col, c0, smoothstep(-0.14, 0.0, d) * 0.75);
    return vec4(inked(col, d * 1.15), fillw(d, 0.16));
  }
  vec3 col = mix(c2, c1, 0.45 + 0.45 * pool + 0.15 * (n - 0.5));
  col = mix(col, c0, 0.35 * rim + 0.25 * smoothstep(0.55, 0.85, n));
  float alpha = (1.0 - smoothstep(-0.05, 0.14, d)) * (0.72 + 0.22 * n) * smoothstep(0.0, 0.25, thin);
  return vec4(col, clamp(alpha, 0.0, 0.95));
}`,
});
