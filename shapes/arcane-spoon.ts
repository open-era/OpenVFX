// A teaspoon seen from the side: a slim handle with a flat paddle end on the left, an oval bowl on the right. It can
// turn about its own long axis (`turn`, in radians): the bowl then narrows to an edge and opens again showing its
// other face, and a bright streak of light slides across it. Coloured with the layer's three colours only.
import { defineShape } from '../core/define.ts';

export const spoon = defineShape({
  name: 'arcane-psychic-spoon',
  about: 'A teaspoon along x, handle to the left, bowl to the right. turn spins it about its own length; shine is the glint on the bowl.',
  params: { turn: 0, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ct = cos(p_turn);
  float st = sin(p_turn);
  float fc = abs(ct);
  float minT = max(0.03, PIXEL * 1.1);

  // The bowl: an ellipse whose height follows the turn, never thinner than a line the theme can draw.
  vec2 bc = vec2(0.5, 0.0);
  vec2 rb = vec2(0.46, max(0.27 * fc, minT));
  vec2 q = (uv - bc) / rb;
  float k0 = length(q);
  float k1 = length(q / rb);
  float db = k0 * (k0 - 1.0) / max(k1, 1e-4);

  // The handle: thin in the middle, a paddle at the far end, a neck where it meets the bowl.
  float hs = 0.6 + 0.4 * fc;
  float hw = (0.03 + 0.045 * (1.0 - smoothstep(-0.95, -0.55, uv.x)) + 0.028 * smoothstep(-0.25, 0.12, uv.x)) * hs;
  hw = max(hw, minT * 0.6);
  float dh = max(abs(uv.y) - hw, max(-0.96 - uv.x, uv.x - 0.14));

  // Smooth union of the two.
  float kk = 0.07;
  float h = clamp(0.5 + 0.5 * (dh - db) / kk, 0.0, 1.0);
  float d = mix(dh, db, h) - kk * h * (1.0 - h);

  // Handle shading: the lower edge deep, a bright line along the top.
  float hv = clamp(uv.y / max(hw, 0.01), -1.0, 1.0);
  vec3 hcol = mix(c0, c1, smoothstep(-0.2, 1.0, -hv));
  hcol = mix(hcol, c2, 0.75 * smoothstep(0.5, 0.95, hv) * (0.4 + 0.6 * p_shine));

  // Bowl shading. Showing its hollow face the rim is deep and the middle bright; showing its back it is one smooth
  // curve, bright on the side the light is on.
  float r = length(q);
  vec3 bcol = ct >= 0.0 ? mix(c0, c1, smoothstep(0.3, 1.0, r)) : mix(c0, c1, smoothstep(-0.7, 0.9, q.y * 0.6 + 0.2 + 0.3 * r));
  // The glint: a streak across the bowl that slides with the turn and swells as the face catches the light.
  float gx = q.x - clamp(st, -1.0, 1.0) * 0.55;
  float g = exp(-gx * gx * 9.0) * (0.35 + 0.65 * smoothstep(0.1, 0.9, abs(st))) * step(r, 0.97) * p_shine;
  bcol = mix(bcol, c2, clamp(g, 0.0, 1.0) * 0.9);
  // A fine rim of light.
  bcol = mix(bcol, c2, 0.5 * smoothstep(0.82, 0.97, r) * (0.3 + 0.7 * p_shine) * step(0.0, ct));

  vec3 col = mix(hcol, bcol, smoothstep(0.0, 1.0, clamp(0.5 + (dh - db) * 12.0, 0.0, 1.0)));
  return vec4(inked(col, d), fill(d));
}`,
});
