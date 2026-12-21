import { defineShape } from '../core/define.ts';

// A round screw-top lid seen from a three-quarter angle, foreshortened to an ellipse by `squash`. The face pattern
// (fluted rim, pressed rings, central boss, pull tab) turns with `spin`; `gleam` sweeps the specular streak along the
// face; `turn` cross-fades from the stamped top to the plain concave underside. Everything is drawn inside 0.84 of
// the quad so the pull tab and the softened edge never clip on the quad border.
export const jarLid = defineShape({
  name: 'jar-lid',
  about: 'A round metal screw-top jar lid seen at an angle, with a fluted rim, pressed rings, a central boss and a pull tab.',
  params: { squash: 0.46, rim: 0.11, spin: 0.4, gleam: -0.35, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv / 0.84;
  float sq = max(p_squash, 0.18);
  float cs = cos(p_spin), sn = sin(p_spin);
  // Un-squashed screen point, and the same point in the lid's own plane turned by spin.
  vec2 plane = vec2(w.x, w.y / sq);
  vec2 lp = vec2(plane.x * cs + plane.y * sn, -plane.x * sn + plane.y * cs);
  float r = length(plane);
  float ang = atan(lp.y, lp.x);
  // Pull tab riding on the rim at lid angle 0, turned with the same spin.
  vec2 tabC = vec2(0.915 * cs, 0.915 * sn);
  float dtab = length(plane - tabC) - 0.17;
  float d = min(r - 0.94, dtab) * 0.84;
  float inner = 0.94 - p_rim;
  float lit = clamp(0.54 - 0.42 * uv.x - 0.5 * uv.y, 0.0, 1.0);

  // Stamped top face.
  vec3 top = mix(c1, c0, smoothstep(0.02, 0.86, lit));
  float groove = min(abs(r - 0.68) - 0.026, abs(r - 0.5) - 0.021);
  top = mix(top, c1, 0.82 * fillw(groove, 0.055));
  top = mix(top, c0, 0.6 * fillw(abs(r - 0.698) - 0.008, 0.045));
  float boss = r - 0.32;
  vec3 knob = mix(c1, c2, 0.42 + 0.58 * smoothstep(0.05, 0.85, lit));
  knob = mix(knob, c0, 0.6 * fillw(abs(r - 0.2) - 0.015, 0.045));
  top = mix(top, knob, fillw(boss, 0.07));

  // Concave underside, shown when the lid flips.
  vec3 under = mix(c1, c0, 0.42 * smoothstep(0.1, 0.85, lit) + 0.12);
  under = mix(under, c1, fillw(r - 0.58, 0.12));
  under = mix(under, c2, 0.4 * fillw(abs(r - 0.36) - 0.024, 0.06));
  vec3 panel = mix(top, under, p_turn);

  // Diagonal sheen across the face.
  float sweep = w.x * 0.78 + w.y * 0.63 - p_gleam;
  panel = mix(panel, c2, 0.86 * fillw(abs(sweep) - 0.092, 0.12));
  panel = mix(panel, c0, 0.68 * fillw(abs(sweep + 0.21) - 0.026, 0.055));

  // Fluted rolled rim, and the crease where it folds into the panel.
  float flute = 0.5 + 0.5 * cos(ang * 26.0);
  float rimBand = smoothstep(inner - 0.02, inner + 0.02, r);
  vec3 rimCol = mix(c1, c0, 0.14 + 0.46 * lit + 0.3 * flute);
  rimCol = mix(rimCol, c2, 0.62 * fillw(abs(r - (inner + 0.028)) - 0.016, 0.055));
  rimCol = mix(rimCol, c1, 0.7 * fillw(abs(inner) - 0.014, 0.05));
  vec3 col = mix(panel, rimCol, rimBand);

  // Pull tab in the rim's metal, a little brighter where it meets the light.
  vec3 tabCol = mix(c1, c0, 0.3 + 0.48 * lit);
  tabCol = mix(tabCol, c1, 0.55 * fillw(abs(dtab + 0.05) - 0.018, 0.05));
  col = mix(col, tabCol, fillw(dtab, 0.055));
  return vec4(inked(col, d), fillw(d, 0.75));
}`,
});
