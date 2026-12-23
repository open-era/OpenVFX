import { defineShape } from '../core/define.ts';

/**
 * A top-down spider with eight jointed legs, bold banded markings, four eye glints and mottled camouflage.
 * In ghost mode it is a chromatic afterimage: the same spider pose drawn in banded colour with offset colour fringes.
 */
export const spiderCamouflage = defineShape({
  name: 'spider-camouflage',
  about: 'A top-down spider with banded markings that sink into mottled camouflage; ghost mode draws it in vivid colour with chromatic fringes.',
  params: { mode: 0, splay: 1, stride: 0, walk: 0, camouflage: 0, split: 0, angle: 0, salt: 0 },
  glsl: `float sdCapsule(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float ell(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
vec2 turnVec(vec2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
}
vec2 legShape(vec2 q, float side, vec2 hip, vec2 knee, vec2 tip, float phase) {
  vec2 h = vec2(hip.x, hip.y * side);
  float swing = 0.20 * p_walk * sin(p_stride + phase + (side > 0.0 ? 0.0 : 3.14159265));
  vec2 k = h + turnVec((vec2(knee.x, knee.y * side) - h) * p_splay, swing);
  vec2 t = h + turnVec((vec2(tip.x, tip.y * side) - h) * p_splay, swing * 0.8);
  float d1 = sdCapsule(q, h, k, 0.052, 0.036);
  float d2 = sdCapsule(q, k, t, 0.036, 0.016);
  float h1 = clamp(dot(q - h, k - h) / max(dot(k - h, k - h), 1e-5), 0.0, 1.0);
  float h2 = clamp(dot(q - k, t - k) / max(dot(t - k, t - k), 1e-5), 0.0, 1.0);
  if (d1 <= d2) return vec2(d1, 0.5 * h1);
  return vec2(d2, 0.5 + 0.5 * h2);
}
void takeLeg(inout vec2 best, vec2 cand) {
  if (cand.x < best.x) best = cand;
}
float spiderSdf(vec2 q, out float isLeg, out float along) {
  vec2 best = vec2(1e9, 0.0);
  takeLeg(best, legShape(q, 1.0, vec2(0.29, 0.075), vec2(0.46, 0.29), vec2(0.66, 0.46), 0.0));
  takeLeg(best, legShape(q, -1.0, vec2(0.29, 0.075), vec2(0.46, 0.29), vec2(0.66, 0.46), 0.0));
  takeLeg(best, legShape(q, 1.0, vec2(0.22, 0.115), vec2(0.37, 0.45), vec2(0.48, 0.73), 3.14159265));
  takeLeg(best, legShape(q, -1.0, vec2(0.22, 0.115), vec2(0.37, 0.45), vec2(0.48, 0.73), 3.14159265));
  takeLeg(best, legShape(q, 1.0, vec2(0.12, 0.135), vec2(0.08, 0.47), vec2(-0.02, 0.74), 0.0));
  takeLeg(best, legShape(q, -1.0, vec2(0.12, 0.135), vec2(0.08, 0.47), vec2(-0.02, 0.74), 0.0));
  takeLeg(best, legShape(q, 1.0, vec2(0.03, 0.12), vec2(-0.19, 0.43), vec2(-0.42, 0.70), 3.14159265));
  takeLeg(best, legShape(q, -1.0, vec2(0.03, 0.12), vec2(-0.19, 0.43), vec2(-0.42, 0.70), 3.14159265));
  float dB = min(min(ell(q, vec2(0.20, 0.0), vec2(0.175, 0.145)), ell(q, vec2(-0.26, 0.0), vec2(0.32, 0.235))), ell(q, vec2(0.01, 0.0), vec2(0.07, 0.075)));
  dB = min(dB, sdCapsule(q, vec2(0.32, 0.06), vec2(0.43, 0.13), 0.026, 0.012));
  dB = min(dB, sdCapsule(q, vec2(0.32, -0.06), vec2(0.43, -0.13), 0.026, 0.012));
  if (best.x < dB) { isLeg = 1.0; along = best.y; return best.x; }
  isLeg = 0.0; along = 0.0; return dB;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 key = vec2(p_salt * 17.0, p_salt * 9.0);
  if (p_mode > 0.5) {
    vec2 dir = vec2(cos(p_angle), sin(p_angle));
    float sep = p_split;
    float lG, aG, l0, a0, l2, a2;
    float dM = spiderSdf(q, lG, aG);
    float dA = spiderSdf(q - dir * sep, l0, a0);
    float dB = spiderSdf(q + dir * sep, l2, a2);
    float litG = clamp(0.34 + 0.98 * (q.y * 0.70 - q.x * 0.28), 0.0, 1.0);
    vec3 bod = mix(c1, c0, litG);
    vec2 abg = q - vec2(-0.26, 0.0);
    float inAbg = (1.0 - smoothstep(0.80, 1.12, length(abg / vec2(0.32, 0.235))));
    float chevG = sin((abg.x + 0.03) * 19.0 - abs(abg.y) * 10.0);
    float stripeG = smoothstep(-0.12, 0.25, chevG) * inAbg;
    bod = mix(bod, c2, 0.85 * stripeG);
    float lozG = (1.0 - smoothstep(0.02, 0.055, abs(abg.x * 0.8 + abs(abg.y) * 0.5 - 0.01))) * inAbg;
    bod = mix(bod, c0, 0.65 * lozG);
    float shieldG = (1.0 - smoothstep(0.03, 0.095, length((q - vec2(0.20, 0.0)) * vec2(0.9, 1.15)) - 0.065));
    bod = mix(bod, c2, 0.62 * shieldG);
    float bandG = smoothstep(0.32, 0.62, 0.5 + 0.5 * sin(aG * 20.0));
    vec3 legG = mix(mix(c1, c0, 0.45), c2, 0.78 * bandG);
    legG = mix(legG, c0, smoothstep(0.84, 0.97, aG) * 0.8);
    vec3 pat = mix(bod, legG, lG);
    float inMain = fill(dM);
    float inA = fill(dA);
    float inB = fill(dB);
    vec3 col = mix(c0, pat, inMain);
    col = mix(col, c2, clamp(inB * (1.0 - inA) * (1.0 - inMain), 0.0, 1.0));
    float dMin = min(dM, min(dA, dB));
    return vec4(inked(col, dMin * 3.2), fillw(dMin, 0.25));
  }
  float isLeg;
  float along;
  float dMain = spiderSdf(q, isLeg, along);
  float cam = clamp(p_camouflage, 0.0, 1.0);
  float m1 = fbm(q * 4.6 + key);
  float m2 = vnoise(q * 10.5 - key * 1.6);
  float lit = clamp(0.32 + 0.98 * (q.y * 0.70 - q.x * 0.28), 0.0, 1.0);
  vec3 bodyV = mix(c1, c0, lit);
  vec2 ab = q - vec2(-0.26, 0.0);
  float inAb = (1.0 - smoothstep(0.80, 1.12, length(ab / vec2(0.32, 0.235))));
  float chev = sin((ab.x + 0.03) * 19.0 - abs(ab.y) * 10.0);
  float stripe = smoothstep(-0.12, 0.25, chev) * inAb;
  float loz = (1.0 - smoothstep(0.02, 0.055, abs(ab.x * 0.8 + abs(ab.y) * 0.5 - 0.01))) * inAb;
  bodyV = mix(bodyV, c2, 0.85 * stripe);
  bodyV = mix(bodyV, c0, 0.65 * loz);
  float shield = (1.0 - smoothstep(0.03, 0.095, length((q - vec2(0.20, 0.0)) * vec2(0.9, 1.15)) - 0.065));
  bodyV = mix(bodyV, c2, 0.62 * shield);
  float eyes = 0.0;
  eyes = max(eyes, (1.0 - smoothstep(0.011, 0.026, length(q - vec2(0.335, 0.045)))));
  eyes = max(eyes, (1.0 - smoothstep(0.011, 0.026, length(q - vec2(0.335, -0.045)))));
  eyes = max(eyes, (1.0 - smoothstep(0.008, 0.019, length(q - vec2(0.295, 0.09)))));
  eyes = max(eyes, (1.0 - smoothstep(0.008, 0.019, length(q - vec2(0.295, -0.09)))));
  bodyV = mix(bodyV, c0, eyes * 0.9);
  float band = smoothstep(0.32, 0.62, 0.5 + 0.5 * sin(along * 20.0));
  vec3 legV = mix(mix(c1, c0, 0.55), c2, 0.80 * band);
  legV = mix(legV, c0, smoothstep(0.84, 0.97, along) * 0.78);
  legV = mix(legV, c1, (1.0 - smoothstep(0.0, 0.12, along)) * 0.55);
  vec3 vivid = mix(bodyV, legV, isLeg);
  vec3 mott = mix(c1, c0, smoothstep(0.26, 0.72, m1));
  vec3 base = mix(c0, c1, 0.5);
  vec3 camo = mix(base, mott, 0.82) * (0.64 + 0.32 * m1);
  camo = mix(camo, c2, 0.07 * smoothstep(0.66, 0.94, m2));
  vec3 col = mix(vivid, camo, cam);
  float rough = vnoise(q * 7.5 + key * 1.3) - 0.42;
  float d = dMain + cam * 0.06 * rough;
  float inkD = d * (1.0 + 2.6 * cam);
  return vec4(inked(col, inkD), fillw(d, 0.22));
}`,
});
