import { defineShape } from '../core/index.ts';

/** The floor contact of a pointe shoe: a soft elliptical shade, a thin lock ring and a small bloom at the toe. */
export const pointeMark = defineShape({
  name: 'pointe-mark',
  about: 'Floor contact under a pointe shoe: an elliptical shade, a thin ring and a small bloom that quivers with the ankle.',
  params: { ring: 0.62, width: 0.11, bloom: 0.26 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rr = length(uv * vec2(1.0, 1.16));
  float ring = abs(rr - p_ring) - p_width * 0.5;
  float bloom = r - p_bloom;
  float body = ring;
  vec3 paint = c0;
  if (bloom < body) { body = bloom; paint = c2; }
  float ca = fillw(body, 0.22);
  // Soft styles keep a faint floor shade under the ring; flat styles draw only the crisp ring and bloom.
  float soft = smoothstep(0.20, 0.30, EDGE);
  float shA = soft * 0.52 * pow(clamp(1.0 - rr / 0.98, 0.0, 1.0), 1.5);
  vec3 col = mix(c1, inked(paint, body), ca);
  return vec4(col, max(ca, shA));
}`,
});

/** Alternating vibration arcs beside the ankle: only the wrist of the tremor, never the body. */
export const tremorTicks = defineShape({
  name: 'tremor-ticks',
  about: 'Two nested vibration arcs on each side of the ankle that flicker and push outward with the shake.',
  params: { amp: 1, shake: 6.5 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = T * p_shake * 6.2831853;
  float s = sin(ph);
  vec3 paint = c0;
  float body = 9.0;
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    float on = smoothstep(-0.07, 0.07, side * s);
    if (on > 0.0) {
      for (int j = 0; j < 3; j++) {
        float out_ = 0.12 * min(p_amp, 1.6) * abs(s) + 0.16 * float(j);
        vec2 ctr = vec2(side * (0.96 + out_), 0.0);
        float thick = j == 0 ? 0.085 : (j == 1 ? 0.066 : 0.050);
        float arc = abs(length(uv - ctr) - 0.62) - thick;
        float seg = max(arc, abs(uv.y) - (0.52 - 0.06 * float(j)));
        if (seg < body) { body = seg; paint = j == 0 ? c0 : c1; }
      }
    }
  }
  if (body > 3.0) return vec4(c0, 0.0);
  return vec4(inked(paint, body), fill(body));
}`,
});

/** A four-point glint that pops as the pose locks and fades. */
export const freezeGlint = defineShape({
  name: 'freeze-glint',
  about: 'A four-point sparkle with a soft halo, flashed when the dancer locks into the frozen pose.',
  params: { radius: 0.72, waist: 0.06, glow: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float s = abs(cos(2.0 * ang));
  float edge = p_radius * mix(p_waist, 1.0, pow(s, 2.8));
  float d = r - edge;
  float glowA = EDGE * 0.85 * p_glow * halo(max(d, 0.0), (1.0 - p_radius) * 0.9);
  vec3 paint = mix(c1, c0, smoothstep(p_radius, 0.0, r));
  float a = max(fill(d), glowA);
  vec3 col = mix(inked(paint, d), c2, max(glowA - fill(d), 0.0));
  return vec4(col, a);
}`,
});

/**
 * The 2D fallback of the frozen dancer for hosts that cannot draw solid meshes: the same pose projected flat,
 * with the supporting foot swinging at the ankle while the rest of the body holds still.
 */
export const poseFigure = defineShape({
  name: 'pose-figure',
  about: 'A dancer holding an arabesque pose, drawn flat: only the pointe foot quivers at the ankle.',
  params: { tremble: 1.2, shake: 6.5, lift: 1, arms: 1, skirt: 0.43 },
  glsl: `float limbD(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 0.0001), 0.0, 1.0);
  return length(p - a - v * t) - mix(ra, rb, t);
}
vec2 P(float x, float y) { return (vec2(x, y) - vec2(0.22, 1.02)) / 1.10; }
vec2 P3(vec3 v) { return P(v.x, v.z); }
vec3 V(float x, float y, float z) { return vec3(x, y, z); }
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float ph = p_shake * 6.2831853 * T;
  float ang = p_tremble * 0.20 * (sin(ph) + 0.35 * sin(2.0 * ph + 1.2));
  vec2 ankle = P(-0.07, 0.20);
  vec2 toe0 = P(0.0, 0.0);
  vec2 rel = toe0 - ankle;
  float ca = cos(ang), sa = sin(ang);
  vec2 toe = ankle + vec2(ca * rel.x - sa * rel.y, sa * rel.x + ca * rel.y);
  vec3 d1 = normalize(V(0.88, 0.28, 0.20 + 0.18 * p_lift));
  vec3 knee3 = V(0.03, 0.0, 1.00) + 0.46 * d1;
  vec3 d2 = normalize(V(0.42, 0.66, -0.72 + 0.10 * p_lift));
  vec3 toe3 = knee3 + 0.44 * d2;
  vec2 hip = P(0.03, 1.00);
  vec2 knee = P3(knee3);
  vec2 rtoe = P3(toe3);
  vec2 waist = P(0.02, 1.00);
  vec2 top = P(0.088, 1.515);
  vec2 head = P(0.085, 1.492);
  float headR = 0.16 / 1.10;
  vec2 shL = P(-0.0269, 1.449);
  vec2 shR = P(0.1813, 1.422);
  vec3 dL1 = normalize(V(-0.62, 0.16, 0.77));
  vec3 dL2 = normalize(V(0.15, 0.26, 0.95));
  vec3 eL = V(-0.0269, 0.0, 1.449) + 0.34 * p_arms * dL1;
  vec3 hL = eL + 0.30 * p_arms * dL2;
  vec2 elbowL = P3(eL);
  vec2 handL = P3(hL);
  vec3 dR = normalize(V(0.56, 0.28, 0.78));
  vec3 hR = V(0.1813, 0.0, 1.422) + 0.58 * p_arms * dR;
  vec2 handR = P3(hR);
  vec3 paint = c1;
  float body = 1.0;
  float d;
  d = limbD(q, hip, ankle, 0.162, 0.012);
  if (d < body) { body = d; paint = c1; }
  d = limbD(q, hip, knee, 0.100, 0.008);
  if (d < body) { body = d; paint = c1; }
  d = limbD(q, knee, rtoe, 0.096, 0.006);
  if (d < body) { body = d; paint = c1; }
  d = limbD(q, shL, elbowL, 0.068, 0.006);
  if (d < body) { body = d; paint = c1; }
  d = limbD(q, elbowL, handL, 0.060, 0.006);
  if (d < body) { body = d; paint = c1; }
  d = limbD(q, shR, handR, 0.120, 0.006);
  if (d < body) { body = d; paint = c1; }
  d = limbD(q, waist, top, 0.104, 0.100);
  if (d < body) { body = d; paint = c0; }
  d = length(q - head) - headR;
  if (d < body) { body = d; paint = c0; }
  vec2 tq = (q - P(0.02, 0.985)) / vec2(p_skirt / 1.10, p_skirt / 1.10 * 0.42);
  float tr = length(tq);
  d = max(0.70 - tr, tr - 1.0) * p_skirt * 0.20;
  if (d < body) { body = d; paint = c2; }
  d = limbD(q, ankle, toe, 0.043, 0.008);
  if (d < body) { body = d; paint = c2; }
  return vec4(inked(paint, body), fill(body));
}`,
});
