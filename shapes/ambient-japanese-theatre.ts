// A stage mask seen from the front, for the brightening tilt of a Noh mask (ambient.japanese-theatre): an oval face
// with a narrower chin, arched brows, eye slits, a nose line and a small mouth. As `tilt` grows the whole face is
// tipped up: the features ride higher, the eyes arch and the mouth lifts, so the same mask changes from calm to
// bright. A lamp at angle `light` models the face as a smooth swell, so the shadow sits on the side away from it.
//
// Nothing reads T or SEED: the sway is driven from the effect through `tilt` and `light`, so a loop has no seam.
import { defineShape } from '../core/define.ts';

/** Distance to the segment from a to b. */
const SEG = `
float noSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

export const nohMask = defineShape({
  name: 'noh-mask',
  about:
    'A front-on stage mask: c0 the face where the lamp falls, c1 its shaded side and the ink of its brows, eyes, nose and ' +
    'mouth. `tilt` (0 to 1) tips it up, `smile` arches the eyes and lifts the mouth, `light` (radians, 0 from above, ' +
    'positive from the right) turns the lamp and `shade` (0 to 1) deepens the shadow.',
  params: { tilt: 0, smile: 0.3, light: 0.5, shade: 0.6 },
  thin: '',
  glsl: `${SEG}
vec4 shape(vec2 uv) {
  // The face: an oval whose chin is narrower than its brow.
  float taper = 1.0 - 0.26 * (1.0 - smoothstep(-0.7, -0.05, uv.y));
  vec2 q = vec2(uv.x / (0.5 * taper), uv.y / 0.74);
  float d = (length(q) - 1.0) * 0.42;

  // Light: the face is a swell, tipped back as the mask tilts up, lit by a lamp at angle p_light.
  vec3 n = vec3(q, sqrt(max(1.0 - dot(q, q), 0.0)));
  n.yz = rot2(-0.45 * p_tilt) * n.yz;
  vec3 L = normalize(vec3(sin(p_light) * 0.75, cos(p_light) * 0.55, 0.7));
  float lit = clamp(dot(n, L) * 0.5 + 0.5, 0.0, 1.0);
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  float tone = mix(smoothstep(0.25, 0.9, lit), step(0.62, lit), cel);
  vec3 rgb = mix(c0, mix(c1, c0, tone), p_shade);

  // Features ride up the face as it tips.
  vec2 f = uv - vec2(0.0, 0.11 * p_tilt);
  float k = (0.4 + 1.6 * p_smile) * 3.0;
  float dx = abs(f.x) - 0.19;
  float eyeY = 0.12 - k * dx * dx * 0.25;
  float eye = max(abs(f.y - eyeY) * 0.8 - 0.026, abs(dx) - 0.14);
  float browY = 0.27 + 0.05 * p_tilt - 1.4 * dx * dx;
  float brow = max(abs(f.y - browY) * 0.9 - 0.016, abs(dx) - 0.15);
  float nose = noSeg(f, vec2(0.0, 0.07), vec2(0.0, -0.1)) - 0.015;
  float mouthY = -0.34 + (1.2 + 7.0 * p_smile) * f.x * f.x;
  float mouth = max(abs(f.y - mouthY) * 0.8 - 0.017, abs(f.x) - 0.11);
  float ink = fillw(min(min(eye, brow), min(nose, mouth)), 0.08);
  rgb = mix(rgb, c1 * 0.3, ink);

  return vec4(inked(rgb, d), max(fillw(d, 0.3), EDGE * 0.2 * halo(max(d, 0.0), 0.08)));
}`,
});
