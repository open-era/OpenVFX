import { defineShape } from '../core/define.ts';

// Two ground shapes sharing one jagged fault line so the foam sits exactly over the crack it seals.
// `rockFissure` is the torn rock scar with a dark opening split; `foamSeal` is the lumpy foam ridge
// swelling along the crack and spilling in rounded lobes, packed with pressurised bubbles.

const FAULT = `
float foamTri(float v) {
  return abs(fract(v) * 2.0 - 1.0) * 2.0 - 1.0;
}
float foamSpine(float x, float jag) {
  return (0.088 * foamTri(x * 1.7 + 0.21) + 0.046 * foamTri(x * 3.9 - 0.44) + 0.020 * foamTri(x * 8.2 + 0.13)) * jag;
}
float foamSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

export const rockFissure = defineShape({
  name: 'rock-fissure',
  about: 'A jagged dark fissure torn through a raised rock scar, with chipped lit lips and short branch cracks.',
  params: { phase: 0, jag: 1, open: 1, width: 0.15 },
  glsl: `${FAULT}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float spine = foamSpine(x, p_jag);
  float yy = uv.y - spine;
  float ax = abs(x);
  float taper = sqrt(max(0.0, 1.0 - pow(min(ax / 0.94, 1.0), 4.0)));
  float rough = vnoise(uv * vec2(7.0, 13.0) + vec2(p_phase, 3.0)) - 0.5;
  float rough2 = vnoise(uv * vec2(21.0, 33.0) - vec2(2.0, p_phase)) - 0.5;
  // Raised rock scar along the fault, pointed at both tips and torn along its edges.
  float lipH = (0.30 * taper + 0.12 * taper * vnoise(vec2(x * 5.5 + p_phase, 2.0)) + 0.09) * (0.50 + 0.50 * taper);
  float scarD = max(abs(yy) - lipH, ax - 0.945);
  scarD += rough * 0.10 + rough2 * 0.035;
  // The open crack: gap widens with p_open, pinched at the tips, plus two short branch cracks.
  float bo = p_open * taper;
  float gap = p_width * bo * (0.72 + 0.34 * vnoise(vec2(x * 10.0, 5.0 + p_phase)) + 0.12 * sin(x * 24.0 + p_phase));
  float dMain = abs(yy) - gap;
  float br1 = foamSeg(uv, vec2(-0.48, foamSpine(-0.48, p_jag)), vec2(-0.22, foamSpine(-0.22, p_jag) + 0.25)) - 0.045 * bo;
  float br2 = foamSeg(uv, vec2(0.24, foamSpine(0.24, p_jag)), vec2(0.50, foamSpine(0.50, p_jag) - 0.24)) - 0.042 * bo;
  float crackD = min(dMain, min(br1, br2));
  // Rock face: lit lips on the upper side, shaded below, grain and strata.
  float grain = vnoise(uv * vec2(15.0, 27.0) + p_phase) - 0.5;
  float fine = vnoise(uv * vec2(42.0, 58.0) - p_phase) - 0.5;
  float strata = sin(yy * 38.0 + grain * 5.5 + p_phase + x * 3.0);
  float relief = clamp(0.40 + 0.42 * (yy / max(lipH, 0.05)) + 0.28 * grain + 0.16 * fine + 0.10 * strata, 0.0, 1.0);
  vec3 rock = mix(c1, c0, relief);
  // short hairline fractures and chipped plates across the scar
  float fx1 = foamSeg(uv, vec2(-0.62, foamSpine(-0.62, p_jag) - 0.20), vec2(-0.38, foamSpine(-0.38, p_jag) + 0.22));
  float fx2 = foamSeg(uv, vec2(0.42, foamSpine(0.42, p_jag) + 0.24), vec2(0.68, foamSpine(0.68, p_jag) - 0.16));
  float hair = (1.0 - smoothstep(0.0, 0.02, min(fx1, fx2)));
  rock = mix(rock, c1 * 0.32, 0.55 * hair * p_open);
  // Chipped rim just outside the crack catches light; shoulders darken toward the scar edge.
  float rim = (1.0 - smoothstep(0.0, 0.065, dMain)) * step(0.0, dMain);
  rock = mix(rock, c2, 0.52 * rim * (0.55 + 0.45 * p_open));
  float shoulder = smoothstep(-0.22, 0.0, scarD);
  rock = mix(rock, c1, 0.48 * shoulder);
  // The dark cavity of the open crack, deepest at its centre.
  float deep = clamp(-crackD / max(gap, 0.012), 0.0, 1.0);
  vec3 pit = mix(c1 * 0.34, c1 * 0.07, deep);
  float inCrack = fillw(crackD, 0.14);
  vec3 rgb = mix(rock, pit, inCrack);
  return vec4(inked(rgb, scarD * 2.1), fillw(scarD, 0.15));
}`,
});

export const foamSeal = defineShape({
  name: 'expanding-foam-seal',
  about: 'A lumpy pale foam ridge swelling along the crack and spilling in rounded lobes, packed with pressurised bubbles and bright fresh highlights.',
  params: { phase: 0, jag: 1, fill: 1, spill: 1, bubbles: 1, settle: 0 },
  glsl: `${FAULT}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float spine = foamSpine(x, p_jag);
  float yy = uv.y - spine;
  float ax = abs(x);
  float taper = sqrt(max(0.0, 1.0 - pow(min(ax / 0.95, 1.0), 6.0)));
  float lump = vnoise(uv * vec2(6.5, 11.0) + vec2(p_phase, 4.0)) - 0.5;
  float lump2 = vnoise(uv * vec2(17.0, 23.0) - vec2(p_phase, 1.0)) - 0.5;
  // Swollen ridge running the length of the crack.
  float ridgeW = p_fill * (0.26 + 0.11 * sin(x * 5.5 + p_phase * 2.0) + 0.055 * sin(x * 12.0 - p_phase * 3.0) + 0.14 * lump + 0.05 * lump2) * taper;
  float dRidge = abs(yy) - max(ridgeW, 0.0);
  // Rounded lobes where the foam has spilled out onto the rock (world-round).
  float sp = p_spill * p_fill;
  float c1y = foamSpine(-0.50, p_jag) + 0.28;
  float c2y = foamSpine(0.08, p_jag) - 0.30;
  float c3y = foamSpine(0.56, p_jag) + 0.25;
  float l1 = length(vec2((uv.x + 0.50) * 2.0, uv.y - c1y)) - 0.30 * sp;
  float l2 = length(vec2((uv.x - 0.08) * 2.0, uv.y - c2y)) - 0.33 * sp;
  float l3 = length(vec2((uv.x - 0.56) * 2.0, uv.y - c3y)) - 0.27 * sp;
  float d = min(dRidge, min(l1, min(l2, l3)));
  d += lump * 0.035 + lump2 * 0.018;
  // Height across the ridge: crest along the fault, domed over the spill lobes.
  float crest = exp(-pow(abs(yy) / max(ridgeW, 0.05), 2.0) * 1.6);
  float dome = clamp(-d / 0.22, 0.0, 1.0);
  float surf = clamp(0.20 + 0.55 * crest + 0.40 * dome, 0.0, 1.0);
  // Multi-scale bubbles packed across the foam.
  vec2 q = vec2(uv.x * 10.0, uv.y * 20.0) + vec2(p_phase * 3.0, 2.3);
  vec2 cell = floor(q);
  vec2 f = fract(q) - 0.5;
  vec2 jit = vec2(hash21(cell + 1.3), hash21(cell + 7.9)) - 0.5;
  vec2 o = f - jit * 0.26;
  float rad = 0.27 + 0.11 * hash21(cell + 3.7);
  float bubD = length(o) - rad;
  float bAmt = clamp(p_bubbles, 0.0, 1.6);
  float bIn = mix(0.5, (1.0 - smoothstep(-0.05, 0.02, bubD)), clamp(bAmt, 0.0, 1.0));
  float bEdge = (1.0 - smoothstep(0.0, 0.08, abs(bubD))) * bAmt;
  float glint = (1.0 - smoothstep(0.0, 0.10, length(o - vec2(-0.09, 0.09)))) * bAmt;
  float sheen = 1.0 - 0.6 * clamp(p_settle, 0.0, 1.0);
  float tone = clamp(0.30 + 0.60 * surf + 0.26 * lump + 0.14 * lump2, 0.0, 1.0);
  vec3 crevice = mix(c1, c0, 0.10 + 0.22 * tone);
  vec3 skin = mix(c0, c2, clamp(0.08 + 0.52 * surf, 0.0, 0.88) * sheen);
  vec3 rgb = mix(crevice, skin, bIn);
  rgb = mix(rgb, c2, 0.55 * bEdge * sheen * (0.4 + 0.6 * surf));
  rgb = mix(rgb, c2, 0.72 * glint * sheen);
  rgb = mix(rgb, c2, 0.30 * smoothstep(0.62, 1.0, surf) * sheen);
  // Beaten darker rim around the edge.
  float rim = smoothstep(-0.11, 0.0, d);
  rgb = mix(rgb, c1, 0.56 * rim);
  return vec4(inked(rgb, d * 2.2), fillw(d, 0.15));
}`,
});
