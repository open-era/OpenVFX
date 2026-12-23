import { defineShape } from '../core/define.ts';

// A stitched leather footbag, seen face on: curved gores meeting at the two side poles, bright seams and a light glint.
export const footbag = defineShape({
  name: 'kicked-footbag',
  about: 'A round stitched footbag with curved gores, bright seams and a soft highlight.',
  params: { radius: 0.84, panels: 6, twist: 0.55, seam: 0.12, glint: 0.45 },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_radius, 0.0001);
  float r = length(uv);
  float d = r - R;
  vec2 q = uv / R;
  float nz = sqrt(max(0.0, 1.0 - dot(q, q)));
  float rim = clamp(nz, 0.0, 1.0);
  float phi = atan(q.y, nz + 0.16) + p_twist * q.x;
  float cell = phi * p_panels / 6.2831853;
  float idx = floor(cell);
  float f = fract(cell);
  float edge = min(f, 1.0 - f);
  float seamD = edge * (6.2831853 / max(p_panels, 1.0)) * max(r, 0.05) * (0.55 + 0.45 * rim);
  float seam = 1.0 - smoothstep(p_seam * 0.45, p_seam, seamD);
  vec3 base = mix(c0, c1, step(0.5, mod(idx, 2.0)));
  float facing = smoothstep(0.0, 0.8, rim);
  vec3 panel = mix(c1, base, 0.45 + 0.55 * facing);
  vec3 col = mix(panel, c2, seam * 0.95);
  // Small stitched caps where the gores meet at the two poles.
  float pole = max((1.0 - smoothstep(0.05, 0.2, length(q - vec2(0.86, 0.0)))), (1.0 - smoothstep(0.05, 0.2, length(q + vec2(0.86, 0.0)))));
  col = mix(col, c2, pole * 0.85);
  float glint = (1.0 - smoothstep(0.02, 0.3, length(uv - vec2(-0.36, 0.38) * R)));
  col = mix(col, c2, glint * p_glint);
  col = mix(col, c1 * 0.72, (1.0 - facing) * 0.4);
  return vec4(inked(col, d), fill(d));
}`,
});
