// Shapes for pickup.gem: a long, slender four-point cut-crystal star glint whose four rays
// retract independently (`gemGlint`), and a sharp expanding cut-diamond shock frame (`gemFacet`).
// Both use c0/c1/c2 for roles and gate soft halos by EDGE so toon and pixel draw crisp flat facets.
import { defineShape } from '../core/define.ts';

/**
 * A long, thin four-point cut-crystal star glint with independent ray lengths (rayR, rayU, rayL, rayD),
 * split-bevel facet shading (c0 lit bevel, c1 shaded bevel, c2 hot ridge and centre table), and optional
 * short diagonal facets.
 */
export const gemGlint = defineShape({
  name: 'gem-glint',
  about: 'A sharp four-point cut-stone star glint with independently shrinking rays and two-tone crystal bevels.',
  params: {
    rayR: 0.78,
    rayU: 0.84,
    rayL: 0.78,
    rayD: 0.84,
    waist: 0.11,
    core: 0.18,
    diag: 0.24,
    tilt: 0,
  },
  glsl: `float gemRay(vec2 p, float len, float w) {
  float ok = step(0.018, len);
  float l = max(len, 0.018);
  // Keep each shrinking ray slender (never wider than 0.42x its remaining length) and bounded in y.
  float hw = min(max(w, 0.008), l * 0.42);
  vec2 n = normalize(vec2(hw, l));
  float d = max(max(dot(vec2(p.x - l, abs(p.y)), n), -p.x - hw * 0.5), max(p.x - l, abs(p.y) - hw));
  return mix(9.0, d, ok);
}
vec4 shape(vec2 uv) {
  vec2 p = rot2(-p_tilt) * uv;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.45, EDGE);
  // Keep rays at least one art pixel wide when live so pixel themes draw unbroken needle lines.
  float w = max(p_waist, PIXEL * 0.75);

  float dR = gemRay(p, p_rayR, w);
  float dL = gemRay(vec2(-p.x, p.y), p_rayL, w);
  float dU = gemRay(vec2(p.y, -p.x), p_rayU, w);
  float dD = gemRay(vec2(-p.y, p.x), p_rayD, w);

  // Small 45-degree crystal secondary facets around the jewel heart.
  vec2 q = rot2(0.7853982) * p;
  float diagW = max(w * 0.58, PIXEL * 0.65);
  float dDiag = min(
    min(gemRay(q, p_diag, diagW), gemRay(vec2(-q.x, q.y), p_diag, diagW)),
    min(gemRay(vec2(q.y, -q.x), p_diag, diagW), gemRay(vec2(-q.y, q.x), p_diag, diagW))
  );

  // Faceted diamond centre stone (L1 rhombus).
  float coreLive = step(0.015, p_core);
  float dDiamond = mix(9.0, (abs(p.x) + abs(p.y)) * 0.7071 - p_core, coreLive);

  float dMain = min(min(dR, dL), min(dU, dD));
  float dAll = min(min(dMain, dDiag), dDiamond);

  float vis = step(0.55 * px, max(max(p_rayR, p_rayL), max(max(p_rayU, p_rayD), p_core)));
  float bodyA = fillw(dAll, 0.25) * vis;

  // Inner hot ridge down each ray spine and the central diamond table facet.
  float ridgeW = max(w * 0.36, PIXEL * 0.45);
  float dRidge = min(
    min(gemRay(p, p_rayR * 0.84, ridgeW), gemRay(vec2(-p.x, p.y), p_rayL * 0.84, ridgeW)),
    min(gemRay(vec2(p.y, -p.x), p_rayU * 0.84, ridgeW), gemRay(vec2(-p.y, p.x), p_rayD * 0.84, ridgeW))
  );
  float dTable = mix(9.0, (abs(p.x) + abs(p.y)) * 0.7071 - p_core * 0.56, coreLive);
  float inCore = fillw(min(dRidge, dTable), 0.16);

  // Cut-stone split bevel: alternating quadrants / half-rays catch lit (c0) vs shaded (c1) facet tones.
  float horiz = step(min(dR, dL), min(dU, dD));
  float litHalf = mix(step(0.0, p.x), step(0.0, p.y), horiz);
  float quadSign = step(0.0, p.x * p.y);
  float facetLit = mix(quadSign, litHalf, step(dMain, min(dDiag, dDiamond) + 0.02));
  vec3 col = mix(c1, c0, facetLit);
  col = mix(col, c2, inCore);

  // Proportional toon ink outline so thin needle tips stay luminous instead of turning black.
  float inkD = dAll * max(1.0, 0.14 / max(w, 1e-4));
  col = inked(col, inkD);

  // Soft radiant crystal halo in glowing themes only (strictly 0 in toon/pixel and inside quad border).
  float quadEdge = (1.0 - smoothstep(0.82, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.97, abs(uv.y)));
  float haloA = soft * 0.65 * halo(max(dAll, 0.0), 0.18) * quadEdge * vis;
  vec3 haloRgb = mix(c1, c0, 0.55);

  float a = bodyA + haloA * (1.0 - bodyA);
  vec3 rgb = (col * bodyA + haloRgb * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * A crisp expanding cut-diamond crystal frame (faceted rhombus with subtle octagonal bevels).
 * Painted in c0 (accent), c1 (core inner highlight) and c2 (secondary shadow facets).
 */
export const gemFacet = defineShape({
  name: 'gem-facet',
  about: 'A sharp cut-diamond outline that expands and thins away geometrically, reading as faceted crystal.',
  params: {
    radius: 0.7,
    width: 0.11,
    tilt: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = rot2(-p_tilt) * uv;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.45, EDGE);

  // Cut-diamond distance: sharp four-point rhombus with slight crystal chamfer at corners.
  float dRhombus = (abs(p.x) + abs(p.y)) * 0.7071;
  float dBox = max(abs(p.x), abs(p.y)) * 0.88;
  float shapeD = max(dRhombus, dBox) - p_radius;

  float halfW = max(p_width * 0.5, 0.0);
  float d = abs(shapeD) - halfW;
  float vis = step(0.55 * px, halfW) * step(0.02, p_radius);
  float bodyA = fillw(d, 0.22) * vis;

  // Inner bright facet highlight and alternating secondary bevel facets.
  float ridge = fillw(abs(shapeD) - halfW * 0.36, 0.14);
  float bevel = step(0.0, p.x * p.y);
  vec3 col = mix(c0, c2, 0.4 * (1.0 - bevel));
  col = mix(col, c1, ridge * 0.68);

  float inkD = d * max(1.0, 0.12 / max(halfW, 1e-4));
  col = inked(col, inkD);

  float quadEdge = (1.0 - smoothstep(0.82, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.97, abs(uv.y)));
  float haloA = soft * 0.55 * halo(max(d, 0.0), 0.14) * quadEdge * vis;

  float a = bodyA + haloA * (1.0 - bodyA);
  vec3 rgb = (col * bodyA + c0 * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
