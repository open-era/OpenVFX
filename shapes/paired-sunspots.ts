// Shapes for the paired-sunspots effect: a granular stellar photosphere disc, a dark umbral disc and the
// luminous rim that rings it (striated penumbra, hot core ring and soft bloom).
import { defineShape } from '../core/define.ts';

/** A glowing solar disc with drifting convection granules and a soft corona edge. */
export const solarSurface = defineShape({
  name: 'solar-surface',
  about: 'A bright granular stellar disc with slowly drifting convection cells and a soft corona halo.',
  params: { radius: 0.86, granule: 10.5, drift: 1, glow: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = U * 6.2831853;
  // Convection cells drift slowly around the disc over the loop, so the repeat has no seam.
  vec2 q = rot2(turn * 0.06 * p_drift) * uv;
  q += vec2(cos(turn + 1.3), sin(turn + 1.3)) * 0.045 * p_drift;
  float n1 = fbm(q * p_granule + vec2(3.1, 7.4));
  float n2 = vnoise(q * p_granule * 2.4 + vec2(cos(turn), sin(turn)) * 0.5 + 11.0);
  float g = clamp(n1 * 0.82 + n2 * 0.46 - 0.22, 0.0, 1.0);
  g = smoothstep(0.1, 0.86, g);
  // Cool lanes in the shade (c1), granules in the body colour (c0), hot flecks in the accent (c2).
  vec3 col = mix(c1, c0, g);
  col = mix(col, c2, smoothstep(0.66, 1.0, g) * 0.78);
  // Round body: brighter toward the limb, a touch shaded at the very edge.
  col *= mix(0.84, 1.16, smoothstep(0.0, 0.72, r)) * (1.0 - 0.24 * smoothstep(0.7, 1.0, r));
  float d = r - p_radius;
  float body = fill(d);
  float corona = EDGE * p_glow * halo(max(d, 0.0), 0.14);
  float alpha = max(body, corona);
  vec3 coronaCol = mix(c0, c2, 0.45);
  vec3 rgb = mix(coronaCol, inked(col, d), clamp(body / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

/** A dark umbral disc with an irregular seeded outline and a slightly warmer heart edge. */
export const sunspotUmbra = defineShape({
  name: 'sunspot-umbra',
  about: 'A dark sunspot umbra with an irregular lobed outline and a deep dark heart.',
  params: { radius: 0.645, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float wob = 1.0 + 0.06 * vnoise(vec2(a * 1.6 + p_seed, p_seed * 3.1))
                  + 0.035 * vnoise(vec2(a * 3.8 + 5.0, p_seed * 1.7 + 2.0));
  float edge = p_radius * wob;
  float d = r - edge;
  float rr = clamp(r / max(edge, 1e-4), 0.0, 1.4);
  // Deepest shade at the heart, warming very slightly toward the penumbra.
  vec3 col = mix(c0 * 0.16, c0, smoothstep(0.08, 0.94, rr));
  col = mix(col, c1 * 0.55, smoothstep(0.74, 1.0, rr) * 0.38);
  return vec4(inked(col, d), fill(d));
}`,
});

/** The glowing rim around a sunspot: striated penumbra band, hot core ring and outer bloom. */
export const sunspotRim = defineShape({
  name: 'sunspot-rim',
  about: 'A luminous rim around a sunspot: striated penumbra, a hot core ring that brightens with heat, and a soft bloom.',
  params: { umbra: 0.36, radius: 0.56, width: 0.08, glow: 0.75, heat: 0.5, seed: 0, streaks: 20 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float turn = U * 6.2831853;
  // Same lobed outline as the umbra it rings.
  float wob = 1.0 + 0.06 * vnoise(vec2(a * 1.6 + p_seed, p_seed * 3.1))
                  + 0.035 * vnoise(vec2(a * 3.8 + 5.0, p_seed * 1.7 + 2.0));
  float rIn = p_umbra * wob;
  float rc = p_radius * wob;
  float hw = p_width;
  // Penumbra band between the umbra edge and the rim ring, and the rim ring itself.
  float dPen = max(rIn - r, r - (rc - hw));
  float dRing = abs(r - rc) - hw;
  // Radial striations along the penumbra, shimmering slowly over the loop.
  float s1 = 0.5 + 0.5 * sin(a * p_streaks + 5.0 * vnoise(vec2(a * 2.3, p_seed * 1.3 + 4.0)) + turn + p_seed);
  float s2 = 0.5 + 0.5 * sin(a * (p_streaks * 2.0) - p_seed * 3.0 - turn);
  vec3 penCol = mix(c2 * 0.42, c0, 0.28 + 0.64 * (s1 * 0.72 + s2 * 0.28));
  penCol = mix(penCol, c1, 0.18 * s2);
  float aP = fill(dPen);
  float aR = fill(dRing);
  // Hot core line in the middle of the rim ring; heat pushes it toward the hottest colour.
  float x = clamp(abs(r - rc) / max(hw, 1e-4), 0.0, 1.0);
  vec3 rimCol = mix(c1, c0, smoothstep(0.15, 1.0, x) * (1.0 - 0.55 * p_heat));
  float bloom = EDGE * p_glow * (0.5 + 0.5 * p_heat) * halo(max(dRing, 0.0), hw * 1.9 + 0.035);
  float solidA = max(aP, aR);
  vec3 solid = mix(inked(penCol, dPen), rimCol, aR);
  float alpha = max(solidA, bloom);
  vec3 rgb = mix(rimCol, solid, clamp(solidA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});
