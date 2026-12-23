import { defineShape } from '../core/define.ts';

// The glowing seam ring around a joint: a thin torn band of light with a hot core line and a soft halo.
// Redrawn in ground space so it lies around the joint in 3D and reads as a circle in the flat view.
export const jointSeam = defineShape({
  name: 'joint-peel-seam',
  about: 'A torn ring seam of light around a joint, with a hot core line and soft halo.',
  params: { wide: 1, tear: 0, open: 0, salt: 0 },
  thin: 'wide',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float wob = 0.028 * (vnoise(vec2(a * 7.0, p_salt)) - 0.5) + 0.012 * (vnoise(vec2(a * 23.0, p_salt + 3.0)) - 0.5);
  float seamR = 0.63 + wob;
  float halfW = max(0.55 * PIXEL, 0.036 + 0.038 * p_wide);
  float radial = abs(r - seamR) - halfW;
  // Gaps where the light film has already lifted off: they widen as the seam opens.
  float cut = vnoise(vec2(a * 13.0 + p_open * 1.7, p_salt + 7.0));
  float gate = 1.0 - p_tear * smoothstep(0.36, 0.7, cut);
  float core = fillw(radial, 0.09);
  float glow = EDGE * 0.5 * halo(max(radial, 0.0), 0.15 + 0.14 * p_wide);
  float rim = smoothstep(-halfW, halfW, r - seamR);
  vec3 paint = mix(c1, c0, rim);
  paint = mix(paint, c2, 0.85 * (1.0 - smoothstep(0.0, 0.013, abs(r - seamR - 0.16 * halfW))));
  float alpha = max(core, glow) * gate;
  float inkD = radial * max(1.0, 0.12 / max(halfW, 1e-4));
  return vec4(inked(paint, inkD), alpha);
  // (seam ring finished)
}`,
});

// One thin sheet of light peeling off the joint: a sliver with its root at the seam that rolls out
// into a fine pointed curl. `arc` and `radius` animate the unfurl, `width` thins it as it dissolves.
export const lightPeel = defineShape({
  name: 'light-peel-sheet',
  about: 'A thin curl of light peeling away: rooted at the bottom, rolling out into a pointed tip.',
  params: { arc: 2.6, radius: 0.64, width: 0.12, side: 1, sway: 0 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.2, -0.16);
  q.x *= p_side;
  float r = length(q);
  float a = atan(q.x, q.y);
  float a0 = -2.42;
  float a1 = a0 + p_arc;
  float s = clamp((a - a0) / max(p_arc, 1e-3), 0.0, 1.0);
  float R = p_radius * (1.0 + 0.06 * sin(s * 3.14159) + 0.035 * p_sway * sin(s * 9.0 + 1.3));
  float prof = (0.42 + 0.58 * smoothstep(0.0, 0.28, s)) * (1.0 - 0.82 * pow(s, 2.1));
  float halfW = max(0.55 * PIXEL, p_width * prof);
  float radial = abs(r - R) - halfW;
  float endCut = max(a0 - a, a - a1) * R;
  float d = max(radial, endCut);
  float across = clamp((r - R) / max(halfW, 1e-4), -1.0, 1.0);
  float lip = smoothstep(0.1, 0.82, across);
  float root = 1.0 - smoothstep(0.0, 0.32, s);
  vec3 paint = mix(c1, c0, 0.38 + 0.42 * across);
  paint = mix(paint, c2, clamp(0.84 * lip + 0.55 * root * (1.0 - 0.45 * abs(across)), 0.0, 1.0));
  float body = fillw(d, 0.16);
  float soft = EDGE * 0.45 * halo(max(d, 0.0), 0.1 + 0.14 * p_width) * (0.45 + 0.55 * (1.0 - s));
  float alpha = max(body, soft);
  return vec4(inked(paint, d * 2.1), alpha);
}`,
});
