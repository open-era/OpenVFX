// Custom WGSL-portable fragment shape for nature.sliced-orange-sticks:
//   - orangeStick: a rounded cut baton seen side-on. The skin is lit from the upper left and shades into the
//     deeper role on the right and foot, with a soft highlight stripe down its lit flank, a thin darker fibre
//     groove, and a pale oval cut face near its top with a brighter inner core and a rim ring. `shine` sweeps a
//     hinge of gloss up the bar when the row locks.
// All colours derive solely from c0, c1, c2 (primary, secondary, core) and inked(); no loops, no branches.
import { defineShape } from '../core/define.ts';

export const orangeStick = defineShape({
  name: 'orange-stick',
  about:
    'A rounded cut baton: c0 lit skin, c1 deep shade and fibre groove, c2 pale cut face and gloss highlight. ' +
    'Animate shine 0 to 1 to sweep a bright gloss band along the bar.',
  params: { shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Isotropic local coordinates in half-height units, so corners round evenly on a long thin quad.
  float A = max(ASPECT, 0.02);
  vec2 p = vec2(uv.x * A, uv.y);
  float hx = A * 0.93;
  float hy = 0.93;
  float R = min(hx * 0.64, 0.30);
  vec2 q = abs(p) - vec2(hx - R, hy - R);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - R;
  float cover = fill(d);

  // Pale oval cut face near the top, with a brighter inner core and a dark rim ring.
  vec2 cu = (p - vec2(0.0, hy * 0.56)) / vec2(max(hx * 0.70, 0.001), 0.27);
  float cutEdge = (length(cu) - 1.0) * min(hx * 0.70, 0.27);
  float cutA = fillw(cutEdge, 0.32);
  vec2 cv = (p - vec2(0.0, hy * 0.56)) / vec2(max(hx * 0.36, 0.001), 0.125);
  float coreEdge = (length(cv) - 1.0) * min(hx * 0.36, 0.125);
  float coreA = fillw(coreEdge, 0.16);
  vec3 cutCol = mix(c2, c0, 0.28);
  cutCol = mix(cutCol, c2, coreA * 0.85);
  float rim = 1.0 - smoothstep(0.0, 0.09, abs(cutEdge + 0.07));
  cutCol = mix(cutCol, c1, rim * 0.6);

  // Skin: lit from the upper left, deep shade on the right and foot.
  float sx = clamp(p.x / max(hx, 0.001) * 0.5 + 0.5, 0.0, 1.0);
  float sy = clamp(p.y / hy * 0.5 + 0.5, 0.0, 1.0);
  float shade = smoothstep(0.20, 1.0, sx) * (0.52 + 0.48 * (1.0 - sy));
  vec3 col = mix(c0, c1, clamp(shade * 0.94, 0.0, 1.0));
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.42, sy)) * 0.48);
  // Soft highlight stripe down the lit flank and one darker fibre groove.
  float stripe = 1.0 - smoothstep(0.0, hx * 0.27, abs(p.x + hx * 0.46));
  col = mix(col, c2, stripe * 0.46 * smoothstep(-0.86, -0.12, p.y) * (1.0 - cutA));
  float groove = 1.0 - smoothstep(0.0, hx * 0.11, abs(p.x - hx * 0.20));
  col = mix(col, c1, groove * 0.26 * (0.35 + 0.65 * sy) * (1.0 - cutA));

  col = mix(col, cutCol, cutA);

  // Gloss sweep: a diagonal bright band travelling from the foot to the top of the bar.
  float sweepY = mix(-1.55, 1.55, clamp(p_shine, 0.0, 1.0));
  float band = 1.0 - smoothstep(0.0, 0.36, abs(p.y - sweepY + p.x * 0.55));
  col = mix(col, c2, band * 0.72);

  return vec4(inked(col, d), cover);
}`,
});
