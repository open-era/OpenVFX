// Prismatic rotating aegis halo with crisp 4-pointed star facets for buff.invulnerable-star-flash.
import { defineShape } from '../core/define.ts';

/**
 * A luminous, thin halo ring that turns smoothly through a gentle three-colour spectrum (c0, c1, c2) with crisp
 * 4-pointed star-glint facets seated around its circumference. Uses U * p_spin for whole-turn rotation so every loop
 * closes seamlessly. On flat/pixel themes (EDGE < 0.2) it draws a clean cel-shaded spectrum band and sharp star
 * glints that vanish cleanly as one piece with zero grey ghosts.
 */
export const aegisHalo = defineShape({
  name: 'aegis-halo',
  about: 'A luminous turning spectrum halo ring with 4-pointed star-glint facets.',
  params: { radius: 0.65, width: 0.075, stars: 5, spin: 1, glow: 0.8, opacity: 0.9, facet: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = U * p_spin * 6.2831853;
  float ang = atan(uv.y, uv.x) - turn + PLAY * 6.2831853;
  // Gentle 3-colour prismatic cycle around the ring, smoothly looping over 2*pi.
  float t = fract(ang / 6.2831853);
  float s0 = smoothstep(0.0, 0.333, t);
  float s1 = smoothstep(0.333, 0.666, t);
  float s2 = smoothstep(0.666, 1.0, t);
  vec3 prism = mix(c0, c1, s0);
  prism = mix(prism, c2, s1);
  prism = mix(prism, c0, s2);

  // Embedded 4-pointed star facets seated along the halo circumference.
  float n = max(floor(p_stars + 0.5), 3.0);
  float sector = 6.2831853 / n;
  float localA = mod(ang + sector * 0.5, sector) - sector * 0.5;
  float dr = r - p_radius;
  float dt = localA * p_radius;
  // Smooth concave 4-point star distance: crisp cardinal tips, clean pinched waist.
  float starR = min(p_width * (EDGE < 0.2 ? 1.28 : 1.15), 0.095) * p_facet;
  float pinch = EDGE < 0.2 ? 0.68 : 0.92;
  float starD = (abs(dr) + abs(dt)) * 0.64 + sqrt(abs(dr * dt) + 0.00001) * pinch - starR;
  float halfW = p_width * 0.5;
  float ringD = abs(dr) - halfW;
  float d = min(ringD, starD);
  float starMask = (1.0 - smoothstep(-0.015, 0.025, starD));

  float inkD = d * max(1.0, 0.14 / max(halfW, 0.0001));

  if (EDGE < 0.2) {
    float stepUv = min(length(dFdx(uv)), length(dFdy(uv)));
    float minHalf = 0.72 * max(stepUv, PIXEL);
    float vis = step(minHalf, halfW);
    vec3 facetCol = mix(c2, c0, 0.28);
    vec3 flatCol = mix(prism, facetCol, step(starD, ringD));
    float ringCov = stroke(dr, max(halfW, 0.75 * PIXEL));
    float starCov = fill(starD) * step(0.01, p_facet);
    float cov = max(ringCov, starCov) * vis;
    return vec4(inked(flatCol, inkD), cov);
  }

  float body = fill(d);
  // Crisp outer-biased aura around the ring and star glints so the centre stays open for the carrier inside.
  float hollow = smoothstep(max(0.0, p_radius - p_width * 2.4 - 0.06), p_radius - halfW, r);
  float aura = EDGE * 0.48 * p_glow * p_opacity * hollow * halo(max(d, 0.0), p_width * 1.65 + 0.045);
  float facetGlow = EDGE * 0.55 * p_glow * p_facet * halo(max(starD, 0.0), starR * 1.45 + 0.025);
  float a = clamp(max(body * (0.45 + 0.55 * p_opacity), max(aura, facetGlow)), 0.0, 1.0);
  vec3 crest = mix(prism, c2, 0.3 + 0.55 * starMask);
  vec3 col = mix(prism, crest, clamp(body * (0.35 + 0.65 * starMask), 0.0, 1.0));
  return vec4(inked(col, inkD), a);
}`,
});
