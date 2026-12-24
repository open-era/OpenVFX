import { defineShape } from '../core/define.ts';

/** A clear glass dome seen from the front: bright rim arc, floor ring, inner sheen and a faint glassy body. */
export const clearDome = defineShape({
  name: 'clear-dome',
  about: 'A clear glass dome: rim arc, floor ring, inner sheen and a faint glassy body that shatters away.',
  params: { rim: 0.965, body: 0.34, shatter: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * 1.04, 0.5 + uv.y * 0.54);
  float r = length(q);
  float up = q.y;
  float cellN = hash21(floor(q * 9.0) + floor(SEED * 37.0));
  float keep = step(p_shatter, cellN + 0.04);
  float bodyD = max(r - 1.0, -up);
  float body = fill(bodyD) * keep;
  float inner = clamp(1.0 - (1.0 - r) * 2.4, 0.0, 1.0);
  vec3 bodyRgb = mix(c2, c0, 0.28 + 0.72 * inner);
  float rimD = max(abs(r - p_rim) - 0.05, -up);
  float baseD = max(abs(up) - 0.028, abs(q.x) - p_rim);
  float ang = atan(up, q.x);
  float hiA = max(abs(r - 0.70) - 0.06, abs(ang - 2.25) - 0.36);
  float hiB = max(abs(r - 0.84) - 0.035, abs(ang - 1.02) - 0.15);
  float hi = max(fill(hiA), fill(hiB) * 0.8) * keep;
  float line = max(fill(rimD), fill(baseD)) * keep;
  float over = clamp(line + hi, 0.0, 1.0);
  float flatTheme = step(EDGE, 0.2);
  float aBody = body * mix(p_body, 0.94, flatTheme);
  vec3 col = mix(inked(bodyRgb, bodyD), c1, over);
  float alpha = max(aBody, over);
  return vec4(col, alpha);
}`,
});

/** Angular glass fragments flung outward in a fan, turning edge-on as they fly and fall. */
export const glassFragments = defineShape({
  name: 'glass-fragments',
  about: 'A spray of angular glass fragments fanning outward, tumbling and falling.',
  params: { shards: 7, spread: 0.68, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float acc = 0.0;
  vec3 col = c0;
  float hitD = 1.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float r1 = hash21(vec2(fi * 1.71 + 0.37, 5.13 + floor(SEED * 73.0) * 0.17));
    float r2 = hash21(vec2(fi * 2.39 + 3.11, 8.71 + floor(SEED * 41.0) * 0.23));
    float ang = 0.3 + r1 * 5.6;
    vec2 outDir = vec2(cos(ang), sin(ang) * 0.68);
    float fly = (0.28 + 0.72 * r2) * (0.42 + 0.58 * pow(U, 0.55)) * p_spread;
    float drop = 0.72 * U * U * (0.35 + 0.65 * r2);
    vec2 c = outDir * fly + vec2(0.0, 0.42 - drop);
    vec2 d2 = uv - c;
    float turn = (r1 - 0.5) * 2.4 + U * (r2 - 0.5) * 5.0;
    float cs = cos(turn);
    float sn = sin(turn);
    vec2 q = vec2(cs * d2.x - sn * d2.y, sn * d2.x + cs * d2.y);
    float face = 0.32 + 0.68 * abs(cos(U * 6.0 + r1 * 6.2831853));
    float sz = mix(0.10, 0.17, r2) * p_scale * (1.0 - 0.4 * U);
    float d = abs(q.x * face) * 0.82 + abs(q.y) * 1.25 - sz;
    float frag = fillw(d, 0.3) * step(fi + 0.5, p_shards);
    if (frag > 0.01) {
      vec3 fc = mix(c1, c0, clamp(abs(q.y) / max(sz, 0.01), 0.0, 1.0));
      fc = mix(fc, c2, step(0.72, r2));
      col = mix(col, fc, frag);
      hitD = d;
      acc = max(acc, frag);
    }
  }
  return vec4(inked(col, hitD), acc);
}`,
});
