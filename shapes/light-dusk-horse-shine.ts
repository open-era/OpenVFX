import { defineShape } from '../core/define.ts';

/**
 * A standing horse in profile, built from capsules and ellipses, with a soft dusk rim light along its
 * back, neck and mane. The quad's bottom edge is the ground line (uv.y = -1), so the effect places it at
 * pos [0, height]. c0 is the lit coat, c1 the shaded coat and c2 the warm rim highlight.
 */
export const duskHorse = defineShape({
  name: 'dusk-horse',
  about: 'A standing horse in side profile with a warm rim light tracing its back, neck and mane; c0 lit coat, c1 shade, c2 rim shine.',
  params: { rim: 0.85, sheen: 0.55 },
  glsl: `float dhSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float dhEll(vec2 p, vec2 c, vec2 r) {
  vec2 k = (p - c) / r;
  return (length(k) - 1.0) * min(r.x, r.y);
}
float dhSdf(vec2 q) {
  float d = dhEll(q, vec2(-0.08, 0.02), vec2(0.46, 0.27));
  d = min(d, length(q - vec2(0.20, 0.08)) - 0.22);
  d = min(d, dhSeg(q, vec2(0.28, 0.22), vec2(0.48, 0.56), 0.115));
  d = min(d, dhSeg(q, vec2(0.54, 0.60), vec2(0.70, 0.58), 0.085));
  d = min(d, dhSeg(q, vec2(0.70, 0.58), vec2(0.80, 0.53), 0.055));
  d = min(d, dhSeg(q, vec2(0.50, 0.68), vec2(0.50, 0.80), 0.028));
  d = min(d, dhSeg(q, vec2(0.56, 0.68), vec2(0.58, 0.80), 0.026));
  d = min(d, dhSeg(q, vec2(0.28, 0.02), vec2(0.30, -0.45), 0.065));
  d = min(d, dhSeg(q, vec2(0.30, -0.45), vec2(0.28, -0.97), 0.045));
  d = min(d, dhSeg(q, vec2(0.13, 0.00), vec2(0.11, -0.48), 0.062));
  d = min(d, dhSeg(q, vec2(0.11, -0.48), vec2(0.15, -0.97), 0.043));
  d = min(d, dhSeg(q, vec2(-0.34, -0.02), vec2(-0.42, -0.45), 0.080));
  d = min(d, dhSeg(q, vec2(-0.42, -0.45), vec2(-0.40, -0.97), 0.050));
  d = min(d, dhSeg(q, vec2(-0.20, -0.04), vec2(-0.15, -0.48), 0.072));
  d = min(d, dhSeg(q, vec2(-0.15, -0.48), vec2(-0.17, -0.97), 0.046));
  d = min(d, dhSeg(q, vec2(-0.50, 0.14), vec2(-0.66, -0.02), 0.062));
  d = min(d, dhSeg(q, vec2(-0.66, -0.02), vec2(-0.72, -0.36), 0.056));
  d = min(d, dhSeg(q, vec2(-0.72, -0.36), vec2(-0.68, -0.60), 0.042));
  d = min(d, dhSeg(q, vec2(0.24, 0.46), vec2(0.38, 0.66), 0.052));
  d = min(d, dhSeg(q, vec2(0.38, 0.66), vec2(0.52, 0.74), 0.046));
  d = min(d, dhEll(q, vec2(0.28, -0.97), vec2(0.055, 0.04)));
  d = min(d, dhEll(q, vec2(0.15, -0.97), vec2(0.050, 0.04)));
  d = min(d, dhEll(q, vec2(-0.40, -0.97), vec2(0.060, 0.04)));
  d = min(d, dhEll(q, vec2(-0.17, -0.97), vec2(0.052, 0.04)));
  d = max(d, -(q.y + 0.995));
  return d;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float d = dhSdf(q);
  vec2 e = vec2(0.006, 0.0);
  float dx = dhSdf(q + e.xy) - dhSdf(q - e.xy);
  float dy = dhSdf(q + e.yx) - dhSdf(q - e.yx);
  vec2 n = normalize(vec2(dx, dy) + vec2(1e-5));
  vec2 L = normalize(vec2(0.45, 0.85));
  float facing = clamp(dot(n, L), 0.0, 1.0);
  float inside = clamp(-d, 0.0, 1.0);
  float up = smoothstep(-0.80, 0.55, q.y);
  float shade = clamp(0.52 + 0.34 * up + 0.20 * facing, 0.0, 1.0);
  shade = PIXEL > 0.0 ? step(0.45, shade) : shade;
  vec3 coat = mix(c1, c0, shade);
  float band = 0.05 + 0.11 * clamp(p_rim, 0.0, 1.6);
  float rimLight = (1.0 - smoothstep(0.0, band, inside)) * pow(facing, 1.35);
  float sheen = (1.0 - smoothstep(0.0, 0.34, inside)) * facing * (0.30 + 0.50 * p_sheen);
  float lift = clamp(rimLight * (0.45 + 0.55 * clamp(p_rim, 0.0, 1.6)) + sheen * 0.55, 0.0, 1.0);
  lift = PIXEL > 0.0 ? step(0.34, lift) : lift;
  vec3 col = mix(coat, c2, lift);
  return vec4(inked(col, d), fill(d));
}`,
});
