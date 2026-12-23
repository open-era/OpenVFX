// Shapes for impact.rice-grain-slap: the open hand that slaps down into the grain, and the chalky palm print it leaves.
import { defineShape } from '../core/define.ts';

const DIST = `
float rsSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float rsCapsule(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float rsSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float rsBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
`;

const HAND = `${DIST}
// Palm centred near the origin, four fingers fanning down from the knuckles and a thumb out to the left.
// The quad half-size is the hand's half-height; every length below is a share of it.
float rsHand(vec2 p, float fan, float reach) {
  float d = rsBox(p, vec2(0.47, 0.44), 0.27);
  float wrist = rsBox(p - vec2(0.0, 0.62), vec2(0.31, 0.25), 0.11);
  d = rsSmin(d, wrist, 0.10);
  for (int i = 0; i < 4; i++) {
    float f = float(i) - 1.5;
    vec2 a = vec2(f * 0.225, -0.20);
    vec2 b = vec2(f * 0.285 * fan, -0.20 - 0.70 * reach * (1.0 - 0.07 * abs(f)));
    float r = 0.102 - 0.012 * abs(f);
    d = rsSmin(d, rsCapsule(p, a, b, r, r * 0.8), 0.065);
  }
  vec2 ta = vec2(-0.34, -0.02);
  vec2 tb = vec2(-0.70 * (0.85 + 0.15 * fan), -0.34 * reach);
  d = rsSmin(d, rsCapsule(p, ta, tb, 0.112, 0.086), 0.085);
  return d;
}
`;

export const slapHand = defineShape({
  name: 'rice-slap-hand',
  about: 'An open hand seen from the back with a cuffed wrist, four spread fingers and a thumb; print 1 draws the chalky palm print it leaves.',
  params: { reach: 1, fan: 1, print: 0, wear: 0.45 },
  glsl: `${HAND}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float fan = clamp(p_fan, 0.4, 1.6);
  float reach = clamp(p_reach, 0.5, 1.4);
  float d = rsHand(p, fan, reach);
  // Cuff band across the wrist, folded into the same silhouette.
  float cuff = rsBox(p - vec2(0.0, 0.80), vec2(0.39, 0.14), 0.07);
  d = rsSmin(d, cuff, 0.045);
  float inside = -d;
  if (p_print < 0.5) {
    // The hand: fingers cool into c1, the palm and wrist stay c0, lit from the upper left.
    float hl = (1.0 - smoothstep(0.08, 0.42, length((p - vec2(-0.16, 0.14)) * vec2(1.35, 1.05))));
    vec3 col = mix(c1, c0, smoothstep(-0.78, 0.42, p.y + 0.12 * p.x));
    col = mix(col, c1, 0.5 * (1.0 - smoothstep(0.0, 0.14, inside)));
    col = mix(col, c2, 0.55 * hl * smoothstep(0.03, 0.16, inside));
    // Two palm creases.
    float palm = (1.0 - smoothstep(0.38, 0.48, abs(p.x))) * (1.0 - smoothstep(0.32, 0.44, abs(p.y + 0.04)));
    float creaseA = abs(p.y + 0.08 + 0.42 * p.x * p.x - 0.12 * p.x);
    float creaseB = abs(p.x - 0.06 + 0.24 * p.y + 0.25 * p.y * p.y);
    float crease = (1.0 - smoothstep(0.012, 0.034, creaseA)) + 0.8 * (1.0 - smoothstep(0.010, 0.028, creaseB));
    col = mix(col, c2, 0.55 * clamp(crease, 0.0, 1.0) * palm);
    // The cuff: a folded band in c1 with a lighter seam in c2.
    float band = smoothstep(0.69, 0.73, p.y) * (1.0 - smoothstep(0.89, 0.93, p.y)) * (1.0 - smoothstep(0.37, 0.41, abs(p.x)));
    col = mix(col, mix(c1, c0, 0.25), 0.85 * band);
    col = mix(col, c2, 0.75 * (1.0 - smoothstep(0.0, 0.03, abs(p.y - 0.75))) * (1.0 - smoothstep(0.37, 0.41, abs(p.x))));
    return vec4(inked(col, d), fill(d));
  }
  // The chalky print: a bright dusty rim with patchy smears inside, broken by crisp flecks.
  float wear = clamp(p_wear, 0.0, 1.0);
  float n1 = fbm(p * vec2(4.1, 3.6) + vec2(PLAY * 11.3, PLAY * 5.7));
  float n2 = vnoise(p * 16.0 + vec2(PLAY * 23.1, 4.2));
  float smear = smoothstep(0.26 + 0.44 * wear, 0.48 + 0.44 * wear, n1);
  float rim = smoothstep(-0.17, -0.055, d);
  float cover = max(rim, smear * (1.0 - 0.4 * wear));
  cover = max(cover, step(0.74, n2) * smear);
  vec3 body = mix(c1, c0, clamp(0.5 + 0.5 * n2, 0.0, 1.0));
  body = mix(body, c2, 0.42 * smoothstep(0.55, 0.84, n1));
  vec3 col = mix(body, c0, clamp(rim * 0.9, 0.0, 1.0));
  return vec4(col, fill(d) * cover);
}`,
});
