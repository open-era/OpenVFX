// Shapes for the radio bloom effect: a lattice broadcast mast, expanding waves of light, and a blossoming tree.
import { defineShape } from '../core/define.ts';

/** A lattice radio mast on a footing plate, with cross-arm, insulators and a glowing emitter bead at its tip. */
export const radioMast = defineShape({
  name: 'radio-mast',
  about: 'A tapered lattice broadcast mast with a cross-arm, insulator beads and a glowing emitter at the top.',
  params: { pulse: 1 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float wa, float wb) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / max(dot(v, v), 1e-6), 0.0, 1.0);
  return length(q - a - v * t) - mix(wa, wb, t);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Footing plate resting on the ground line (uv.y = -0.86).
  vec2 bq = abs(q - vec2(0.0, -0.83)) - vec2(0.33, 0.032);
  float d = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0);
  // Two tapered legs.
  d = min(d, limb(q, vec2(-0.24, -0.80), vec2(-0.032, 0.44), 0.030, 0.015));
  d = min(d, limb(q, vec2( 0.24, -0.80), vec2( 0.032, 0.44), 0.030, 0.015));
  // Cross braces between the legs.
  for (int i = 0; i < 6; i++) {
    float y0 = -0.80 + float(i) * 0.2067;
    float y1 = y0 + 0.2067;
    float x0 = mix(0.24, 0.032, float(i) / 6.0);
    float x1 = mix(0.24, 0.032, float(i + 1) / 6.0);
    d = min(d, limb(q, vec2(-x0, y0), vec2(x1, y1), 0.010, 0.010));
    d = min(d, limb(q, vec2( x0, y0), vec2(-x1, y1), 0.010, 0.010));
  }
  // Cross-arm with two hanging insulators, then the antenna spike.
  d = min(d, limb(q, vec2(-0.40, 0.36), vec2(0.40, 0.36), 0.018, 0.018));
  d = min(d, limb(q, vec2(-0.39, 0.36), vec2(-0.39, 0.29), 0.011, 0.008));
  d = min(d, limb(q, vec2( 0.39, 0.36), vec2( 0.39, 0.29), 0.011, 0.008));
  d = min(d, limb(q, vec2(0.0, 0.44), vec2(0.0, 0.70), 0.019, 0.008));
  // Insulator beads and the glowing emitter at the tip.
  float ins = min(length(q - vec2(-0.39, 0.29)), length(q - vec2(0.39, 0.29))) - 0.024;
  float bead = length(q - vec2(0.0, 0.76)) - 0.066;
  float body = min(d, min(ins, bead));
  float grain = vnoise(q * 22.0 + 5.0);
  vec3 metal = mix(c0, c1, 0.34 + 0.36 * smoothstep(-0.24, 0.22, q.x) + 0.14 * (grain - 0.5));
  vec3 col = mix(metal, c2, 1.0 - smoothstep(-0.05, 0.045, min(ins, bead)));
  float glow = halo(max(bead, 0.0), 0.10 + 0.075 * p_pulse) * (0.55 + 0.45 * p_pulse);
  col = mix(col, c2, clamp(glow, 0.0, 1.0));
  float a = max(fillw(body, 0.08), EDGE * 0.7 * glow);
  return vec4(inked(col, body * 8.0), a);
}`,
});

/** Concentric broadcast wave rings spreading from the antenna, clipped at the ground line. */
export const radioWave = defineShape({
  name: 'radio-wave',
  about: 'Concentric rings of light spreading out from a point, brighter on the leading front, clipped at a floor.',
  params: { front: 0, count: 3, gap: 0.14, width: 0.02, floor: -0.5, span: 0.8929 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = 0.0;
  vec3 rgb = c0;
  float whole = 1.0 - smoothstep(0.98, 1.10, p_front);
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_count) {
      float rr = p_front * p_span - float(i) * p_gap;
      if (rr > 0.008 && rr < 0.88) {
        float lead = i == 0 ? 1.0 : 0.0;
        float band = p_width * (1.0 - 0.09 * float(i));
        float d = abs(r - rr) - band;
        float alive = smoothstep(0.015, 0.07, rr) * (1.0 - smoothstep(0.64, 0.80, rr));
        float dim = 1.0 - 0.15 * float(i);
        float cover = max(fillw(d, 0.07), EDGE * 0.68 * halo(max(d, 0.0), band * 3.4 + 0.03));
        float outerT = smoothstep(-band, band, r - rr);
        vec3 ringCol = mix(c0, c1, 0.30 + 0.55 * outerT);
        ringCol = mix(ringCol, c2, lead * 0.72 * outerT);
        float ai = cover * alive * dim * (0.78 + 0.22 * lead);
        if (ai > a) { a = ai; rgb = ringCol; }
      }
    }
  }
  a *= whole;
  a *= smoothstep(p_floor - 0.004, p_floor + 0.014, uv.y);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

/** A rounded tree with a slender trunk, layered canopy and five-petal blossoms that open as bloom rises. */
export const radioTree = defineShape({
  name: 'radio-tree',
  about: 'A rounded leafy tree with a slim trunk that swells and opens five-petal blossoms across its canopy as bloom rises.',
  params: { bloom: 0, sway: 0, petalSize: 1, phase: 0 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float wa, float wb) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / max(dot(v, v), 1e-6), 0.0, 1.0);
  return length(q - a - v * t) - mix(wa, wb, t);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - p_sway * (uv.y + 0.86), uv.y);
  // Trunk with two root flares and four branches.
  float wood = limb(q, vec2(-0.02, -0.86), vec2(0.01, 0.16), 0.082, 0.052);
  wood = min(wood, limb(q, vec2(-0.05, -0.84), vec2(-0.22, -0.86), 0.034, 0.006));
  wood = min(wood, limb(q, vec2( 0.02, -0.84), vec2( 0.20, -0.86), 0.032, 0.006));
  wood = min(wood, limb(q, vec2(0.0, 0.12), vec2(-0.47, 0.42), 0.042, 0.012));
  wood = min(wood, limb(q, vec2(0.0, 0.14), vec2( 0.49, 0.44), 0.042, 0.012));
  wood = min(wood, limb(q, vec2(-0.01, 0.18), vec2(-0.17, 0.60), 0.030, 0.010));
  wood = min(wood, limb(q, vec2( 0.02, 0.20), vec2( 0.24, 0.62), 0.030, 0.010));
  // Canopy of eight overlapping leaf blobs that swell with the bloom.
  float grow = 0.84 + 0.20 * p_bloom * p_petalSize;
  float leaf = 1e6;
  for (int i = 0; i < 8; i++) {
    vec2 c;
    float r;
    if (i == 0) { c = vec2(0.00, 0.44); r = 0.335; }
    else if (i == 1) { c = vec2(-0.32, 0.36); r = 0.250; }
    else if (i == 2) { c = vec2(0.33, 0.35); r = 0.255; }
    else if (i == 3) { c = vec2(-0.18, 0.58); r = 0.230; }
    else if (i == 4) { c = vec2(0.20, 0.58); r = 0.220; }
    else if (i == 5) { c = vec2(0.00, 0.66); r = 0.185; }
    else if (i == 6) { c = vec2(-0.45, 0.46); r = 0.165; }
    else { c = vec2(0.47, 0.45); r = 0.155; }
    vec2 cc = vec2(c.x * (0.93 + 0.10 * p_bloom), 0.42 + (c.y - 0.42) * (0.90 + 0.16 * p_bloom));
    leaf = min(leaf, length(q - cc) - r * grow);
  }
  leaf += 0.014 * (vnoise(q * 12.0 + vec2(p_phase * 7.0, 3.0)) - 0.5);
  // Bark and foliage colours from the three role slots.
  float grain = vnoise(vec2(26.0 * q.x + p_phase * 5.0, 8.0 * q.y) + 1.5);
  vec3 bark = mix(c0, c1, 0.22 + 0.30 * grain);
  bark = mix(bark, c0, 0.32 * smoothstep(-0.10, 0.12, q.x));
  float upT = clamp((q.y - 0.20) / 0.55, 0.0, 1.0);
  vec3 leafPal = mix(c0, c1, 0.24 + 0.58 * upT + 0.10 * (grain - 0.5));
  leafPal = mix(leafPal, c0, 0.45 * smoothstep(-0.16, -0.015, leaf));
  leafPal = mix(leafPal, c2, 0.16 * p_bloom);
  float tLeaf = 1.0 - smoothstep(-0.028, 0.028, leaf - wood);
  vec3 base = mix(bark, leafPal, tLeaf);
  // Blossoms: seven five-petal flowers opening across the canopy.
  float bestF = 1e6;
  vec3 fcol = c2;
  float fSize = 0.62 + 0.24 * p_petalSize;
  for (int j = 0; j < 7; j++) {
    vec2 c;
    if (j == 0) c = vec2(0.00, 0.52);
    else if (j == 1) c = vec2(-0.30, 0.42);
    else if (j == 2) c = vec2(0.32, 0.40);
    else if (j == 3) c = vec2(-0.16, 0.68);
    else if (j == 4) c = vec2(0.20, 0.68);
    else if (j == 5) c = vec2(-0.45, 0.50);
    else c = vec2(0.46, 0.48);
    float hs = hash21(vec2(float(j) + 1.7, p_phase * 9.0 + SEED * 13.0));
    float local = smoothstep(0.16 + 0.30 * hs, 0.58 + 0.30 * hs, p_bloom);
    vec2 v = rot2(6.2831853 * hs + 0.6) * (q - c) / fSize;
    float ang = atan(v.y, v.x);
    float rr = length(v);
    float sector = mod(ang + 0.6283185, 1.256637) - 0.6283185;
    vec2 pp = rr * vec2(cos(sector), sin(sector));
    pp.x -= 0.046 + 0.050 * local;
    float petalD = length(pp * vec2(0.86, 1.12)) - (0.050 + 0.052 * local);
    float eyeD = rr - (0.028 + 0.030 * local);
    float fd = min(petalD, eyeD);
    fd += (1.0 - smoothstep(0.0, 0.10, local)) * 0.6;
    if (fd < bestF) {
      bestF = fd;
      vec3 pc = mix(c2, c1, 0.08 * smoothstep(0.03, 0.10, rr));
      if (eyeD < petalD) pc = mix(c2, c1, 0.32);
      fcol = pc;
    }
  }
  float d = min(min(wood, leaf), bestF);
  vec3 col = mix(base, fcol, 1.0 - smoothstep(-0.010, 0.010, bestF));
  return vec4(inked(col, d * 5.0), fillw(d, 0.12));
}`,
});
