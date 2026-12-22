import { defineShape } from '../core/define.ts';

/** A chunky downward selection pointer with a rounded stem and split bevel facets. */
export const selectionPointer = defineShape({
  name: 'selection-pointer',
  about: 'A bold downward pointer arrow with a rounded stem, bright left facet, primary spine and shaded right facet.',
  params: { wide: 1.14, fit: 1 },
  glsl: `float sdStem(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_wide, uv.y) / max(p_fit, 1e-3);
  vec2 apex = vec2(0.0, -0.78);
  float dTop = q.y - 0.15;
  float dLeft = dot(q - apex, normalize(vec2(-1.0, -0.74)));
  float dRight = dot(q - apex, normalize(vec2(1.0, -0.74)));
  float head = max(max(dTop, dLeft), dRight);
  float stem = sdStem(q - vec2(0.0, 0.45), vec2(0.25, 0.32), 0.065);
  float k = 0.05;
  float h = clamp(0.5 + 0.5 * (head - stem) / k, 0.0, 1.0);
  float d = mix(head, stem, h) - k * h * (1.0 - h);

  float inside = fill(d);
  float left = 1.0 - smoothstep(-0.26, -0.12, q.x);
  float right = smoothstep(0.12, 0.26, q.x);
  vec3 col = mix(c0, c2, right * 0.92);
  col = mix(col, c1, left * 0.94);
  col = inked(col, d * 0.7);
  float glow = EDGE * 0.7 * halo(max(d, 0.0), 0.11);
  float a = max(inside, glow);
  return vec4(mix(c1, col, inside), a);
}`,
});

/** A rounded selection bar with a bright upper rim, a lower groove and an impact pulse. */
export const selectionBar = defineShape({
  name: 'selection-bar',
  about: 'A rounded selection bar with a bright accent rim, a thin primary groove and a pulse that swells it on impact.',
  params: { boxW: 2.0, boxH: 0.55, round: 1, pulse: 0, fit: 1 },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) / max(p_fit, 1e-3);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float bw = p_boxW * (1.0 + 0.045 * pulse);
  float bh = p_boxH * (1.0 + 0.10 * pulse);
  float r = min(bh * clamp(p_round, 0.05, 1.0), bw * 0.5);
  float d = sdBox(q, vec2(bw, bh), r);
  float t = clamp((q.y + bh) / max(2.0 * bh, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0, c1, pulse * 0.22);
  float rimEdge = 0.58 - 0.10 * pulse;
  float rim = smoothstep(rimEdge, rimEdge + 0.09, t);
  col = mix(col, c1, rim * 0.95);
  float groove = 1.0 - smoothstep(bh * 0.10, bh * 0.20, abs(q.y + bh * 0.40));
  col = mix(col, c2, groove * 0.82);
  col = inked(col, d * 0.62);
  float inside = fill(d);
  float glow = EDGE * (0.35 + 0.45 * pulse) * halo(max(d, 0.0), min(bh * 0.45, 0.09));
  float a = max(inside, glow);
  return vec4(mix(c1, col, inside), a);
}`,
});

/** A squashed double ring expanding from the arrow touchdown point. */
export const bounceRipple = defineShape({
  name: 'bounce-ripple',
  about: 'Two concentric elliptical rings, a bright outer accent ring and a hot inner core ring, that thin as they expand.',
  params: { radius: 0.5, thick: 0.14, inner: 0.56, bloom: 0.8, fit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv / max(p_fit, 1e-3));
  float rad = max(p_radius, 0.02);
  float th = max(p_thick, 0.0005);
  float d1 = abs(r - rad) - th * 0.5;
  float d2 = abs(r - rad * p_inner) - th * 0.16;
  float s1 = max(1.0, 0.09 / th);
  float s2 = max(1.0, 0.04 / max(th * 0.32, 1e-4));
  float aOuter = stroke(r - rad, th * 0.5);
  float aInner = stroke(r - rad * p_inner, th * 0.16);
  vec3 cOuter = inked(c0, d1 * s1);
  vec3 cInner = inked(c1, d2 * s2);
  vec3 col = mix(cOuter, cInner, aInner * (1.0 - aOuter * 0.5));
  float both = max(aOuter, aInner);
  float glow = EDGE * 0.55 * p_bloom * halo(max(min(d1, d2), 0.0), th + 0.015);
  float a = max(both, glow);
  col = mix(c0, col, both);
  float alive = step(0.004, p_thick);
  return vec4(col, a * alive);
}`,
});

/** Paired short glow dashes that fan out sideways at each touchdown. */
export const impactTicks = defineShape({
  name: 'impact-ticks',
  about: 'Two mirrored pairs of short hot dashes that shoot outward to the sides and shrink away on each touchdown.',
  params: { span: 1.4, len: 0.5, thick: 0.14, tilt: 0.34, fit: 1 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) / max(p_fit, 1e-3);
  float ang = clamp(p_tilt, 0.0, 1.1);
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 qL = vec2(q.x + p_span, q.y);
  vec2 qR = vec2(q.x - p_span, q.y);
  vec2 lDir = vec2(-dir.x, dir.y) * p_len;
  vec2 rDir = vec2(dir.x, dir.y) * p_len;
  vec2 lSmall = lDir * 0.5;
  vec2 rSmall = rDir * 0.5;
  vec2 yOff = vec2(0.0, 0.15);
  float m1 = min(sdSeg(qL, -lDir, lDir), sdSeg(qR, -rDir, rDir)) - p_thick;
  float m2 = min(sdSeg(qL - yOff, -lSmall, lSmall), sdSeg(qR - yOff, -rSmall, rSmall)) - p_thick * 0.72;
  float d = min(m1, m2);
  float inside = fill(d);
  float core = 1.0 - smoothstep(-p_thick * 0.85, -p_thick * 0.15, d);
  vec3 col = mix(c0, c1, core * 0.9);
  col = inked(col, d * 0.7);
  float glow = EDGE * 0.7 * halo(max(d, 0.0), 0.14);
  float alive = step(0.004, p_thick) * step(0.004, p_len);
  float a = max(inside, glow) * alive;
  return vec4(mix(c1, col, inside), a);
}`,
});
