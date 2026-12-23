// Shapes for weather.whistle-spiral-gust: a carved whistle reed with sliding gloss and a curved whittling blade.
import { defineShape } from '../core/define.ts';

/**
 * A carved whistle reed with finger-hole rings, a notched mouthpiece, a progressive beveled shave cut,
 * and a sliding lamplight gloss highlight along the freshly planed upper edge.
 * Colours: c0 = main reed body (primary), c1 = carved tone-holes, node bands & bevel shadow (secondary), c2 = sliding lamplight reed gloss (core).
 */
export const reedPipe = defineShape({
  name: 'reed-pipe',
  about:
    'A tapered whistle reed with tone-hole rings, a progressive shave cut and a sliding lamplight gloss sheen.',
  params: {
    /** Progress 0..1 of the blade shave moving from left to right along the reed. */
    cut: 0.5,
    /** Brightness of the sliding lamplight gloss highlight along the freshly shaved top, 0.2..1.8. */
    gloss: 1,
    /** Half-thickness of the reed tube in uv units. */
    thick: 0.14,
    /** Overall scale/reveal 0..1 so flat/pixel themes grow in and shrink shut cleanly. */
    open: 1,
  },
  thin: 'thick',
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minT = EDGE < 0.2 ? max(0.036, 1.15 * px) : max(0.012, 0.55 * px);
  if (openS < (EDGE < 0.2 ? 0.30 : 0.04) || p_thick * openS < minT) return vec4(0.0);

  // Reed runs diagonally from lower-left (-0.76, -0.20) to upper-right (+0.76, +0.20).
  vec2 a = vec2(-0.76, -0.20) * openS;
  vec2 b = vec2(0.76, 0.20) * openS;
  vec2 dir = normalize(b - a);
  vec2 nrm = vec2(-dir.y, dir.x);
  float halfLen = length(b - a) * 0.5;
  vec2 rel = uv - 0.5 * (a + b);
  float along = dot(rel, dir);
  float across = dot(rel, nrm);
  float t = clamp((along + halfLen) / max(2.0 * halfLen, 1e-4), 0.0, 1.0);

  // Slight natural flute taper toward the mouthpiece tip + progressive shaved bevel on the upper rim.
  float cutP = clamp(p_cut, 0.0, 1.0);
  float shaved = 1.0 - smoothstep(cutP - 0.05, cutP + 0.03, t);
  float rTube = p_thick * openS * (1.06 - 0.18 * t) * (1.0 - 0.16 * shaved * smoothstep(0.0, 0.7, across / max(p_thick * openS, 1e-4)));
  float dBody = sdSeg(uv, a, b) - rTube;

  // Crisp notched mouthpiece bevel near the upper-right tip (t ~ 0.86).
  vec2 notchP = mix(a, b, 0.86) + nrm * (rTube * 0.72);
  float dNotch = length(uv - notchP) - rTube * 0.52;
  float dReed = max(dBody, -dNotch);

  float normAcross = clamp(across / max(rTube, 1e-4), -1.0, 1.0);
  // Three carved finger holes + two bamboo-like reed node rings (c1 secondary).
  float h1 = length(vec2((t - 0.28) * 5.2, normAcross * 0.95));
  float h2 = length(vec2((t - 0.48) * 5.2, normAcross * 0.95));
  float h3 = length(vec2((t - 0.68) * 5.2, normAcross * 0.95));
  float holes = 1.0 - smoothstep(0.16, 0.28, min(h1, min(h2, h3)));
  float nodeBand = exp(-pow(abs((t - 0.14) / 0.025), 2.0)) + exp(-pow(abs((t - 0.80) / 0.025), 2.0));
  float underShade = (1.0 - smoothstep(-0.82, 0.28, normAcross)) * 0.62;
  float secRaw = clamp(max(max(holes * 0.95, nodeBand * 0.75), underShade), 0.0, 1.0);
  float secAmt = mix(smoothstep(0.36, 0.58, secRaw), secRaw, EDGE);
  vec3 col = mix(c0, c1, secAmt);

  // Freshly shaved glossy wood bevel + sliding lamplight gloss highlight (c2 core).
  float glossBand = exp(-pow(abs((normAcross - 0.42) / 0.30), 2.0)) * (0.28 + 0.72 * shaved);
  float glossSweep = exp(-pow(abs((t - clamp(cutP - 0.06, 0.0, 1.0)) / 0.18), 2.0));
  float rimFlash = exp(-pow(abs((t - cutP) / 0.06), 2.0)) * smoothstep(0.0, 0.8, normAcross) * (1.0 - smoothstep(0.92, 1.0, cutP));
  float glossRaw = (glossBand * (0.55 + 0.65 * glossSweep) + rimFlash * 0.9) * clamp(p_gloss, 0.2, 1.8);
  float glossAmt = clamp(glossRaw, 0.0, 1.0);
  float glossOut = mix(smoothstep(0.42, 0.66, glossAmt), glossAmt, EDGE);
  col = mix(col, c2, glossOut * 0.92);

  float inkScale = max(1.0, 0.095 / max(rTube, 1e-4));
  float aFill = fillw(dReed, rTube * 1.45);
  float edgeMask = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * (0.24 + 0.40 * glossAmt) * halo(max(dReed, 0.0), rTube * 1.35 + 0.05) * edgeMask;
  float cover = clamp(max(aFill, bloom), 0.0, 1.0);

  vec3 fillCol = inked(col, dReed * inkScale);
  vec3 finalRgb = mix(mix(c0, c2, 0.42 * glossAmt), fillCol, clamp(aFill / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A craftsman's curved whittling blade with a wooden tang handle and bright honed crescent edge.
 * Colours: c0 = curved steel blade (accent), c1 = bolster & handle grip (secondary), c2 = honed edge highlight (core).
 */
export const carveBlade = defineShape({
  name: 'carve-blade',
  about: 'A curved whittling blade with a wooden handle and gleaming crescent edge for shaving reeds.',
  params: {
    /** Blade tilt angle in radians. */
    tilt: -0.35,
    /** Specular gleam along the curved steel edge, 0.2..1.8. */
    gloss: 1,
    /** Overall scale/reveal 0..1. */
    open: 1,
  },
  glsl: `vec4 bladeOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  if (openS < (EDGE < 0.2 ? 0.30 : 0.04)) return vec4(0.0);

  float ca = cos(p_tilt), sa = sin(p_tilt);
  vec2 p = vec2(ca * uv.x - sa * uv.y, sa * uv.x + ca * uv.y) / max(openS, 0.05);

  // Curved crescent blade: intersection of outer steel arc and inner spine cutout, tip reaching down toward (0.05, -0.34).
  float rOuter = length(p - vec2(0.06, 0.14)) - 0.50;
  float rInner = -(length(p - vec2(0.22, 0.24)) - 0.40);
  float cutTop = p.y - 0.18;
  float cutLeft = -p.x - 0.42;
  float dBlade = max(max(rOuter, rInner), max(cutTop, cutLeft));

  // Wooden handle & brass bolster extending up-left from the blade heel.
  float dHandle = sdCapsule(p, vec2(-0.18, 0.10), vec2(-0.52, 0.42), 0.095);
  float dCollar = sdCapsule(p, vec2(-0.14, 0.06), vec2(-0.24, 0.16), 0.115);
  float dGrip = min(dHandle, dCollar);

  float edgeMask = 1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * (0.28 + 0.36 * clamp(p_gloss, 0.2, 1.8)) * halo(max(dBlade, 0.0), 0.11) * edgeMask;
  vec4 outCol = vec4(mix(c0, c2, 0.48), bloom);

  // 1. Turned wooden grip & collar (c1 secondary with soft highlight).
  float aGrip = fillw(dGrip, 0.14 * openS);
  float gripRim = exp(-pow(abs((p.x + p.y - 0.04) / 0.14), 2.0));
  vec3 colGrip = inked(mix(c1, c2, 0.28 * gripRim), dGrip * 1.15);
  outCol = bladeOver(vec4(colGrip, aGrip), outCol);

  // 2. Curved honed steel blade (c0 accent with razor-bright c2 core cutting edge).
  float aBlade = fillw(dBlade, 0.12 * openS);
  float edgeGlint = exp(-pow(abs(rOuter) / 0.08, 2.0)) * clamp(p_gloss, 0.2, 1.8);
  float bevelBand = mix(smoothstep(0.38, 0.62, edgeGlint), clamp(edgeGlint, 0.0, 1.0), EDGE);
  vec3 colBlade = inked(mix(c0, c2, bevelBand * 0.90), dBlade * 1.25);
  outCol = bladeOver(vec4(colBlade, aBlade), outCol);

  return outCol;
}`,
});
