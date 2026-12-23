import { defineShape } from '../core/define.ts';

/**
 * Hanging studio green-screen cyc cloth with top catenary sag, fan-driven edge ripples,
 * subtle fold shadows, and luminous rig-light sheen bands rolling smoothly down its length.
 * c0: main cyc cloth colour, c1: fold trough shadow, c2: rig-light sheen & spill rim.
 */
export const cycCloth = defineShape({
  name: 'cyc-cloth',
  about: 'A hanging studio cyc cloth with catenary sag, travelling fan ripples and rolling rig-light sheen bands.',
  thin: '',
  params: {
    sag: 0.34,
    ripple: 0.58,
    sheen: 0.44,
    cycles: 2,
    phase: 0,
    unroll: 1,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Horizontal half-width and vertical bounds kept comfortably inside [-0.78, 0.78] so halo/ink never clip the quad.
  float topY = 0.68;
  float botY = mix(topY - 0.14, -0.68, clamp(p_unroll, 0.0, 1.0));
  float heightSpan = max(topY - botY, 0.1);
  // Normalised drop distance from top batten (0 at top, 1 at floor hem).
  float v = clamp((topY - uv.y) / heightSpan, 0.0, 1.0);

  // Scalloped catenary sag between 3 steel batten clamps across the top edge.
  float clampSag = abs(sin(uv.x * 4.7123889)) * p_sag * 0.16;
  float effTop = topY - clampSag;

  // Travelling fan ripple wave running down the cloth; phase completes whole cycles per loop for zero seam.
  float wavePhase = p_phase + U * 6.2831853 * p_cycles;
  float billow = sin(v * 7.5 - wavePhase) * p_ripple * 0.095 * smoothstep(0.0, 0.45, v);
  float hemFlare = 0.06 * v * v;
  float halfW = 0.66 + hemFlare + billow * (0.45 + 0.55 * sin(uv.y * 5.0 - wavePhase * 0.5));
  float centerShift = sin(v * 5.2 - wavePhase) * p_ripple * 0.055 * v;

  // Subtle soft curve along the bottom cyclorama floor hem.
  float hemWave = sin(uv.x * 4.5 + wavePhase) * p_ripple * 0.04 * clamp(p_unroll, 0.0, 1.0);
  float effBot = botY + hemWave + 0.03 * uv.x * uv.x;

  // Smooth rounded-rectangle drape SDF.
  float dx = abs(uv.x - centerShift) - halfW;
  float dy = max(uv.y - effTop, effBot - uv.y);
  float d = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0) - 0.03;

  float cov = fillw(d, 0.42);
  float glowA = EDGE * 0.36 * p_bloom * halo(max(d, 0.0), 0.12);
  float a = max(cov, glowA);

  // Cloth fold depth: keep c0 (studio chroma green) rich and dominant while shading fold troughs with c1.
  float fold = sin(v * 9.5 - wavePhase + sin(uv.x * 3.8) * 0.55);
  float vertRib = sin(uv.x * 7.2 + sin(v * 4.0 - wavePhase) * 0.6);
  float shadowFalloff = (1.0 - smoothstep(0.14, 1.06, v));
  float foldShade = 0.80 + 0.16 * fold + 0.08 * vertRib - 0.14 * v;
  float trough = clamp(0.08 + 0.24 * (0.5 - 0.5 * fold) + 0.12 * (0.5 - 0.5 * vertRib) + 0.16 * v, 0.0, 0.48);

  // Rolling rig-light sheen bands catching raised fold crests; fade cleanly into shadow near the bottom hem.
  float bandRaw = 0.5 + 0.5 * sin(v * 8.2 - wavePhase + uv.x * 1.15);
  float bandW = clamp(p_sheen * 0.85, 0.1, 0.72);
  float bandSoft = smoothstep(1.0 - bandW, 1.0 - bandW * 0.16, bandRaw) * shadowFalloff;
  float bandFlat = step(1.0 - bandW * 0.62, bandRaw) * step(v, 0.82);
  float sheenBand = mix(bandFlat, bandSoft, smoothstep(0.12, 0.32, EDGE));

  // Luminous chroma spill rim catching the billowing vertical edges.
  float edgeRim = smoothstep(-0.12, -0.015, d) * (0.42 + 0.58 * shadowFalloff);

  vec3 body = mix(c0 * clamp(foldShade, 0.65, 1.12), c1, trough);
  body = mix(body, c2, clamp(sheenBand * 0.52 + edgeRim * 0.44, 0.0, 0.74));
  vec3 haloCol = mix(c0, c2, 0.4);

  return vec4(mix(haloCol, inked(body, d), cov), a);
}`,
});

/**
 * Overhead steel studio lighting batten with C-clamps and three Fresnel rig lamp heads.
 * c0: steel batten bar, c1: clamp brackets and housing, c2: glowing rig lamp lenses.
 */
export const cycBatten = defineShape({
  name: 'cyc-batten',
  about: 'An overhead steel studio rigging batten with clamps and three glowing rig lamps.',
  thin: '',
  params: {
    pulse: 0.5,
    bloom: 1,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}

vec4 shape(vec2 uv) {
  // Horizontal steel truss pipe spanning the top of the cyc cloth.
  float bar = sdSeg(uv, vec2(-0.76, 0.08), vec2(0.76, 0.08), 0.11, 0.11);
  // Three suspension clamp collars & downward-aimed studio rig lamp pods.
  float lampL = sdSeg(uv, vec2(-0.48, 0.14), vec2(-0.48, -0.24), 0.12, 0.15);
  float lampC = sdSeg(uv, vec2(0.0, 0.14), vec2(0.0, -0.26), 0.13, 0.16);
  float lampR = sdSeg(uv, vec2(0.48, 0.14), vec2(0.48, -0.24), 0.12, 0.15);
  float lamps = min(min(lampL, lampC), lampR);
  float d = min(bar, lamps);

  float cov = fillw(d, 0.46);
  float glowA = EDGE * 0.4 * p_bloom * halo(max(lamps, 0.0), 0.18);
  float a = max(cov, glowA);

  // Bright rig-light lens faces on the underside of each lamp pod.
  float lensL = (1.0 - smoothstep(0.04, 0.16, length(uv - vec2(-0.48, -0.24))));
  float lensC = (1.0 - smoothstep(0.04, 0.18, length(uv - vec2(0.0, -0.26))));
  float lensR = (1.0 - smoothstep(0.04, 0.16, length(uv - vec2(0.48, -0.24))));
  float lens = clamp(max(max(lensL, lensC), lensR) * (0.78 + 0.22 * p_pulse), 0.0, 1.0);

  float isLamp = step(lamps, bar + 0.01);
  vec3 metal = mix(c0, c1, isLamp * 0.65 + clamp(0.4 - uv.y * 1.4, 0.0, 0.5));
  vec3 col = mix(metal, c2, lens);
  vec3 haloCol = mix(c2, c0, 0.35);

  return vec4(mix(haloCol, inked(col, d), cov), a);
}`,
});

/**
 * Studio floor chroma spill light pool resting beneath the hanging cyc hem.
 * c0: chroma spill colour, c1: outer cool floor bounce, c2: bright inner spill reflection.
 */
export const cycSpill = defineShape({
  name: 'cyc-spill',
  about: 'A sleek elliptical studio floor chroma spill pool beneath the cyc hem.',
  thin: '',
  params: {
    radius: 0.74,
    pulse: 0.5,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = p_radius * (0.94 + 0.06 * p_pulse);
  float d = r - rad;
  // Flat themes draw a clean solid elliptical floor reflection pad (with inner highlight band), never a grey smudge.
  float covFlat = fillw(d, 0.45);
  float covSoft = smoothstep(rad, rad * 0.1, r) * (0.52 + 0.24 * p_pulse);
  float isSoft = smoothstep(0.12, 0.32, EDGE);
  float a = mix(covFlat, max(covSoft, EDGE * 0.34 * p_bloom * halo(max(d, 0.0), 0.14)), isSoft);

  float inner = smoothstep(rad * 0.86, 0.0, r);
  vec3 softCol = mix(c1, mix(c0, c2, inner * 0.45), clamp(inner * 1.25, 0.0, 1.0));
  vec3 flatBand = mix(c1, mix(c0, c2, step(r, rad * 0.48) * 0.45), step(r, rad * 0.8));
  vec3 flatCol = inked(flatBand, d);
  return vec4(mix(flatCol, softCol, isSoft), a);
}`,
});
