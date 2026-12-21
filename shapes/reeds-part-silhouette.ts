import { defineShape } from '../core/define.ts';

/** A standing figure in a pointed hood and long cloak, lit only along its rim. */
export const reedFigure = defineShape({
  name: 'reeds-part-figure',
  about: 'A standing cloaked figure with a pointed hood, rendered as a soft-edged dark silhouette with a rim light.',
  params: { lean: 0, tone: 0.18, rim: 0.5 },
  glsl: `float capsule(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * h) - mix(ra, rb, h);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 t = uv - vec2(0.0, -0.945);
  float c = cos(p_lean);
  float s = sin(p_lean);
  vec2 q = vec2(t.x * c + t.y * s, -t.x * s + t.y * c) + vec2(0.0, -0.945);
  float torso = capsule(q, vec2(0.0, 0.34), vec2(0.0, 0.02), 0.23, 0.255);
  float skirt = capsule(q, vec2(0.0, -0.12), vec2(0.0, -0.61), 0.255, 0.345);
  float hem = capsule(q, vec2(-0.24, -0.69), vec2(0.24, -0.69), 0.05, 0.05);
  float cloak = smin(smin(torso, skirt, 0.10), hem, 0.07);
  float shoulders = capsule(q, vec2(-0.19, 0.36), vec2(0.19, 0.36), 0.115, 0.115);
  cloak = smin(cloak, shoulders, 0.08);
  float armL = capsule(q, vec2(-0.26, 0.32), vec2(-0.40, -0.05), 0.07, 0.055);
  float armR = capsule(q, vec2(0.26, 0.32), vec2(0.40, -0.05), 0.07, 0.055);
  float handL = capsule(q, vec2(-0.40, -0.06), vec2(-0.41, -0.16), 0.047, 0.04);
  float handR = capsule(q, vec2(0.40, -0.06), vec2(0.41, -0.16), 0.047, 0.04);
  float arms = min(min(armL, armR), min(handL, handR));
  cloak = smin(cloak, arms, 0.03);
  float neck = capsule(q, vec2(0.0, 0.46), vec2(0.0, 0.57), 0.07, 0.066);
  float head = length((q - vec2(0.0, 0.67)) * vec2(1.0, 0.94)) - 0.11;
  float hood = capsule(q, vec2(0.0, 0.60), vec2(0.0, 0.78), 0.145, 0.06);
  float hooded = smin(smin(head, hood, 0.04), neck, 0.05);
  float body = smin(cloak, hooded, 0.05);
  float bootL = capsule(q, vec2(-0.13, -0.69), vec2(-0.14, -0.85), 0.062, 0.07);
  float toeL = capsule(q, vec2(-0.14, -0.885), vec2(-0.22, -0.885), 0.045, 0.04);
  float bootR = capsule(q, vec2(0.13, -0.69), vec2(0.14, -0.85), 0.062, 0.07);
  float toeR = capsule(q, vec2(0.14, -0.885), vec2(0.22, -0.885), 0.045, 0.04);
  body = min(body, min(min(bootL, toeL), min(bootR, toeR)));
  float rim = smoothstep(-0.07, 0.0, body);
  float fold = 0.5 + 0.5 * sin(q.x * 30.0 + q.y * 7.0);
  vec3 shade = mix(c0, c1, 0.22) * p_tone * (0.85 + 0.15 * fold);
  shade = mix(shade, c2, rim * p_rim * 0.75);
  return vec4(inked(shade, body), fillw(body, 0.22));
}`,
});

/** The pale haze behind the figure: a bright disc with a soft glow and slowly drifting shafts. */
export const reedBacklight = defineShape({
  name: 'reeds-part-backlight',
  about: 'A backlight haze that widens as the reeds open, with a hot core, soft glow and fanning shafts.',
  params: { open: 1, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float opening = clamp(p_open, 0.0, 1.0);
  vec2 q = uv;
  q.x /= mix(0.55, 1.0, opening);
  float r = length(q);
  float softness = smoothstep(0.15, 0.32, EDGE);
  float disc = fillw(r - 0.58, 0.9);
  float glow = halo(max(r - 0.42, 0.0), 0.58);
  float fan = halo(max(abs(q.x) - 0.12, 0.0), 0.48) * (0.62 + 0.38 * cos(q.y * 2.6 + p_drift));
  float a = mix(disc, clamp(disc * 0.45 + glow * 0.9 + fan * 0.2, 0.0, 1.0), softness);
  float hot = clamp(1.0 - r * 1.5, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.1, 0.95, r));
  col = mix(col, c2, hot * hot * 0.9);
  col *= 0.76 + 0.24 * fan;
  return vec4(col, a);
}`,
});
