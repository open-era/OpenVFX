import { defineShape } from '../core/index.ts';

// The wet sand bank and the wash share one coordinate block so the terraces, the water front and the carving
// front register in every theme: a scalloped contour `cc` running up the beach (higher is further up the
// sand) inside a soft organic rounded bank `edge` (negative inside).
const SHARED = `vec2 seed = vec2(PLAY * 11.0 + p_phase * 6.3, PLAY * 7.0 + p_phase * 4.1);
  vec2 qq = uv;
  float wide = vnoise(qq * 2.4 + seed);
  float fine = vnoise(qq * 9.0 + seed * 1.7);
  vec2 d2 = abs(qq) - vec2(0.63);
  float bank = length(max(d2, 0.0)) + min(max(d2.x, d2.y), 0.0) - 0.17;
  float edge = bank + (wide - 0.5) * 0.20 + (fine - 0.5) * 0.06;
  float wob = (wide - 0.5) * 0.13 + (fine - 0.5) * 0.04;
  float cc = qq.y - 0.21 * qq.x * qq.x + wob;`;

/** Wet sand sculpted into curved terrace steps, with a second pass of wet sheen on the drained treads. */
export const sandSteps = defineShape({
  name: 'sand-steps',
  about: 'A wet sand bank cut into curved terrace steps by a wash; pass 1 paints the wet sheen.',
  params: { pass: 0, cut: -1.6, front: -1.6, steps: 5, relief: 0.72, gloss: 1, grain: 42, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  ${SHARED}
  float ww = 1.75 / max(1.0, p_steps);
  float cShift = -0.92;
  float ph = (cc - cShift) / ww;
  float band = floor(ph);
  float tt = ph - band;
  float ttp = clamp(tt + (vnoise(vec2(qq.x * 13.0 + band * 3.1, band * 1.3 + p_phase * 7.0)) - 0.5) * 0.09, 0.0, 1.0);
  float rw = 0.24;
  vec2 gr = qq * p_grain;
  float grit = hash21(floor(gr) + seed);
  float speck = hash21(floor(gr * 0.43 + seed * 2.0));
  float cutLine = p_cut + (fine - 0.5) * 0.05;
  float carved = (1.0 - smoothstep(-0.03, 0.03, cc - cutLine));
  if (p_pass < 0.5) {
    float riser = 1.0 - smoothstep(rw * 0.72, rw, ttp);
    float lx = (ttp - rw) / 0.030;
    float lip = exp(-lx * lx);
    float foot = smoothstep(0.74, 1.0, ttp);
    float tone = hash21(vec2(band + 17.0, p_phase * 23.0));
    float rise = clamp((cc - cShift) / 1.75, 0.0, 1.0);
    // Damp bed sand: primary with secondary grains and accent specks.
    vec3 bed = mix(c0, c1, 0.10 + 0.24 * wide) * (0.90 + 0.14 * wide);
    bed = mix(bed, c2, 0.10 * step(0.82, speck));
    bed = mix(bed, c1, 0.26 * step(0.46, grit) * (0.4 + 0.6 * p_relief));
    // Cut treads: richer wet sand, one tone per step, lit from the top of the bank.
    vec3 tread = mix(c0, c1, 0.16 + 0.28 * tone);
    tread = mix(tread, c2, 0.10 * step(0.80, speck));
    tread = mix(tread, c1, 0.28 * step(0.44, grit));
    tread *= 0.80 + 0.28 * rise;
    tread = mix(tread, c1 * 0.66, 0.60 * foot * p_relief);
    // Riser face: a shaded drop, deepest at its foot, bright wet lip on its crest.
    float vgrad = clamp(ttp / rw, 0.0, 1.0);
    vec3 face = mix(c1, c0, 0.16 + 0.16 * wide) * (0.46 + 0.46 * vgrad);
    vec3 lipCol = mix(c0, c2, 0.55) * 1.08;
    vec3 col = mix(bed, tread, carved);
    col = mix(col, face, carved * riser * (0.25 + 0.75 * p_relief));
    col = mix(col, lipCol, carved * lip * (0.35 + 0.65 * p_relief));
    // Sand just above the draining edge is the darkest and wettest.
    float fresh = (1.0 - smoothstep(0.0, 0.26, cc - p_front));
    col = mix(col, c1 * 0.70, 0.32 * carved * fresh * p_relief);
    float d = edge;
    return vec4(inked(col, d), fillw(d, 0.12));
  }
  // Pass 1: wet sheen on the carved terraces (c0 accent, c1 core, c2 primary).
  float region = max(edge + 0.01, cc - (p_cut + 0.005));
  float n1 = vnoise(vec2(qq.x * 5.5 + p_phase * 9.0, band * 1.7 + T * 0.35));
  float n2 = vnoise(vec2(qq.x * 3.0 - T * 0.5, band * 2.3 + p_phase * 5.0));
  // A glint along the lip of each riser, broken into twinkling dashes.
  float dLip = abs(ttp - rw) * ww - (0.010 + 0.012 * p_gloss);
  dLip += (1.0 - smoothstep(0.30, 0.72, n1)) * 0.20;
  // A pooled specular streak wandering along each tread.
  float poolPos = rw + 0.30 + 0.10 * sin(qq.x * 4.5 + band * 2.1 + p_phase * 6.0 + T * 0.6);
  float dPool = abs(ttp - poolPos) * ww - (0.008 + 0.014 * p_gloss * (0.4 + 0.6 * n2));
  dPool += (1.0 - smoothstep(0.25, 0.70, n2)) * 0.16;
  // Rivulets sliding down the riser faces.
  float sx = fract(qq.x * 4.2 + hash21(vec2(band, p_phase * 31.0)) * 5.0 + 0.22 * sin(qq.y * 6.0 + T * 1.6));
  float grad = 1.0 - ttp / rw;
  float dRiv = abs(sx - 0.5) * (1.0 / 4.2) - (0.012 + 0.020 * p_gloss * grad);
  dRiv = max(dRiv, max(-ttp, ttp - rw * (0.55 + 0.45 * n2)));
  float dFeat = min(dLip, min(dPool, dRiv));
  float d = max(region, dFeat);
  vec3 col = mix(c0, c1, clamp(n1 * 1.2, 0.0, 1.0));
  col = mix(col, c1, (1.0 - smoothstep(-0.02, 0.0, dLip)));
  return vec4(col, fillw(d, 0.06) * (0.55 + 0.45 * clamp(p_gloss, 0.0, 1.0)));
}`,
});

/** The surge sheet: a foamy band washing up the sand with a ragged trailing edge and ripple arcs. */
export const waveWash = defineShape({
  name: 'wave-wash',
  about: 'A shallow swash sheet on wet sand with a lacy foam crest and travelling ripple arcs.',
  params: { front: -1.6, swell: 0.6, sheet: 0.55, foam: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  ${SHARED}
  float fwob = (vnoise(vec2(qq.x * 5.0 + p_phase * 7.0, T * 0.45 + seed.y)) - 0.5) * 0.11 * (0.4 + p_sheet);
  float fe = p_front + fwob;
  float behind = fe - cc;
  // Ragged back edge of the sheet: thin at the tail, no two places alike.
  float bw = p_swell * (0.55 + 0.75 * vnoise(vec2(qq.x * 2.4 + p_phase * 5.0, qq.y * 1.7 - T * 0.35)))
    * (0.72 + 0.45 * vnoise(vec2(qq.x * 6.5 - T * 0.5, seed.y)));
  float inside = max(edge, max(cc - fe, behind - bw));
  float inW = clamp(behind / max(bw, 0.001), 0.0, 1.0);
  float depth = smoothstep(0.0, 0.9, inW);
  vec3 sea = c0 * mix(1.06, 0.62, depth) * (0.88 + 0.24 * wide);
  // Ripple arcs rolling back behind the leading edge (c0 water shaded, c1 foam light).
  float ripT = behind * 6.2 + 0.4 * sin(qq.x * 4.8 + p_phase * 6.3) + T * 1.4;
  float rip = fract(ripT);
  float bandR = smoothstep(0.44, 0.5, rip) * (1.0 - smoothstep(0.6, 0.72, rip));
  bandR *= 0.35 + 0.65 * vnoise(vec2(qq.x * 4.2 + p_phase * 3.0, ripT * 0.4));
  sea = mix(sea, mix(c0, c1, 0.7), 0.55 * bandR);
  // Bright swash face just behind the crest.
  float rimX = behind / (0.09 + 0.28 * p_sheet);
  float rim = exp(-rimX * rimX);
  sea = mix(sea, mix(c0, c1, 0.45), 0.5 * rim);
  // Lacy foam crest riding the leading edge.
  float lace = vnoise(vec2(qq.x * 10.0 + T * 1.4 + p_phase * 5.0, qq.y * 6.5 + p_phase * 3.0));
  float fw = (0.035 + 0.14 * p_foam) * (0.6 + 0.8 * p_sheet) * (0.65 + 0.6 * vnoise(vec2(qq.x * 3.2 + p_phase * 4.0, T * 0.6)));
  float crest = smoothstep(fw, fw * 0.35, max(behind, 0.0)) * smoothstep(-0.025, 0.02, behind);
  crest *= 0.5 + 0.5 * smoothstep(0.30, 0.62, lace);
  vec3 col = mix(sea, c1, crest);
  // Trailing foam lace left on the back of the sheet.
  float trail = vnoise(vec2(qq.x * 6.0 - T * 0.7 + p_phase * 4.0, behind * 9.0 - T * 1.5));
  trail = smoothstep(0.68, 0.86, trail) * smoothstep(0.2, 0.5, inW) * (1.0 - smoothstep(0.72, 1.0, inW));
  col = mix(col, c1, 0.5 * trail * (0.4 + 0.6 * p_foam));
  float d = inside;
  return vec4(inked(col, d), fillw(d, 0.06));
}`,
});
