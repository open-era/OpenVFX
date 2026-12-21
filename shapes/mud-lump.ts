// Shapes for water.mud-lump-dissolve: a mud clod nibbled away by water, and the billowing silt plume it leaves.
import { defineShape } from '../core/define.ts';

/**
 * A rough, lobed mud clod shaded from a lit face (c0) through its wet body (c1) to its underside (c2). `erode` from 0
 * to 1 shrinks it and opens ragged pockets until nothing is left, `rough` sets how broken its rim is, and `phase`
 * turns the lobes.
 */
export const mudLump = defineShape({
  name: 'mud-lump',
  about: 'A rough lobed mud clod in three tones; erode 0..1 eats it raggedly away to nothing, rough sets its broken rim.',
  params: { erode: 0, rough: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_phase) * uv;
  float r = length(q);
  float th = atan(q.y, q.x + 0.00001);
  vec2 sd = vec2(PLAY * 37.13, PLAY * 11.77);
  // Lobed silhouette: an irregular clod, not a disc.
  float lobe = 0.50 + 0.09 * sin(3.0 * th + 0.8) + 0.06 * sin(5.0 * th - 1.4) + 0.04 * sin(7.0 * th + 2.2);
  float rim = (fbm(q * 3.4 + sd) - 0.46) * 0.34 * p_rough;
  float d = r - lobe - rim + p_erode * 0.55;
  // Ragged pockets open across the body as it breaks up, and at erode 1 nothing is left.
  float pockets = fbm(q * 3.2 + sd * 0.71);
  float cut = 1.05 - 1.2 * p_erode;
  float dTot = max(d, (pockets - cut) * 0.5);
  float cov = fill(dTot);
  // Wet body: lit upper-left face (c0), main mass (c1), shaded underside (c2), with coarse grit.
  float form = clamp(0.5 + 0.5 * dot(normalize(q + vec2(0.0001)), vec2(-0.53, 0.85)), 0.0, 1.0);
  float grit = fbm(q * 6.8 + sd * 1.9);
  vec3 col = mix(c2, c1, smoothstep(0.24, 0.7, form + 0.3 * (grit - 0.47)));
  col = mix(col, c0, smoothstep(0.7, 0.96, form + 0.18 * (grit - 0.5)) * 0.9);
  col = mix(col, c2, smoothstep(0.62, 0.8, vnoise(q * 16.0 + sd)) * 0.4);
  return vec4(inked(col, dTot), cov);
}`,
});

/**
 * A suspended silt plume: billowing noise puffs inside a ragged envelope, shaded from a dense core (c2) through the
 * body (c1) to lit wisps (c0). `erode` 0..1 scatters it to nothing, `density` 0.5..1.5 makes it a thin wisp or a
 * thick shroud, and `soft` lets a soft theme draw it see-through.
 */
export const siltCloud = defineShape({
  name: 'silt-cloud',
  about: 'A billowing noise plume of suspended silt that scatters away as erode climbs to 1; density thickens it, soft makes it see-through in soft themes.',
  params: { erode: 0, density: 1, soft: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_phase) * uv;
  float r = length(q);
  vec2 sd = vec2(PLAY * 23.71, PLAY * 8.43);
  // Clumps of silt puffs: broad and fine noise, drifting a little as the plume scatters.
  float big = fbm(q * 3.0 + sd * 0.37 + vec2(0.0, 0.24 * p_erode));
  float fine = fbm(q * 6.2 - sd * 0.21 + vec2(0.18 * p_erode, 0.0));
  float billow = 0.56 * big + 0.44 * fine;
  float rim = 0.8 - 0.3 * (big - 0.47);
  float env = 1.0 - smoothstep(0.18, rim, r);
  float body = billow * env;
  // Density shifts the threshold while the plume is alive; erode climbs past the top of the noise by 1.
  float dens = (p_density - 1.0) * 0.42 * (1.0 - 0.8 * p_erode);
  float thr = mix(0.3, 1.08, p_erode) - dens;
  float d = (thr - body) * 0.45;
  float cov = fill(d);
  float lit = smoothstep(0.36, 0.8, billow + 0.32 * (1.0 - r));
  vec3 col = mix(c2, c1, lit);
  col = mix(col, c0, smoothstep(0.6, 0.92, fine + 0.22 * (1.0 - r)) * 0.5);
  col = inked(col, d);
  return vec4(col, cov * mix(1.0, 0.42, p_soft));
}`,
});
