import { defineShape } from '../core/define.ts';

// An upright radiance that stands behind a cluster of tooth roots: a bright small heart near the neck melting into
// a halo, with the bloom only where the style is soft. The body is solid in the flat styles.
export const rootHalo = defineShape({
  name: 'tooth-root-halo',
  about: 'An upright oval glow, hot near the neck, that backs a cluster of lit tooth roots.',
  params: { body: 0.62, glow: 0.95 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(1.0, 0.95));
  float d = r - p_body;
  float bloom = pow(clamp(1.0 - r / p_glow, 0.0, 1.0), 2.2);
  float lift = smoothstep(-0.95, 0.5, uv.y);
  float hot = pow(clamp(1.0 - length((uv - vec2(0.0, 0.42)) * vec2(1.3, 1.0)) / 0.5, 0.0, 1.0), 2.0);
  vec3 body = mix(c2, c0, clamp(0.25 + 0.75 * lift, 0.0, 1.0));
  body = mix(body, c1, hot * 0.7);
  float cover = max(fillw(d, 0.35), EDGE * 0.65 * bloom);
  return vec4(inked(body, d), cover);
}`,
});

// A pool of light on the receiving floor: a glowing heart, a ring around it and a soft outer bloom in soft styles.
export const rootPool = defineShape({
  name: 'tooth-root-pool',
  about: 'A pool of light on the ground: a glowing centre, a ring and a soft outer bloom.',
  params: { core: 0.36, ring: 0.68, width: 0.1, glow: 1.04 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dc = r - p_core;
  float dr = abs(r - p_ring) - p_width * 0.5;
  float soft = EDGE * 0.65 * halo(max(r - p_core, 0.0), p_glow - p_core);
  float heart = max(fill(dc), EDGE * 0.45 * halo(max(dc, 0.0), 0.3));
  float ring = max(fillw(dr, 0.12), EDGE * 0.35 * halo(max(dr, 0.0), p_width * 2.0));
  float inner = clamp(1.0 - r / max(p_core, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c2, inner * inner * 0.75);
  col = mix(col, c0, clamp(ring, 0.0, 1.0) * 0.9);
  float a = max(heart, max(ring, soft));
  return vec4(inked(col, min(dc, dr)), a);
}`,
});

// The plain Canvas 2D stand-in for a cluster of roots: the same tapered prongs, drawn upright.
export const rootCluster = defineShape({
  name: 'tooth-root-cluster',
  about: 'A cluster of tapering tooth-root prongs fanning out from a shared neck.',
  params: { prongs: 3, spread: 0.62, neck: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float d = 6.0;
  float mid = 0.5 * (p_prongs - 1.0);
  float denom = max(1.0, p_prongs - 1.0);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi, p_prongs - 0.5);
    float tipX = (fi - mid) / denom * 2.0 * p_spread;
    vec2 a = vec2(0.0, 0.92);
    vec2 b = vec2(tipX, -0.9);
    vec2 pa = uv - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float di = length(pa - ba * h) - mix(p_neck, 0.02, h);
    d = min(d, mix(6.0, di, on));
  }
  vec3 col = mix(c2, c0, smoothstep(-0.85, 0.75, uv.y));
  col = mix(col, c1, smoothstep(0.3, 0.95, uv.y) * 0.6);
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});
