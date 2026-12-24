import { defineShape } from '../core/define.ts';

// A spreading meltwater pool on the floor: an irregular wet rim, a broad sheen and two drip ripples.
export const meltPuddle = defineShape({
  name: 'ice-melting-puddle',
  about: 'A wet meltwater pool with an uneven rim, a glossy sheen and expanding drip ripples.',
  params: { grow: 1, ripple: 1, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  // Uneven edge from smooth noise and a slow wobble so the pool reads as liquid, not a disc.
  float wob = vnoise(uv * 2.1 + vec2(PLAY * 13.0 + 2.4, PLAY * 7.0 + 5.1)) - 0.5;
  float rim = 0.78 + 0.14 * wob + 0.04 * sin(uv.y * 3.6 + PLAY * 6.2831853) * cos(uv.x * 2.8 - PLAY * 4.0);
  float edge = max(rim, 0.05) * clamp(p_grow, 0.04, 1.0);
  float d = r - edge;
  float body = fill(d);
  // Deeper wet colour in the middle, paler at the shallow rim.
  vec3 col = mix(c0, c1, 1.0 - smoothstep(0.0, edge, max(r, 0.0)));
  // A broad wet sheen catching the light across the surface.
  float band = abs(uv.x * 0.56 + uv.y * 0.83 + 0.3 - 0.07 * sin(uv.y * 4.0 + PLAY * 5.0));
  float sheen = stroke(band - 0.07, 0.1) * body;
  col = mix(col, c2, sheen * 0.65 * p_gloss);
  // Two drip ripples spreading out from the middle and fading.
  float ph1 = fract(U * 1.5 + PLAY);
  float ph2 = fract(U * 1.5 + PLAY + 0.5);
  float rr = length(uv - vec2(0.05, 0.03));
  float w1 = 0.036 + 0.028 * (1.0 - ph1);
  float ring1 = stroke(rr - (0.07 + 0.52 * ph1), w1) * (1.0 - 0.88 * ph1);
  float ring2 = stroke(rr - (0.07 + 0.52 * ph2), w1 * 0.85) * (1.0 - 0.88 * ph2) * 0.7;
  float rings = max(ring1, ring2) * body * p_ripple;
  col = mix(col, c2, rings);
  return vec4(inked(col, d), body);
}`,
});
