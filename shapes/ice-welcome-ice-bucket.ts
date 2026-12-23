// Custom shapes for ice.welcome-ice-bucket: a tapered polished silver hotel ice bucket with ring handles,
// sweeping specular wall reflections and creeping frost, plus a faceted mound of settling ice cubes on the rim.
import { defineShape } from '../core/define.ts';

/**
 * A polished tapered silver hotel ice bucket with twin side ring handles, a flared rim lip, a footed base,
 * creeping chilled frost along its sides, and a sweeping specular glint band across the curved metal walls.
 * c0 is the polished metal vessel body, c1 the chilled frost sheen and rim collar, c2 the bright moving wall glint.
 */
export const silverBucket = defineShape({
  name: 'silver-bucket',
  about: 'A tapered polished silver ice bucket with side ring handles, sweeping metal reflections and frost sheen.',
  params: { sweep: 0.3, shimmer: 1, frost: 0.7, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  if (sc <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  // Tapered bucket body: y in [-0.62, 0.42], half-width widens smoothly from 0.38 at bottom to 0.56 at top rim.
  float yT = clamp((p.y + 0.62) / 1.04, 0.0, 1.0);
  float halfW = mix(0.38, 0.56, yT);
  float dxBody = abs(p.x) - halfW;
  float dyBody = max(p.y - 0.42, -0.62 - p.y);
  float dBody = length(max(vec2(dxBody, dyBody), 0.0)) + min(max(dxBody, dyBody), 0.0) - 0.03;

  // Flared top rim collar lip.
  vec2 rimQ = abs(p - vec2(0.0, 0.42)) - vec2(0.6, 0.055);
  float dRim = length(max(rimQ, 0.0)) + min(max(rimQ.x, rimQ.y), 0.0) - 0.02;

  // Footed hotel pedestal base.
  vec2 footQ = abs(p - vec2(0.0, -0.66)) - vec2(0.43, 0.055);
  float dFoot = length(max(footQ, 0.0)) + min(max(footQ.x, footQ.y), 0.0) - 0.02;

  // Twin side ring handles hanging just below the rim on left and right.
  vec2 hp = vec2(abs(p.x) - 0.59, p.y - 0.14);
  float ringW = max(0.038, PIXEL > 0.0 ? PIXEL * 0.85 : 0.0);
  float dHandle = abs(length(hp) - 0.13) - ringW;

  float dVessel = min(min(dBody, dRim), dFoot);
  float dAll = min(dVessel, dHandle);

  float soft = step(0.2, EDGE);
  float bodyA = fill(dAll);
  float glowA = soft * EDGE * (0.28 + 0.25 * clamp(p_frost, 0.0, 1.5)) * halo(max(dAll, 0.0), 0.18);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.42 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis;

  // Curved metallic shading across x + creeping chilled frost along the lower/middle bucket wall.
  float nx = p.x / max(halfW, 0.1);
  float frostBand = clamp(p_frost, 0.0, 2.0) * (1.0 - smoothstep(0.12, 0.95, yT)) * (0.35 + 0.45 * (1.0 - abs(nx) * 0.6));
  // Diagonal specular glint sweeping across the curved metal as ice shifts inside.
  float glintPos = mix(-0.78, 0.78, clamp(p_sweep, 0.0, 1.0));
  float glintW = 0.18 + 0.12 * clamp(p_shimmer, 0.2, 2.0);
  float spec1 = exp(-pow(abs((nx - glintPos - (yT - 0.5) * 0.22) / max(glintW, 0.08)), 2.0));
  // Secondary steady hotel-lamp specular highlight along the left shoulder of the silver wall.
  float spec2 = 0.45 * exp(-pow(abs((nx + 0.44) / 0.2), 2.0));
  float spec = clamp((spec1 * clamp(p_shimmer, 0.2, 2.0) + spec2) * step(dVessel, dHandle + 0.004), 0.0, 1.0);

  vec3 col = mix(c0, c1, clamp(frostBand * 0.65, 0.0, 0.85));
  // Bright rim highlight & moving specular glint flash in c2.
  float isRim = (1.0 - smoothstep(-0.02, 0.02, dRim));
  col = mix(col, c1, isRim * 0.55);
  col = mix(col, c2, clamp(spec * 0.88 + isRim * 0.35, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.11 / max(0.07 * sc, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Faceted mound of crushed ice cubes tumbling and settling snugly along the silver bucket's open rim.
 * Six beveled ice-cube facets slide down from jumbled heights into a resting crystalline pile as p_settle runs 0 -> 1.
 * c0 is the clear ice crystal body, c1 the cool refracted facet tone, c2 the bright sparkling cube edges.
 */
export const settledIcePile = defineShape({
  name: 'settled-ice-pile',
  about: 'A mound of faceted ice cubes that drop, jostle and settle snugly atop the bucket rim.',
  params: { settle: 1, shimmer: 1, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  if (sc <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  float set = clamp(p_settle, 0.0, 1.0);
  float jostle = (1.0 - set);
  float dMin = 9.0;
  float facetTone = 0.0;
  float glintHot = 0.0;

  // Six crisp beveled ice cubes arranged in a natural mound resting on the bucket rim (centred cleanly inside quad).
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float side = (fi - 2.5) * 0.175;
    float row = mod(fi, 2.0);
    // Resting mound coordinates + initial drop/slide offset before settling, staying well inside uv.y <= 0.78.
    float restX = side * (row > 0.5 ? 0.78 : 1.0);
    float restY = 0.34 + row * 0.12 + (1.0 - abs(side) * 1.4) * 0.05;
    float drop = jostle * jostle * (0.22 + 0.09 * mod(fi * 1.7 + PLAY * 3.0, 1.0));
    float slide = jostle * 0.09 * sin(fi * 2.4 + PLAY * 6.2831853);
    vec2 center = vec2(restX + slide, restY + drop);

    float ang = (fi * 0.52 - 1.2) + jostle * (fi - 2.5) * 0.35;
    vec2 q = rot2(ang) * (p - center);
    float halfC = mix(0.11, 0.09, row) * (0.85 + 0.15 * set);
    vec2 b = abs(q) - vec2(halfC, halfC * 0.92);
    float dCube = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.024;
    if (dCube < dMin) {
      dMin = dCube;
      facetTone = smoothstep(-halfC, halfC, q.x + q.y * 0.6);
      // Facet edge highlight flashes brightly while cubes are still sliding against each other.
      float edgeGlow = (1.0 - smoothstep(0.0, 0.07, abs(dCube + 0.03)));
      float flash = 0.35 + 0.65 * clamp(p_shimmer, 0.2, 2.0) * (0.35 + 0.65 * sin(fi * 2.1 + set * 9.0 + PLAY * 6.283));
      glintHot = edgeGlow * clamp(flash, 0.0, 1.0);
    }
  }

  float soft = step(0.2, EDGE);
  float bodyA = fill(dMin);
  float glowA = soft * EDGE * 0.42 * clamp(p_shimmer, 0.2, 2.0) * halo(max(dMin, 0.0), 0.14);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.28 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis;

  vec3 col = mix(c1, c0, facetTone);
  col = mix(col, c2, clamp(glintHot * 0.9, 0.0, 1.0));

  float inkD = dMin * max(1.0, 0.12 / max(0.065 * sc, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
