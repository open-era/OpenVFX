// Shapes for ice.crystal-fog-curl: a billowing wreath of cold mist that curls around a central crystal
// (fogWreath, the ordinary fallback of the 3D fog volume and its 2D face), and a faceted crystal cluster
// (crystalPrism, the ordinary fallback of the 3D crystal mesh).
// Everything animated uses whole turns of U so the loop closes without a jump.
import { defineShape } from '../core/define.ts';

/**
 * Cold fog curling around a vertical axis: spiral arms of billowing mist rotating with U, an open eye where
 * the crystal stands, and a soft bank settling on the ground.
 * c0 deep shade between the arms, c1 main mist body, c2 bright wisp crests on the arm spines.
 * `turns` spiral arms per turn, `curl` how strongly the arms billow, `density` how much mist fills the box,
 * `holeX` and `holeY` radii in box units of the clear eye around the crystal, `eyeY` the eye's centre in the
 * box's -1..1 height, `phase` start angle offset 0..1.
 */
export const fogWreath = defineShape({
  name: 'crystal-fog-wreath',
  about: 'A billowing wreath of cold mist spiralling round an open eye, settling into a low bank.',
  params: { turns: 2, curl: 1, density: 1, holeX: 0.3, holeY: 0.5, eyeY: -0.45, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = 6.2831853 * (U + p_phase);
  float ca = cos(a), sa = sin(a);
  vec2 q = vec2(ca * uv.x - sa * uv.y, sa * uv.x + ca * uv.y);
  float er = length(uv);
  float ea = atan(q.y, q.x);
  // Billows live in world-sized coordinates so their puffs stay round while the arms turn.
  vec2 w = q * SIZE * 3.4 + vec2(p_phase * 17.0, p_phase * 9.0);
  float n1 = fbm(w);
  float n2 = fbm(q * SIZE * 6.2 - vec2(3.1, 1.7) + vec2(n1 * 1.3, n1 * 0.8));
  float warp = n2 - 0.47;
  float arms = max(1.0, floor(p_turns + 0.5));
  float f = cos(ea * arms + log(max(er, 0.13)) * 2.9 + warp * 1.6 * p_curl);
  float s = f * 0.92 + (n1 - 0.47) * 1.05 * p_curl;
  float d = (0.44 - (p_density - 1.0) * 0.75 - s) * 0.5;

  // Clear eye where the crystal stands (measured in world units so it fits the cluster), and edges kept
  // well inside the quad so no theme clips against it.
  vec2 wp = (uv - vec2(0.0, p_eyeY)) * SIZE;
  float eye = length(wp / vec2(max(p_holeX, 0.03), max(p_holeY, 0.03)));
  d = max(d, (1.0 - eye) * 0.4);
  d = max(d, (length(uv) - 0.87) * 0.55);
  // Flat foot sitting on the ground line at the bottom of the box.
  d = max(d, (-0.955 - uv.y) * 1.2);

  float lit = clamp(f * 0.5 + (n1 - 0.47) * 1.6 + 0.28, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.08, 0.85, lit));
  col = mix(col, c2, smoothstep(0.5, 0.92, lit) * 0.95);
  if (EDGE < 0.2) return vec4(inked(col, d * 1.5), fillw(d, 0.2));
  float soft = fillw(d, 0.2);
  float glow = EDGE * 0.46 * halo(max(d, 0.0), 0.15);
  return vec4(col, max(soft, glow));
}`,
});

/**
 * A faceted ice crystal cluster standing on its base: a tall central prism with a pointed tip and two angled
 * side spires, lit on the left faces and shaded on the right.
 * c0 bright ridge highlights, c1 main lit faces, c2 shaded faces.
 */
export const crystalPrism = defineShape({
  name: 'crystal-prism-cluster',
  about: 'A tall faceted crystal with two angled side spires, standing on its base.',
  params: { phase: 0, shine: 0 },
  glsl: `float prism(vec2 p, float lean, float x0, float baseY, float topY, float w) {
  vec2 q = p - vec2(x0, baseY);
  float cs = cos(lean), sn = sin(lean);
  q = vec2(cs * q.x + sn * q.y, -sn * q.x + cs * q.y);
  float h = max(topY - baseY, 0.05);
  float body = h * 0.74;
  float halfW = w * mix(1.0, 0.72, clamp(q.y / body, 0.0, 1.0));
  float d = max(abs(q.x) - halfW, max(-q.y, q.y - body));
  // Pointed tip: two sloped faces from the shoulders to the apex.
  float tip = max(abs(q.x) * (h - body) / w - (h - q.y), q.y - h);
  d = min(d, max(tip, max(q.y - h, -q.y + body - 0.06)));
  return d;
}
vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  float dA = prism(uv, 0.0, 0.0, -0.92, 0.9, 0.16);
  float dB = prism(uv, -0.24, -0.19, -0.92, 0.34, 0.11);
  float dC = prism(uv, 0.28, 0.2, -0.92, 0.2, 0.1);
  float d = min(dA, min(dB, dC));
  // Facet planes: left faces catch the light, right faces fall into shade, the spine glows.
  float axis = uv.x + 0.06 * sin(uv.y * 3.0 + ph);
  float facet = smoothstep(-0.02, 0.02, axis);
  vec3 col = mix(c1, c2, facet);
  float ridge = 1.0 - smoothstep(0.0, 0.035, abs(axis));
  col = mix(col, c0, ridge * 0.8);
  // A horizontal frost band and a glint sweep sliding down the faces.
  float band = (1.0 - smoothstep(0.0, 0.05, abs(fract(uv.y * 1.6 - p_shine * 1.4 + ph) - 0.5) - 0.06));
  col = mix(col, c0, band * 0.35);
  if (EDGE < 0.2) return vec4(inked(col, d * 1.4), fillw(d, 0.05));
  float soft = fillw(d, 0.05);
  float glow = EDGE * 0.4 * halo(max(d, 0.0), 0.06);
  return vec4(col, max(soft, glow));
}`,
});
