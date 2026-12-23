// Shapes for ambient.ski-rope-tow-line: a braided catenary tow rope with uphill tension sheen and spinning alpine anchor sheaves.
import { defineShape } from '../core/define.ts';

/**
 * A multi-strand braided ski tow rope stretching diagonally from bottom-left anchor to upper-right drive sheave.
 * Sags in a shallow catenary curve that straightens taut under load while helical strands twist uphill
 * and a crisp thin tension sheen travels along each strand toward the top.
 * Colours: c0 = main braided rope strands (primary), c1 = alternating deeper weave strands (secondary), c2 = traveling tension sheen (core).
 */
export const towRope = defineShape({
  name: 'tow-rope',
  about:
    'A braided multi-strand catenary rope running uphill between anchor posts, straightening under load with a traveling uphill tension sheen.',
  params: {
    /** Vertical rise between endpoints as a fraction of quad half-height, 0.15..0.65. */
    slope: 0.36,
    /** Peak catenary sag depth in uv units, 0.05..0.45. */
    sag: 0.22,
    /** Half-thickness of the braided rope in uv units. */
    width: 0.062,
    /** Number of twisted fibre strands visible across the braid, 2..6. */
    strands: 4,
    /** Brightness of the traveling uphill tension sheen, 0.2..1.8. */
    sheen: 1,
    /** Integer haul cycles per loop period for seamless looping. */
    cycles: 2,
    /** Intro draw-in progress 0..1 from lower anchor to upper drive sheave. */
    open: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = EDGE < 0.2 ? max(0.024, 0.95 * px) : max(0.008, 0.5 * px);
  if (openS < (EDGE < 0.2 ? 0.18 : 0.03) || p_width < minW) return vec4(0.0);

  float cycles = max(1.0, floor(p_cycles + 0.5));
  float ph = 6.2831853 * cycles * U;
  // Load builds smoothly and pulls the catenary sag straighter, then relaxes cleanly back to rest.
  float load = 0.5 - 0.5 * cos(ph);
  float activeSag = p_sag * (1.0 - 0.68 * load);

  // Endpoints stay anchored dead-on the lower and upper pulley centers; openS draws the rope uphill during intro.
  float x0 = -0.82;
  float x1 = 0.82;
  float y0 = -p_slope;
  float y1 = p_slope;
  float spanX = x1 - x0;

  float tRaw = (uv.x - x0) / spanX;
  float t = clamp(tRaw, 0.0, 1.0);
  // Catenary-like parabolic sag curve + subtle taut vibration when peak load hits.
  float sagY = -4.0 * activeSag * t * (1.0 - t);
  float vib = 0.007 * load * sin(t * 18.849556 - ph * 2.0) * sin(t * 3.1415926);
  float ropeY = mix(y0, y1, t) + sagY + vib;
  float slopeDeriv = ((y1 - y0) - 4.0 * activeSag * (1.0 - 2.0 * t)) / spanX;
  float invCos = sqrt(1.0 + slopeDeriv * slopeDeriv);

  // Perpendicular distance to the curved rope centerline; strands tighten slightly under load.
  float strands = clamp(floor(p_strands + 0.5), 2.0, 6.0);
  float wBase = p_width * (1.04 - 0.12 * load) * (0.45 + 0.55 * openS);
  float w = max(wBase, PIXEL * 0.85);
  float dy = uv.y - ropeY;
  float signedAcross = (dy / invCos) / max(w, 1e-4);

  // Helical braided silhouette ripple along the rope edge so the twist reads even at a glance.
  float scroll = U * cycles * 3.0;
  float braidPhase = t * strands * 6.2831853 - scroll * 6.2831853;
  float edgeRipple = 0.08 * w * sin(braidPhase * 2.0);
  float dPerp = abs(dy) / invCos - (w + edgeRipple);
  float xMax = mix(x0 + 0.06, x1, openS);
  float dCap = max(x0 - uv.x, uv.x - xMax);
  float d = max(dPerp, dCap);

  // Distinct braided strands twisting uphill across the rope width (clearly responsive to strandCount 2..6).
  float acrossClamped = clamp(signedAcross, -1.0, 1.0);
  float strandPhase = acrossClamped * (strands * 1.45) + braidPhase;
  float strandRidge = 0.5 + 0.5 * cos(strandPhase);
  float altStrand = 0.5 + 0.5 * sin(strandPhase * 0.5);
  float groove = smoothstep(0.08, 0.36, strandRidge);

  // Alternating two-tone fibre strands (c0 primary, c1 secondary) with underside depth.
  float shade = (1.0 - smoothstep(-0.78, 0.42, acrossClamped)) * 0.42;
  float secMix = clamp(max((1.0 - groove) * 0.78 + altStrand * 0.62, shade), 0.0, 1.0);
  float secBand = mix(smoothstep(0.42, 0.62, secMix), secMix, EDGE);
  vec3 col = mix(c0, c1, secBand);

  // Thin tension sheen traveling uphill along each raised strand crest toward the top drive sheave.
  float sheenPos = fract(U * cycles - 0.08);
  float sheenDist = abs(fract(t - sheenPos + 0.5) - 0.5);
  float sheenPulse = exp(-pow(sheenDist / 0.14, 2.0)) * (0.48 + 0.52 * load);
  float crestMask = smoothstep(0.32, 0.88, strandRidge);
  float upperGlint = exp(-pow(abs((acrossClamped - 0.34) / 0.38), 2.0));
  float sheenRaw = (sheenPulse * (0.55 + 0.65 * crestMask) + upperGlint * crestMask * 0.46 * load) * clamp(p_sheen, 0.2, 1.8);
  float sheenAmt = clamp(sheenRaw, 0.0, 1.0);
  float sheenBand = mix(smoothstep(0.40, 0.64, sheenAmt), sheenAmt, EDGE);
  col = mix(col, c2, sheenBand * 0.94);

  float inkScale = max(1.0, 0.095 / max(w, 1e-4));
  float aFill = fillw(d, w * 1.45);
  float edgeMask = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * (0.28 + 0.44 * sheenAmt) * halo(max(d, 0.0), w * 1.5 + 0.05) * edgeMask;
  float cover = clamp(max(aFill, bloom), 0.0, 1.0);

  vec3 fillCol = inked(col, d * inkScale);
  vec3 finalRgb = mix(mix(c0, c2, 0.38 * sheenAmt), fillCol, clamp(aFill / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * An alpine ski-tow steel anchor post topped with a spinning spoked pulley sheave and snow-anchor collar.
 * Colours: c0 = steel stanchion post & snow-anchor foot (secondary), c1 = spinning spoked pulley wheel (accent), c2 = rim glint & axle hub (core).
 */
export const towPost = defineShape({
  name: 'tow-post',
  about:
    'An upright alpine rope-tow anchor post with a spinning spoked pulley wheel and snow-collar base.',
  params: {
    /** Radius of the spinning pulley sheave in uv units, 0.22..0.48. */
    wheelR: 0.34,
    /** Integer rotations per loop period for seamless looping. */
    turns: 2,
    /** Glowing lamp/rim intensity on the pulley wheel, 0.2..1.6. */
    glint: 0.8,
    /** Overall reveal scale 0..1. */
    open: 1,
  },
  thin: 'wheelR',
  glsl: `vec4 postOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minR = EDGE < 0.2 ? max(0.11, 2.2 * px) : max(0.03, 0.8 * px);
  if (openS < (EDGE < 0.2 ? 0.28 : 0.04) || p_wheelR * openS < minR) return vec4(0.0);

  float R = clamp(p_wheelR, 0.20, 0.48) * openS;
  float postW = max(0.088 * openS, PIXEL * 0.85);
  float postTop = 0.24;
  float postBot = mix(0.24, -0.75, openS);
  float postMid = 0.5 * (postTop + postBot);
  float postH = max(0.05, 0.5 * (postTop - postBot));

  // Upright steel stanchion + angled snow-anchor flange collar at base.
  float dPost = sdBox(vec2(uv.x, uv.y - postMid), vec2(postW, postH)) - 0.02 * openS;
  float dCollar = sdBox(vec2(uv.x, uv.y - (postBot + 0.09 * openS)), vec2(postW * 1.65, 0.055 * openS)) - 0.018 * openS;
  float dBase = sdBox(vec2(uv.x, uv.y - postBot), vec2(postW * 2.75, 0.072 * openS)) - 0.024 * openS;
  float dFrame = min(dPost, min(dCollar, dBase));

  // Spinning spoked pulley sheave centered dead-on (0, 0.24) so the rope meets its center from frame 1.
  vec2 wp = uv - vec2(0.0, postTop);
  float wr = length(wp);
  float rimW = max(R * 0.26, PIXEL * 0.85);
  float dRim = abs(wr - (R - rimW * 0.5)) - rimW * 0.5;
  float turns = max(1.0, floor(p_turns + 0.5));
  float ang = atan(wp.y, wp.x) + 6.2831853 * turns * U;
  float spokeW = max(R * 0.16, PIXEL * 0.75);
  float dSpoke = max(abs(sin(2.0 * ang)) * wr - spokeW * 0.5, wr - (R - rimW * 0.4));
  float dHub = wr - R * 0.28;
  float dWheel = min(dRim, min(dSpoke, dHub));

  float inkPost = max(1.0, 0.095 / max(postW, 1e-4));
  float inkWheel = max(1.0, 0.095 / max(rimW, 1e-4));
  float edgeMask = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  float bloom = EDGE * (0.28 + 0.36 * clamp(p_glint, 0.0, 1.6)) * halo(max(dWheel, 0.0), 0.12) * edgeMask;
  vec4 outCol = vec4(mix(c1, c2, 0.4), bloom);

  // 1. Steel stanchion post & snow-anchor foot (c0: secondary with metallic side highlight).
  float aFrame = fillw(dFrame, postW * 1.5);
  float postSpec = exp(-pow(abs((uv.x + postW * 0.32) / max(postW * 0.55, 0.01)), 2.0));
  vec3 colFrame = inked(mix(c0, c2, 0.34 * postSpec), dFrame * inkPost);
  outCol = postOver(vec4(colFrame, aFrame), outCol);

  // 2. Spinning spoked pulley wheel (c1: accent body with c2 core rim glint & hub).
  float aWheel = fillw(dWheel, rimW * 1.45);
  float hubMask = 1.0 - smoothstep(R * 0.16, R * 0.28, wr);
  float rimGlint = smoothstep(R * 0.55, R, wr) * smoothstep(-0.1, 0.85, wp.y / max(R, 0.05));
  vec3 colWheel = mix(c1, c2, clamp(hubMask * 0.82 + rimGlint * 0.55 * clamp(p_glint, 0.2, 1.6), 0.0, 1.0));
  colWheel = inked(colWheel, dWheel * inkWheel);
  outCol = postOver(vec4(colWheel, aWheel), outCol);

  return outCol;
}`,
});
