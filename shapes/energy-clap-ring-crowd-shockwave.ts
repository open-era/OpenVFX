// Shapes for energy.clap-ring-crowd-shockwave: a sharp palm-strike clap flash at the front of a stone amphitheatre,
// an expanding acoustic shockwave ring, and terraced curved stone bench tiers catching a warm afterimage.
import { defineShape } from '../core/define.ts';

const CLAP_BASE = `
const float TAU = 6.2831853;
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}`;

export const clapPalmFlash = defineShape({
  name: 'clap-palm-flash',
  about:
    'Twin opposing palm-strike shock arcs meeting at the centre in a blazing vertical white contact flash and starburst: ' +
    'c0 white-hot contact core, c1 warm bloom halo, c2 struck palm rim arcs.',
  params: {
    /** Quad half-size in world units. */
    hr: 2.75,
    /** Clap strike force multiplier (0.45..1.8). */
    force: 1.0,
    /** Glow warmth & brightness gain (0.35..1.8). */
    glow: 1.0,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft-light themes. */
    solid: 0,
    /** 1 in calm reduced-motion mode; 0 for full motion. */
    calm: 0,
    /** Thinning handle for flat themes. */
    width: 0.08,
  },
  thin: 'width',
  glsl: `${CLAP_BASE}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * p_hr;

  // Snappy palm-meet envelope: ignites rapidly, peaks cleanly, then thins to 0 by U = 0.88 (opaque shrink on solid themes).
  float t = clamp(U, 0.0, 1.0);
  float fadeEnv = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.28, 0.90, t));
  float thinEnv = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.32, 0.86, t));
  float shapeEnv = mix(fadeEnv, step(0.06, thinEnv), S);

  float f = clamp(p_force, 0.45, 1.8);
  float g = clamp(p_glow, 0.35, 1.8);
  float sc = (0.72 + 0.58 * f) * (0.55 + 0.55 * sin(min(t * 1.45, 1.0) * 1.5708));

  // Blazing vertical palm-contact seam + crisp horizontal shock cross + diagonal starburst needles.
  float vLen = 1.15 * sc * (0.65 + 0.45 * thinEnv);
  float hLen = 1.28 * sc * (0.45 + 0.65 * smoothstep(0.0, 0.30, t)) * (0.45 + 0.55 * thinEnv);
  float vW = (0.075 + 0.045 * f) * thinEnv;
  float hW = (0.052 + 0.032 * f) * thinEnv;
  float dVert = sdSeg(w, vec2(0.0, -vLen), vec2(0.0, vLen)) - vW;
  float dHorz = sdSeg(w, vec2(-hLen, 0.0), vec2(hLen, 0.0)) - hW;
  float dStar = min(dVert, dHorz);

  // Twin curved cupped palm silhouettes rebounding crisply left & right from the clap seam!
  float sep = (p_calm > 0.5 ? 0.32 : 0.16 + 0.54 * smoothstep(0.0, 0.58, t)) * sc;
  vec2 pL = vec2(w.x + sep, w.y);
  vec2 pR = vec2(w.x - sep, w.y);
  float palmH = 0.52 * sc * (0.5 + 0.5 * thinEnv);
  float palmR = (0.105 + 0.045 * f) * thinEnv;
  float cupL = pL.x - 0.16 * sc * (pL.y * pL.y / max(palmH * palmH, 0.04));
  float cupR = -pR.x - 0.16 * sc * (pR.y * pR.y / max(palmH * palmH, 0.04));
  float dPalmL = length(vec2(cupL, max(abs(pL.y) - palmH, 0.0))) - palmR;
  float dPalmR = length(vec2(cupR, max(abs(pR.y) - palmH, 0.0))) - palmR;
  float dPalms = min(dPalmL, dPalmR);

  float dAll = min(dStar, dPalms);
  float dUv = dAll / max(p_hr, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));

  float fillA = fillw(dUv, 0.26) * shapeEnv;
  // Soft luminous burst halo centered on the palm strike on non-solid themes.
  float burstR = (0.48 + 0.38 * f) * clamp(0.65 + 0.35 * g, 0.4, 1.3);
  float bloomA = (1.0 - S) * halo(length(w), burstR) * fadeEnv * clamp(0.50 + 0.44 * g, 0.3, 1.18);

  float a = clamp(max(fillA, bloomA), 0.0, 1.0) * edgeGuard;
  float isStar = (1.0 - smoothstep(-0.02, 0.06, dStar - dPalms));
  float coreHot = 1.0 - smoothstep(0.0, max(vW * 2.2, 0.05), max(dStar, 0.0));
  vec3 col = mix(c2, c1, clamp(0.32 + 0.44 * g * (1.0 - t) + 0.32 * isStar, 0.0, 1.0));
  col = mix(col, c0, clamp(coreHot * (0.76 + 0.24 * isStar), 0.0, 1.0));

  float on = step(mix(1e-4, 0.5 * px, S), p_width) * step(0.04, thinEnv);
  return vec4(inked(col, S > 0.5 ? dUv * 2.2 : -1.0), a * on);
}`,
});

export const clapShockRing = defineShape({
  name: 'clap-shock-ring',
  about:
    'Expanding acoustic clap shockwave ring with crisp bright leading edge and harmonic echo crests radiating across the hall: ' +
    'c0 shockwave ring body, c1 bright leading edge core, c2 warm trailing resonance crest.',
  params: {
    /** Quad half-size in world units. */
    hr: 2.75,
    /** Maximum radius reached by the shockwave ring in world units. */
    reach: 2.15,
    /** Clap strike force scaling ring thickness and glow (0.45..1.8). */
    force: 1.0,
    /** Glow warmth & resonance contrast (0.35..1.8). */
    glow: 1.0,
    /** Number of harmonic shockwave crests (1..3, rounded). */
    echoes: 2,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft-light themes. */
    solid: 0,
    /** 1 in calm reduced-motion mode; 0 for full motion. */
    calm: 0,
    /** Thinning handle for flat themes. */
    width: 0.08,
  },
  thin: 'width',
  glsl: `${CLAP_BASE}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * p_hr;

  // Perspective amphitheatre floor ellipse.
  vec2 wp = vec2(w.x, w.y * 1.16);
  float r = length(wp);
  float ang = atan(wp.y, wp.x);

  float t = clamp(U, 0.0, 1.0);
  float expand = 1.0 - pow(1.0 - t, 2.25);
  float fadeEnv = smoothstep(0.0, 0.07, t) * (1.0 - smoothstep(0.54, 0.94, t));
  float thinEnv = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.45, 0.90, t));
  float shapeEnv = mix(fadeEnv, step(0.05, thinEnv), S);

  float f = clamp(p_force, 0.45, 1.8);
  float g = clamp(p_glow, 0.35, 1.8);
  float eCount = floor(clamp(p_echoes, 1.0, 3.0) + 0.5);

  // Subtle acoustic harmonic shimmer along the ring circumference (0 in calm mode).
  float ripple = p_calm > 0.5 ? 0.0 : 0.028 * p_reach * sin(ang * 8.0 + t * TAU) * (1.0 - t);

  // Primary expanding clap shockwave ring — bold enough on toon/pixel to read vividly inside the ink outline!
  float r1 = (0.16 + (p_reach - 0.16) * expand) + ripple;
  float th1 = (0.11 + 0.075 * f) * mix(1.0 - 0.52 * t, thinEnv, S * 0.85);
  float d1 = abs(r - r1) - th1;

  // Optional 2nd and 3rd trailing harmonic echo rings.
  float r2 = max(0.08, r1 * 0.72 - 0.06);
  float th2 = th1 * 0.66;
  float d2 = abs(r - r2) - th2;
  float has2 = step(1.5, eCount) * smoothstep(0.08, 0.22, t);

  float r3 = max(0.06, r1 * 0.48 - 0.08);
  float th3 = th1 * 0.48;
  float d3 = abs(r - r3) - th3;
  float has3 = step(2.5, eCount) * smoothstep(0.16, 0.32, t);

  float dRing = d1;
  if (has2 > 0.5) dRing = min(dRing, d2);
  if (has3 > 0.5) dRing = min(dRing, d3);

  float dUv = dRing / max(p_hr, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));

  float fill1 = fillw(d1 / max(p_hr, 0.1), 0.26) * shapeEnv;
  float fill2 = fillw(d2 / max(p_hr, 0.1), 0.28) * shapeEnv * has2 * mix(0.82, 1.0, S);
  float fill3 = fillw(d3 / max(p_hr, 0.1), 0.30) * shapeEnv * has3 * mix(0.62, 1.0, S);
  float ringFill = max(fill1, max(fill2, fill3));

  // Soft luminous acoustic sheen trailing behind the shockwave front on non-solid themes.
  float ringHalo = (1.0 - S) * halo(max(d1, 0.0), (0.20 + 0.15 * f)) * fadeEnv * clamp(0.48 + 0.36 * g, 0.3, 1.15);
  float a = clamp(max(ringFill, ringHalo * 0.74), 0.0, 1.0) * edgeGuard;

  // Leading bright core (c1) at the outer front of ring 1, vivid body in c0, trailing echoes in warm c2!
  float onFront = 1.0 - smoothstep(0.0, max(th1 * 0.65, 0.025), abs(r - (r1 + th1 * 0.22)));
  float isEcho = clamp(max(fill2, fill3) * (1.0 - fill1 * 0.7), 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(isEcho * 0.88 + 0.20 * g * (1.0 - onFront), 0.0, 1.0));
  col = mix(col, c1, clamp(onFront * (0.76 + 0.24 * clamp(g * 0.7, 0.35, 1.0)), 0.0, 1.0));

  float on = step(mix(1e-4, 0.5 * px, S), p_width) * step(0.04, thinEnv);
  return vec4(inked(col, S > 0.5 ? dUv * 2.6 : -1.0), a * on);
}`,
});

export const clapBenchTiers = defineShape({
  name: 'clap-bench-tiers',
  about:
    'Terraced semicircular stone amphitheatre bench tiers with radial stair aisles catching a warm rolling afterimage: ' +
    'c0 shaded stone bench tiers, c1 warm glowing afterimage wash, c2 sunlit inner bench lip.',
  params: {
    /** Quad half-size in world units. */
    hr: 2.75,
    /** Outer radius of the stone amphitheatre bench tiers in world units. */
    reach: 2.15,
    /** Number of concentric bench tiers (2..5, rounded). */
    tiers: 3,
    /** Warm afterimage brightness & tint share (0.35..1.8). */
    glow: 1.0,
    /** Clap strike force scaling wave lift (0.45..1.8). */
    force: 1.0,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft-light themes. */
    solid: 0,
    /** 1 in calm reduced-motion mode; 0 for full motion. */
    calm: 0,
    /** Thinning handle for flat themes. */
    width: 0.08,
  },
  thin: 'width',
  glsl: `${CLAP_BASE}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * p_hr;

  // Perspective amphitheatre seating bowl wrapping around the upper & side stage (classic 195-degree semicircle!).
  vec2 wp = vec2(w.x, w.y * 1.16);
  float r = length(wp);
  float ang = atan(wp.y, wp.x);

  float t = clamp(U, 0.0, 1.0);
  float g = clamp(p_glow, 0.35, 1.8);
  float f = clamp(p_force, 0.45, 1.8);
  float nTiers = floor(clamp(p_tiers, 2.0, 5.0) + 0.5);

  // Classic semicircular amphitheatre span (~196 deg) with two crisp radial stepped stair aisles at +/- 55 deg!
  float relAng = atan(sin(ang - 1.5708), cos(ang - 1.5708));
  float arcSpan = 1.72;
  // Signed angular distance (negative inside the amphitheatre arc, positive outside) so inked() outlines only the true edge!
  float dArcDist = (abs(relAng) - arcSpan) * max(r, 0.35);
  // Two crisp stair aisles slicing through the bench rows so it reads unmistakably as stone amphitheatre seating!
  float aisleHalf = 0.055;
  float dAisle = aisleHalf - abs(abs(relAng) - 0.92) * max(r, 0.45);

  float rInner = p_reach * 0.32;
  float rOuter = p_reach * 0.94;
  float spanR = max(rOuter - rInner, 0.25);

  // Discrete stepped bench tiers inside [rInner, rOuter].
  float fracR = clamp((r - rInner) / spanR, 0.0, 0.999);
  float tierIdx = floor(fracR * nTiers);
  float tierLocal = fract(fracR * nTiers);
  float tierStepW = spanR / nTiers;

  // Outward rolling wave lighting each nearest bench tier in turn, then thinning smoothly to 0 (zero grey ghosts on toon!).
  float tierNorm = (tierIdx + 0.5) / nTiers;
  float waveAt = clamp(t * 2.1, 0.0, 1.6);
  float litIn = smoothstep(tierNorm * 0.45, tierNorm * 0.45 + 0.14, waveAt);
  float fadeOut = 1.0 - smoothstep(0.48 + 0.10 * tierNorm, 0.92, t);
  float tierFade = litIn * fadeOut;
  float tierThin = litIn * (1.0 - smoothstep(0.50 + 0.10 * tierNorm, 0.88, t));
  float shapeEnv = mix(tierFade, step(0.08, tierThin), S);

  // Generous stone bench depth (0.37 of tier step) thinning smoothly on close so toon/pixel colours fill boldly inside ink!
  float bandHalf = tierStepW * 0.37 * mix(1.0 - 0.45 * smoothstep(0.62, 0.94, t), tierThin, S * 0.92);
  float tierMidR = rInner + (tierIdx + 0.5) * tierStepW;
  float dRadial = abs(r - tierMidR) - bandHalf;
  float dBounds = max(rInner - r, r - rOuter);
  float dTier = max(max(max(dRadial, dBounds), dArcDist), dAisle);

  // Warm post-clap surge right as the shockwave crosses this bench, settling into a rich glowing afterimage.
  float wavePeak = exp(-pow(abs((waveAt - (tierNorm * 0.82 + 0.14)) / 0.34), 2.0));
  float afterImg = clamp((0.36 + 0.64 * wavePeak) * clamp(0.58 + 0.45 * g, 0.35, 1.38) * (0.78 + 0.22 * f), 0.0, 1.0);
  float afterS = mix(afterImg, step(0.46, afterImg), S * 0.78);

  float dUv = dTier / max(p_hr, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));
  float tierFill = fillw(dUv, 0.28) * shapeEnv;

  // Soft warm glow pooling over the nearest stone benches on non-solid themes.
  float warmPool = (1.0 - S) * halo(max(dTier, 0.0), 0.18 * clamp(0.6 + 0.4 * g, 0.4, 1.25)) * tierFade * afterImg * 0.68;
  float a = clamp(max(tierFill, warmPool), 0.0, 1.0) * edgeGuard;

  // Shaded stone bench base (c0 = secondary), warm rolling afterimage (c1 = accent), vivid lit front bench crest (c2 = primary).
  // Keep a clear share of c0 (secondary) visible on the stone benches across toon, pixel, and neon so multi-colour styles shine!
  float frontLip = 1.0 - smoothstep(0.08, 0.34, tierLocal);
  vec3 col = mix(c0, c1, clamp(afterS * 0.56, 0.0, 0.65));
  col = mix(col, c2, clamp(frontLip * (0.42 + 0.44 * afterS), 0.0, 0.88));

  float on = step(mix(1e-4, 0.5 * px, S), p_width) * step(0.05, tierThin);
  return vec4(inked(col, S > 0.5 ? dUv * 2.8 : -1.0), a * on);
}`,
});
