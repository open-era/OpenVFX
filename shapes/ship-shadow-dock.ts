import { defineShape } from '../core/define.ts';

// A moored ship's soft silhouette, rigging and bow line cast over the pier boards.
export const shipCast = defineShape({
  name: 'ship-cast',
  about: 'Pier planks with grain, seams and nails, plus the soft cast silhouette, rigging, pennant and bow line of a moored ship.',
  params: {
    pass: 0, angle: 0, drift: 0, boards: 6, softness: 0.1, tone: 1, chroma: 1,
    gauge: 0.032, ropeX: 1.1, ropeY: -0.56, wave: 0, anchored: 1, open: 1,
  },
  glsl: `float rbox(vec2 v, vec2 c, vec2 h, float r) {
  vec2 d = abs(v - c) - h + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float segD(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  vec2 t = p - a;
  return length(t - e * clamp(dot(t, e) / max(dot(e, e), 1e-6), 0.0, 1.0));
}
float edgeLeft(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return (e.x * (p.y - a.y) - e.y * (p.x - a.x)) / max(length(e), 1e-6);
}
float triD(vec2 p, vec2 a, vec2 b, vec2 c) {
  return -min(min(edgeLeft(p, a, b), edgeLeft(p, b, c)), edgeLeft(p, c, a));
}
float shipD(vec2 q) {
  float sx = clamp((q.x + 0.92) / 1.78, 0.0, 1.0);
  float deck = 0.09 + 0.05 * sx + 0.15 * pow(sx, 2.3);
  float depth = 0.40 * pow(1.0 - sx, 0.58) + 0.03;
  float hull = max(max((deck - depth) - q.y, q.y - deck), max(-0.92 - q.x, q.x - 0.86));
  float cabin = rbox(q, vec2(-0.58, 0.17), vec2(0.22, 0.08), 0.02);
  float house = rbox(q, vec2(-0.60, 0.30), vec2(0.09, 0.055), 0.015);
  vec2 fq = q - vec2(-0.30, 0.24);
  fq.x += 0.22 * fq.y;
  float funnel = rbox(fq, vec2(0.0), vec2(0.05, 0.155), 0.018);
  float mainMast = segD(q, vec2(-0.10, 0.12), vec2(-0.10, 0.98)) - 0.024;
  float crowsNest = rbox(q, vec2(-0.10, 0.865), vec2(0.05, 0.022), 0.012);
  float mainYard1 = segD(q, vec2(-0.40, 0.48), vec2(0.20, 0.48)) - 0.015;
  float mainSail1 = segD(q, vec2(-0.34, 0.485), vec2(0.14, 0.485)) - 0.052;
  float mainYard2 = segD(q, vec2(-0.28, 0.72), vec2(0.08, 0.72)) - 0.012;
  float mainSail2 = segD(q, vec2(-0.23, 0.725), vec2(0.03, 0.725)) - 0.038;
  float foreMast = segD(q, vec2(0.32, 0.15), vec2(0.32, 0.86)) - 0.021;
  float foreYard = segD(q, vec2(0.12, 0.55), vec2(0.52, 0.55)) - 0.014;
  float foreSail = segD(q, vec2(0.17, 0.555), vec2(0.47, 0.555)) - 0.044;
  float bowsprit = segD(q, vec2(0.74, 0.24), vec2(0.97, 0.34)) - 0.017;
  float d = min(hull, min(cabin, house));
  d = min(d, funnel);
  d = min(d, min(mainMast, crowsNest));
  d = min(d, min(mainYard1, mainSail1));
  d = min(d, min(mainYard2, mainSail2));
  d = min(d, min(foreMast, min(foreYard, foreSail)));
  return min(d, bowsprit);
}
float rigD(vec2 q) {
  float g = max(p_gauge, 0.01) * (EDGE > 0.2 ? 1.0 : 1.3);
  float d = segD(q, vec2(0.32, 0.86), vec2(0.94, 0.335)) - g;
  d = min(d, segD(q, vec2(-0.10, 0.97), vec2(0.32, 0.86)) - g);
  d = min(d, segD(q, vec2(-0.10, 0.97), vec2(-0.90, 0.14)) - g);
  d = min(d, segD(q, vec2(-0.10, 0.62), vec2(-0.28, 0.13)) - g * 0.8);
  d = min(d, segD(q, vec2(-0.10, 0.62), vec2(0.06, 0.13)) - g * 0.8);
  float w = p_wave * 0.03;
  float flag = triD(q, vec2(-0.08, 0.985), vec2(-0.29, 0.995 - w), vec2(-0.10, 0.925)) - g * 0.4;
  d = min(d, flag);
  if (p_anchored > 0.5) {
    vec2 a = vec2(0.74, 0.26);
    vec2 e = vec2(p_ropeX, p_ropeY);
    vec2 c = 0.5 * (a + e) + vec2(0.01, -0.2 - 0.05 * abs(e.x - a.x));
    vec2 prev = a;
    float rope = 9.0;
    for (int i = 1; i <= 5; i++) {
      float t = float(i) / 5.0;
      vec2 pt = (1.0 - t) * (1.0 - t) * a + 2.0 * (1.0 - t) * t * c + t * t * e;
      rope = min(rope, segD(q, prev, pt));
      prev = pt;
    }
    d = min(d, rope - g * 1.2);
    d = min(d, segD(q, e, e + vec2(0.0, 0.26)) - 0.075);
    d = min(d, length(q - e) - 0.09);
  }
  return d;
}
vec4 shape(vec2 uv) {
  float clipC = fillw(uv.x - p_open, 0.02);
  if (p_pass < 0.5) {
    float b = max(1.0, floor(p_boards + 0.5));
    float edge = max(abs(uv.x), abs(uv.y)) - 0.88;
    float v = (uv.y / 0.88 + 1.0) * 0.5 * b;
    float row = floor(v);
    float fy = fract(v);
    float rowR = hash21(vec2(row + 1.0, 5.3));
    float grain = fbm(vec2(uv.x * 2.4 + rowR * 9.0, v * 4.8 + rowR * 3.0));
    float fine = vnoise(vec2(uv.x * 11.0 + rowR * 7.0, v * 19.0));
    float seam = min(fy, 1.0 - fy) * (1.76 / b);
    float jointX = mix(-0.72, 0.72, hash21(vec2(row + 2.0, 11.7)));
    float joint = abs(uv.x - jointX);
    float sheen = clamp(0.5 + 0.5 * (uv.x * 0.55 + uv.y * 0.35 + 0.55 * grain - 0.2), 0.0, 1.0);
    vec3 wood = mix(c1, c0, clamp(0.16 + 0.66 * grain + 0.24 * (rowR - 0.5), 0.0, 1.0));
    wood = mix(wood, c2, 0.4 * sheen * (0.45 + 0.55 * fine));
    wood *= 0.84 + 0.24 * rowR;
    // A thin lit bevel on the upper side of every seam, then the dark gap itself.
    float bevel = fillw(0.024 - abs(seam - 0.036), 0.018);
    wood = mix(wood, c2, 0.26 * bevel * (0.45 + 0.55 * fine));
    float gapCov = fillw(seam - 0.017, 0.012);
    float jointCov = fillw(joint - 0.009, 0.008);
    wood *= 1.0 - 0.66 * gapCov - 0.55 * jointCov;
    float ny = (fy - 0.5) * (1.76 / b);
    float nails = min(length(vec2(uv.x - jointX - 0.055, ny - 0.08)), length(vec2(uv.x - jointX - 0.055, ny + 0.08))) - 0.015;
    wood = mix(wood, mix(c2, c0, 0.35), 0.85 * fillw(nails, 0.009));
    float rim = max(abs(uv.x), abs(uv.y)) - 0.8;
    wood = mix(wood, c1 * 0.6, 0.55 * fillw(-rim, 0.03));
    return vec4(inked(wood, edge * 3.0), fillw(edge, 0.03) * clipC);
  }
  // Shadow passes: the silhouette turns with the light angle and drifts with the swell.
  vec2 q = rot2(p_angle) * ((uv - vec2(p_drift, 0.0)) / 0.62);
  float soft = max(0.004, p_softness);
  vec3 pigment = mix(c0, c1, 0.42);
  pigment = mix(pigment, c2, 0.34);
  vec3 neutral = vec3(pigment.r * 0.32 + pigment.g * 0.46 + pigment.b * 0.22);
  vec3 tone = mix(neutral, pigment, p_chroma) * p_tone;
  if (p_pass < 1.5) {
    float d = 0.62 * shipD(q) - soft;
    return vec4(tone, fillw(d, soft * 1.6 + 0.004) * clipC);
  }
  if (p_pass < 2.5) {
    float d = 0.62 * shipD(q);
    return vec4(tone, fillw(d, 0.06) * clipC);
  }
  float d = 0.62 * rigD(q);
  float blur = clamp(soft * 0.25, 0.004, 0.022);
  float cover = EDGE > 0.2 ? (1.0 - smoothstep(-blur, blur, d)) : fillw(d, 0.05);
  return vec4(tone, cover * clipC);
}`,
});
