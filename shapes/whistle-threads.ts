// Shapes for the silver thread tug: the whistle call mark and its ripples on the floor.
import { defineShape } from '../core/define.ts';

/** A bright breath core with two tone arcs opening to the right: the whistle call. */
export const toneCall = defineShape({
  name: 'whistle-tone',
  about: 'A bright whistle breath with two sound arcs opening right.',
  params: { core: 0.3, r1: 0.56, r2: 0.88, width: 0.15, span: 0.95, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = uv - vec2(-0.32, 0.0);
  float r = length(c);
  float ang = atan(c.y, c.x);
  float w = p_width;
  float a1 = max(abs(r - p_r1) - w * 0.5, (abs(ang) - p_span) * max(r, 0.05));
  float a2 = max(abs(r - p_r2) - w * 0.5, (abs(ang) - p_span) * max(r, 0.05));
  float coreD = r - p_core;
  float arcD = min(a1, a2);
  float d = min(coreD, arcD);
  float tArc = clamp((r - p_r1) / max(p_r2 - p_r1, 0.001), 0.0, 1.0);
  vec3 arcCol = mix(c1, c2, tArc);
  vec3 coreCol = mix(c1, c0, clamp(1.0 - r / max(p_core, 0.001), 0.0, 1.0));
  vec3 col = mix(arcCol, coreCol, step(coreD, arcD));
  float inkD = d * max(1.0, 0.12 / max(w, 1e-4));
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), w * 1.5 + 0.02));
  return vec4(inked(col, inkD), a);
}`,
});

/** Two concentric sound rings on the floor. */
export const floorRipple = defineShape({
  name: 'whistle-ripple',
  about: 'Two concentric sound rings lying on the floor.',
  params: { radius: 0.72, width: 0.12, trail: 0.56, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = p_width;
  float d1 = abs(r - p_radius) - w * 0.5;
  float d2 = abs(r - p_radius * p_trail) - w * 0.42;
  float dd = min(d1, d2);
  float inkD = dd * max(1.0, 0.12 / max(w, 1e-4));
  vec3 ringCol = mix(c1, c0, step(d1, d2));
  float ringA = max(fill(d1), fill(d2));
  float haloA = EDGE * 0.28 * p_bloom * halo(max(dd, 0.0), w * 1.1 + 0.012);
  vec3 col = mix(c2, ringCol, clamp(ringA * 2.0, 0.0, 1.0));
  return vec4(inked(col, inkD), max(ringA, haloA));
}`,
});
