import { defineShape } from '../core/define.ts';

/** An ant seen from above, head first, with a plump seed clamped in its jaws, banded gaster and six tripod legs. */
export const seedHaulAnt = defineShape({
  name: 'seed-haul-ant',
  about: 'An ant from above, head forward, carrying a plump seed in its jaws, with a banded gaster, pinched waist, six legs in alternating tripods and two feelers.',
  params: { stepPhase: 0, feel: 0, seed: 0.9 },
  glsl: `float limb(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
float oval(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float side = uv.x < 0.0 ? -1.0 : 1.0;
  vec2 q = vec2(abs(uv.x), uv.y);
  float limbW = max(0.055, 0.58 * PIXEL);
  float stride = p_stepPhase;
  float legs = 2.0;
  for (int i = 0; i < 3; i++) {
    float row = float(i) - 1.0;
    float swing = (row == 0.0 ? -1.0 : 1.0) * side * stride;
    vec2 root = vec2(0.115, -0.13 + 0.115 * (row + 1.0));
    vec2 knee = vec2(0.33 + 0.025 * swing, root.y + 0.07 * row + 0.035 * swing);
    vec2 foot = vec2(0.56 + 0.05 * swing, root.y + 0.16 * row + 0.07 * swing);
    legs = min(legs, limb(q, root, knee) - limbW * 1.08);
    legs = min(legs, limb(q, knee, foot) - limbW);
  }
  vec2 fElbow = vec2(0.24 + 0.02 * p_feel, 0.28);
  vec2 fTip = vec2(0.35 + 0.03 * p_feel, 0.52 - 0.03 * p_feel);
  float feeler = min(limb(q, vec2(0.14, 0.17), fElbow), limb(q, fElbow, fTip)) - limbW * 0.82;
  float fBead = length(q - fTip) - max(0.04, limbW * 0.9);
  float gaster = oval(q, vec2(0.0, -0.50), vec2(0.25, 0.29));
  float thorax = oval(q, vec2(0.0, -0.10), vec2(0.16, 0.21));
  float head = oval(q, vec2(0.0, 0.20), vec2(0.185, 0.17));
  float waist = limb(q, vec2(0.0, -0.30), vec2(0.0, -0.22)) - 0.075;
  float s = p_seed;
  vec2 sc = vec2(0.0, 0.66);
  vec2 sq = (q - sc) / vec2(0.22 * s, 0.26 * s);
  sq.x *= 1.0 + 0.28 * smoothstep(0.0, 1.0, sq.y);
  float seedD = (length(sq) - 1.0) * 0.22 * s;
  float mandible = min(limb(q, vec2(0.085, 0.3), vec2(0.13, 0.45)), limb(q, vec2(0.085, 0.3), vec2(0.05, 0.44))) - limbW * 0.95;
  float shell = min(min(gaster, thorax), min(head, waist));
  float limbs = min(min(legs, feeler), min(fBead, mandible));
  vec3 body = mix(c1, c0, smoothstep(0.0, 0.05, -shell));
  if (gaster < 0.0) {
    body = mix(body, c1, 0.45 * (1.0 - smoothstep(0.0, 0.03, abs(uv.y + 0.52))));
    body = mix(body, c0, 0.28 * (1.0 - smoothstep(-0.78, -0.35, uv.y)));
  }
  if (head < 0.0) {
    body = mix(body, c0, 0.30 * (1.0 - smoothstep(0.0, 0.05, abs(uv.y - 0.22))));
  }
  float eye = length(q - vec2(0.115, 0.235)) - 0.048;
  if (eye < 0.0) body = c2;
  if (limbs < 0.0) body = c1;
  vec3 seedCol = mix(c2, c0, 0.28 * smoothstep(0.1, 0.9, sq.y));
  float ridge = 1.0 - smoothstep(0.0, 0.22, abs(sq.x + 0.08 * sq.y));
  seedCol = mix(seedCol, c0, 0.38 * ridge * smoothstep(-0.9, 0.4, sq.y));
  seedCol = mix(seedCol, c1, 0.32 * smoothstep(0.1, -0.85, sq.y));
  float bodySide = min(shell, limbs);
  float d = min(bodySide, seedD);
  vec3 paint = seedD < 0.0 ? seedCol : body;
  return vec4(inked(paint, d * 2.0), fillw(d, 0.1));
}`,
});
