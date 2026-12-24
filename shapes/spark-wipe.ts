// Shapes for transition.diagonal-spark-wipe: a diagonal screen cover with a ragged cut and a bright plasma edge that
// rides it. Both work in effect units around the effect anchor, so the edge stays locked to the cover and to the
// sparks the effect simulates along the same cut.
import { defineShape } from '../core/define.ts';

/**
 * Signed distance from the straight cut into the uncovered side, in effect units: negative inside the cover, positive
 * ahead of it. `prog` 0..1 sweeps the cover across the screen, 1 is full cover, 1..2 carries the same cut on in the
 * same direction to reveal the scene. `jag` offsets the cut along its normal by smooth noise sampled across the line.
 */
const SPARK_CUT = `
float sparkCut(float prog, float edgeSpan, float jagAmp, vec2 p, vec2 dir, float phase) {
  float c = clamp(prog <= 1.0 ? prog : prog - 1.0, 0.0, 1.0);
  float s = dot(p, dir);
  vec2 perp = vec2(-dir.y, dir.x);
  float across = dot(p, perp);
  float n1 = vnoise(vec2(across * 2.3 + phase * 9.0, 1.7));
  float n2 = vnoise(vec2(across * 6.1 - phase * 4.0, 4.3));
  float rag = ((n1 - 0.5) * 1.3 + (n2 - 0.5) * 0.55) * jagAmp;
  float cut = mix(-edgeSpan, edgeSpan, c) + rag;
  return prog <= 1.0 ? s - cut : cut - s;
}
`;

export const sparkCover = defineShape({
  name: 'spark-cover',
  about:
    'Diagonal sweeping screen cover for transition.diagonal-spark-wipe: c0 (primary) near the cut grading into c1 ' +
    '(secondary) deep behind it, with a c2 (accent) hot trailing band. Opaque and hard-edged in flat themes; calm mode ' +
    'draws the full-frame diagonal gradient for a smooth fade.',
  params: {
    prog: 0,
    angle: 0.66,
    soft: 0.5,
    band: 0.62,
    margin: 0.9,
    phase: 0,
    jag: 0.12,
    flat: 0,
    px: 0,
    calm: 0,
    recol: 0,
  },
  glsl: `${SPARK_CUT}
vec4 shape(vec2 uv) {
  float unit = max(UNIT, 0.0001);
  vec2 p = ((uv - ANCHOR) * vec2(ASPECT, 1.0)) / unit;
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 halfP = vec2(ASPECT * (1.0 + abs(ANCHOR.x)), 1.0 + abs(ANCHOR.y)) / unit;
  float span = max(abs(dir.x) * halfP.x + abs(dir.y) * halfP.y, 0.01);
  float across = dot(p, perp);
  float along = clamp(dot(p, dir) / span * 0.5 + 0.5, 0.0, 1.0);
  if (p_calm > 0.5) {
    float sheen = 0.5 + 0.5 * sin(across * 0.42 + along * 2.4 + p_phase * 6.2831853);
    vec3 calmCol = p_recol > 0.5
      ? mix(c1, c2, smoothstep(0.0, 1.0, along))
      : mix(c0, c2, 0.22 + 0.1 * sheen);
    return vec4(calmCol, 1.0);
  }
  if (p_prog <= 0.0005 || p_prog >= 1.9995) return vec4(c0, 0.0);
  float edgeSpan = span + p_margin;
  float d = sparkCut(p_prog, edgeSpan, p_jag, p, dir, p_phase);
  float behind = -d;
  float aa = max(fwidth(d), 0.0015);
  float hard = step(0.5, p_px);
  float isFlat = max(step(0.5, p_flat), hard);
  float deep = clamp(behind / max(span * 1.35, 0.05), 0.0, 1.0);
  float sheen = 0.5 + 0.5 * sin((across * 0.75 - along * 1.6) * 3.3 + p_phase * 6.2831853);
  float t1 = smoothstep(0.0, 0.26, deep);
  float t2 = smoothstep(0.26, 0.54, deep);
  vec3 body = mix(mix(c0, c2, t1), c1, t2);
  body *= mix(0.52 + 0.2 * sheen, 0.9 + 0.16 * sheen, isFlat);
  float bw = max(p_band, 0.001);
  float softBand = (1.0 - smoothstep(bw * 0.4, bw, behind)) * smoothstep(-aa * 2.0, aa * 2.0, behind);
  float flatBand = step(0.0, behind) * step(behind, bw * 0.72);
  float bandMix = mix(softBand, flatBand, isFlat);
  vec3 col = mix(body, c2, bandMix * 0.86);
  float rimW = max(p_soft * 0.16, 0.045) + aa * 2.0;
  float rim = (1.0 - smoothstep(0.0, rimW, behind)) * smoothstep(-aa, aa * 2.0, behind);
  col = mix(col, c2, rim * 0.7);
  float feather = max(p_soft * 0.5, aa);
  float softCov = 1.0 - smoothstep(-feather, feather, d);
  float toonCov = 1.0 - smoothstep(-aa, aa, d);
  float flatCov = mix(toonCov, step(d, 0.0), hard);
  float cov = mix(softCov, flatCov, isFlat);
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

export const sparkEdge = defineShape({
  name: 'spark-edge',
  about:
    'Bright diagonal leading edge riding the cut of transition.diagonal-spark-wipe: c0 (primary) beam with c1 (core) ' +
    'hot centre and c2 (accent) halo in soft themes; solid accent bar with a primary body and core line in flat themes.',
  params: {
    prog: 0,
    angle: 0.66,
    edge: 0.07,
    margin: 0.9,
    phase: 0,
    jag: 0.12,
    flat: 0,
    px: 0,
  },
  glsl: `${SPARK_CUT}
vec4 shape(vec2 uv) {
  if (p_prog <= 0.0005 || p_prog >= 1.9995) return vec4(c0, 0.0);
  float unit = max(UNIT, 0.0001);
  vec2 p = ((uv - ANCHOR) * vec2(ASPECT, 1.0)) / unit;
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 halfP = vec2(ASPECT * (1.0 + abs(ANCHOR.x)), 1.0 + abs(ANCHOR.y)) / unit;
  float span = max(abs(dir.x) * halfP.x + abs(dir.y) * halfP.y, 0.01);
  float across = dot(p, perp);
  float edgeSpan = span + p_margin;
  float d = sparkCut(p_prog, edgeSpan, p_jag, p, dir, p_phase);
  float ad = abs(d);
  float w = max(p_edge, 0.0006);
  float aa = max(fwidth(d), 0.0012);
  float hard = step(0.5, p_px);
  float isFlat = max(step(0.5, p_flat), hard);
  float flick = 0.7 + 0.3 * vnoise(vec2(across * 3.3 + p_phase * 8.0, p_prog * 3.0));
  float beam = 1.0 - smoothstep(w * 0.55, w + aa, ad);
  float core = 1.0 - smoothstep(w * 0.1, w * 0.5 + aa, ad);
  float haloA = EDGE * (0.58 + 0.24 * flick) * halo(max(ad - w * 0.5, 0.0), w * 4.2 + 0.07);
  float softA = clamp(max(beam, haloA), 0.0, 1.0);
  vec3 softCol = mix(c2, c0, clamp(beam * 1.2, 0.0, 1.0));
  softCol = mix(softCol, c1, clamp(core * (0.78 + 0.22 * flick), 0.0, 1.0));
  float wf = max(w, mix(aa * 1.5, PIXEL * 0.9, hard));
  float outer = mix(1.0 - smoothstep(wf * 1.7 - aa, wf * 1.7 + aa, ad), step(ad, wf * 1.7), hard);
  float inner = mix(1.0 - smoothstep(wf - aa, wf + aa, ad), step(ad, wf), hard);
  float lineCore = mix(1.0 - smoothstep(wf * 0.32 - aa, wf * 0.32 + aa, ad), step(ad, wf * 0.34), hard);
  vec3 flatCol = mix(c2, c0, inner);
  flatCol = mix(flatCol, c1, lineCore);
  float flatA = outer;
  return vec4(mix(softCol, flatCol, isFlat), clamp(mix(softA, flatA, isFlat), 0.0, 1.0));
}`,
});
