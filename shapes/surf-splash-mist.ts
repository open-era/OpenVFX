// Upright sea-mist bank used as the ordinary fallback of the fx.volume mist layer.
// Coordinates are -1..1, +y up. c0 is the lit highlight, c1 the body and c2 the shaded belly.
import { defineShape } from '../core/define.ts';

/** age 0..1 frays and thins the bank away; light is the angle of the lit side in radians; relief the lumpiness. */
export const surfMist = defineShape({
  name: 'surf-mist',
  about: 'A soft bank of sea mist made of rolling lobes that frays and thins away as age goes to 1.',
  params: { age: 0.18, light: 1.2, relief: 1 },
  glsl: `float mistBlob(vec2 q, vec2 c, vec2 r) {
  return (length((q - c) / r) - 1.0) * min(r.x, r.y);
}
float mistJoin(float a, float b) {
  float h = max(0.11 - abs(a - b), 0.0);
  return min(a, b) - h * h / 0.44;
}
vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  vec2 q = uv * 1.06;
  vec2 np = q * 2.1 + vec2(7.0 * SEED, -p_age * 0.8);
  float n = fbm(np);
  float grain = vnoise(q * 4.6 + vec2(1.3, 2.1 - a));
  // A low rolling bank with soft puffs on top, joined so the silhouette undulates rather than tears.
  float d = mistBlob(q, vec2(0.0, -0.3), vec2(0.72, 0.3));
  d = mistJoin(d, mistBlob(q, vec2(-0.43, -0.1), vec2(0.3, 0.28)));
  d = mistJoin(d, mistBlob(q, vec2(-0.13, 0.02), vec2(0.34, 0.36)));
  d = mistJoin(d, mistBlob(q, vec2(0.22, -0.04), vec2(0.31, 0.34)));
  d = mistJoin(d, mistBlob(q, vec2(0.47, -0.18), vec2(0.26, 0.24)));
  d += (n - 0.47) * 0.26 * p_relief * (1.0 - 0.55 * a) + (grain - 0.47) * 0.04 * p_relief;
  d = max(d, -(q.y + 0.78));
  // Thin windows open late in life so the bank frays into wisps.
  float fray = smoothstep(0.3, 1.0, a) * (0.55 + 0.45 * (1.0 - q.y));
  d = max(d, fray * 0.9 - n - 0.22);
  vec2 l = vec2(cos(p_light), sin(p_light));
  float crest = clamp(0.5 + q.y * 0.7 + dot(q, l) * 0.35, 0.0, 1.0);
  if (EDGE < 0.2) {
    // Flat themes: a clean three-tone cloud with an ink edge instead of noisy dark shading.
    float hi = clamp(0.22 + crest * 0.78 + 0.22 * (n - 0.47) + 0.1 * (grain - 0.47), 0.0, 1.0);
    vec3 body = mix(c2, c1, smoothstep(0.1, 0.4, hi));
    vec3 fc = mix(body, c0, smoothstep(0.58, 0.88, hi));
    return vec4(inked(fc, d), fillw(d, 0.42));
  }
  float fold = (fbm((q + l * 0.14) * 2.1 + vec2(7.0 * SEED, -p_age * 0.8)) - n) * 1.5 * p_relief;
  float heat = clamp(0.46 + crest * 0.32 + fold + (grain - 0.47) * 0.25, 0.0, 1.0);
  float s = 0.06 + 0.2 * EDGE;
  vec3 rgb = mix(c2, mix(c1, c0, 0.25), smoothstep(0.24 - s, 0.24 + s, heat));
  rgb = mix(rgb, c0, smoothstep(0.76 - s, 0.76 + s, heat));
  float edge = fillw(d, 0.8);
  return vec4(inked(rgb, d), max(edge, EDGE * 0.24 * halo(max(d, 0.0), 0.14)));
}`,
});
