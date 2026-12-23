import { defineShape } from '../core/define.ts';

// One geometry, three passes: the glossy chocolate cascade and its runout pool, the flickering firelight
// thrown across its ribbons, and the specular glints where the folds catch the fire.
export const firelitCascade = defineShape({
  name: 'firelit-cascade',
  about: 'A tiered cascade of glossy chocolate falling into a pool, with flickering firelight and glints across its ribbons.',
  params: { pass: 0, span: 0.62, folds: 4.2, pour: 1, gloss: 0.9, flicker: 1, coverage: 0.52, phase: 0, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = U * 6.2831853;
  float m = clamp(p_motion, 0.0, 1.0);
  float ph = p_phase;
  float s1 = sin(t + ph);
  float s2 = sin(2.0 * t + 1.3 * ph);
  float s3 = sin(3.0 * t - 0.4 * ph);
  float span = max(p_span, 0.25);
  float x = uv.x / span;
  float topY = 0.86;
  float fallBottom = -0.56;
  float h = clamp((topY - uv.y) / (topY - fallBottom), 0.0, 1.0);

  float meander = 0.045 * sin(h * 3.4 + ph) + m * (0.032 * sin(h * 5.1 + t + ph) + 0.018 * sin(h * 8.3 - 2.0 * t + 0.6 * ph));
  float sx = x - meander;

  float lipA = 1.0 - smoothstep(0.0, 0.062, abs(h - 0.32 + 0.040 * sin(sx * 3.6 + ph) + 0.016 * m * s1));
  float lipB = 1.0 - smoothstep(0.0, 0.058, abs(h - 0.67 - 0.036 * sin(sx * 3.1 - 0.5 * ph) + 0.014 * m * s2));
  float lipTop = 1.0 - smoothstep(0.0, 0.050, abs(h - 0.025));
  float lip = max(max(lipA, lipB), lipTop);

  float halfW = 0.54 + 0.40 * h + 0.04 * sin(h * 7.0 + ph + 2.0 * m * s1) + 0.035 * sin(h * 11.0 - 3.0 * m * s2 + 0.7 * ph) + 0.05 * lip;
  float edgeCurve = clamp(abs(sx) / max(halfW, 0.12), 0.0, 1.0);
  float topEdge = topY - 0.11 * edgeCurve * edgeCurve - 0.028 * sin(sx * 3.141593 * p_folds * 0.5 + ph) * (1.0 - edgeCurve) - 0.012 * m * s1;
  float side = (abs(sx) - halfW) * span;
  float dFall = max(max(side, uv.y - topEdge), fallBottom - uv.y);

  float ang = atan(uv.y + 0.675, uv.x);
  float rp = length(vec2(uv.x / (span * 1.10), (uv.y + 0.675) / 0.18));
  float poolWave = 0.05 * sin(ang * 5.0 + ph + 2.0 * m * s1) + 0.03 * cos(ang * 8.0 - 3.0 * m * s2);
  float dPool = (rp - 1.0 + poolWave * (0.35 + 0.65 * m)) * 0.17;
  float d = min(dFall, dPool);

  float flow = h * (6.6 - 2.1 * p_pour) - 2.0 * t;
  float lanes = sx * 3.141593 * p_folds + 0.55 * sin(flow * 0.55 + h * 3.0 + sx * 1.1) + 0.34 * sin(h * 7.0 - flow * 0.4 + sx * 1.3) + 0.18 * sin(flow * 1.3 + 2.0 * m * s2);
  float band = cos(lanes + 0.35 * sin(lanes + flow * 0.5));
  float face = 0.5 + 0.5 * band;
  float poolMix = (1.0 - smoothstep(-0.60, -0.46, uv.y));
  float ring = 0.5 + 0.5 * sin(rp * 8.0 - 2.0 * t + ph + 1.5 * sx);
  face = mix(face, ring, poolMix * 0.7);
  float ripple = sin(flow * 1.7 + lanes * 0.35 + 0.6 * sin(flow * 0.7));
  float crest = smoothstep(0.82, 1.0, face);
  float sheen = smoothstep(0.88, 1.0, face) * (0.55 + 0.45 * sin(flow * 2.2 + sx * 2.4 + 2.0 * t));
  float val = clamp(0.30 + 0.52 * face + 0.14 * ripple + 0.20 * lip, 0.0, 1.0);

  if (p_pass < 0.5) {
    vec3 body = mix(c1, c0, clamp(0.02 + 0.56 * val, 0.0, 1.0));
    body *= 0.34 + 0.62 * val;
    float shine = clamp(p_gloss * (0.62 * crest + 0.42 * sheen + 0.32 * lip), 0.0, 0.86);
    body = mix(body, c2, shine);
    return vec4(inked(body, d), fillw(d, 0.28));
  }

  float flickGain = p_flicker * (0.35 + 0.65 * m);
  vec2 q = vec2(sx * 2.1, h * 2.9);
  vec2 wob = vec2(0.28 * s1 + 0.12 * s2, 0.24 * s1 - 0.10 * s3) * flickGain * 0.55;
  float swell = 0.46 * vnoise(q + vec2(3.1, 1.7) * ph + wob)
    + 0.30 * vnoise(q * 2.15 + vec2(7.0, 2.0) + 0.7 * wob)
    + 0.24 * vnoise(q * 0.61 + vec2(1.3, 5.4) - 0.5 * wob);
  float flick = 0.10 * flickGain * (s1 + 0.6 * s2 + 0.35 * s3);
  float incident = swell + flick + 0.10 * (face - 0.5) * (0.45 + 0.55 * p_gloss) + 0.08 * lip - 0.06 * abs(sx) - 0.03 * h;
  float edge = 0.92 - 0.46 * p_coverage;
  float inside = incident - edge;
  float glowD = -inside * 0.24;
  float maskD = max(glowD, d + 0.02);

  if (p_pass < 1.5) {
    vec3 warm = mix(c0, c1, smoothstep(0.0, 0.50, inside));
    warm *= 0.62 + 0.30 * face + 0.18 * lip;
    if (EDGE > 0.2) {
      float a = smoothstep(-0.05, 0.04, -glowD) * (1.0 - smoothstep(-0.035, 0.005, d));
      return vec4(warm, clamp(a, 0.0, 1.0) * 0.64);
    }
    return vec4(warm, fillw(maskD, 0.1));
  }

  float glint = incident + 0.30 * crest + 0.14 * lip - edge - 0.26;
  float gD = -glint * 0.13;
  float gm = max(gD, d + 0.03);
  vec3 spark = mix(c0, c1, smoothstep(0.05, 0.30, glint));
  if (EDGE > 0.2) {
    float a = smoothstep(-0.04, 0.03, -gD) * (1.0 - smoothstep(-0.03, 0.0, d));
    return vec4(spark, clamp(a, 0.0, 1.0) * 0.86);
  }
  return vec4(spark, fillw(gm, 0.07));
}`,
});
