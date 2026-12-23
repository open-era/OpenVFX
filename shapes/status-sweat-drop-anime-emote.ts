// Glossy anime sweat drop shape: morphs smoothly from a plump round bead into a classic pointed teardrop with
// volume-preserving jelly wobble, curved cel-shaded meniscus shading and crisp cartoon specular gloss highlights.
import { defineShape } from '../core/define.ts';

export const animeSweatDrop = defineShape({
  name: 'anime-sweat-drop',
  about: 'A glossy cartoon sweat drop that wobbles and stretches from a round bead into a pointed teardrop. c0 main drop body, c1 curved meniscus shadow, c2 specular gloss highlight.',
  thin: '',
  params: {
    /** Base bulb radius as a share of the quad half-size. */
    radius: 0.45,
    /** Teardrop elongation: 0 is a plump round bead, 1 is a pointed anime teardrop. */
    stretch: 0.6,
    /** Horizontal squash/stretch wobble (-0.35..0.35); vertical axis preserves volume. */
    wobble: 0,
    /** Strength and size of the curved specular gloss crescent and bounce dot, 0.25..1.8. */
    gloss: 1,
    /** Soft luminous halo on soft-edged themes. */
    bloom: 0.6,
  },
  glsl: `float sdDropBody(vec2 p, float h, float r1, float r2) {
  p.x = abs(p.x);
  float b = (r1 - r2) / max(h, 1e-4);
  float a = sqrt(max(1.0 - b * b, 1e-4));
  float k = dot(p, vec2(-b, a));
  if (k < 0.0) return length(p) - r1;
  if (k > a * h) return length(p - vec2(0.0, h)) - r2;
  return dot(p, vec2(a, b)) - r1;
}
vec4 shape(vec2 uv) {
  // Volume-preserving jelly wobble around the drop's bulb centre, clamped so extreme wobble never clips the quad.
  float sx = clamp(1.0 + p_wobble, 0.72, 1.34);
  float sy = 1.0 / sx;
  vec2 q = vec2(uv.x / sx, uv.y / sy);

  float st = clamp(p_stretch, 0.0, 1.25);
  float r1 = clamp(p_radius, 0.12, 0.58);
  float r2 = mix(r1, r1 * 0.10, clamp(st, 0.0, 1.0));
  float h = 0.02 + 0.74 * st;
  // Keep the drop centred cleanly in the quad as it stretches into a tear.
  vec2 bodyP = q - vec2(0.0, -0.24 * st);
  // Subtle concave cheek-pinch only once the bead genuinely elongates into a teardrop (keeps the round bead smooth).
  float tearAmt = smoothstep(0.32, 0.92, st);
  float neck = smoothstep(0.08, max(h, 0.18), bodyP.y) * (1.0 - smoothstep(max(h, 0.18), max(h, 0.18) + 0.14, bodyP.y));
  bodyP.x *= 1.0 + 0.20 * tearAmt * neck;

  float d = sdDropBody(bodyP, h, r1, r2);
  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  // Crisp silhouette even on soft themes so the droplet reads as shiny liquid, never a blurry orb.
  float bodyA = fillw(d, 0.26) * edgeFade;
  float glowA = EDGE * p_bloom * 0.36 * halo(max(d, 0.0), 0.16) * edgeFade;
  float a = max(bodyA, glowA);

  // Curved anime meniscus crescent shadow (c1) hugging the lower-right belly of the drop over main body c0.
  vec2 lightCtr = vec2(-0.22 * r1, 0.28 * r1 + 0.14 * st);
  float distLit = length((bodyP - lightCtr) * vec2(0.92, 0.85)) / max(r1, 0.1);
  float shadeBand = mix(step(0.92, distLit), smoothstep(0.55, 1.25, distLit), EDGE);
  float bellyRim = smoothstep(-0.12, 0.02, d) * (1.0 - smoothstep(-0.28, 0.08, bodyP.y));
  vec3 col = mix(c0, c1, clamp(max(shadeBand * 0.8, bellyRim * 0.6), 0.0, 1.0));

  // Crisp upper-left anime specular gloss pill + secondary bounce dot in c2.
  float gScale = clamp(p_gloss, 0.2, 1.8);
  vec2 g1 = bodyP - vec2(-0.34 * r1, 0.12 * r1 + 0.12 * st);
  vec2 g1Rot = rot2(-0.38) * g1;
  float dGloss1 = length(vec2(g1Rot.x * 2.0, g1Rot.y * 0.82)) - (0.15 + 0.075 * gScale) * r1;
  vec2 g2 = bodyP - vec2(-0.39 * r1, -0.26 * r1);
  float dGloss2 = length(g2) - (0.07 + 0.032 * gScale) * r1;
  float dGloss = min(dGloss1, dGloss2);
  float glossMask = fillw(dGloss, 0.14) * step(d, -0.02);
  float glossAmt = clamp(glossMask * (0.72 + 0.28 * clamp(gScale, 0.0, 1.2)), 0.0, 1.0);
  // Subtle lower-left translucent bounce rim.
  float bounce = smoothstep(-0.12, -0.02, d) * (1.0 - smoothstep(-0.35, 0.04, bodyP.y)) * (1.0 - smoothstep(-0.32, 0.18, bodyP.x)) * 0.45 * min(gScale, 1.4);
  col = mix(col, c2, clamp(max(glossAmt, bounce), 0.0, 1.0));

  vec3 outCol = mix(c0, inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
