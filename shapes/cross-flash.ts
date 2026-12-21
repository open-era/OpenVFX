// Crossing-point star flash for slash.cross: a razor-sharp X-aligned glint aligned along the two diagonal cuts.
import { defineShape } from '../core/define.ts';

export const crossFlash = defineShape({
  name: 'cross-flash',
  about:
    'A razor-sharp X-aligned star glint popping where two diagonal cuts meet, with secondary horizontal/vertical needles: ' +
    'c0 inner flare, c1 hot star core, c2 accent rays and halo. Animate reach 0 -> 1 -> 0 so flat themes shrink cleanly away.',
  params: {
    /** Extension 0..1 of the crossing star flash. 0 draws nothing. */
    reach: 1,
    /** Half-angle in radians of the X diagonals, so the main glint spikes align cleanly with both cuts. */
    angle: 0.72,
    /** 1 for flat themes (fx.look.solid > 0): crisp opaque star pop with no translucent halo. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float S = clamp(p_solid, 0.0, 1.0);
  float R = clamp(p_reach, 0.0, 1.0);
  if (R <= max(0.02, S * 1.4 * px)) return vec4(0.0);

  // Main razor needles aligned directly with the two crossing cuts (+angle and -angle).
  vec2 p1 = rot2(-p_angle) * uv;
  vec2 p2 = rot2(p_angle) * uv;
  float len = 0.92 * R;
  float wid = 0.105 * R;
  float d1 = (abs(p1.x) / max(len, 1e-4) + abs(p1.y) / max(wid, 1e-4) - 1.0) * wid;
  float d2 = (abs(p2.x) / max(len, 1e-4) + abs(p2.y) / max(wid, 1e-4) - 1.0) * wid;

  // Secondary crisp horizontal/vertical star glint so the impact crossing pops unmistakably past the X edges.
  float hLen = 0.72 * R;
  float hWid = 0.075 * R;
  float dH = (abs(uv.x) / max(hLen, 1e-4) + abs(uv.y) / max(hWid, 1e-4) - 1.0) * hWid;
  float dV = (abs(uv.y) / max(hLen * 0.85, 1e-4) + abs(uv.x) / max(hWid, 1e-4) - 1.0) * hWid;

  // Compact sharp diamond core at the exact intersection (avoids blocky square in pixel mode).
  float coreR = 0.17 * R;
  float dHub = (abs(uv.x) + abs(uv.y) - coreR) * 0.7071;
  float d = min(min(min(d1, d2), min(dH, dV)), dHub);

  float edgeFade = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float bodyA = fillw(d, 0.4);
  float haloA = (1.0 - S) * EDGE * 0.85 * halo(max(d, 0.0), 0.28 * R + 0.06) * edgeFade;

  float r = length(uv);
  // Star rays shine in c2 (accent), warming into c0 around the inner collar and hot c1 (core) at the diamond hub.
  float rayT = smoothstep(0.16 * R, 0.34 * R, r);
  vec3 baseCol = mix(c0, c2, rayT);
  float coreT = smoothstep(0.28 * R, 0.1 * R, r);
  vec3 fillCol = mix(baseCol, c1, coreT * mix(0.95, 0.88, S));
  vec3 bodyCol = inked(fillCol, d * max(1.0, 0.11 / max(wid, 0.025)));
  float cover = max(bodyA * mix(0.96, 1.0, S), haloA);
  vec3 rgb = mix(c2, bodyCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
