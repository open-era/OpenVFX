import { defineShape } from '../core/define.ts';

/** A four-rayed sparkle: a long cross ray, a shorter upright ray, a hot centre and a soft aura in soft themes. */
export const hookGlint = defineShape({
  name: 'hook-glint',
  about: 'A four-rayed sparkle glint: a long horizontal streak, a short upright ray, a hot centre and a soft halo in soft themes.',
  params: { core: 0.24, thin: 0.16, ray: 0.68, aura: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) / 0.66;
  float thin = max(p_thin, 0.04);
  float streak = q.x + q.y / thin - 1.0;
  float tall = q.y / max(p_ray, 0.08) + q.x / thin - 1.0;
  float r = length(q);
  float d = min(min(streak, tall), r - p_core) * 0.66;
  float body = fillw(d, 0.22);
  float border = 1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y)));
  float aura = EDGE * 0.85 * halo(max(d, 0.0), max(p_aura, 0.05)) * border;
  vec3 col = mix(c1, c0, smoothstep(0.0, p_core * 2.6, r));
  col = mix(col, c2, clamp(aura * 1.7, 0.0, 1.0) * (1.0 - body));
  return vec4(col, clamp(max(body, aura * 0.72), 0.0, 1.0));
}`,
});

/**
 * Flat front outline of the hook, in its own frame (origin at the eye centre, x right and y up in local units,
 * the same frame as the solid mesh). Used where a host draws the mesh as a silhouette.
 */
export const hookSilhouette = defineShape({
  name: 'hook-silhouette',
  about: 'Flat front outline of a metal hook: an eye ring, a straight shank, a round bend and a sharp upturned point.',
  params: { sheen: 0.4, glow: 0.2 },
  glsl: `float hookCap(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * 1.06;
  float dEye = abs(length(p) - 0.105) - 0.04;
  float dShank = hookCap(p, vec2(0.0, -0.05), vec2(0.0, -0.62), 0.056, 0.056);
  vec2 q = p - vec2(0.19, -0.62);
  float dArc = (q.y < 0.0 ? abs(length(q) - 0.19) : min(length(q - vec2(-0.19, 0.0)), length(q - vec2(0.19, 0.0)))) - 0.056;
  float dPoint = min(hookCap(p, vec2(0.38, -0.62), vec2(0.4, -0.49), 0.056, 0.04),
                     hookCap(p, vec2(0.4, -0.49), vec2(0.32, -0.35), 0.04, 0.01));
  float d = min(min(dEye, dShank), min(dArc, dPoint));
  float body = fill(d);
  float lit = smoothstep(-0.5, 0.2, p.x * 0.7 + p.y * 0.5);
  vec3 col = mix(c1, c0, lit);
  float sheen = p_sheen * stroke(d + 0.022, 0.009) * smoothstep(-0.8, -0.2, p.y) * (1.0 - smoothstep(0.12, 0.36, p.x));
  col = mix(col, c2, clamp(sheen, 0.0, 1.0));
  col = inked(col, d);
  float border = 1.0 - smoothstep(0.8, 0.99, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * p_glow * halo(max(d, 0.0), 0.15) * border;
  return vec4(col, clamp(max(body, glowA * 0.65), 0.0, 1.0));
}`,
});
