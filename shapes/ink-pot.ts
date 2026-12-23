import { defineShape } from '../core/index.ts';

export const inkPot = defineShape({
  name: 'ink-pot',
  about: 'A dark glazed squat ink pot seen slightly from above: rolled bright lip, open dark mouth, rounded belly, painted band and a short foot.',
  params: { glint: 0 },
  glsl: `float potBox(vec2 q, vec2 b, float r) {
  vec2 v = abs(q) - b + r;
  return length(max(v, vec2(0.0))) + min(max(v.x, v.y), 0.0) - r;
}
float potOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 rimC = vec2(0.0, 0.34);
  float dRim = potOval(q - rimC, vec2(0.68, 0.34));
  float dHole = potOval(q - rimC, vec2(0.53, 0.245));
  float dFoot = potBox(q - vec2(0.0, -0.665), vec2(0.40, 0.075), 0.045);
  float dBody = min(potBox(q - vec2(0.0, -0.14), vec2(0.57, 0.50), 0.34), dFoot);
  float dOuter = min(dBody, dRim);

  // dark glazed belly, lit from the upper left and darker near the foot
  float shade = (1.0 - smoothstep(-0.60, 0.74, q.x));
  vec3 body = mix(c1, c0, 0.22 + 0.68 * shade) * 0.64;
  body = mix(body, body * 1.42, smoothstep(-0.58, 0.26, q.y) * 0.42);
  body = mix(body, body * 0.62, 1.0 - smoothstep(-0.62, -0.54, q.y));
  // soft gloss strip down the left of the belly
  float gl = fillw(abs(q.x + 0.39 + 0.05 * q.y) - 0.065, 0.16);
  gl *= smoothstep(-0.55, -0.34, q.y) * (1.0 - smoothstep(0.02, 0.22, q.y));
  body = mix(body, body * 2.1, gl * 0.72);
  // painted band round the belly
  float bandD = abs(q.y + 0.32 + 0.022 * sin(q.x * 11.0)) - 0.036;
  float band = fillw(bandD, 0.12) * fillw(dBody, 0.2) * 0.88;
  body = mix(body, mix(c2, c1, 0.18), band);

  // dark open mouth, then the rolled bright lip over it
  vec3 bowl = mix(mix(c0, c1, 0.6) * 0.26, INK, 0.42);
  float top = smoothstep(0.14, 0.62, q.y);
  vec3 lip = mix(mix(c2, c1, 0.30), mix(c2, c0, 0.52), top);
  lip = mix(lip, lip * 0.42, (1.0 - smoothstep(0.0, 0.055, dHole)) * 0.9);
  lip = mix(lip, lip * 0.72, 1.0 - smoothstep(0.02, 0.10, -dRim));
  float arc = fillw(potOval(q - vec2(-0.30, 0.585), vec2(0.19, 0.052)), 0.12);
  lip = mix(lip, mix(c0, c2, 0.35) * 1.6, arc * (0.3 + 0.7 * p_glint));
  lip = mix(lip, lip * 1.35, p_glint * 0.4 * top);

  vec3 col = body;
  col = mix(col, bowl, fillw(dHole, 0.22));
  col = mix(col, lip, fillw(dRim, 0.22) * (1.0 - fillw(dHole, 0.22)));
  return vec4(inked(col, dOuter), fill(dOuter));
}`,
});

export const inkWell = defineShape({
  name: 'ink-well',
  about: 'The ink pool inside a pot mouth: a glossy oval whose hue turns round the palette in a swirling front, with ripple rings across it.',
  params: { phase: 0, churn: 0, fill: 0.86, swirl: 0.7, twist: 0, wave: 1, wave2: -1, ripple: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, 0.34);
  vec2 q = (uv - c) / vec2(0.53, 0.245);
  float r = length(q);
  float ang = atan(q.y, q.x) / 6.2831853 + 0.5;
  float edge = p_fill * (1.0 + 0.03 * p_swirl * sin(ang * 12.566 + p_twist));
  float d = (r - edge) * 0.245;
  float cov = fillw(d, 0.55);

  float t = mod(p_phase, 3.0);
  float seg = floor(t);
  float k = t - seg;
  vec3 a = seg < 0.5 ? c0 : (seg < 1.5 ? c1 : c2);
  vec3 b = seg < 0.5 ? c1 : (seg < 1.5 ? c2 : c0);

  // the new colour sweeps in along a turning spiral front
  float g = 0.5 + 0.42 * sin(ang * 12.566 + r * 5.5 - p_phase * 3.0 + p_twist);
  float m = smoothstep(0.0, 1.0, k * 1.45 - g * 0.45);
  float blend = mix(k, m, clamp(p_churn, 0.0, 1.0));
  vec3 col = mix(a, b, blend);

  // light from the upper left, darker at the front rim
  col *= 0.78 + 0.38 * smoothstep(0.22, 0.62, uv.y);
  // turning swirl and bubbles while the colour changes
  float churn = clamp(p_churn, 0.0, 1.0) * clamp(p_swirl, 0.0, 1.0);
  float arm = 0.5 + 0.5 * sin(ang * 6.2831853 + r * 7.0 - p_phase * 5.0 + p_twist);
  col = mix(col, col * 1.48, smoothstep(0.46, 0.95, arm) * churn * 0.7);
  col *= 1.0 - 0.22 * churn * smoothstep(0.5, 0.95, 1.0 - arm);
  for (int j = 0; j < 2; ++j) {
    float f = float(j);
    float ba = p_phase * 2.2 + f * 3.1 + p_twist;
    vec2 bc = vec2(cos(ba), sin(ba)) * 0.42 * p_fill;
    float bub = abs(length(q - bc) - 0.12) - 0.04;
    col = mix(col, col * 1.7, fillw(bub, 0.2) * churn * 0.85);
  }
  // gloss sheen and its small glint
  float gloss = (1.0 - smoothstep(0.0, 1.0, length((q - vec2(-0.36, 0.26)) / vec2(0.44, 0.32))));
  col = mix(col, col * 1.7, gloss * 0.7);
  float gleam = (1.0 - smoothstep(0.04, 0.2, length(q - vec2(0.44, 0.30))));
  col = mix(col, col * 2.0, gleam * 0.6);
  float men = (1.0 - smoothstep(0.0, 0.08, abs(r - edge))) * 0.42;
  col = mix(col, col * 1.55, men);

  // two ripple rings spreading across the pool as it turns
  vec2 gq = vec2(q.x / 0.53, q.y / 0.245);
  float grad = max(length(gq), 1e-4);
  float rings = 0.0;
  if (p_wave < 0.999) {
    float ua = 1.0 - (1.0 - p_wave) * (1.0 - p_wave);
    float RA = edge * p_ripple * (0.10 + 0.88 * ua);
    float dA = (r - RA) * max(r, 1e-3) / grad;
    float aA = stroke(dA, edge * (0.06 - 0.036 * p_wave));
    aA *= EDGE > 0.2 ? 1.0 - p_wave * p_wave : step(p_wave, 0.96);
    rings = max(rings, aA);
  }
  if (p_wave2 >= 0.0 && p_wave2 < 0.999) {
    float ub = 1.0 - (1.0 - p_wave2) * (1.0 - p_wave2);
    float RB = edge * p_ripple * 0.86 * (0.08 + 0.84 * ub);
    float dB = (r - RB) * max(r, 1e-3) / grad;
    float aB = stroke(dB, edge * (0.052 - 0.031 * p_wave2));
    aB *= EDGE > 0.2 ? 1.0 - p_wave2 * p_wave2 : step(p_wave2, 0.96);
    rings = max(rings, aB);
  }
  col = mix(col, min(col * 1.9, vec3(1.0)), rings * 0.9);

  return vec4(col, cov);
}`,
});

export const inkSpark = defineShape({
  name: 'ink-spark',
  about: 'A four-pointed glint with two tiny satellite dots that pops above an ink pot as its colour turns.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float ray = min(a.x + 3.0 * a.y, a.y + 3.0 * a.x) - 0.52;
  float sat = min(length(uv - vec2(0.58, 0.42)) - 0.09, length(uv + vec2(0.52, 0.48)) - 0.07);
  float spark = max(fillw(ray, 0.35), fillw(sat, 0.15));
  float bloom = EDGE > 0.2 ? halo(max(length(uv) - 0.10, 0.0), 0.78) * 0.42 : 0.0;
  vec3 col = mix(c1, c0, smoothstep(0.02, 0.28, length(uv)));
  return vec4(col, max(spark, bloom));
}`,
});
