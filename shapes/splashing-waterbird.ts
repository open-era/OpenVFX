import { defineShape } from '../core/index.ts';

// A waterbird skimming a lake: the bird is drawn in side profile as a small set of smooth tapered forms so it
// reads at any size and stays in theme roles, while its wings are separate cards that sit at different depths and
// beat from the shoulder. The wake lies on the water plane, with a ring spreading from every strike and a broken
// foam trail behind the bird.

const SDF = `
float segDist(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * h) - mix(ra, rb, h);
}
float ovalDist(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
float solidA(float a) { return EDGE <= 0.2 ? step(0.42, a) : a; }
`;

export const waterbirdBody = defineShape({
  name: 'waterbird-body',
  about: 'A waterbird in side profile facing right: rounded duck body, curved upright neck, flat bill and pointed tail.',
  params: { gloss: 1 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float d = ovalDist(p, vec2(0.0, -0.02), vec2(0.56, 0.25));
  d = min(d, ovalDist(p, vec2(0.30, 0.03), vec2(0.27, 0.26)));
  d = min(d, segDist(p, vec2(-0.42, 0.05), vec2(-0.88, 0.20), 0.14, 0.022));
  d = min(d, segDist(p, vec2(-0.42, 0.01), vec2(-0.76, -0.02), 0.11, 0.020));
  d = min(d, segDist(p, vec2(0.33, 0.09), vec2(0.50, 0.39), 0.155, 0.11));
  d = min(d, ovalDist(p, vec2(0.56, 0.45), vec2(0.175, 0.155)));
  d = min(d, segDist(p, vec2(0.64, 0.43), vec2(0.90, 0.375), 0.068, 0.034));
  vec3 col = mix(c1, c0, smoothstep(-0.24, 0.16, p.y));
  col = mix(col, c0, smoothstep(0.34, 0.72, p.x) * smoothstep(0.18, 0.46, p.y) * 0.55);
  col = mix(col, c1, (1.0 - smoothstep(-0.32, -0.12, p.y)) * 0.40);
  col = mix(col, c2, (1.0 - smoothstep(0.24, 0.44, p.x)) * 0.14);
  float bill = segDist(p, vec2(0.64, 0.43), vec2(0.90, 0.375), 0.068, 0.034);
  col = mix(col, c2, 0.92 * (1.0 - smoothstep(-0.02, 0.02, bill)));
  float eye = length(p - vec2(0.612, 0.488)) - 0.034;
  col = mix(col, mix(c1, c2, 0.55), 1.0 - smoothstep(-0.008, 0.008, eye));
  float cheek = length(p - vec2(0.50, 0.38)) - 0.12;
  col = mix(col, c0, (1.0 - smoothstep(-0.10, 0.04, cheek)) * 0.30 * p_gloss);
  vec3 fin = inked(col, d * 1.3);
  return vec4(fin, fillw(d, 0.16));
}`,
});

export const waterbirdWing = defineShape({
  name: 'waterbird-wing',
  about: 'One raised waterbird wing in profile, rooted at the quad centre so it swings from the shoulder as it beats.',
  params: { spread: 0.35 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float s = p_spread;
  float d = segDist(p, vec2(0.02, -0.10), vec2(0.10, 0.58), 0.25, 0.115);
  d = min(d, segDist(p, vec2(0.10, 0.52), vec2(-0.10, 0.90), 0.125, 0.024));
  d = min(d, segDist(p, vec2(0.04, 0.34), vec2(-0.42 - 0.12 * s, 0.84), 0.155, 0.028));
  d = min(d, segDist(p, vec2(0.00, 0.24), vec2(-0.56 - 0.10 * s, 0.56), 0.155, 0.028));
  d = min(d, segDist(p, vec2(-0.04, 0.13), vec2(-0.58 - 0.08 * s, 0.24), 0.145, 0.028));
  d = min(d, segDist(p, vec2(-0.06, 0.02), vec2(-0.46 - 0.05 * s, -0.02), 0.125, 0.028));
  d = min(d, segDist(p, vec2(-0.04, -0.10), vec2(-0.34, -0.20), 0.11, 0.030));
  vec3 col = mix(c1, c0, smoothstep(-0.12, 0.62, p.y + 0.25 * p.x));
  col = mix(col, c2, smoothstep(0.52, 0.95, p.y) * 0.38);
  vec3 fin = inked(col, d * 1.25);
  return vec4(fin, fillw(d, 0.15));
}`,
});

export const lakeWake = defineShape({
  name: 'lake-wake',
  about: 'Ripple rings spreading across the lake from each strike of the bird, and a broken foam trail behind it.',
  params: { frameW: 2.4, frameH: 0.62, reach: 1.9, skips: 3, u0: 0.10, u1: 0.72, wake: 1, depth: 0.34, band: 0.045 },
  thin: '',
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_frameW, p_frameH);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  vec3 ringCol = c1;
  float ringCov = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) < p_skips) {
      float f = (float(i) + 0.5) / max(p_skips, 1.0);
      float t = p_u0 + (p_u1 - p_u0) * f;
      float cx = p_reach * (-1.0 + 2.0 * f);
      float a = (U - t) / 0.34;
      if (a > 0.0 && a < 1.0) {
        float env = smoothstep(0.0, 0.08, a) * (1.0 - smoothstep(0.35, 0.88, a));
        float grow = 1.0 - pow(1.0 - a, 2.3);
        float r = 1.05 * p_wake * grow;
        vec2 q = vec2(p.x - cx, p.y / max(p_depth, 0.06));
        float rr = length(q);
        float w = p_band * (1.0 - 0.45 * a) * (0.85 + 0.25 * p_wake);
        float dMain = abs(rr - r) - w;
        float dEcho = abs(rr - r * 0.58) - w * 0.55;
        float line = fillw(dMain, 0.05) * env;
        float echo = fillw(dEcho, 0.05) * env * 0.85;
        float glow = soft * 0.55 * halo(max(abs(rr - r) - w, 0.0), w * 3.4 + 0.025) * env;
        float cov = max(max(line, echo), glow);
        if (cov > ringCov) {
          ringCov = cov;
          float crest = 1.0 - smoothstep(0.0, w * 1.4, abs(rr - r));
          ringCol = mix(c0, c2, 0.35 + 0.65 * crest);
          ringCol = mix(c1, ringCol, 0.25 + 0.75 * step(dMain, dEcho));
        }
      }
    }
  }
  float bx = p_reach * (-1.0 + 2.0 * U);
  float back = bx - p.x;
  float tail = max(p_reach * 1.25, 0.45);
  float foamA = 0.0;
  vec3 foamCol = c2;
  if (back > 0.0 && back < tail) {
    float s = back / tail;
    float w = 0.035 + 0.15 * s;
    float yy = abs(p.y) / max(w, 1e-3);
    float body = 1.0 - smoothstep(0.35, 0.95, yy);
    float taper = smoothstep(0.0, 0.06, s + 0.015) * (1.0 - smoothstep(0.42, 0.95, s));
    float wave = 0.5 + 0.5 * sin(p.x * 10.0 + sin(p.y * 16.0 + PLAY * 21.0) * 0.8 + PLAY * 15.0);
    float froth = smoothstep(0.30, 0.78, wave);
    float lace = 0.5 + 0.5 * sin(p.x * 5.2 + 2.1 * sin(s * 9.0 + PLAY * 9.0) + PLAY * 12.0);
    float lace2 = 0.65 + 0.35 * sin(p.y * 23.0 + PLAY * 7.0);
    float dash = smoothstep(0.40, 0.62, lace * lace2);
    float arms = smoothstep(0.50, 0.88, yy) * (1.0 - smoothstep(0.92, 1.0, yy));
    float gate = smoothstep(p_u0, p_u0 + 0.05, U) * (1.0 - smoothstep(0.80, 0.94, U));
    foamA = body * taper * dash * (0.55 + 0.45 * froth) * gate;
    foamCol = mix(c2, c0, clamp(0.22 + 0.38 * froth, 0.0, 1.0));
    foamCol = mix(foamCol, c1, arms * 0.30);
  }
  float alpha = max(ringCov, foamA);
  vec3 col = mix(ringCol, foamCol, step(ringCov, foamA));
  return vec4(col, solidA(alpha));
}`,
});
