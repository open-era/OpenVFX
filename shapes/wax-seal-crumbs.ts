import { defineShape } from '../core/define.ts';

// A pressed wax seal medallion: lobed pool of wax, raised rim, recessed field with a raised
// five-petal blossom mark in the accent, and a lower rim nibbled away as crumbs break off.
export const waxSealCrumbs = defineShape({
  name: 'wax-seal-crumbs',
  about: 'A stamped wax seal medallion whose lower rim is nibbled away as it sheds crumbs, with a pressed blossom mark and a sheen that sweeps across.',
  params: { seed: 1, wear: 0, shine: -1.2, gloss: 0.5 },
  glsl: `float sealLobe(float a, float s) {
  return 0.55 * sin(3.0 * a + s) + 0.32 * sin(5.0 * a - 1.7 * s + 1.1) + 0.16 * sin(7.0 * a + 2.3 * s);
}
float petalAt(vec2 q, float s) {
  return 0.11 + 0.26 * pow(0.5 + 0.5 * cos(5.0 * atan(q.y, q.x + 0.00001) + s * 1.7), 2.5);
}
vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x + 0.00001);
  float r = length(uv);
  float outer = 0.69 + 0.095 * sealLobe(ang, p_seed);
  // The lower rim is eaten upward where the crumbs break away.
  float low = (1.0 - smoothstep(-0.95, 0.55, uv.y));
  float bite = p_wear * low * (0.36 + 0.10 * sin(5.0 * ang + 2.1 * p_seed) + 0.06 * sin(9.0 * ang - p_seed));
  float d = r - (outer - bite);
  float key = clamp(0.5 + 0.5 * (0.72 * uv.y - 0.46 * uv.x), 0.0, 1.0);
  float roll = exp(-42.0 * (d + 0.075) * (d + 0.075));
  float lip = exp(-230.0 * (d + 0.018) * (d + 0.018));
  // Wax pool shading: lit upper left, deeper lower right, a rounded roll along the edge.
  vec3 col = mix(c1, c0, clamp(0.08 + 0.62 * key + 0.34 * roll, 0.0, 1.0));
  // Raised rim band, lighter along the lit side with a shadowed inner edge.
  float rim = smoothstep(0.52, 0.60, r);
  col = mix(col, mix(c0, c1, 0.35 * (1.0 - key)), 0.42 * rim);
  float innerEdge = (1.0 - smoothstep(0.0, 0.018, abs(r - 0.52) - 0.012));
  col = mix(col, c1 * 0.6, 0.42 * innerEdge);
  // Recessed centre field.
  float pond = (1.0 - smoothstep(0.46, 0.50, r));
  col = mix(col, c1, 0.46 * pond);
  // Shadow cast by the raised blossom mark (offset to the lower right).
  float shadow = fillw(length(uv - vec2(0.04, -0.05)) - petalAt(uv - vec2(0.04, -0.05), p_seed) - 0.02, 0.2);
  col = mix(col, c1 * 0.55, 0.5 * shadow * (1.0 - pond * 0.2));
  // Embossed five-petal blossom mark in the accent, brightened on the lit side.
  float petal = petalAt(uv, p_seed);
  float emb = max(fillw(r - petal, 0.2), fillw(r - 0.095, 0.2));
  vec3 raised = c2 * (0.62 + 0.52 * key);
  col = mix(col, raised, emb);
  col = mix(col, c0, 0.28 * emb * lip);
  // Edge bevel: bright lip on the lit side, shadow on the lower right.
  col = mix(col, c0, 0.42 * lip * key);
  col = mix(col, c1 * 0.42, smoothstep(-0.10, 0.0, d) * 0.55);
  // A sheen sweeps across the wax while it gleams.
  float band = uv.x * 0.72 + uv.y * 0.69 - p_shine;
  float sheen = exp(-26.0 * band * band) * p_gloss * (0.45 + 0.55 * key);
  col = mix(col, mix(c0, c2, 0.85), clamp(sheen * 1.25, 0.0, 0.9));
  return vec4(inked(col, d), fillw(d, 0.30));
}`,
});
