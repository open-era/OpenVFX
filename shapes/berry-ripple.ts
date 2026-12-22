import { defineShape } from '../core/define.ts';

/**
 * A raindrop's ripple on the front face of a round berry. uv covers twenty-five percent more than the berry's unit
 * disc; the shader maps it back onto the disc and lifts it onto the front hemisphere so the ring and its inner echo
 * curve over the surface and vanish at the silhouette, with empty margin to spare inside the quad.
 * hx, hy is the impact point in disc coordinates, radius and width are in radians of surface distance.
 */
export const berryRipple = defineShape({
  name: 'berry-ripple',
  about: 'A wet ripple over a round berry: a bright ring, an inner echo and an impact glint that bend with the surface.',
  params: { hx: 0, hy: 0.36, radius: 0.5, width: 0.26, echo: 0.6, glint: 0 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = uv * 1.25;
  float r = length(b);
  float inside = max(0.0, 1.0 - r * r);
  // Lift the disc onto the front hemisphere of the unit berry so the rings follow its curvature.
  vec3 p = vec3(b, sqrt(inside));
  vec2 h2 = vec2(p_hx, p_hy);
  vec3 h = vec3(h2, sqrt(max(0.0, 1.0 - dot(h2, h2))));
  float ang = acos(clamp(dot(p, h), -1.0, 1.0));
  float px = PIXEL * 1.25;
  float w = max(p_width * 0.5, px * 0.7);
  float ew = max(p_width * 0.21, px * 0.45);
  float d1 = abs(ang - p_radius) - w;
  float d2 = abs(ang - p_radius * 0.62) - ew;
  float clipD = r - 0.992;
  float e1 = fill(max(d1, clipD));
  float e2 = p_echo * fill(max(d2, clipD));
  float gd = length(b - h2) - p_glint * 0.23;
  float g = p_glint > 0.001 ? fillw(gd, 0.26) : 0.0;
  float band = clamp(1.0 - abs(ang - p_radius) / max(w, 1e-4), 0.0, 1.0);
  float band2 = clamp(1.0 - abs(ang - p_radius * 0.62) / max(ew, 1e-4), 0.0, 1.0);
  vec3 ringCol = mix(c0, c1, band * band);
  vec3 echoCol = mix(c0, c1, band2 * band2 * 0.6);
  // Keep the ink outline a sliver of the band as the ring thins, as the shared ring shape does.
  vec3 ringInk = inked(ringCol, d1 * max(1.0, 0.5 / max(p_width, 1e-4)));
  float a = 1.0 - (1.0 - e1) * (1.0 - e2) * (1.0 - g);
  vec3 col = (ringInk * e1 + echoCol * e2 * (1.0 - e1) + c1 * g * (1.0 - e1) * (1.0 - e2)) / max(a, 1e-4);
  // Soft themes get a faint bloom on the ring, kept inside the berry's silhouette.
  float cut = 1.0 - smoothstep(0.97, 0.992, r);
  float bloom = EDGE * 0.5 * cut * halo(max(max(d1, clipD), 0.0), max(w * 2.4, 0.05));
  col = mix(col, ringCol, clamp(bloom / max(a + bloom, 1e-4), 0.0, 1.0));
  a = max(a, bloom);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** A flat expanding ring, such as a puddle ripple on the floor. Keeps a minimum band in pixel themes. */
export const wetRing = defineShape({
  name: 'wet-ring',
  about: 'An expanding circular ring with a soft bloom, for ripples on a flat wet surface.',
  params: { radius: 0.5, width: 0.24, bloom: 0.5, alive: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = max(p_width * 0.5, PIXEL * 1.05 * clamp(p_alive * 3.0, 0.0, 1.0));
  float d = abs(r - p_radius) - w;
  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), w * 2.2 + 0.02));
  float band = clamp(1.0 - abs(r - p_radius) / max(w, 1e-4), 0.0, 1.0);
  float inkD = d * max(1.0, 0.5 / max(p_width, 1e-4));
  return vec4(inked(mix(c0, c1, band), inkD), a);
}`,
});
