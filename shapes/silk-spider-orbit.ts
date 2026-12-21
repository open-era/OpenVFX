import { defineShape } from '../core/define.ts';

/** One spider faces along local +x. The left and right sets of knees step in opposition. */
export const silkWalker = defineShape({
  name: 'silk-walker',
  about: 'A bead-backed spider with four pairs of bent legs and a bright dorsal mark.',
  params: { stepPhase: 0 },
  glsl: `float limb(vec2 p, vec2 a, vec2 b, float w0, float w1) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0);
  return length(p - a - t*v) - mix(w0, w1, t);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, abs(uv.y));
  float stride = sign(uv.y) * p_stepPhase;
  float leg = 2.0;
  for (int i = 0; i < 4; i++) {
    float lane = float(i) - 1.5;
    float reach = abs(lane) - 0.5;
    float move = stride * (mod(float(i), 2.0) * 2.0 - 1.0);
    vec2 hip = vec2(0.11 + 0.092*lane, 0.10);
    vec2 knee = vec2(0.075 + 0.41*lane + 0.045*move, 0.47 - 0.15*reach);
    vec2 foot = vec2(0.325*lane + 0.095*move, 0.87 - 0.18*reach - 0.06*move);
    leg = min(leg, limb(q, hip, knee, 0.084, 0.068));
    leg = min(leg, limb(q, knee, foot, 0.068, 0.033));
  }
  leg -= max(0.0, PIXEL*0.48 - 0.03);
  float back = length((uv + vec2(0.295, 0.0))*vec2(0.86, 1.0)) - 0.345;
  float head = length(uv - vec2(0.265, 0.0)) - 0.229;
  float body = min(back, head);
  float d = min(body, leg);
  vec3 shell = mix(c0, c1, smoothstep(-0.03, 0.24, -body));
  float spot = abs(q.x + 0.24) + 0.78*q.y - 0.121;
  float eye = length(q - vec2(0.33, 0.085)) - 0.049;
  vec3 col = mix(shell, c2, fillw(min(spot, eye), 0.09));
  return vec4(inked(col, d*2.8), fillw(d, 0.13));
}`,
});

/** A scallop between each pair of spokes, with a wave of light following the silk. */
export const scallopedSilk = defineShape({
  name: 'scalloped-silk',
  about: 'Tensioned web with bowed cross threads, extended anchor threads and a travelling sheen.',
  params: { thread: 0.015, spokes: 9, shine: 0, sag: 0.09, angleOffset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Reserve a transparent margin for the halo at the anchor tips.
  float r = length(uv) * 1.2;
  float angle = atan(uv.y, uv.x + 0.00001) - p_angleOffset;
  float sector = 6.2831853 / p_spokes;
  float a = mod(angle + 0.5*sector, sector) - 0.5*sector;
  float bow = 1.0 - p_sag * (1.0 - cos(a*p_spokes))*0.5;
  float rail = abs(r*sin(a));
  float spoke = max(rail, max(0.10-r, r-0.96));
  float cell = clamp(floor((r/bow - 0.19)/0.145 + 0.5), 0.0, 4.0);
  float strand = abs(r - (0.19 + cell*0.145)*bow);
  float d = min(spoke, strand);
  float hot = pow(max(0.0, cos(angle - p_shine + r*3.5)), 5.0);
  float bead = length(vec2(rail, strand)) - 0.019 - 0.017*hot;
  float w = p_thread * (1.0 + 0.48*hot);
  float coverage = max(stroke(d, w), fillw(bead, 0.04));
  float aura = EDGE * (0.26 + 0.43*hot) * halo(d, 0.045);
  vec3 silk = mix(c0, c1, smoothstep(0.0, 0.021, strand));
  silk = mix(silk, c2, max(hot, fillw(bead, 0.045)));
  return vec4(silk, max(coverage, aura));
}`,
});
