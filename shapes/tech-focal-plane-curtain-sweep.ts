// Shapes for tech.focal-plane-curtain-sweep: a brass shutter aperture frame and a taut silk focal-plane blind
// with travelling tension ripples, silk sheen folds and a sweeping slit edge.
import { defineShape } from '../core/define.ts';

/**
 * A bevelled optical shutter frame (`space: 'view'`): deep frame housing (`c2`), luminous inner guide rails (`c0`),
 * and four bright corner latch / stop-pin markers (`c1`). Padded inside the quad so outer glow never clips.
 */
export const shutterFrame = defineShape({
  name: 'shutter-frame',
  about:
    'A rectangular optical shutter frame with guide rails and corner stop pins: c0 luminous guide rails, ' +
    'c1 corner latch pins and stop highlight, c2 outer bezel housing. Pass solid: 1 on flat themes.',
  params: {
    /** Bezel bar thickness in padded quad units. */
    width: 0.075,
    /** Luminous sheen on the top/bottom guide rails and corner pins (0.2..1.4). */
    sheen: 0.8,
    /** Normalized sweep progress (0..1) so a subtle glint slides along the guide rails and flares the stop pins. */
    sweep: 0.5,
    /** 1 draws crisp opaque flat-style frame; 0 draws soft glowing optical frame. */
    solid: 0,
  },
  glsl: `
float sfSdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 sfOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float SH = clamp(p_sheen, 0.15, 1.6);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // Padded outer aperture bounds (fits inside 0.78 so bloom never touches +-1.0 border).
  vec2 outerB = vec2(0.70, 0.64);
  float barW = max(p_width, mix(0.03, 1.2 * PIXEL, S));
  float dOuter = sfSdBox(uv, outerB, 0.06);
  float dInner = sfSdBox(uv, outerB - vec2(barW), 0.025);
  float dFrame = max(dOuter, -dInner);

  // 1. Main frame housing in c2.
  float frameA = max(fill(dFrame), (1.0 - S) * EDGE * 0.55 * halo(max(dFrame, 0.0), 0.09) * edgeFade);
  vec4 col = vec4(c2, clamp(frameA, 0.0, 1.0));

  // 2. Top & bottom horizontal guide rail sheen stripes in c1/c0, brightened where the slit sweep passes.
  float sweepX = mix(-0.62, 0.62, clamp(p_sweep, 0.0, 1.0));
  float railGlint = exp(-pow(abs((uv.x - sweepX) / (0.20 + 0.14 * SH)), 2.0));
  float railY = outerB.y - barW * 0.5;
  float dRail = max(abs(abs(uv.y) - railY) - max(barW * 0.36, 0.9 * PIXEL), abs(uv.x) - (outerB.x - 0.04));
  float railA = max(fillw(dRail, 0.09), (1.0 - S) * EDGE * 0.72 * halo(max(dRail, 0.0), 0.065) * edgeFade);
  railA *= mix(0.6 + 0.4 * railGlint * clamp(SH, 0.0, 1.2), 1.0, S);
  vec3 railC = mix(c1, c0, 0.25 * (1.0 - railGlint));
  col = sfOver(vec4(railC, clamp(railA, 0.0, 1.0)), col);

  // 3. Four corner latch / stop-pin rivets in c1 (right-side stop pins flare when sweep nears 1).
  vec2 pinP = abs(uv) - (outerB - vec2(barW * 0.5));
  float rightBoost = smoothstep(0.55, 0.95, p_sweep) * step(0.0, uv.x);
  float pinR = 0.048 + 0.024 * SH + 0.026 * rightBoost;
  float dPin = length(pinP) - pinR;
  float pinA = max(fillw(dPin, pinR * 1.5), (1.0 - S) * EDGE * 0.75 * halo(max(dPin, 0.0), 0.09 + 0.04 * rightBoost) * edgeFade);
  col = sfOver(vec4(c1, clamp(pinA, 0.0, 1.0)), col);

  float inkD = dFrame * max(1.8, 0.08 / max(barW, max(px, 1e-4)));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * A taut silk focal-plane blind inside the shutter aperture: woven silk body (`c2`), travelling spring-release
 * tension ripples and silk sheen folds (`c0`), and a bright sweeping focal-plane slit & trailing edge highlight (`c1`).
 */
export const silkCurtain = defineShape({
  name: 'silk-curtain',
  about:
    'A taut silk focal-plane blind with travelling tension ripples: c0 silk sheen and tension ripple crests, ' +
    'c1 sweeping slit highlight and edge fold, c2 woven silk curtain body. Pass solid: 1 on flat themes.',
  params: {
    /** Sweep progress of the focal-plane slit across the curtain (0..1). */
    sweep: 0.5,
    /** Number of travelling silk tension ripples across the blind (1..8). */
    ripples: 4,
    /** Tension slack bow amplitude (0 straight .. 0.85 curved bow). */
    slack: 0.35,
    /** Breadth and brilliance of silk sheen waves and far-edge fold (0.2..1.4). */
    sheen: 0.8,
    /** Width of the bright focal-plane exposure slit in padded quad units. */
    slit: 0.14,
    /** 1 draws crisp opaque flat-style bands; 0 draws soft luminous silk light. */
    solid: 0,
  },
  glsl: `
float scSdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 scOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float SH = clamp(p_sheen, 0.15, 1.6);
  float SL = clamp(p_slack, 0.0, 1.0);
  float nRip = max(1.0, floor(p_ripples + 0.5));
  float sw = clamp(p_sweep, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // Inner silk blind aperture rectangle (stays cleanly inside +-0.68).
  vec2 ap = vec2(0.64, 0.58);
  float dAp = scSdBox(uv, ap, 0.025);
  float inAp = fill(dAp);

  // Subtle parabolic bow across y from tension slack as the curtain whips left -> right.
  float yNorm = clamp(uv.y / max(ap.y, 1e-4), -1.0, 1.0);
  float bow = SL * 0.20 * (1.0 - yNorm * yNorm) * sin(sw * 3.14159265);
  float xLocal = uv.x - bow;
  float slitX = mix(-0.62, 0.62, sw);
  float dx = xLocal - slitX;

  // 1. Base silk curtain fabric in c2 (translucent taut silk on soft themes, opaque cloth on flat themes).
  // Fine horizontal silk tension weave + subtle fold darkening behind the sweeping slit.
  float behind = smoothstep(-0.08, 0.10, -dx);
  float baseA = inAp * mix(0.28 + 0.24 * behind + 0.12 * SH, 1.0, S);
  vec4 col = vec4(c2, clamp(baseA, 0.0, 1.0));

  // 2. Travelling silk tension ripples racing outward from the sweeping slit in c0 (calm at start, peaking mid-sweep).
  float sweepEnv = sin(sw * 3.14159265);
  float ripPhase = (xLocal / 1.28) * nRip * TURN - sw * TURN * (1.2 + 0.55 * nRip);
  float ripWave = 0.5 + 0.5 * cos(ripPhase + SL * 1.45 * cos(yNorm * 3.14159265));
  float ripEnv = exp(-abs(dx) / (0.36 + 0.34 * SH)) * (0.18 + 0.82 * sweepEnv);
  // On flat themes turn travelling ripples into crisp moving silk tension bands that ride with the slit.
  float bandCut = mix(0.56 - 0.16 * clamp(SH, 0.0, 1.2), 0.52 - 0.14 * clamp(SH, 0.0, 1.2), S);
  float ripA = inAp * mix(pow(ripWave, 2.0) * ripEnv * (0.65 + 0.42 * SH), step(bandCut, ripWave * ripEnv), S);
  vec3 ripC = mix(c0, c1, mix(0.3 * ripWave * clamp(SH * 0.7, 0.0, 1.0), 0.45, S));
  col = scOver(vec4(ripC, clamp(ripA, 0.0, 1.0)), col);

  // 3. Soft edge light fold gathering cleanly along the far right stop edge as the ripple arrives.
  float rightEdge = abs(uv.x - ap.x * 0.88);
  float leftEdge = abs(uv.x + ap.x * 0.88);
  float foldW = max(0.055 + 0.06 * SH, 0.9 * PIXEL);
  float dRightFold = rightEdge - foldW * 0.5;
  float dLeftFold = leftEdge - foldW * 0.35;
  float rightPulse = smoothstep(0.35, 0.88, sw);
  float leftPulse = 1.0 - smoothstep(0.05, 0.55, sw);
  float foldRightA = inAp * max(fillw(dRightFold, foldW * 1.8), (1.0 - S) * EDGE * 0.75 * halo(max(dRightFold, 0.0), 0.14 * SH) * edgeFade) * mix(rightPulse, step(0.45, rightPulse), S);
  float foldLeftA = inAp * max(fillw(dLeftFold, foldW * 1.6), (1.0 - S) * EDGE * 0.55 * halo(max(dLeftFold, 0.0), 0.10 * SH) * edgeFade) * mix(leftPulse * 0.7, step(0.45, leftPulse), S);
  col = scOver(vec4(mix(c0, c1, 0.6), clamp(max(foldRightA, foldLeftA), 0.0, 1.0)), col);

  // 4. Sweeping bright focal-plane slit edge highlight in c1 (sub-pixel aligned with the slit ribbon).
  float slitHalf = max(p_slit * 0.42, mix(0.024, 0.9 * PIXEL, S));
  float dSlit = abs(dx) - slitHalf;
  float slitA = inAp * max(fillw(dSlit, slitHalf * 2.4), (1.0 - S) * EDGE * 0.88 * halo(max(dSlit, 0.0), slitHalf * 2.2 + 0.07) * edgeFade) * (0.25 + 0.75 * sweepEnv);
  col = scOver(vec4(c1, clamp(slitA, 0.0, 1.0)), col);

  return vec4(inked(col.rgb, dAp), clamp(col.a, 0.0, 1.0));
}`,
});
