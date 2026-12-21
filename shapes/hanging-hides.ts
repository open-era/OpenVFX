import { defineShape } from '../core/define.ts';

/** A stretched pelt pegged to the bar: the neck stays high while the flanks, legs and tail swing and ripple. */
export const hangingHide = defineShape({
  name: 'hanging-hide',
  about: 'A stretched animal pelt with a neck lobe, small ears, four spread legs and a tail, hanging with a fringed furry edge.',
  params: { lean: 0, wave: 0, flare: 1, fur: 0.55, pattern: 0.5 },
  glsl: `float oval(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float k = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * k) - mix(ra, rb, k);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 point) {
  vec2 base = point * vec2(1.60, 1.12);
  float h = 1.02 - base.y;
  float t = clamp(h / 1.9, 0.0, 1.0);
  float bend = p_lean * t * (0.35 + 0.65 * t) + p_wave * t * (1.0 - t) * 2.0;
  bend = clamp(bend, -0.42, 0.42);
  float y = h + 0.22 * bend * bend;
  vec2 q = vec2(base.x - bend, y);
  float f = p_flare;
  float body = oval(q, vec2(0.0, 1.04), vec2(0.53 * f, 0.72));
  float chest = oval(q, vec2(0.0, 0.64), vec2(0.45 * f, 0.42));
  float head = oval(q, vec2(0.0, 0.30), vec2(0.185, 0.33));
  float ear = min(oval(q, vec2(-0.155, 0.10), vec2(0.078, 0.14)), oval(q, vec2(0.155, 0.10), vec2(0.078, 0.14)));
  float d = smin(body, chest, 0.22);
  d = smin(d, head, 0.15);
  d = smin(d, ear, 0.07);
  float front = min(limb(q, vec2(-0.30, 0.62), vec2(-0.82 * f, 0.82), 0.175, 0.10),
                    limb(q, vec2(0.30, 0.62), vec2(0.82 * f, 0.82), 0.175, 0.10));
  float hind = min(limb(q, vec2(-0.30, 1.34), vec2(-0.80 * f, 1.62), 0.185, 0.11),
                   limb(q, vec2(0.30, 1.34), vec2(0.80 * f, 1.62), 0.185, 0.11));
  float tail = limb(q, vec2(0.0, 1.64), vec2(0.0, 1.92), 0.115, 0.055);
  d = smin(d, front, 0.14);
  d = smin(d, hind, 0.14);
  d = smin(d, tail, 0.09);
  // Fringed fur along the outline, longest away from the pegged neck.
  float ruffle = 0.62 * sin(q.x * 21.0 + q.y * 8.0) + 0.38 * sin(q.y * 26.0 - q.x * 11.0 + 1.4);
  d -= p_fur * 0.07 * ruffle * smoothstep(-0.05, 0.35, h);
  float edge = smoothstep(-0.20, 0.015, d);
  float fold = sin(q.x * 9.0 + q.y * 4.2 + p_pattern * 6.2832 + p_wave * 5.0);
  vec3 col = mix(c0, c1, 0.12 + 0.62 * edge + 0.16 * fold * smoothstep(-0.30, 0.02, d));
  // Small pale saddle patch, darker dorsal stripe and pale fur ticks near the rim.
  float patchD = oval(q, vec2(0.0, 1.08), vec2(0.16 + 0.07 * p_pattern, 0.26 + 0.06 * p_pattern));
  col = mix(col, c2, fillw(patchD, 0.22) * (0.42 + 0.16 * p_pattern));
  float spine = 1.0 - smoothstep(0.03, 0.09, abs(q.x - 0.03 * sin(q.y * 7.0 + p_pattern * 5.0)));
  spine *= smoothstep(0.34, 0.56, h) * (1.0 - smoothstep(1.48, 1.74, h));
  col = mix(col, c1, 0.45 * spine);
  float tick = smoothstep(0.86, 0.98, 0.5 + 0.5 * sin(q.x * 37.0 + q.y * 14.0 + p_pattern * 9.0));
  col = mix(col, c2, 0.22 * tick * smoothstep(-0.26, -0.02, d) * smoothstep(0.1, 0.4, h));
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});
