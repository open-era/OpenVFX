import { defineShape } from '../core/define.ts';

/** A turned wooden spinning top seen slightly from above: a lathed body, a disc face and a peg knob, with grain that turns. */
export const spinningWoodTop = defineShape({
  name: 'spinning-wood-top',
  about: 'A wooden spinning top with a turning grain, a disc face and a peg knob, its tip white-hot where it grinds.',
  params: { turn: 0, tilt: 0, grain: 8, heat: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float tipY = -0.66;
  float cy = 0.34;
  float rx = 0.58;
  float ry = 0.21;
  float stemY = 0.58;
  float span = cy - tipY;
  // Frame the leaning body about its turning tip.
  float lean = p_tilt * (uv.y - tipY);
  float x = uv.x - lean;
  float xt = uv.x - p_tilt * span;
  // Lathed body silhouette: a convex belly narrowing to the turning tip.
  float t = clamp((uv.y - tipY) / span, 0.0, 1.0);
  float w = rx * pow(sin(t * 1.5707963), 0.82);
  float dBody = max(abs(x) - w, max(tipY - uv.y, uv.y - cy));
  // Flat disc face seen as an ellipse.
  vec2 e = vec2(xt / rx, (uv.y - cy) / ry);
  float rE = length(e);
  float dTop = (rE - 1.0) * ry;
  // Little peg knob on top of the disc.
  float dStem = length(vec2(xt, max(0.0, uv.y - stemY))) - 0.075;
  dStem = max(dStem, cy - 0.02 - uv.y);
  float d = min(min(dBody, dTop), dStem);

  float turn = p_turn;
  float xn = clamp(x / max(w, 1e-4), -1.0, 1.0);
  float phi = asin(xn);
  // Wood grain wrapped round the turning body.
  float g1 = fbm(vec2((phi + turn) * 2.3, uv.y * 3.4 + p_seed * 11.0));
  float band = 0.5 + 0.5 * cos((phi + turn) * p_grain * 1.6 + 0.7 * g1);
  float fibre = 0.5 + 0.5 * cos((phi + turn) * p_grain * 3.2 + 1.4 * vnoise(vec2(uv.y * 6.0, p_seed * 5.0)));
  float mark = exp(-pow(abs(mod(phi + turn + p_seed * 6.2831853, 6.2831853) - 3.1415926), 2.0) * 7.0);
  float key = clamp(0.5 - 0.62 * sin(phi), 0.0, 1.0);
  float shade = clamp(key + 0.2 * cos(phi) - 0.3 * smoothstep(0.86, 1.0, abs(xn)), 0.0, 1.0);
  vec3 wood = mix(c1 * 0.5, c0, 0.3 + 0.55 * shade);
  wood = mix(wood, c0, smoothstep(0.62, 1.0, shade) * 0.8);
  wood *= 0.82 + 0.28 * g1 - 0.14 * smoothstep(0.6, 1.0, band) - 0.16 * smoothstep(0.66, 1.0, fibre);
  wood = mix(wood, c2, mark * 0.6);

  // Turning face: rings, wedges and a painted index wedge.
  float a = atan((uv.y - cy) / ry, xt / rx);
  float rn = clamp(rE, 0.0, 1.0);
  float rings = 0.5 + 0.5 * cos(rn * p_grain * 1.15 + 0.9 * vnoise(vec2(a * 2.0, p_seed * 9.0)));
  float spokes = 0.5 + 0.5 * cos((a - turn) * max(4.0, floor(p_grain * 0.75)) + 1.2 * sin(rn * 5.0));
  float wFace = (1.0 - smoothstep(0.0, 0.32, abs(mod(a - turn + 3.1415926, 6.2831853) - 3.1415926)));
  vec3 face = mix(c0 * 0.62, c0, 0.38 + 0.34 * (0.5 + 0.5 * cos(a + 2.4)));
  face *= 0.82 + 0.26 * rings - 0.24 * smoothstep(0.52, 1.0, spokes);
  face = mix(face, c2, wFace * 0.62 * smoothstep(0.14, 0.4, rn));
  face = mix(face, c0, smoothstep(0.84, 1.0, rn) * 0.45);

  // Peg knob, grain turning round it too.
  float sp = asin(clamp(xt / 0.075, -1.0, 1.0));
  float stemBand = 0.5 + 0.5 * cos((sp + turn) * 5.0);
  vec3 stem = mix(c0 * 0.6, c0, 0.35 + 0.45 * (0.5 + 0.5 * cos(sp + 2.2)));
  stem *= 0.84 + 0.26 * stemBand;

  float inTop = step(rE, 1.0);
  float inStem = step(dStem, 0.0);
  vec3 rgb = mix(wood, face, inTop * (1.0 - inStem));
  rgb = mix(rgb, stem, inStem);
  // White-hot friction at the turning tip.
  float tip = smoothstep(0.24 * (0.5 + 0.5 * p_heat), 0.0, uv.y - tipY);
  rgb = mix(rgb, c0, clamp(tip * p_heat, 0.0, 1.0));
  return vec4(inked(rgb, d * 1.6), fillw(d, 0.2));
}`,
});
