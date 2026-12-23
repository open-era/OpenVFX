// Shapes of liquid.bark-hollow-overflow: a rugged gnarled tree-bark hollow cradle with a carved spill lip,
// a brimming liquid meniscus bulging over the notch, and an elliptical catch pool with crisp expanding ripples.
import { defineShape } from '../core/define.ts';

/**
 * A gnarled weathered tree-bark hollow (`objects` prop): asymmetric rough-edged split-bark trough with flowing
 * fissured wood grain, a bark knot, a lit heartwood inner bevel, mossy damp ridges and a spouted spill lip at
 * uv (0.68, -0.14). Coloured only through c0 (bark body), c1 (lit cut-wood rim) and c2 (moss & wet lip).
 */
export const barkHollow = defineShape({
  name: 'bark-hollow',
  about: 'Gnarled tree-bark hollow trough with longitudinal bark fissures, heartwood bevel, mossy crest and spill lip.',
  params: { lipX: 0.68, lipY: -0.14, grain: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float seedOff = fract(PLAY * 7.13) * 6.2831853;
  vec2 lipPos = vec2(p_lipX, p_lipY);

  // Asymmetric gnarled bark silhouette: chunky broken log-bark shoulder on the left tapering into a right spout lip.
  vec2 q = uv - vec2(-0.08, -0.04);
  float ang = atan(q.y, q.x);
  // Rough stepped bark chunks along the outer perimeter (heavier on the left/bottom, smoother near the spout).
  float roughness = 1.0 - 0.55 * smoothstep(0.15, 0.72, uv.x);
  float barkEdges = roughness * (
    0.055 * sin(ang * 3.0 + seedOff) +
    0.036 * cos(ang * 5.0 - seedOff * 0.8) +
    0.024 * sin(ang * 9.0 + seedOff * 1.3)
  );
  // Taper thickness gently toward the spout lip on the right so it reads as a hollowed bark trough, not a bowl.
  float yScale = mix(0.60, 0.34, smoothstep(-0.55, 0.78, uv.x));
  float yShift = 0.08 * smoothstep(-0.3, 0.75, uv.x);
  vec2 e = vec2(q.x / 0.82, (q.y + yShift) / yScale);
  float dBody = (length(e) - 1.0) * 0.54 + barkEdges;

  // Rugged outer bark flange / broken stub on the far left for unmistakable tree-bark asymmetry.
  vec2 stubQ = uv - vec2(-0.62, 0.14);
  float dStub = (length(vec2(stubQ.x / 0.28, stubQ.y / 0.24)) - 1.0) * 0.24 + 0.025 * sin(uv.y * 14.0 + seedOff);
  float kU = 0.12;
  float hU = clamp(0.5 + 0.5 * (dStub - dBody) / kU, 0.0, 1.0);
  float dOuter = mix(dStub, dBody, hU) - kU * hU * (1.0 - hU);

  // Carved spill notch dipped cleanly into the right lip so the stream exits through a notched bark gutter.
  float dNotch = length((uv - (lipPos + vec2(0.09, 0.10))) * vec2(1.1, 1.35)) - 0.15;
  float dOuterCarved = max(dOuter, -dNotch * 0.75);

  // Recessed hollow cavity scooped out of the upper bark face.
  vec2 cavQ = uv - vec2(-0.10, 0.14);
  float cavWarp = 0.028 * sin(atan(cavQ.y, cavQ.x) * 3.0 + seedOff) + 0.014 * cos(uv.x * 8.0);
  float dCavity = (length(vec2(cavQ.x / 0.56, cavQ.y / 0.24)) - 1.0) * 0.32 + cavWarp;

  // Carved spout channel draining from the cavity to the lip notch.
  vec2 chA = vec2(0.22, 0.06);
  vec2 chB = lipPos + vec2(0.05, 0.02);
  vec2 chBa = chB - chA;
  float chT = clamp(dot(uv - chA, chBa) / max(dot(chBa, chBa), 1e-4), 0.0, 1.0);
  float dChannel = length((uv - (chA + chBa * chT)) * vec2(1.0, 1.5)) - mix(0.125, 0.08, chT);
  float dHollow = min(dCavity, dChannel);

  float body = fill(dOuterCarved);
  float inHollow = fillw(dHollow, 0.16);

  // Flowing longitudinal wood-bark fissures curving along the trough belly + subtle gnarled knot at (-0.34, -0.22).
  vec2 knotVec = uv - vec2(-0.34, -0.22);
  float knotR = length(knotVec * vec2(0.85, 1.35));
  float knotDeflect = 0.26 * exp(-knotR * knotR * 14.0);
  vec2 grainUv = vec2(uv.x * 2.6 + fract(PLAY * 9.7), (uv.y + 0.12 * sin(uv.x * 2.6) + knotDeflect) * 9.5);
  float fissure = vnoise(grainUv) * 0.65 + vnoise(grainUv * 2.1 + vec2(2.3, 1.1)) * 0.35;
  float grainRidge = mix(step(0.48, fissure), smoothstep(0.28, 0.78, fissure), EDGE * 0.8 + 0.2);
  float grainStrength = clamp(p_grain, 0.2, 1.5) * (1.0 - inHollow);

  // Curved cylindrical shading across the bark belly: shadowed underside, warm lit upper-front bark ridges.
  float lightSide = smoothstep(-0.56, 0.44, uv.y * 0.92 - uv.x * 0.18);
  vec3 barkDark = c0 * 0.38;
  vec3 barkMid = c0 * 0.84;
  vec3 barkBase = mix(barkDark, barkMid, lightSide);
  vec3 barkTextured = mix(barkBase * 0.70, mix(c0, c1, 0.30), grainRidge * 0.62 * grainStrength);
  // Subtle bark knot ring highlight.
  float knotRing = stroke(knotR - 0.10, 0.025) * (1.0 - inHollow) * body;
  barkTextured = mix(barkTextured, c0 * 0.42, knotRing * 0.55);

  // Lit cut-heartwood rim bevel framing the carved hollow opening so the mouth reads crisply.
  float rimW = max(0.068, 1.45 * max(PIXEL, px));
  float cavRim = stroke(dHollow + rimW * 0.25, rimW * 0.50) * body;
  vec3 col = mix(barkTextured, mix(c1, c0, 0.18), clamp(cavRim * 0.90, 0.0, 1.0));

  // Damp mossy patches clinging to the rugged left bark ridge and the wet underside of the spill lip (c2 accent).
  float mossPatch = smoothstep(-0.12, 0.40, uv.y) * (1.0 - smoothstep(-0.45, 0.30, uv.x)) * (1.0 - inHollow);
  float mossTex = smoothstep(0.34, 0.70, vnoise(uv * 5.8 + vec2(fract(PLAY * 5.3), 1.9)));
  float wetLip = (1.0 - smoothstep(0.04, 0.32, length(uv - (lipPos + vec2(-0.04, -0.04))))) * (1.0 - inHollow * 0.45);
  col = mix(col, mix(c2, c1, 0.18), clamp(mossPatch * mossTex * 0.78 + wetLip * 0.65, 0.0, 1.0));

  // Deep shaded inner bark cavity wall behind the brimming pool.
  float cavShade = smoothstep(-0.18, 0.24, uv.y - 0.10);
  vec3 innerWall = mix(c0 * 0.30, c0 * 0.54, cavShade);
  col = mix(col, innerWall, inHollow * 0.94);

  // Clean outer silhouette: subtle halo in soft themes, crisp ink outline in flat themes.
  float softHalo = EDGE * 0.16 * halo(max(dOuterCarved, 0.0), 0.10) * (1.0 - smoothstep(0.88, 0.97, length(uv)));
  float a = max(body, softHalo);
  vec3 rgb = mix(c0, inked(col, dOuterCarved), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * The brimming liquid pool filling the bark hollow cavity and bulging smoothly over the right spill lip
 * at uv (0.68, -0.14). Loops seamlessly with integer cycles over U.
 * Coloured with c0 (primary liquid), c1 (core glossy meniscus) and c2 (accent overflow swell).
 */
export const hollowBrim = defineShape({
  name: 'hollow-brim',
  about: 'Brimming liquid meniscus filling the hollow and spilling in a curved glossy tongue over the lip.',
  params: { lipX: 0.68, lipY: -0.14, wave: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float pulse = (1.0 - 0.55 * p_calm) * 0.02 * sin(U * 12.5663706);

  // Main brimming oval meniscus sitting snugly inside the bark hollow.
  vec2 poolQ = uv - vec2(-0.10, 0.13);
  float dPool = (length(vec2(poolQ.x / (0.52 + pulse), poolQ.y / (0.205 + pulse * 0.6))) - 1.0) * 0.30;

  // Curved overflow tongue bulging over the right lip notch into the thin stream.
  vec2 lipPos = vec2(p_lipX, p_lipY);
  vec2 tA = vec2(0.18, 0.07);
  vec2 tB = lipPos + vec2(0.06, -0.02);
  vec2 tBa = tB - tA;
  float t = clamp(dot(uv - tA, tBa) / max(dot(tBa, tBa), 1e-4), 0.0, 1.0);
  vec2 spine = tA + tBa * t + vec2(0.0, 0.055 * sin(t * 3.1415926));
  float tongueR = mix(0.13, 0.074, t) + 0.010 * sin((t * 2.0 - U * 2.0) * 6.2831853) * (1.0 - p_calm);
  float dTongue = length((uv - spine) * vec2(1.0, 1.28)) - tongueR;

  // Smooth union so the pool flows seamlessly into the overflowing lip tongue.
  float k = 0.085;
  float h = clamp(0.5 + 0.5 * (dTongue - dPool) / k, 0.0, 1.0);
  float d = mix(dTongue, dPool, h) - k * h * (1.0 - h);

  float body = fill(d);

  // Flowing ripples creeping toward the right spill lip (2 full cycles per period).
  float flowCoord = (uv.x * 4.4 + length(uv - vec2(-0.18, 0.13)) * 3.2) - U * 2.0;
  float ripple = 0.5 + 0.5 * cos(flowCoord * 6.2831853);
  float waveStrength = clamp(p_wave, 0.2, 2.0);
  float crest = mix(step(0.75, ripple), smoothstep(0.58, 0.92, ripple), EDGE) * smoothstep(0.0, 0.14, -d);

  // Convex specular meniscus highlight near the upper-front pool rim and lip crest bulge.
  float specArc = fillw(length(vec2((uv.x + 0.15) / 0.34, (uv.y - 0.19) / 0.065)) - 1.0, 0.10);
  float lipGlint = fillw(length((uv - (lipPos + vec2(-0.08, 0.05))) * vec2(1.0, 1.7)) - 0.12, 0.10);

  // Rich liquid shading: deeper near back wall, bright c0 pool, c2 ripple crests, c1 specular meniscus.
  float depthShade = (1.0 - smoothstep(-0.14, 0.28, uv.y));
  vec3 col = mix(c0 * 0.76, c0, depthShade);
  col = mix(col, c2, clamp(crest * 0.64 * (0.55 + 0.35 * waveStrength), 0.0, 0.88));
  col = mix(col, c1, clamp(max(specArc * 0.82, lipGlint * 0.92), 0.0, 1.0));

  float edgeW = max(0.036, 1.2 * max(PIXEL, px));
  float rimSheen = stroke(d + edgeW * 0.4, edgeW * 0.45);
  col = mix(col, mix(c2, c1, 0.5), clamp(rimSheen * 0.58, 0.0, 1.0));

  float softGlow = EDGE * 0.42 * (1.0 - 0.4 * p_calm) * halo(max(d, 0.0), 0.14) * (1.0 - smoothstep(0.86, 0.96, length(uv)));
  float a = max(body, softGlow);
  vec3 rgb = mix(c0, inked(col, d), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * An elliptical catch pool at the bottom of the falling stream: deeper c1 outer basin, luminous c0 inner pool,
 * two staggered expanding c2 concentric ripple rings that thin cleanly to zero before resetting (zero flat ghosts),
 * and a lively impact meniscus collar where the thin stream enters. Loops seamlessly twice per period.
 */
export const streamPool = defineShape({
  name: 'stream-pool',
  about: 'Elliptical catch pool with deeper rim, two staggered expanding ripple rings and a pulsing stream impact bead.',
  params: { radius: 0.78, rippleWidth: 0.072, wave: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float seedOff = fract(PLAY * 9.31) * 6.2831853;
  float ang = atan(uv.y, uv.x);
  float r = length(uv);

  // Organic puddle shoreline so it reads as a natural forest catch pool.
  float shore = p_radius + 0.044 * sin(ang * 3.0 + seedOff) + 0.024 * cos(ang * 5.0 - seedOff * 0.6);
  float dPool = r - shore;
  float body = fill(dPool);

  // Radial pool shading from rich c0 inner pool to deeper c1 shoreline.
  float rNorm = clamp(r / max(shore, 0.01), 0.0, 1.0);
  vec3 col = mix(c0 * 0.92, c1 * 0.72, smoothstep(0.14, 0.94, rNorm));

  // Two staggered expanding ripple rings centred on the stream impact spot at (0, 0.06).
  vec2 spot = vec2(0.0, 0.06);
  float dist = length(uv - spot);
  float speedMul = p_calm > 0.5 ? 1.0 : 2.0;
  float ph1 = fract(U * speedMul);
  float ph2 = fract(U * speedMul + 0.5);
  float maxR = p_radius * 0.86;
  float r1 = 0.07 + maxR * ph1;
  float r2 = 0.07 + maxR * ph2;

  float wBase = p_rippleWidth * (0.72 + 0.34 * clamp(p_wave, 0.3, 2.0));
  float w1 = wBase * (1.0 - smoothstep(0.50, 0.85, ph1));
  float w2 = wBase * (1.0 - smoothstep(0.50, 0.85, ph2));
  float ring1 = stroke(dist - r1, max(w1 * 0.52, 1.05 * PIXEL)) * step(1.05 * px, w1);
  float ring2 = stroke(dist - r2, max(w2 * 0.52, 1.05 * PIXEL)) * step(1.05 * px, w2);
  float rings = max(ring1, ring2) * body;

  // Pulsing central impact splash collar right where the thin stream pierces the water.
  float beadR = 0.13 + 0.032 * (1.0 - 0.6 * p_calm) * sin(U * 12.5663706);
  float bead = fillw(dist - beadR, 0.12) * body;
  float innerCore = fillw(dist - beadR * 0.52, 0.08) * body;

  // High-contrast c2 ripples and glowing central impact collar; crisp rim shine.
  float rimW = max(0.052, 1.25 * max(PIXEL, px));
  float rimBand = stroke(dPool + rimW * 0.45, rimW * 0.44) * body;
  col = mix(col, c2, clamp(rings * 0.96, 0.0, 1.0));
  col = mix(col, mix(c0, c2, 0.5), clamp(rimBand * 0.68, 0.0, 1.0));
  col = mix(col, c2, clamp(bead * 0.85, 0.0, 1.0));
  col = mix(col, mix(c2, c0, 0.35), clamp(innerCore * 0.9, 0.0, 1.0));

  float softGlow = EDGE * 0.38 * (1.0 - 0.45 * p_calm) * halo(max(dPool, 0.0), 0.14) * (1.0 - smoothstep(0.88, 0.97, r));
  float a = max(body, softGlow);
  vec3 rgb = mix(c0, inked(col, dPool), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
