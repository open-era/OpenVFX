import { defineShape } from '../core/define.ts';

export const cedarCone = defineShape({
  name: 'cedar-cone',
  about: 'A woody cedar cone: an ovoid body of overlapping scales, a pointed tip and a short pale stalk.',
  params: { sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  // Ovoid silhouette: narrow pointed tip at the bottom, broad rounded shoulder at the stalk.
  float t = clamp((y + 0.88) / 1.76, 0.0, 1.0);
  float halfW = 1.55 * sqrt(t) * pow(max(1.0 - t, 0.0), 0.42);
  float body = abs(x) - halfW;
  vec2 pa = vec2(0.0, 0.7);
  vec2 ba = vec2(0.055, 0.17);
  vec2 p = vec2(x, y) - pa;
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, 1.0);
  float stalk = length(p - ba * h) - 0.05;
  float d = min(body, stalk);
  // Staggered rows of rounded scales down the cone.
  float rows = 7.0;
  float sy = t * rows;
  float row = floor(sy);
  float fy = fract(sy) - 0.5;
  float across = x / max(halfW, 0.03);
  float sx = across * 2.35 + 0.5 * mod(row, 2.0);
  float fx = fract(sx) - 0.5;
  float rr = length(vec2(fx, fy * 1.08));
  float scaleMask = 1.0 - smoothstep(0.44, 0.56, rr);
  float boss = 1.0 - smoothstep(0.02, 0.21, rr);
  float lip = smoothstep(0.28, 0.46, rr) * scaleMask;
  // Light falls from the upper left, so the left flank and the top of each scale catch it.
  float lit = clamp(0.5 - 0.55 * across + 0.5 * fy - 0.1 * (t - 0.5), 0.0, 1.0);
  vec3 wood = mix(c1, c0, 0.25 + 0.75 * lit);
  wood = mix(c1 * 0.62, wood, scaleMask);
  wood = mix(wood, c2, p_sheen * (0.62 * boss * (0.35 + 0.65 * lit) + 0.55 * lip * (0.35 + 0.65 * lit) + 0.2 * smoothstep(0.55, 1.0, lit)));
  if (stalk < body) wood = mix(c1, c0, 0.45 + 0.35 * y);
  return vec4(inked(wood, d), fillw(d, 0.28));
}`,
});

export const cedarBough = defineShape({
  name: 'cedar-bough',
  about: 'A drooping cedar bough: a curved twig with seven flat, serrated needle sprays.',
  params: { light: 1 },
  glsl: `float twigY(float x) {
  return 0.58 - 0.34 * x * x + 0.07 * cos(4.0 * x);
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ty = twigY(x);
  float twig = length(vec2(max(abs(x) - 0.92, 0.0), y - ty)) - 0.048;
  float d = 1.0;
  float bladeU = 0.0;
  float bladeV = 0.0;
  float bladeId = 0.0;
  for (int i = 0; i < 7; i++) {
    float ax = -0.5 + 0.1667 * float(i);
    float ang = -1.5708 + ax * 0.6;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 nrm = vec2(-dir.y, dir.x);
    vec2 q = vec2(x, y) - vec2(ax, twigY(ax));
    float u = dot(q, dir);
    float v = dot(q, nrm);
    float len = 1.42 - 0.75 * ax * ax + 0.07 * sin(ax * 9.0 + 1.0);
    float s = clamp(u / len, 0.0, 1.0);
    float w = 0.22 * pow(max(sin(3.14159 * s), 0.0), 0.55) * (0.86 + 0.14 * sin(s * 30.0 + ax * 3.0));
    float bd = max(abs(v) - w, max(-u, u - len));
    if (bd < d) {
      d = bd;
      bladeU = s;
      bladeV = v / max(w, 0.02);
      bladeId = float(i);
    }
  }
  d = min(d, twig);
  float ax = -0.5 + 0.1667 * bladeId;
  float tooth = 0.5 + 0.5 * sin(bladeU * 30.0 + ax * 3.0);
  float edgeLit = smoothstep(0.42, 0.9, abs(bladeV));
  float lit = clamp(0.55 - 0.35 * x + 0.25 * bladeV + 0.15 * (1.0 - bladeU), 0.0, 1.0);
  vec3 leaf = mix(c1, c0, 0.35 + 0.65 * lit);
  leaf = mix(leaf, c2, p_light * (0.68 * edgeLit * (0.45 + 0.55 * tooth) + 0.42 * smoothstep(0.42, 1.0, lit) + 0.16 * (1.0 - abs(bladeV)) * smoothstep(0.3, 0.95, lit)));
  float vein = 1.0 - smoothstep(0.0, 0.16, abs(bladeV));
  leaf = mix(c1 * 0.72, leaf, 1.0 - 0.55 * vein);
  if (twig < d) leaf = mix(c1 * 0.6, c1, 0.35 + 0.5 * clamp((y - ty + 0.05) / 0.1, 0.0, 1.0));
  return vec4(inked(leaf, d), fillw(d, 0.3));
}`,
});
