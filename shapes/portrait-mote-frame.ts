import { defineShape } from '../core/define.ts';

/** A rounded portrait frame edge with corner studs, a travelling sheen and a soft outer aura. */
export const portraitMoteFrame = defineShape({
  name: 'portrait-mote-frame',
  about: 'A rounded portrait frame edge with corner studs and a travelling sheen; c0/c1 alternate around the line and c2 is the bright accent.',
  params: {
    hw: 0.62,
    hh: 0.8,
    corner: 0.08,
    line: 0.016,
    stud: 0.042,
    glow: 0.1,
    bloom: 1,
    phase: 0,
  },
  thin: 'line',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(p_hw - p_corner, p_hh - p_corner);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - p_corner;

  // Location around the frame drives the two-tone line and the bright travelling sheen.
  float ang = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float band = 0.5 + 0.5 * sin((ang * 3.0 + p_phase) * 6.2831853);
  float sh = pow(max(0.0, cos((ang * 2.0 - U) * 6.2831853)), 4.0);
  vec3 base = mix(c0, c1, band);
  vec3 lineCol = mix(base, c2, sh);

  float la = stroke(d, p_line);

  // Four corner studs sit on the rounded corner arc midpoints.
  vec2 cc = vec2(p_hw - p_corner, p_hh - p_corner) + vec2(0.70710678 * p_corner);
  vec2 sq = abs(uv) - cc;
  float dd = abs(sq.x) + abs(sq.y) - p_stud;
  float sa = fillw(dd, 0.12);

  // Soft light only in themes with a soft edge; flat themes keep a crisp solid line and studs.
  float gline = halo(max(abs(d) - p_line, 0.0), p_glow);
  float gstud = halo(max(dd, 0.0), p_stud * 1.8);
  float ga = clamp(EDGE * p_bloom * (gline + 0.55 * gstud), 0.0, 1.0);

  float a = max(max(la, sa), ga);
  vec3 gcol = mix(c1, c2, sh);
  vec3 rgb = mix(gcol, lineCol, la);
  rgb = mix(rgb, mix(c2, c0, 0.25), sa);
  return vec4(rgb, a);
}`,
});
