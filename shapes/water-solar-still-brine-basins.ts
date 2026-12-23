// Shapes for water.solar-still-brine-basins: a shallow sunlit brine basin with collecting trough
// beneath a tilted framed glass cover blooming with condensation fog and sliding water beads.
import { defineShape } from '../core/define.ts';

/**
 * A shallow solarpunk brine evaporation basin with insulated side walls, sunlit shimmering brine ripples,
 * bright drying salt-crust margins, rear glass chamber wall, and right-hand fresh-water collecting trough.
 * c0 = secondary basin walls & collecting trough frame, c1 = primary warm shimmering brine pool & chamber mist,
 * c2 = accent sunlit salt-crust rim & fresh distillate water sheen.
 */
export const solarStillBasin = defineShape({
  name: 'solar-still-basin',
  about: 'A shallow brine evaporation basin with salt margin and distillate trough: c0 basin frame, c1 brine pool, c2 salt & distillate.',
  params: {
    tilt: 1,
    heat: 1,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float tiltAmt = clamp(p_tilt, 0.35, 1.8);
  float heatAmt = clamp(p_heat, 0.25, 1.8);

  // Sloped canopy line connecting left riser top down to right trough lip (stays safely inside [-0.75, +0.75]).
  float leftTopY = -0.1 + 0.31 * tiltAmt;
  float rightTopY = -0.25;

  // 1. Wide shallow evaporation basin outer body sitting cleanly in the lower half (y = -0.68 .. -0.26).
  vec2 qOuter = abs(uv - vec2(-0.04, -0.47)) - vec2(0.68, 0.2);
  float dOuter = length(max(qOuter, vec2(0.0))) + min(max(qOuter.x, qOuter.y), 0.0) - 0.025;

  // Inner shallow brine cavity filled with warm shimmering seawater.
  vec2 qBrine = abs(uv - vec2(-0.1, -0.42)) - vec2(0.54, 0.115);
  float dBrine = length(max(qBrine, vec2(0.0))) + min(max(qBrine.x, qBrine.y), 0.0) - 0.02;

  // Left vertical timber/metal rear riser strut supporting the high edge of the sloped glass cover.
  float postMidY = 0.5 * (-0.3 + leftTopY);
  float postHalfH = max(0.08, 0.5 * (leftTopY - (-0.3)));
  vec2 qPost = abs(uv - vec2(-0.67, postMidY)) - vec2(0.044, postHalfH);
  float dPost = length(max(qPost, vec2(0.0))) + min(max(qPost.x, qPost.y), 0.0) - 0.012;

  // Right-side fresh-water distillate collecting trough tucked cleanly under the low edge of the glass.
  vec2 qTrough = abs(uv - vec2(0.6, -0.4)) - vec2(0.118, 0.12);
  float dTrough = length(max(qTrough, vec2(0.0))) + min(max(qTrough.x, qTrough.y), 0.0) - 0.02;
  vec2 qFresh = abs(uv - vec2(0.6, -0.38)) - vec2(0.076, 0.068);
  float dFresh = length(max(qFresh, vec2(0.0))) + min(max(qFresh.x, qFresh.y), 0.0) - 0.015;

  // Enclosed warm greenhouse vapour chamber wedge between the brine pool and sloped glass underside.
  float slopeY = mix(leftTopY, rightTopY, clamp((uv.x + 0.67) / 1.31, 0.0, 1.0));
  float inChamberX = step(-0.64, uv.x) * step(uv.x, 0.58);
  float inChamberY = smoothstep(-0.32, -0.24, uv.y) * (1.0 - smoothstep(slopeY - 0.04, slopeY + 0.02, uv.y));
  float steamScroll = 0.5 + 0.3 * sin(uv.x * 12.0 + sin(uv.y * 10.0 - U * TURN) * 1.4) + 0.2 * cos(uv.y * 16.0 - U * TURN * 2.0);
  float chamberHaze = inChamberX * inChamberY * (0.22 + 0.28 * steamScroll) * clamp(0.55 + 0.35 * heatAmt, 0.4, 1.0) * (1.0 - S);

  float dAll = min(min(dOuter, dPost), dTrough);
  float covOuter = fillw(dOuter, 0.1);
  float covPost = fillw(dPost, 0.1);
  float covBrine = fillw(dBrine, 0.1);
  float covTrough = fillw(dTrough, 0.1);
  float covFresh = fillw(dFresh, 0.1);
  float tot = max(max(covOuter, covPost), covTrough);

  // 2. Warm brine ripples + drying sunlit salt margin ring around the inner basin wall.
  float wave1 = sin(uv.x * 16.0 - U * TURN + sin(uv.y * 22.0) * 1.4);
  float wave2 = cos(uv.x * 26.0 + U * TURN * 2.0 - uv.y * 14.0);
  float shimmer = clamp(0.5 + 0.35 * wave1 + 0.2 * wave2, 0.0, 1.0);
  float saltRing = (1.0 - smoothstep(0.016, 0.056, abs(dBrine))) * covOuter;

  // Distillate ripple pulse in the right collecting trough.
  float dripRing = 0.5 + 0.5 * sin(length(uv - vec2(0.6, -0.38)) * 34.0 - U * TURN * 2.0);

  // Architectural wall shading keeping c0 (secondary), c1 (primary), and c2 (accent) vivid and distinct.
  float wallShade = clamp(0.76 + 0.28 * (uv.y + 0.68) / 0.45, 0.55, 1.1);
  vec3 wallCol = c0 * wallShade;
  vec3 postCol = mix(c0 * 0.92, c2, 0.28);
  vec3 brineCol = mix(c1 * 0.8, mix(c1, c2, 0.54), shimmer * clamp(0.55 + 0.35 * heatAmt, 0.4, 1.0));
  vec3 freshCol = mix(c2, c1, 0.26 + 0.24 * dripRing);

  vec3 col = wallCol;
  col = mix(col, postCol, covPost);
  col = mix(col, brineCol, covBrine);
  col = mix(col, c2, saltRing * 0.9);
  col = mix(col, c0 * 0.95, covTrough * (1.0 - covFresh));
  col = mix(col, freshCol, covFresh);

  float quadFade = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float edgeGlow = (1.0 - S) * EDGE * (0.24 + 0.14 * heatAmt) * halo(max(dAll, 0.0), 0.11) * quadFade;
  float aSoft = clamp(max(max(tot * 0.98, edgeGlow), chamberHaze * quadFade), 0.0, 1.0);
  float aFlat = tot * step(2.0 * px, 0.4);

  vec3 hazeRgb = mix(c1, c2, 0.32);
  vec3 softRgb = mix(hazeRgb, col, clamp(tot / max(aSoft, 1e-4), 0.0, 1.0));
  vec3 outRgb = mix(softRgb, inked(col, dAll), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});

/**
 * A tilted framed solarpunk glass canopy resting across the brine basin, where rising vapour clouds
 * the underside into a silver condensation fog and water beads swell and slide down toward the trough.
 * c0 = primary silver-aqua condensation fog & water beads, c1 = accent glass frame trim & solar glare sweep,
 * c2 = core dazzling bead crescents & hot sun streak.
 */
export const slopedGlassCover = defineShape({
  name: 'sloped-glass-cover',
  about: 'A sloped solar-still glass canopy with silver bead fog and sliding drops: c0 fog/beads, c1 frame/glare, c2 highlights.',
  params: {
    beads: 6,
    fog: 1,
    tilt: 1,
    speed: 2,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float beadN = clamp(floor(p_beads + 0.5), 2.0, 8.0);
  float fogAmt = clamp(p_fog, 0.15, 1.8);
  float tiltAmt = clamp(p_tilt, 0.35, 1.8);
  float cyc = max(1.0, floor(p_speed + 0.5));

  // Sloped glass pane spans from left riser top (-0.68, leftY) down to right trough lip (+0.64, -0.25).
  vec2 pA = vec2(-0.68, -0.08 + 0.31 * tiltAmt);
  vec2 pB = vec2(0.64, -0.25);
  vec2 seg = pB - pA;
  float segLen = length(seg);
  vec2 dir = seg / max(segLen, 0.01);
  vec2 nrm = vec2(-dir.y, dir.x);

  // Generous 3/4 tilted glass surface so silver condensation fog and sliding water beads pop clearly.
  vec2 mid = 0.5 * (pA + pB) + nrm * 0.15;
  vec2 rel = uv - mid;
  float s = dot(rel, dir);
  float t = dot(rel, nrm);

  float halfL = segLen * 0.52;
  float halfT = 0.2;
  vec2 qPane = abs(vec2(s, t)) - vec2(halfL, halfT);
  float dPane = length(max(qPane, vec2(0.0))) + min(max(qPane.x, qPane.y), 0.0) - 0.024;
  // Crisp outer metal/wood canopy frame border + central skylight mullion rib.
  float dOuterFrame = abs(dPane) - 0.024;
  float dMullion = max(abs(s) - 0.016, abs(t) - halfT);
  float dFrame = min(dOuterFrame, dMullion);

  float covPane = fillw(dPane, 0.1);
  float covFrame = fillw(dFrame, 0.1);

  // Underside condensation fog bloom drifting smoothly across the glass pane.
  float fogWave = 0.5 + 0.3 * sin(s * 8.5 - U * TURN + t * 7.5) + 0.2 * cos(s * 14.0 + U * TURN);
  float fogMask = clamp((0.36 + 0.52 * fogWave) * clamp(fogAmt * 0.85, 0.2, 1.25), 0.12, 1.0);

  // Sweeping midday solar glare band sliding along the sloped glass pane seamlessly over U.
  float glarePos = mix(-halfL * 1.15, halfL * 1.15, fract(U * cyc));
  float glareBand = exp(-pow(abs((s - glarePos + t * 0.55) / 0.17), 2.0));
  float glareEnv = sin(fract(U * cyc) * 3.14159265);
  float glare = glareBand * (0.35 + 0.65 * glareEnv);

  // Up to 8 plump condensation water beads swelling & sliding down the tilted underside of the glass (branchless loop).
  float beadCov = 0.0;
  float beadSpec = 0.0;
  float beadRim = 0.0;
  for (int i = 0; i < 8; i += 1) {
    float fi = float(i);
    float onBead = step(fi, beadN - 0.5);
    float frac = (fi + 0.5) / max(beadN, 1.0);
    // Each bead swells, slides down the slope (increasing s), and wraps cleanly at the trough edge.
    float runU = fract(U * cyc + frac * 1.37);
    float bs = mix(-halfL * 0.84, halfL * 0.84, runU);
    float bt = mix(-halfT * 0.58, halfT * 0.48, fract(fi * 0.618 + 0.18));
    // Swell plump in the middle of its run, shrinking cleanly before wrapping at either end.
    float swell = sin(runU * 3.14159265);
    float br = (0.052 + 0.028 * fract(fi * 0.37)) * (0.45 + 0.78 * pow(max(swell, 0.0), 0.52));
    vec2 bd = vec2(s - bs, t - bt);
    // Elongate bead slightly along the downward slope as it slides.
    vec2 bdStretch = vec2(bd.x * 0.8, bd.y);
    float rB = length(bdStretch);
    float dB = (rB - br) * onBead + (1.0 - onBead) * 9.0;
    float cB = fillw(dB, 0.13) * onBead * covPane;
    beadCov = max(beadCov, cB);
    // Crisp refractive lower rim + bright sunlit specular crescent on each water bead.
    float rimHere = smoothstep(0.62, 0.96, rB / max(br, 0.01)) * cB;
    beadRim = max(beadRim, rimHere);
    float sp = (1.0 - smoothstep(0.18, 0.52, length((bd - vec2(-0.28, 0.3) * br) / max(br, 0.01)))) * cB;
    beadSpec = max(beadSpec, sp);
  }

  // Paint sloped glass canopy: silver-aqua fog (c0), warm solar glare & frame (c1), bright bead crescents (c2).
  vec3 glassCol = mix(c0 * 0.84, mix(c0, c2, 0.48), fogMask * 0.68);
  glassCol = mix(glassCol, c1, clamp(glare * 0.62, 0.0, 0.86));
  vec3 beadCol = mix(mix(c0, c2, 0.32), c1, beadRim * 0.55);
  glassCol = mix(glassCol, beadCol, beadCov * 0.92);
  glassCol = mix(glassCol, c2, clamp(mix(beadSpec * 0.95 + glare * 0.48, step(0.38, beadSpec + glare * 0.52) * 0.92, S), 0.0, 1.0));
  vec3 frameCol = mix(c1, c2, 0.24);

  vec3 col = mix(glassCol, frameCol, covFrame);
  float tot = max(covPane, covFrame);
  float dAll = min(dPane, dOuterFrame);

  // Translucent misty glass on neon; crisp solid-drawn framed glass on flat toon/pixel themes.
  float paneAlpha = mix(clamp(0.48 + 0.34 * fogMask + 0.34 * beadCov + 0.24 * glare, 0.4, 0.96), 0.96, S);
  float baseAlpha = max(covPane * paneAlpha, covFrame * 0.98);
  float quadFade = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float edgeGlow = (1.0 - S) * EDGE * (0.34 + 0.22 * fogMask) * halo(max(dAll, 0.0), 0.11) * quadFade;

  float aSoft = clamp(max(baseAlpha, edgeGlow), 0.0, 1.0);
  float aFlat = tot * step(2.0 * px, 0.4);

  vec3 softRgb = mix(c1, col, clamp(baseAlpha / max(aSoft, 1e-4), 0.0, 1.0));
  vec3 outRgb = mix(softRgb, inked(col, dAll), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});
