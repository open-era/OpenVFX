// Shapes for the clairvoyant scrying mirror effect:
// 1. scryingMirror: polished oval scrying glass with beveled frame, filigree notches, cardinal finials and specular sweep.
// 2. mirrorFogBloom: organic cold-breath condensation bloom spreading across the glass and evaporating cleanly.
// 3. scryingShimmer: luminous clairvoyant eye, iris, star pupil and caustic psychic ripples surfacing inside the mist.
import { defineShape } from '../core/define.ts';

const OVER_GLSL = `
vec4 mirrorOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

export const scryingMirror = defineShape({
  name: 'scrying-mirror',
  about:
    'An ornate oval scrying mirror: c0 silvered glass body, c1 beveled bezel and specular sheen, c2 filigree notches and finials.',
  params: {
    /** Glass half-height as a fraction of the quad half-size; leave room outside for finials and halo. */
    radius: 0.76,
    /** Horizontal oval ratio (width / height). */
    oval: 0.86,
    /** Bezel thickness in uv units. */
    rim: 0.075,
    /** Position of the diagonal glass sheen sweep, 0..1. */
    sheen: 0.5,
    /** 1 draws with opaque cel bands (for flat themes where fx.look.solid > 0); 0 draws translucent glass with soft halo. */
    solid: 0,
    /** Constant per-play shimmer phase offset. */
    phase: 0,
  },
  thin: 'rim',
  glsl: `${OVER_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = p_radius;
  float ov = max(p_oval, 0.4);
  float rimW = p_rim;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Smooth oval signed distance (continuous at origin).
  vec2 q = vec2(uv.x / ov, uv.y);
  float len = length(q);
  float d = (len - R) * mix(ov, 1.0, 0.5);
  float rNorm = clamp(len / max(R, 1e-4), 0.0, 1.2);
  float body = fill(d);

  // Diagonal specular glass sheen sweeping across the mirror face (plus a subtle fixed top-left reflection arc).
  float along = dot(uv, vec2(0.68, 0.73));
  float sweepAt = mix(-0.98, 0.98, p_sheen);
  float sheenMain = 1.0 - smoothstep(0.0, 0.2, abs(along - sweepAt));
  float sheenThin = 1.0 - smoothstep(0.0, 0.055, abs(along - (sweepAt - 0.23)));
  float cornerGlint = (1.0 - smoothstep(0.0, 0.18, length(q - vec2(-0.34, 0.38) * R))) * (1.0 - smoothstep(0.65, 0.95, rNorm));

  // Glass plate: translucent silvered reflection in soft themes, crisp deep cel-shaded reflective glass in flat themes.
  // Deepening c0 slightly inside the glass face makes the bright bezel, condensation fog and psychic shimmer pop cleanly.
  vec3 glassDeep = c0 * mix(0.84, 0.64, S);
  float glassA = mix(body * (0.28 + 0.34 * rNorm * rNorm + 0.3 * sheenMain + 0.16 * cornerGlint), body, S);
  vec3 glassSoft = mix(glassDeep, c1, clamp(0.18 + 0.56 * sheenMain + 0.2 * (1.0 - rNorm) + 0.35 * cornerGlint, 0.0, 1.0));
  glassSoft = mix(glassSoft, c2, clamp(0.48 * sheenThin, 0.0, 1.0));
  float flatBand = step(0.45, sheenMain);
  float flatThin = step(0.5, sheenThin);
  float flatInner = step(rNorm, 0.72);
  vec3 glassFlat = mix(glassDeep, c0, 0.28 * flatInner);
  glassFlat = mix(glassFlat, c1, 0.66 * flatBand + 0.5 * step(0.42, cornerGlint));
  glassFlat = mix(glassFlat, c2, flatThin * 0.75);
  vec4 col = vec4(mix(glassSoft, glassFlat, S), glassA);

  // Crisp inner bevel fillet just inside the main bezel.
  float dFillet = d + rimW * 1.22;
  float filletW = max(rimW * 0.18, 0.8 * PIXEL * S);
  float filletA = max(stroke(dFillet, filletW), (1.0 - S) * EDGE * 0.48 * halo(abs(dFillet), rimW * 0.9)) * step(0.008, rimW);
  col = mirrorOver(vec4(c2, clamp(filletA * mix(0.78, 1.0, S), 0.0, 1.0)), col);

  // Outer beveled bezel ring (distinct primary frame with accent metallic highlights).
  float rimOn = step(mix(1e-4, 0.75 * px, S), rimW);
  float dRim = abs(d + rimW * 0.5) - rimW * 0.5;
  float rimA = max(fill(dRim), (1.0 - S) * EDGE * 0.6 * halo(max(dRim, 0.0), 0.11)) * rimOn;
  float ang = atan(q.y, q.x);
  float glint = 0.5 + 0.5 * cos(ang * 2.0 - 6.2831853 * (p_sheen * 0.5 + p_phase));
  vec3 rimC = mix(c1, c2, clamp(0.25 + 0.35 * glint, 0.0, 1.0));
  col = mirrorOver(vec4(rimC, clamp(rimA, 0.0, 1.0)), col);

  // 8 engraved compass/arcana notches around the bezel.
  float sector = 0.78539816;
  float aMod = mod(ang + sector * 0.5, sector) - sector * 0.5;
  float arcDist = abs(aMod) * max(len, 0.05) * mix(ov, 1.0, 0.5);
  float dTick = max(abs(d + rimW * 0.5) - rimW * 0.55, arcDist - max(rimW * 0.24, 0.85 * PIXEL * S));
  float tickA = fillw(dTick, 0.32) * rimOn;
  col = mirrorOver(vec4(c2, clamp(tickA * mix(0.88, 1.0, S), 0.0, 1.0)), col);

  // Four cardinal diamond finials (crown & base + side clasps).
  vec2 topP = vec2(abs(uv.x), abs(uv.y) - (R + rimW * 0.24));
  float finTopSize = max(rimW * 1.18, 1.5 * PIXEL * S);
  float dFinTop = (topP.x * 1.15 + abs(topP.y) * 0.85) * 0.7071 - finTopSize * 0.72;
  vec2 sideP = vec2(abs(uv.x) - (R * ov + rimW * 0.2), abs(uv.y));
  float finSideSize = max(rimW * 0.85, 1.15 * PIXEL * S);
  float dFinSide = (abs(sideP.x) * 0.85 + sideP.y * 1.15) * 0.7071 - finSideSize * 0.68;
  float dFin = min(dFinTop, dFinSide);
  float finA = max(fillw(dFin, 0.3), (1.0 - S) * EDGE * 0.5 * halo(max(dFin, 0.0), 0.07)) * rimOn;
  vec3 finC = mix(c2, c1, smoothstep(-finTopSize * 0.4, 0.0, dFin));
  col = mirrorOver(vec4(finC, clamp(finA, 0.0, 1.0)), col);

  float dAll = min(d, dFin);
  float inkD = dAll * max(1.0, 0.065 / max(rimW, 1e-4));
  return vec4(inked(col.rgb, inkD), col.a);
}`,
});

export const mirrorFogBloom = defineShape({
  name: 'mirror-fog-bloom',
  about:
    'Cold-breath condensation blooming across the scrying mirror and evaporating away: c0 primary mist, c1 deeper veil, c2 luminous condensation crest.',
  params: {
    /** Glass half-height matching scryingMirror. */
    radius: 0.76,
    /** Horizontal oval ratio matching scryingMirror. */
    oval: 0.86,
    /** Outward bloom progress, 0..1. */
    spread: 0.85,
    /** Evaporation/clearing progress, 0..1 (1 is completely clear). */
    clear: 0,
    /** Density of the condensation veil, 0.3..1.4. */
    density: 0.85,
    /** 1 for gentle swirling condensation drift, 0 for calm reduced motion. */
    drift: 1,
    /** 1 for opaque cel-shaded cloud bands (flat themes), 0 for soft translucent mist. */
    solid: 0,
  },
  glsl: `${OVER_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float fogOn = step(0.005, p_spread) * step(p_clear, 0.992);
  if (fogOn < 0.5) return vec4(0.0);

  float R = p_radius;
  float ov = max(p_oval, 0.4);
  vec2 q = vec2(uv.x / ov, uv.y);
  float dGlass = (length(q) - (R - 0.045)) * mix(ov, 1.0, 0.5);

  // Breath lands slightly below center and blooms organically outward.
  vec2 bq = vec2(uv.x / ov, uv.y + 0.055 * R);
  float br = length(bq) / max(R, 1e-4);

  float tShift = p_drift * U * 0.55;
  vec2 seedOff = vec2(fract(PLAY * 7.31) * 5.0, fract(PLAY * 13.17) * 5.0);
  float n1 = fbm(bq * 2.9 + seedOff + vec2(tShift, -tShift * 0.65));
  float n2 = vnoise(bq * 5.8 + seedOff * 1.4 - vec2(tShift * 1.1, tShift * 0.8));

  float reach = p_spread * (0.86 + 0.24 * p_density);
  float lobe = (n1 - 0.5) * 0.34 + (n2 - 0.5) * 0.14;
  float dBloom = (br - (reach + lobe)) * R;

  // Clearing wave eats inward from outer edges and through evaporating pockets.
  float clearPush = p_clear * 2.25;
  float resist = reach + 0.28 - br * 0.72 + (n1 - 0.45) * 0.48 + (n2 - 0.5) * 0.16;
  float dClear = (clearPush - resist) * R;

  float dFog = max(max(dBloom, dClear), dGlass);
  float clearFade = 1.0 - smoothstep(0.88, 0.99, p_clear);

  // Soft translucent condensation bloom: c0 primary mist, c1 luminous condensation core, c2 accent condensation crest.
  float covSoft = fillw(dFog, 1.15);
  float bodySoft = covSoft * clamp(0.48 + 0.42 * p_density, 0.35, 0.95) * (0.72 + 0.38 * n1) * clearFade;
  // Bright iridescent rim along the condensation front (inside the mirror glass).
  float frontDist = abs(max(dBloom, dClear));
  float rimSoft = (1.0 - smoothstep(0.0, 0.14, frontDist)) * fillw(dGlass, 0.4) * (0.48 + 0.52 * n2) * clearFade;
  vec3 softRgb = mix(c0, c1, smoothstep(0.25, 0.78, n1 * 0.55 + (1.0 - br) * 0.55));
  softRgb = mix(softRgb, c2, clamp(rimSoft * 0.85, 0.0, 1.0));
  float softA = clamp(bodySoft + rimSoft * 0.38 * EDGE, 0.0, 0.95);

  // Flat cel-shaded condensation cloud: crisp stepped luminous cloud lobes with zero half-alpha dither.
  float covFlat = fillw(dFog, 0.35) * step(0.08, clearFade);
  float corePatch = step(0.52 - 0.08 * p_density, n1 * 0.7 + (1.0 - br) * 0.35);
  float crestBand = step(-0.075, dFog);
  vec3 flatRgb = mix(c0, c1, corePatch * 0.78);
  flatRgb = mix(flatRgb, c2, crestBand * 0.75);
  flatRgb = inked(flatRgb, dFog);

  vec3 outRgb = mix(softRgb, flatRgb, S);
  float outA = mix(softA, covFlat, S);
  return vec4(outRgb, outA);
}`,
});

export const scryingShimmer = defineShape({
  name: 'scrying-shimmer',
  about:
    'A luminous psychic shimmer inside the scrying mirror: c0 clairvoyant eye arcs and harmonic ripples, c1 hot star pupil and iris core, c2 radiating caustic rays.',
  params: {
    /** Glass half-height matching scryingMirror. */
    radius: 0.76,
    /** Horizontal oval ratio matching scryingMirror. */
    oval: 0.86,
    /** Opening reveal curve, 0..1. */
    reveal: 1,
    /** Brightness and intricacy multiplier, 0..1.8. */
    strength: 1,
    /** 1 for animated shimmer waves and slow ray turn, 0 for calm reduced motion. */
    drift: 1,
    /** 1 for crisp opaque flat-theme graphic, 0 for soft glowing caustics. */
    solid: 0,
  },
  glsl: `${OVER_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float str = clamp(p_strength, 0.0, 2.0);
  if (rev < 0.02 || str < 0.01) return vec4(0.0);

  float R = p_radius;
  float ov = max(p_oval, 0.4);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 q = vec2(uv.x / ov, uv.y);
  float rNorm = length(q) / max(R, 1e-4);
  float dGlass = (length(q) - (R - 0.05)) * mix(ov, 1.0, 0.5);
  float inGlass = fillw(dGlass, 0.35);

  // Clairvoyant almond eye (exact vesica arcs, smooth and symmetric).
  float ew = R * 0.56 * (0.45 + 0.55 * rev);
  float eh = max(R * 0.28 * rev * clamp(0.75 + 0.22 * str, 0.65, 1.25), 0.014);
  float vc = (ew * ew - eh * eh) / max(2.0 * eh, 1e-3);
  float vR = (ew * ew + eh * eh) / max(2.0 * eh, 1e-3);
  vec2 ep = abs(uv);
  float dEyeFill = length(vec2(ep.x, ep.y + vc)) - vR;
  float dEyeArc = abs(dEyeFill);

  // Line widths scaled cleanly for soft vs pixel/toon.
  float lw = max((0.022 + 0.011 * str) * mix(1.0, 1.2, S), 0.85 * PIXEL * S);
  float eyeOn = step(mix(0.03, 0.1, S), rev);
  float eyeLine = max(stroke(dEyeArc, lw), (1.0 - S) * EDGE * 0.85 * halo(dEyeArc, lw * 3.4)) * eyeOn;

  // Inner iris ring.
  float ir = eh * 0.72;
  float dIris = abs(length(uv) - ir);
  float irisW = max(lw * 0.85, 0.8 * PIXEL * S);
  float irisA = max(stroke(dIris, irisW), (1.0 - S) * EDGE * 0.8 * halo(dIris, irisW * 3.0)) * step(0.08, rev) * step(dEyeFill, 0.02);

  // Four-pointed clairvoyant star pupil (strictly positive inside sqrt -> WGSL safe).
  float pr = max(eh * 0.56, 0.015);
  vec2 sp = abs(uv) / pr;
  float starVal = sqrt(sp.x + 0.0004) + sqrt(sp.y + 0.0004) - 1.02;
  float dPupil = starVal * pr * 0.75;
  float pupilA = max(fillw(dPupil, 0.3), (1.0 - S) * EDGE * 0.9 * halo(max(dPupil, 0.0), 0.14)) * step(0.12, rev);

  // Radiating caustic psychic rays: soft beams in neon; delicate slender star rays in flat themes so fog stays visible!
  float ang = atan(uv.y, uv.x) - p_drift * U * 0.75;
  float rayCos = 0.5 + 0.5 * cos(ang * 8.0);
  float rayMask = smoothstep(eh * 0.75, eh * 1.35, length(uv)) * (1.0 - smoothstep(0.62, 0.88, rNorm));
  float raySoft = pow(rayCos, 5.5) * rayMask * clamp(0.45 * str, 0.0, 0.95) * rev;
  // Flat mode: 4 slender diagonal/cardinal shimmer needles extending just outside the eye, not thick pie wedges.
  float a4 = mod(ang + 0.78539816, 1.5707963) - 0.78539816;
  float rayArcDist = abs(a4) * length(uv);
  float rayW = max(0.016 * min(1.4, str), 0.75 * PIXEL * S);
  float rayFlat = stroke(rayArcDist, rayW) * step(eh * 1.15, length(uv)) * step(rNorm, 0.64 + 0.12 * min(str, 1.5)) * step(0.3, rev);
  float rayA = mix(raySoft, rayFlat, S) * inGlass;

  // Concentric psychic harmonic ripples shimmering inside the glass.
  float wave = 0.5 + 0.5 * sin(length(uv) * 26.0 - p_drift * U * 12.56637);
  float ripSoft = pow(wave, 4.0) * smoothstep(0.15, 0.35, rNorm) * (1.0 - smoothstep(0.72, 0.96, rNorm)) * 0.38 * str * rev;
  float dRipRing = abs(rNorm - (0.64 + 0.14 * rev)) * R;
  float ripFlat = stroke(dRipRing, max(0.016 * min(1.4, str), 0.8 * PIXEL * S)) * step(0.36, rev);
  float ripA = mix(ripSoft, ripFlat, S) * inGlass;

  // Compose layers cleanly: caustic rays (c2) -> harmonic ripples (c0) -> eye arcs & iris (c0/c1) -> star pupil (c1).
  vec4 col = vec4(c2, clamp(rayA, 0.0, 1.0));
  col = mirrorOver(vec4(c0, clamp(ripA, 0.0, 1.0)), col);
  // Subtle glowing interior tint inside the almond eye on soft themes.
  float eyeGlow = (1.0 - S) * fillw(dEyeFill, 0.5) * 0.26 * rev * clamp(str, 0.4, 1.4);
  col = mirrorOver(vec4(c2, eyeGlow), col);
  col = mirrorOver(vec4(mix(c0, c1, 0.38), clamp(eyeLine * inGlass, 0.0, 1.0)), col);
  col = mirrorOver(vec4(mix(c0, c1, 0.6), clamp(irisA * inGlass, 0.0, 1.0)), col);
  col = mirrorOver(vec4(c1, clamp(pupilA * inGlass, 0.0, 1.0)), col);

  // Subtle ink only on the pupil & eye when flat and wide enough.
  float minD = min(dEyeArc - lw, dPupil);
  float inkD = minD * max(1.0, 0.08 / max(lw, 1e-4));
  vec3 finalRgb = mix(col.rgb, inked(col.rgb, inkD), S * step(1.5 * px, lw));
  return vec4(finalRgb, col.a * inGlass);
}`,
});
