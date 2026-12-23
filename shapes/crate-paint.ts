// A slatted wooden crate face with a coat of paint that chips and peels away to reveal worn boards.
import { defineShape } from '../core/define.ts';

export const cratePaint = defineShape({
  name: 'crate-paint',
  about: 'A wooden crate face with boards, frame, cross brace and nails, its paint coat flaking off in ragged patches.',
  params: {
    chip: 0,
    cover: 0.9,
    patch: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float dBox = max(a.x - 0.86, a.y - 0.84);
  if (dBox > 0.12) return vec4(0.0);

  vec2 q = uv + vec2(PLAY * 7.31, PLAY * 3.17);
  float border = max(a.x, a.y);

  // ---- Wood face: boards, frame beams, seams, cross brace and nails ----
  float grain = vnoise(vec2(q.x * 2.4, q.y * 19.0));
  float fine = vnoise(vec2(q.x * 6.5, q.y * 47.0));
  vec3 wood = mix(c1, c2, clamp(0.12 + 0.66 * grain + 0.22 * fine, 0.0, 1.0));
  wood *= 0.86 + 0.22 * clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);

  float seamFrame = min(abs(a.x - 0.66), abs(a.y - 0.66));
  float seamPlank = min(abs(uv.y - 0.223), abs(uv.y + 0.223));
  float seam = mix(seamPlank, seamFrame, step(0.66, border));
  float seamLine = 1.0 - smoothstep(0.008, 0.022, seam);
  wood *= 1.0 - 0.54 * seamLine;

  // Frame beams sit a touch brighter than the inner slats.
  wood *= mix(1.0, 1.09, step(0.66, border));

  // Diagonal cross brace across the inner boards.
  float inInner = 1.0 - step(0.66, border);
  float braceD = abs(uv.y - uv.x) * 0.7071068;
  float brace = inInner * (1.0 - smoothstep(0.064, 0.09, braceD));
  float braceLine = inInner * (1.0 - smoothstep(0.004, 0.02, abs(braceD - 0.09)));
  wood = mix(wood, mix(c2, c1, 0.26) * (0.98 + 0.16 * fine), brace * 0.72);
  wood *= 1.0 - 0.36 * braceLine;

  // Corner nails on the frame.
  vec2 np = a - vec2(0.76, 0.74);
  float nailD = length(np);
  float nail = 1.0 - smoothstep(0.028, 0.043, nailD);
  float nailHi = (1.0 - smoothstep(-0.02, 0.022, np.x + np.y));
  wood = mix(wood, mix(c1 * 0.52, c2, 0.42 + 0.38 * nailHi), nail);

  // ---- Paint coat: ragged noise field cut back over time ----
  float pf = 1.55 * p_patch;
  float n1 = fbm(q * pf);
  float n2 = vnoise(q * pf * 2.6 + vec2(2.3, 5.7));
  float field = 0.82 * n1 + 0.18 * n2;
  float cut = (0.94 - p_cover) + 0.8 * p_chip + 0.12 * smoothstep(0.5, 0.86, border);
  float dp = (cut - field) * 0.26;
  float paintCov = fillw(dp, 0.35);

  float brush = vnoise(vec2(q.x * 1.2, q.y * 7.5));
  vec3 paint = mix(c0, c2, 0.06 + 0.14 * brush) * (0.88 + 0.22 * brush);
  // Board seams and the brace still read faintly through the paint coat.
  paint *= 1.0 - 0.34 * seamLine - 0.2 * braceLine;

  // Chipped paint has a pale lifted lip and casts a thin shadow on the bare wood beneath.
  float lip = smoothstep(-0.06, -0.018, dp) * paintCov;
  float shadow = (1.0 - smoothstep(0.0, 0.04, dp)) * (1.0 - paintCov);

  vec3 col = wood * (1.0 - 0.38 * shadow);
  col = mix(col, paint, paintCov);
  col = mix(col, mix(c2, c0, 0.25), lip * 0.82);

  return vec4(inked(col, dBox), fill(dBox));
}`,
});
