import { defineShape } from '../core/define.ts';

export const tailSilhouette = defineShape({
  name: 'lagging-tail-swing',
  about: 'A seated cat seen from behind with a ringed, curling tail and an independently posed shadow.',
  params: { layer: 0, stem: 0, tip: 0, curl: 0.26, thickness: 0.083, bands: 4, offset: 0.14 },
  glsl: `
float ovalTail(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float earTail(vec2 q) {
  return max(abs(q.x + 0.34 * q.y) + 0.55 * q.y - 0.093, -q.y - 0.036);
}
vec2 tailPoint(float s) {
  vec2 root = vec2(-0.13, -0.451);
  vec2 knee = vec2(0.44 + 0.21 * p_stem, -0.11);
  vec2 handle = vec2(0.023 + 0.085 * p_tip, 0.34);
  if (s < 0.5) {
    float t = s * 2.0;
    vec2 a = mix(root, vec2(0.18, -0.56), t);
    vec2 b = mix(vec2(0.18, -0.56), knee - handle, t);
    vec2 c = mix(knee - handle, knee, t);
    return mix(mix(a, b, t), mix(b, c, t), t);
  }
  float t = s * 2.0 - 1.0;
  vec2 hook = vec2(0.47 + 0.225 * p_tip, 0.43 - 0.15 * p_tip);
  vec2 a = mix(knee, knee + handle, t);
  vec2 b = mix(knee + handle, hook, t);
  vec2 c = mix(hook, hook - vec2(p_curl, 0.085), t);
  return mix(mix(a, b, t), mix(b, c, t), t);
}
vec2 tailSpan(vec2 q, float start) {
  float d = 3.0;
  float along = start;
  vec2 a = tailPoint(start);
  for (int i = 0; i < 8; i++) {
    vec2 b = tailPoint(start + float(i + 1) * 0.0625);
    vec2 ab = b - a;
    float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.00001), 0.0, 1.0);
    float s = start + (float(i) + t) * 0.0625;
    float dist = length(q - a - ab * t) - p_thickness * (1.13 - 0.41 * s);
    if (dist < d) { d = dist; along = s; }
    a = b;
  }
  return vec2(d, along);
}
vec4 shape(vec2 uv) {
  if (p_layer < 0.5) {
    float r = length(uv);
    vec3 lamp = mix(c2, c0, smoothstep(0.16, 0.94, r) * 0.72);
    lamp = mix(lamp, c1, 0.29 * smoothstep(0.64, 0.87, r));
    return vec4(inked(lamp, r - 0.88), fill(r - 0.88));
  }
  bool shade = p_layer < 1.5;
  vec2 q = uv - (shade ? vec2(-0.48, 1.0) * p_offset : vec2(0.0));
  vec2 h = q - vec2(-0.247, 0.023);
  vec2 ear = vec2(abs(h.x) - 0.147, h.y - 0.082);
  float head = min(ovalTail(h, vec2(0.236, 0.19)), earTail(vec2(-ear.x, ear.y)));
  vec2 f = q - vec2(-0.207, -0.301);
  float back = ovalTail(vec2(f.x + 0.11 * f.y, f.y), vec2(max(0.14, 0.262 - f.y * 0.24), 0.298));
  float body = min(back, head);
  if (p_layer > 2.5) {
    float bib = 0.027 - abs(h.y + 0.143 - 0.55 * h.x * h.x);
    float rim = smoothstep(-0.069, -0.022, body) * smoothstep(-0.22, 0.18, -h.x);
    vec3 fur = mix(c1, c0, 0.24 + 0.72 * rim);
    fur = mix(fur, c2, smoothstep(-0.006, 0.006, bib));
    return vec4(inked(fur, body * 1.9), fillw(body, 0.25));
  }
  vec2 stem = tailSpan(q, 0.0);
  vec2 tip = tailSpan(q, 0.5);
  float d = min(stem.x, tip.x);
  float along = stem.x < tip.x ? stem.y : tip.y;
  if (shade) {
    float edge = min(body, d);
    return vec4(c1 * 0.28, fillw(edge, 0.22) * (1.0 - 0.11 * EDGE));
  }
  float stripe = smoothstep(0.04, 0.28, cos((along - 0.1) * 6.2831853 * p_bands));
  vec3 fur = mix(c0, c1, stripe);
  fur = mix(fur, mix(c2, c0, 0.25), smoothstep(0.863, 0.883, along));
  fur = mix(fur, 0.27 * c1, smoothstep(-0.021, -0.007, d));
  return vec4(inked(fur, d * 2.8), fillw(d, 0.13));
}`,
});
