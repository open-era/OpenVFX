// A battlemented tower crown with diagonal structural braces, travelling energy pulses along the bars and a
// pulsing beacon gem on the central mast. Four passes share one frame so every part lines up:
// 0 crown, 1 struts, 2 pulses, 3 beacon.
import { defineShape } from '../core/define.ts';

export const crownStruts = defineShape({
  name: 'tower-crown-struts',
  about:
    'A battlemented tower crown with diagonal structural braces, energy pulses climbing the bars and a beacon gem.',
  params: {
    pass: 0,
    spread: 1,
    rise: 1,
    strutWidth: 1,
    phase: 0,
    beads: 1,
    pulseWidth: 1,
  },
  glsl: `vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return vec2(length(pa - ba * t), t);
}

vec2 path2(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 s1 = seg(p, a, b);
  vec2 s2 = seg(p, b, c);
  float l1 = length(b - a);
  float l2 = length(c - b);
  float total = max(l1 + l2, 1e-5);
  if (s1.x <= s2.x) return vec2(s1.x, s1.y * l1 / total);
  return vec2(s2.x, (l1 + s2.y * l2) / total);
}

float diamond(vec2 p, vec2 c, float r) {
  return (abs(p.x - c.x) + abs(p.y - c.y) - r) * 0.70710678;
}

vec2 design(vec2 uv) {
  vec2 q = uv;
  q.x = q.x / max(p_spread, 0.2);
  if (q.y > -0.28) q.y = -0.28 + (q.y + 0.28) / max(p_rise, 0.2);
  return q;
}

float wave(float t, float lag) {
  float k = 8.0 / max(p_pulseWidth, 0.3);
  float c = cos(6.2831853 * (p_phase - t * p_beads - lag));
  return pow(max(c, 0.0), k);
}

// x: vein coverage, y: bead coverage, z: halo coverage, w: pulse weight where lit
vec4 pulseHead(float d, float wv, float hw) {
  float h = hw * max(p_strutWidth, 0.2);
  float plain = step(EDGE, 0.2);
  float veinA = fillw(d - h * 0.30, 0.05) * mix(0.20 + 0.80 * wv, 1.0, plain);
  float beadA = fillw(d - h * 0.62, 0.06) * wv * wv * wv;
  float haloA = halo(max(d - h * 0.6, 0.0), 0.075) * wv * (1.0 - plain);
  float lit = clamp(max(veinA, max(beadA, haloA)), 0.0, 1.0);
  return vec4(veinA, beadA, haloA, wv * lit);
}

vec4 shape(vec2 uv) {
  if (p_pass < 0.5) {
    // ---- crown: tower neck, flared cornice, deck slab and battlements
    float hwNeck = 0.40 + 0.10 * clamp((uv.y + 0.74) / 0.22, 0.0, 1.0);
    float dNeck = max(abs(uv.x) - hwNeck, max(-0.74 - uv.y, uv.y + 0.52));
    float coT = clamp((uv.y + 0.52) / 0.14, 0.0, 1.0);
    float hwCo = 0.44 + 0.24 * coT;
    float dCornice = max(abs(uv.x) - hwCo, max(-0.52 - uv.y, uv.y + 0.38));
    float dDeck = max(abs(uv.x) - 0.70, max(-0.38 - uv.y, uv.y + 0.28));
    float mx = abs(uv.x);
    float dMerlon = min(max(abs(mx - 0.50) - 0.085, max(-0.30 - uv.y, uv.y + 0.15)),
                        max(abs(mx - 0.17) - 0.085, max(-0.30 - uv.y, uv.y + 0.15)));
    float d = min(min(dNeck, dCornice), min(dDeck, dMerlon));
    if (d > 0.05) return vec4(0.0);
    float litUp = smoothstep(-0.74, -0.28, uv.y);
    vec3 rgb = mix(c0 * 0.60, c1, 0.22 + 0.58 * litUp);
    // seam shadows and recessed arrow slits on the tower neck
    float seam = fillw(abs(mx - 0.20) - 0.010, 0.04) * fillw(dNeck, 0.18);
    rgb *= 1.0 - 0.42 * seam;
    float dSlit = max(abs(mx - 0.335) - 0.032, max(-0.70 - uv.y, uv.y + 0.565));
    rgb *= 1.0 - 0.55 * fillw(dSlit, 0.06);
    // merlons and deck slab catch the beacon light from above
    rgb = mix(rgb, c1, 0.55 * fillw(dMerlon, 0.10) * smoothstep(-0.30, -0.15, uv.y));
    rgb = mix(rgb, c1, 0.70 * fillw(dDeck, 0.10));
    float under = fillw(abs(uv.y + 0.525) - 0.012, 0.05) * fillw(dCornice, 0.12);
    rgb *= 1.0 - 0.40 * under;
    // accent trims: deck lip, cornice lip and merlon caps
    float dRim1 = max(abs(uv.y + 0.286) - 0.011, abs(uv.x) - 0.692);
    float dRim2 = max(abs(uv.y + 0.505) - 0.010, abs(uv.x) - 0.452);
    float dCap = min(max(abs(uv.y + 0.160) - 0.011, abs(mx - 0.50) - 0.075),
                     max(abs(uv.y + 0.160) - 0.011, abs(mx - 0.17) - 0.075));
    float trim = max(fillw(dRim1, 0.05), max(fillw(dRim2, 0.05), fillw(dCap, 0.05)));
    rgb = mix(rgb, c2, 0.88 * trim);
    return vec4(inked(rgb, d), fillw(d, 0.2));
  }
  if (p_pass < 1.5) {
    // ---- struts: outer braces, inner braces, mast and spire, collars, tie and joint plates
    vec2 q = design(uv);
    vec2 m = vec2(abs(q.x), q.y);
    float w = max(p_strutWidth, 0.2);
    vec2 sOP = seg(m, vec2(0.34, 0.40), vec2(0.45, 0.56));
    vec2 sIP = seg(m, vec2(0.15, 0.48), vec2(0.20, 0.60));
    vec2 sSp = seg(m, vec2(0.0, 0.46), vec2(0.0, 0.68));
    float dOB = seg(m, vec2(0.64, -0.28), vec2(0.34, 0.40)).x - 0.042 * w;
    float dOP = sOP.x - mix(0.036, 0.024, sOP.y) * w;
    float dIB = seg(m, vec2(0.33, -0.28), vec2(0.15, 0.48)).x - 0.036 * w;
    float dIP = sIP.x - mix(0.032, 0.021, sIP.y) * w;
    float dMast = max(abs(q.x) - 0.048 * w, max(-0.30 - q.y, q.y - 0.52));
    float dSp = sSp.x - mix(0.028, 0.004, sSp.y) * w;
    float dC1 = seg(m, vec2(0.0, 0.03), vec2(0.505, 0.03)).x - 0.032 * w;
    float dC2 = seg(m, vec2(0.0, 0.29), vec2(0.390, 0.29)).x - 0.028 * w;
    float dT = seg(m, vec2(0.503, 0.03), vec2(0.195, 0.29)).x - 0.024 * w;
    float jr = 0.78 + 0.22 * w;
    float dJ = min(diamond(m, vec2(0.64, -0.28), 0.060 * jr), diamond(m, vec2(0.33, -0.28), 0.054 * jr));
    dJ = min(dJ, diamond(m, vec2(0.0, -0.28), 0.060 * jr));
    dJ = min(dJ, diamond(m, vec2(0.503, 0.03), 0.052 * jr));
    dJ = min(dJ, diamond(m, vec2(0.257, 0.03), 0.047 * jr));
    dJ = min(dJ, diamond(m, vec2(0.390, 0.29), 0.048 * jr));
    dJ = min(dJ, diamond(m, vec2(0.195, 0.29), 0.044 * jr));
    dJ = min(dJ, diamond(m, vec2(0.45, 0.57), 0.042 * jr));
    dJ = min(dJ, diamond(m, vec2(0.20, 0.60), 0.038 * jr));
    dJ = min(dJ, diamond(m, vec2(0.0, 0.03), 0.050 * jr));
    dJ = min(dJ, diamond(m, vec2(0.0, 0.29), 0.046 * jr));
    float dBody = min(min(min(dOB, dOP), min(dIB, dIP)), min(min(dMast, dSp), min(min(dC1, dC2), dT)));
    dBody = min(dBody, dJ);
    if (dBody > 0.05) return vec4(0.0);
    float up = smoothstep(-0.30, 0.68, q.y);
    vec3 rgb = mix(c1 * 0.70, c0, 0.30 + 0.70 * up);
    rgb = mix(rgb, c2, 0.92 * fillw(dJ, 0.08));
    return vec4(inked(rgb, dBody * 3.5), fillw(dBody, 0.12));
  }
  if (p_pass < 2.5) {
    // ---- pulses: bright beads climbing every brace, with a lit vein and halo
    vec2 q = design(uv);
    vec2 m = vec2(abs(q.x), q.y);
    vec2 o = path2(m, vec2(0.64, -0.28), vec2(0.34, 0.40), vec2(0.45, 0.56));
    vec2 i = path2(m, vec2(0.33, -0.28), vec2(0.15, 0.48), vec2(0.20, 0.60));
    vec2 t = seg(m, vec2(0.503, 0.03), vec2(0.195, 0.29));
    vec2 c1s = seg(m, vec2(0.0, 0.03), vec2(0.505, 0.03));
    vec2 c2s = seg(m, vec2(0.0, 0.29), vec2(0.390, 0.29));
    vec2 ms = seg(m, vec2(0.0, -0.28), vec2(0.0, 0.68));
    vec4 acc = pulseHead(o.x, wave(o.y, 0.0), mix(0.042, 0.026, o.y));
    acc = max(acc, pulseHead(i.x, wave(i.y, 0.05), mix(0.036, 0.024, i.y)));
    acc = max(acc, pulseHead(t.x, wave(t.y, 0.10), 0.024));
    acc = max(acc, pulseHead(c1s.x, wave(c1s.y, 0.08), 0.032));
    acc = max(acc, pulseHead(c2s.x, wave(c2s.y, 0.12), 0.028));
    acc = max(acc, pulseHead(ms.x, wave(ms.y, 0.0), 0.048));
    float a = max(acc.x, max(acc.y, acc.z * 0.85));
    if (a < 0.02) return vec4(0.0);
    vec3 rgb = mix(c2, c1, clamp(0.55 + 0.55 * acc.w, 0.0, 1.0));
    rgb = mix(rgb, c0, clamp(acc.y * 1.25, 0.0, 1.0));
    return vec4(rgb, a);
  }
  // ---- beacon: pulsing gem, halo and expanding ring at the mast head
  vec2 q = design(uv);
  vec2 c = vec2(0.0, 0.54);
  float wv = wave(1.0, 0.0);
  float level = 0.35 + 0.65 * wv;
  float plain = step(EDGE, 0.2);
  float dB = diamond(q, c, 0.082);
  float dCore = diamond(q, c, 0.044);
  float rRing = 0.110 + 0.058 * wv;
  float dRing = abs(length(q - c) - rRing) - 0.016;
  float gemA = fillw(dB, 0.12);
  float coreA = fillw(dCore, 0.10);
  float ringA = fillw(dRing, 0.08) * mix(0.35 + 0.65 * wv, 1.0, plain);
  float haloA = halo(max(length(q - c) - 0.075, 0.0), 0.13) * (0.16 + 0.44 * wv) * (1.0 - plain);
  if (max(max(gemA, ringA), haloA) < 0.02) return vec4(0.0);
  vec3 rgb = mix(c2, c1, clamp(level, 0.0, 1.0));
  rgb = mix(rgb, c0, coreA);
  rgb = mix(rgb, c1, clamp(ringA + haloA, 0.0, 1.0) * 0.85);
  return vec4(rgb, max(gemA, max(ringA, haloA)));
}`,
});
