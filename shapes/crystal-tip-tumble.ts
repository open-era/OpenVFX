import { defineShape } from '../core/define.ts';

/** The same broken edge bounds both halves, before and after the point comes loose. */
export const cleftPrism = defineShape({
  name: 'cleft-prism',
  about: 'A pointed mineral prism with rolling facets and a matching fractured socket.',
  params: { socket: 0, ridge: 0, roll: 0, crack: 0, crown: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float seam = 0.105 * x + 0.17 * max(0.0, 1.0 - abs(x + 0.28) * 2.7)
             - 0.11 * max(0.0, 1.0 - abs(x - 0.31) * 3.6);
  float root = p_socket;
  float cut = mix(-0.72, 0.72, root) + seam;
  float edge = (cut - y) * (1.0 - 2.0 * root) - 0.052 * (1.0 - smoothstep(0.0, 0.15, U));
  float h = clamp((y - p_crown) / (0.92 - p_crown), 0.0, 1.0);
  float apex = 0.13 + p_ridge;
  float side = abs(x - apex * h) - 0.82 * (1.0 - h);
  float point = max(side, y - 0.92);
  float foot = max(abs(x) - 0.82, -0.88 - y + 0.32 * abs(x + 0.12));
  float d = max(edge, mix(point, foot, root));

  // The front ridge walks across the prism as it rolls about its long axis.
  float ridge = p_ridge + 0.29 * sin(p_roll);
  float cap = (1.0 - root) * max(0.0, y - p_crown + 0.24 - 0.30 * abs(x - ridge));
  float spine = mix(ridge, apex, clamp(cap / (1.16 - p_crown), 0.0, 1.0));
  float panel = x - spine;
  float rim = mix(1.0 - h, 1.0, root);
  float gleam = 0.5 + 0.5 * cos(p_roll);
  vec3 left = mix(c0, c2, 0.14 + 0.55 * gleam);
  vec3 right = mix(c1, c0, 0.12 + 0.33 * (1.0 - gleam));
  vec3 col = mix(left, right, step(0.0, panel));
  if (x < mix(-0.56 + 0.16 * ridge, apex, 1.0 - rim)) col = c1;
  if (x > mix(0.6 + 0.2 * ridge, apex, 1.0 - rim)) col = mix(c0, c2, 0.28);
  if (cap > 0.0) {
    col = panel < 0.0 ? mix(c2, c0, 0.28) : mix(c0, c1, 0.18);
    if (panel > 0.39 * rim) col = c1;
  }
  float plane = mix(0.28 + 0.25 * x, 0.34 - 0.22 * x, root);
  float opening = smoothstep(0.07, 0.17, U);
  if (edge > -plane) col = mix(col, panel < 0.0 ? c1 : c2, 0.65 * opening);
  float shine = stroke(panel, 0.042) * smoothstep(0.04, 0.34, rim);
  float glint = 1.0 - smoothstep(0.0, 0.18, abs(y + 0.47 * x - 0.85 * sin(p_roll)));
  col = mix(col, c2, 0.74 * shine + 0.23 * glint);
  col = mix(col, c2, p_crack * stroke(edge, 0.18));
  return vec4(inked(col, d * 1.5), fillw(d, 0.34));
}`,
});
