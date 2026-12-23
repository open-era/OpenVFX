// Shapes for ambient.citrus-peel-spiral: a dimpled citrus fruit with cut pith groove, a short paring blade, and a zest mist fan.
import { defineShape } from '../core/define.ts';

/**
 * A plump dimpled bitter orange with a small top calyx & leaf, and a freshly cut spiral pith groove
 * lengthening around its rind as the paring blade travels.
 */
export const citrusFruitBody = defineShape({
  name: 'citrus-fruit-body',
  about: 'A round dimpled citrus fruit with top stem leaf and a lengthening cut pith groove.',
  params: { cut: 0.5, groove: 1, shrink: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  // Plump slightly oblate citrus fruit body shifted cleanly inside quad margin
  vec2 fq = vec2(q.x * 0.96, (q.y + 0.12) * 1.04);
  float r = length(fq);
  float dFruit = (r - 0.64) * p_shrink;
  float body = fillw(dFruit, 0.45);

  // Cute top calyx nub and paired citrus leaves (c2 secondary), well inside top quad border
  vec2 stemQ = q - vec2(0.0, 0.55);
  float dStem = (length(vec2(stemQ.x * 1.35, stemQ.y * 2.0)) - 0.14) * p_shrink;
  vec2 lq1 = rot2(-0.48) * (q - vec2(-0.24, 0.6));
  float dLeaf1 = (length(vec2(lq1.x * 0.72, lq1.y * 1.85)) - 0.23) * p_shrink;
  vec2 lq2 = rot2(0.4) * (q - vec2(0.18, 0.61));
  float dLeaf2 = (length(vec2(lq2.x * 0.82, lq2.y * 1.95)) - 0.18) * p_shrink;
  float dCrown = min(dStem, min(dLeaf1, dLeaf2));
  float crown = fillw(dCrown, 0.35);

  float dAll = min(dFruit, dCrown);
  float fullBody = max(body, crown);

  // Fine citrus rind dimple pores & spherical shading
  float dimple = vnoise(q * 18.0) * 0.14;
  float lightDot = clamp(1.0 - length(q - vec2(-0.22, 0.1)) * 0.95, 0.0, 1.0);
  float spec = smoothstep(0.62, 0.92, lightDot) * 0.46;

  // Cut pith groove curving across the fruit equator from left (-0.58) to right (+0.58) as p_cut grows
  float gx = (q.x + 0.58) / 1.16;
  float grooveY = -0.22 + 0.22 * sin(gx * 3.14159 - 0.4) - 0.1 * gx;
  float dGrooveY = abs(q.y - grooveY) - (0.042 + 0.028 * p_groove);
  float cutEnd = mix(-0.56, 0.6, clamp(p_cut, 0.0, 1.0));
  float inCut = step(-0.56, q.x) * step(q.x, cutEnd) * body;
  float grooveCov = fillw(dGrooveY * p_shrink, 0.25) * inCut;
  float grooveRim = stroke(dGrooveY * p_shrink, 0.026 * p_shrink) * inCut;

  // Fruit rind (c0 primary), exposed pale pith groove (c1 core), calyx/leaf & groove edge (c2 secondary)
  vec3 rind = c0 * (0.78 + 0.26 * lightDot - dimple);
  rind = mix(rind, c1, spec);
  rind = mix(rind, mix(c1, c0, 0.22), grooveCov * 0.92);
  rind = mix(rind, c2, grooveRim * 0.65);

  vec3 leafCol = c2 * (0.85 + 0.2 * smoothstep(-0.3, 0.2, q.x));
  float isCrown = 1.0 - smoothstep(-0.01, 0.01, dCrown - dFruit);
  vec3 col = mix(rind, leafCol, isCrown * crown);

  vec3 filledRgb = inked(col, dAll * max(1.2, 0.34 / max(p_shrink, 0.25)));

  if (EDGE < 0.2) {
    return vec4(filledRgb, fullBody);
  }
  float edgeFade = 1.0 - smoothstep(0.8, 0.96, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * 0.28 * halo(max(dAll, 0.0), 0.14) * edgeFade;
  float cover = max(fullBody, bloom);
  vec3 haloRgb = mix(c0, c2, isCrown * 0.75);
  vec3 rgb = mix(haloRgb, filledRgb, clamp(fullBody / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * A short curved paring knife (gleaming tapered steel blade + rounded wooden handle & bolster)
 * pointing along +x so it rides cleanly tangent to the citrus cut line.
 */
export const citrusParingBlade = defineShape({
  name: 'citrus-paring-blade',
  about: 'A short paring blade with tapered gleaming edge and rounded stub handle pointing along +x.',
  params: { shrink: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  // Tapered short steel blade on the right (x: -0.05 .. +0.76)
  float bx = clamp((q.x + 0.05) / 0.81, 0.0, 1.0);
  float bladeHalfH = mix(0.18, 0.02, bx * bx);
  float spineCurve = 0.06 * sin(bx * 3.14159);
  float dBlade = max(abs(q.y - spineCurve) - bladeHalfH, max(-q.x - 0.05, q.x - 0.76)) * p_shrink;

  // Rounded stub handle on the left (x: -0.78 .. -0.04)
  vec2 hq = abs(q - vec2(-0.42, 0.01)) - vec2(0.32, 0.14);
  float dHandle = (length(max(hq, 0.0)) + min(max(hq.x, hq.y), 0.0) - 0.07) * p_shrink;

  float dKnife = min(dBlade, dHandle);
  float body = fillw(dKnife, 0.4);
  float isBlade = 1.0 - smoothstep(-0.01, 0.01, dBlade - dHandle);

  // Gleaming edge highlight along the bottom cutting bevel
  float edgeGleam = (1.0 - smoothstep(-0.08, 0.08, q.y - spineCurve)) * isBlade;
  // Bolster band separating handle and blade in accent (c2)
  float bolster = (1.0 - smoothstep(0.03, 0.09, abs(q.x + 0.07))) * body;

  vec3 handleRgb = c0 * (0.82 + 0.24 * smoothstep(-0.18, 0.18, q.y));
  vec3 bladeRgb = mix(mix(c0, c1, 0.52), c1, 0.4 + 0.55 * edgeGleam);
  vec3 col = mix(handleRgb, bladeRgb, isBlade);
  col = mix(col, c2, bolster * 0.85);

  vec3 filledRgb = inked(col, dKnife * max(1.25, 0.36 / max(p_shrink, 0.25)));

  if (EDGE < 0.2) {
    return vec4(filledRgb, body);
  }
  float edgeFade = 1.0 - smoothstep(0.86, 1.0, length(uv));
  float bloom = EDGE * 0.32 * halo(max(dKnife, 0.0), 0.14) * edgeFade;
  float cover = max(body, bloom);
  vec3 rgb = mix(c1, filledRgb, clamp(body / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * A fresh zest oil mist fan spraying outward along +x from the point where the paring blade bites the rind.
 */
export const citrusOilFan = defineShape({
  name: 'citrus-oil-fan',
  about: 'A fan of glistening oil spray streaks and micro-droplets misting off a fresh citrus cut.',
  params: { spread: 0.72, strength: 1, phase: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_strength <= 0.03) return vec4(0.0);
  vec2 q = uv - vec2(-0.55, 0.0);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float inFan = smoothstep(p_spread + 0.08, p_spread - 0.12, abs(ang)) * smoothstep(0.04, 0.18, r) * (1.0 - smoothstep(0.35, 1.38, r));

  // Five lively radial spray rays + bead pulses along the cone
  float rays = abs(fract((ang / max(p_spread, 0.1) + 1.0) * 2.5) - 0.5);
  float rayMask = (1.0 - smoothstep(0.08, 0.24, rays));
  float pulse = 0.55 + 0.45 * sin(r * 14.0 - p_phase * 9.0);

  if (EDGE < 0.2) {
    float solidMist = step(0.18, inFan * rayMask * pulse * p_strength);
    vec3 fc = mix(c0, c1, (1.0 - smoothstep(0.15, 0.95, r)) * 0.55);
    return vec4(fc, solidMist);
  }

  float cover = clamp(inFan * (0.44 + 0.56 * rayMask * pulse) * p_strength, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, (1.0 - smoothstep(0.12, 1.1, r)) * 0.42);
  return vec4(rgb, cover);
}`,
});
