// Shapes for light.airfield-tower-glass-glare: late sun striking the slanted front panes of a small civil
// airfield control tower cab, running as a bright streak that widens into a soft bloom sliding off the frame.
import { defineShape } from '../core/define.ts';

/** Warm late-afternoon sunset horizon glow behind the tower cab that settles as the sun drops below the ridge. */
export const towerRidgeGlow = defineShape({
  name: 'tower-ridge-glow',
  about:
    'A low late-afternoon sunset ridge glow behind an airfield control tower: c0 sunset horizon glow, ' +
    'c1 warm upper sky wash, c2 distant ridge line silhouette.',
  params: {
    /** Horizon band height/spread in uv units. */
    height: 0.55,
    /** Sun drop progress 0 (above ridge) .. 1 (sinking below ridge). */
    drop: 0,
    /** Graphic band thickness for flat themes (thinned to 0 cleanly on close). */
    width: 0.12,
    /** Open/close reveal 0..1. */
    reveal: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.2 * px, 0.42 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w) * step(mix(0.02, 0.08, S), rev);

  // Gentle distant airfield ridge horizon near uv.y = -0.30.
  float ridgeY = -0.30 + 0.032 * sin(uv.x * 2.6 + 0.6);
  float drop = clamp(p_drop, 0.0, 1.0);
  float sunX = mix(-0.34, 0.48, drop);
  float sunY = mix(0.06, -0.38, drop);
  // Elliptical radial mask so the sunset wash never reveals a square quad boundary.
  float rOval = length((uv - vec2(0.0, -0.06)) * vec2(1.05, 1.22));
  float ovalFade = 1.0 - smoothstep(0.58, 0.94, rOval);

  // Soft themes: silky elliptical late-sun horizon dome above the ridge that settles downward as the sun sets.
  float aboveRidge = smoothstep(ridgeY - 0.06, ridgeY + 0.06, uv.y);
  float dome = pow(clamp(1.0 - rOval / max(0.72 + 0.24 * p_height, 0.2), 0.0, 1.0), 1.8);
  float sunPool = exp(-pow(length((uv - vec2(sunX, sunY)) * vec2(0.95, 1.15)) / max(0.30 + 0.22 * p_height, 0.12), 2.0));
  float rawSoft = (dome * 0.56 + sunPool * 0.62) * aboveRidge * ovalFade * rev;
  float softA = (rawSoft / (1.0 + rawSoft * 0.85)) * step(0.002, p_width);
  vec3 softCol = mix(c0, c1, clamp(sunPool * 0.72 + 0.20, 0.0, 0.88));

  // Flat themes: crisp graphic low sunset sky dome & setting sun semicircle framing the tower above the ridge,
  // sinking smoothly below the ridge as drop -> 1 and disappearing cleanly before the tower closes.
  float setFade = clamp(1.0 - smoothstep(0.68, 0.96, drop), 0.0, 1.0);
  float domeR = clamp((0.54 + 0.28 * p_height) * rev * setFade, 0.0, 0.86) * clamp(p_width / 0.10, 0.0, 1.15);
  float dDome = length((uv - vec2(0.0, ridgeY)) * vec2(0.76, 1.22)) - domeR;
  float sunR = min(domeR * 0.50, 0.30);
  float dSun = length(uv - vec2(sunX * 0.72, sunY + 0.10)) - sunR;
  float flatDome = fill(dDome) * step(ridgeY, uv.y) * step(0.04, domeR) * on;
  float flatSun = fill(dSun) * step(ridgeY, uv.y) * step(0.04, sunR) * on;
  float flatA = max(flatDome, flatSun) * step(rOval, 0.96);
  vec3 flatCol = mix(c0, c1, clamp(flatSun * 0.82, 0.0, 0.9));

  vec3 col = mix(softCol, flatCol, S);
  float a = mix(softA, flatA, S);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Small civil airfield control tower cab with overhanging roof, beacon mast, outward-slanted panes and mullions. */
export const towerCabFrame = defineShape({
  name: 'tower-cab-frame',
  about:
    'A small civil airfield control tower cab: c0 architectural roof canopy, mullions and parapet base, ' +
    'c1 slanted front glass panes, c2 warm late-sun rim highlight catching mullions as the flare passes.',
  params: {
    /** Number of front glass panes divided by angled mullions (3..6, rounded). */
    panes: 4,
    /** Horizontal position of the sliding sun flare (-1.1..1.2) for live mullion rim illumination. */
    flareX: 0,
    /** Width of the sun bloom along the cab glass (0.2..1.0). */
    bloomW: 0.4,
    /** Open/close scale 0..1. */
    reveal: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
float tcBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// Signed distance to an inverted trapezoid (wider at top y = +hh, narrower at sill y = -hh).
float tcTrapezoid(vec2 p, float rTop, float rBot, float hh) {
  float t = clamp((p.y + hh) / max(2.0 * hh, 0.001), 0.0, 1.0);
  float curR = mix(rBot, rTop, t);
  float dx = abs(p.x) - curR;
  float dy = abs(p.y) - hh;
  return max(dx * 0.94, dy);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float on = step(mix(0.02, 0.08, S), rev);

  // Scale cleanly about the cab centre.
  vec2 p = uv / max(rev, 0.05);

  // Classic civil airfield tower cab proportions inside uv [-0.76, 0.76]:
  // 1. Overhanging flat roof canopy with crisp eaves.
  float dRoof = tcBox(p - vec2(0.0, 0.37), vec2(0.76, 0.065));
  // 2. Small roof beacon dome + slender radio antenna mast atop the cab roof.
  float dMast = tcBox(p - vec2(0.24, 0.55), vec2(max(0.018, 0.72 * PIXEL * S), 0.14));
  float dBeacon = length(p - vec2(-0.18, 0.48)) - 0.055;
  // 3. Outward-slanted front glass bay (inverted trapezoid: top half-width 0.67, bottom sill 0.50).
  float glassY = 0.06;
  float glassHH = 0.27;
  float dGlassBay = tcTrapezoid(p - vec2(0.0, glassY), 0.67, 0.50, glassHH);
  // 4. Solid concrete/steel parapet sill beneath the slanted panes and narrow tower shaft collar.
  float dSill = tcBox(p - vec2(0.0, -0.28), vec2(0.54, 0.09));
  float dNeck = tcBox(p - vec2(0.0, -0.50), vec2(0.32, 0.15));

  // Slanted window mullions dividing the glass bay into N panes (3..6).
  float nPanes = clamp(floor(p_panes + 0.5), 3.0, 6.0);
  float tGlass = clamp((p.y - (glassY - glassHH)) / (2.0 * glassHH), 0.0, 1.0);
  float bayHalfW = mix(0.50, 0.66, tGlass);
  // Outer angled corner posts + interior angled mullions.
  float mThick = max(0.024, 0.85 * PIXEL * S);
  float dOuterPosts = max(abs(abs(p.x) - bayHalfW) - mThick, abs(p.y - glassY) - glassHH);
  float dInnerMullions = 10.0;
  for (int i = 1; i < 6; i++) {
    float fi = float(i);
    if (fi < nPanes) {
      float f = fi / nPanes;
      float mx = mix(-bayHalfW, bayHalfW, f);
      float dm = max(abs(p.x - mx) - mThick * 0.72, abs(p.y - glassY) - glassHH);
      dInnerMullions = min(dInnerMullions, dm);
    }
  }

  float dStruct = min(min(dRoof, min(dMast, dBeacon)), min(min(dSill, dNeck), min(dOuterPosts, dInnerMullions)));
  float dAll = min(dStruct, dGlassBay);

  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float bodyA = fill(dAll) * on;
  float glowA = (1.0 - S) * EDGE * 0.22 * halo(max(dAll, 0.0), 0.06) * quadFade * on;
  float a = max(bodyA, glowA);

  // Live late-sun illumination across the slanted glass and mullions as the flare sweeps left-to-right.
  float nearFlare = exp(-pow(abs((p.x - p_flareX) / max(p_bloomW * 1.15, 0.16)), 2.0));
  float isStruct = fillw(dStruct, 0.16);

  // Slanted glass panes read in c1 sky-mirror blue/tint, warming toward c2 where the late sun blooms.
  float paneGrad = smoothstep(glassY - glassHH, glassY + glassHH, p.y);
  vec3 glassCol = mix(c1 * 0.84, c1, 0.35 + 0.65 * paneGrad);
  glassCol = mix(glassCol, c2, clamp(nearFlare * 0.52, 0.0, 0.62));

  // Architectural roof, mullions & parapet in un-crushed c0 with warm c2 sun-catch on eaves & mullions.
  float eaveShade = smoothstep(-0.55, 0.42, p.y);
  vec3 structCol = mix(c0 * 0.82, c0, 0.42 + 0.58 * eaveShade);
  structCol = mix(structCol, c2, clamp(nearFlare * 0.42 * smoothstep(-0.35, 0.38, p.y), 0.0, 0.52));

  vec3 col = mix(glassCol, structCol, clamp(isStruct, 0.0, 1.0));
  float inkD = dAll * max(1.0, 0.10 / max(mThick, 0.02));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/** Bright sun streak striking the slanted cab glass and widening into a soft bloom sliding off the frame edge. */
export const towerSunStreak = defineShape({
  name: 'tower-sun-streak',
  about:
    'A bright streak of late sun running across the slanted tower panes and widening into a soft bloom: ' +
    'c0 warm outer sunset bloom, c1 bright glass reflection band, c2 white-hot streak core.',
  params: {
    /** Horizontal position of the streak across the slanted glass (-1.1..1.25). */
    posX: 0,
    /** Widening factor of the bloom (0.12 sharp streak .. 0.85 wide soft bloom). */
    spread: 0.25,
    /** Overall streak intensity / flat-theme width scale (thinned to 0 cleanly). */
    width: 0.16,
    /** Open/close scale matching towerCabFrame. */
    reveal: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
float tsTrapezoid(vec2 p, float rTop, float rBot, float hh) {
  float t = clamp((p.y + hh) / max(2.0 * hh, 0.001), 0.0, 1.0);
  float curR = mix(rBot, rTop, t);
  float dx = abs(p.x) - curR;
  float dy = abs(p.y) - hh;
  return max(dx * 0.94, dy);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.2 * px, 0.42 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w) * step(mix(0.02, 0.08, S), rev);

  vec2 p = uv / max(rev, 0.05);
  float glassY = 0.06;
  float glassHH = 0.27;
  float dGlass = tsTrapezoid(p - vec2(0.0, glassY), 0.66, 0.49, glassHH);
  float quadFade = 1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y)));

  // Angled sun streak aligned with the slanted glass reflection plane.
  float slashCoord = (p.x - p_posX) - (p.y - glassY) * 0.42;
  float absSlash = abs(slashCoord);
  float sp = max(p_spread, 0.06);

  // Soft themes: crisp diagonal core streak widening smoothly into a warm soft optical bloom across the panes
  // with subtle atmospheric spill past the glass frame edge.
  float coreStreak = exp(-pow(absSlash / max(0.055 + sp * 0.22, 0.03), 2.0));
  float wideBloom = exp(-pow(length((p - vec2(p_posX, glassY)) * vec2(1.0 / max(sp * 1.35, 0.18), 2.2)), 2.0));
  float inGlassSoft = 1.0 - smoothstep(-0.02, 0.14, dGlass);
  float spillSoft = (1.0 - smoothstep(0.0, 0.36, max(dGlass, 0.0))) * 0.42;
  float rawSoft = (coreStreak * 0.92 * inGlassSoft + wideBloom * 0.78 * max(inGlassSoft, spillSoft)) * clamp(p_width / 0.14, 0.0, 1.6) * quadFade;
  float softA = (rawSoft / (1.0 + rawSoft * 0.80)) * step(0.002, p_width);
  vec3 softCol = mix(c0, c1, clamp(coreStreak * 0.72 + wideBloom * 0.35, 0.0, 0.88));
  softCol = mix(softCol, c2, clamp(pow(coreStreak, 2.2) * inGlassSoft * 0.92, 0.0, 0.95));

  // Flat themes: crisp cel-shaded diagonal glass glare slash that widens cleanly into a bright twin-band bloom
  // clipped neatly inside the slanted panes, thinning away to 0 as it slides off the right edge.
  float bandHalf = max(w * (0.45 + sp * 1.15), 0.82 * PIXEL * S);
  float dBand = absSlash - bandHalf;
  float dSecond = abs(slashCoord - bandHalf * 1.95) - max(bandHalf * 0.36, 0.78 * PIXEL * S);
  float inGlassFlat = step(dGlass, -0.015);
  float aMain = fillw(dBand, 0.16) * inGlassFlat;
  float aSec = fillw(dSecond, 0.16) * inGlassFlat * step(0.18, sp);
  float flatA = max(aMain, aSec) * on;
  float coreCut = 1.0 - smoothstep(0.0, max(bandHalf * 0.55, 0.01), absSlash);
  vec3 flatCol = mix(c0, c1, clamp(aMain * 0.75, 0.0, 0.85));
  flatCol = mix(flatCol, c2, clamp(coreCut * aMain * 0.85, 0.0, 0.92));

  vec3 col = mix(softCol, flatCol, S);
  float a = mix(softA, flatA, S);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Riding anamorphic sun-flare streak and starburst gliding across the glass before slipping below the ridge. */
export const towerAnamorphicFlare = defineShape({
  name: 'tower-anamorphic-flare',
  about:
    'An anamorphic horizontal lens-flare streak and 4-point optical sun-star sliding across the tower glass: ' +
    'c0 warm outer flare bloom, c1 horizontal anamorphic streak, c2 blazing white-hot sun core.',
  params: {
    /** Horizontal anamorphic streak half-length in uv units. */
    reach: 0.78,
    /** Core height / stroke weight in uv units (thinned to 0 cleanly in flat themes). */
    width: 0.11,
    /** Bloom softness / radius multiplier 0.45..1.8. */
    bloom: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.15 * px, 0.40 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w);

  float R = clamp(p_reach, 0.15, 0.90);
  float bl = clamp(p_bloom, 0.35, 1.8);
  vec2 aUv = abs(uv);
  float r = length(uv);
  float quadFade = 1.0 - smoothstep(0.76, 0.96, max(aUv.x, aUv.y));

  // Soft themes: sleek horizontal anamorphic camera streak + warm vertical cross-ray + soft round bloom.
  float hStreak = exp(-aUv.y / max(w * 0.72, 0.015)) * (1.0 - smoothstep(0.0, R, aUv.x));
  float vStreak = exp(-aUv.x / max(w * 0.62, 0.015)) * (1.0 - smoothstep(0.0, R * 0.52, aUv.y));
  float roundBloom = pow(clamp(1.0 - r / max(0.34 + 0.24 * bl, 0.1), 0.0, 1.0), 2.1) * 0.68;
  float hotCore = exp(-pow(r / max(w * 1.4, 0.03), 2.0)) * 0.92;
  float rawSoft = (hStreak * 0.88 + vStreak * 0.48 + roundBloom + hotCore) * quadFade;
  float softA = (rawSoft / (1.0 + rawSoft * 0.80)) * step(0.002, p_width);
  vec3 softCol = mix(c0, c1, clamp(hStreak * 0.78 + 0.18, 0.0, 0.88));
  softCol = mix(softCol, c2, clamp(hotCore * 0.92, 0.0, 0.96));

  // Flat themes: crisp 4-point anamorphic diamond star shrinking cleanly to 0 as the sun drops off the frame.
  float drawW = max(w * 0.85, 0.82 * PIXEL * S);
  float hLen = R * clamp(p_width / 0.10, 0.0, 1.15);
  float vLen = hLen * 0.44;
  float hTaper = 1.0 - 0.85 * clamp(aUv.x / max(hLen, 0.01), 0.0, 1.0);
  float vTaper = 1.0 - 0.85 * clamp(aUv.y / max(vLen, 0.01), 0.0, 1.0);
  float dH = max(aUv.y - drawW * hTaper, aUv.x - hLen);
  float dV = max(aUv.x - drawW * 0.85 * vTaper, aUv.y - vLen);
  float dC = r - drawW * 1.45;
  float dFlat = min(min(dH, dV), dC);
  float flatA = fillw(dFlat, 0.16) * step(max(aUv.x, aUv.y), 0.95) * on;
  vec3 flatCol = mix(c0, c1, clamp(fillw(dH, 0.16) * 0.75, 0.0, 0.85));
  flatCol = mix(flatCol, c2, clamp(fill(dC) * 0.92, 0.0, 0.95));

  vec3 col = mix(softCol, flatCol, S);
  float a = mix(softA, flatA, S);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
