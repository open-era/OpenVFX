// Rising column of healing light: sweeps up from the floor through a character, then washes upward and clears.
// Supports both soft-light themes (solid: 0) with luminous vertical shafts and a glowing rising crest, and flat/pixel
// themes (solid: 1) with tapered opaque light beams that wipe upward and narrow cleanly to zero.
import { defineShape } from '../core/define.ts';

export const healColumn = defineShape({
  name: 'heal-column',
  about:
    'A rising vertical column of healing light: c0 main light body, c1 bright rising crest and core shafts. Animate rise 0..1 to sweep up from the floor and clear 0..1 to wash away upward.',
  params: {
    /** Leading wavefront height from floor (0) to top (1). */
    rise: 1,
    /** Trailing wash-out height from floor (0) to top (1). */
    clear: 0,
    /** Horizontal width multiplier (0..1); shrink to 0 on flat themes to exit without ghosting. */
    pinch: 1,
    /** Strength of the bright curved rising crest at the wavefront. */
    crest: 1,
    /** Number of vertical fluted light shafts across the column. */
    streaks: 3,
    /** 1 for flat/pixel themes with no see-through paint; 0 for soft themes. */
    solid: 0,
  },
  glsl: `
// Signed distance in uv units to a vertical tapered light shaft spanning height [y0, y1] (in 0..1) at x = cx.
float healBeam(vec2 uv, float h, float cx, float maxW, float y0, float y1) {
  float span = max(y1 - y0, 1e-4);
  float t = clamp((h - y0) / span, 0.0, 1.0);
  // Gently pointed luminous tips at both ends, fullest along the shaft body.
  float profile = pow(sin(t * 3.1415926), 0.55);
  float w = maxW * profile;
  float dx = abs(uv.x - cx) - w;
  float dy = max((y0 - h) * 2.0, (h - y1) * 2.0);
  return max(dx, dy);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float h = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float ax = abs(uv.x);

  // ---- Soft-light themes: lush rising light curtain, flared gently at the floor, fluted shafts and curved crest.
  float halfW = (0.94 - 0.22 * h) * max(p_pinch, 0.001);
  float across = clamp(1.0 - ax / halfW, 0.0, 1.0);
  float body = pow(across, 1.28);
  float flutes = 0.55 + 0.45 * cos(uv.x * (p_streaks * 3.1415926) / max(halfW, 0.08));
  float shimmer = 0.85 + 0.15 * sin(h * 10.0 - U * 12.56637);
  float shafts = body * (0.52 + 0.48 * flutes * shimmer);

  float head = 1.0 - smoothstep(p_rise - 0.18, p_rise + 0.05, h);
  float tail = smoothstep(p_clear - 0.05, p_clear + 0.26, h);
  float ends = smoothstep(0.0, 0.05, h) * (1.0 - smoothstep(0.84, 1.0, h));
  float live = step(0.01, p_rise) * step(p_clear, 0.98) * step(0.01, p_pinch);

  float xn = ax / max(halfW, 0.08);
  float bow = p_rise - 0.075 * xn * xn;
  float crestBand = exp(-pow(abs((h - bow) / 0.085), 2.0)) * p_crest
    * (1.0 - smoothstep(0.2, 1.05, xn))
    * smoothstep(0.02, 0.1, p_rise)
    * (1.0 - smoothstep(0.78, 0.99, p_rise));

  float softA = clamp((shafts * 0.84 + crestBand * 1.0) * head * tail * ends, 0.0, 1.0) * live;
  vec3 softC = mix(c0, c1, clamp(crestBand * 0.85 + body * body * 0.45, 0.0, 1.0));

  // ---- Flat/pixel themes: crisp opaque tapered vertical light shafts (no flat T-bars, zero dithering).
  float minW = PIXEL > 0.0 ? 0.65 * PIXEL : 1.15 * px;
  float aa = 0.65 * px + 1e-5;

  float w0 = 0.21 * p_pinch;
  float dMid = healBeam(uv, h, 0.0, w0, p_clear, p_rise);
  float midOn = step(minW, w0) * step(0.08, p_rise - p_clear);
  float midCov = (PIXEL > 0.0 ? fill(dMid) : 1.0 - smoothstep(-aa, aa, dMid)) * midOn;

  float sideOff = 0.46 * (1.0 - 0.1 * h) * max(p_pinch, 0.4);
  float w1 = 0.125 * p_pinch;
  float sClear = max(0.0, p_clear - 0.06);
  float sRise = max(0.0, p_rise - 0.09);
  float dSide = healBeam(vec2(ax, uv.y), h, sideOff, w1, sClear, sRise);
  float sideOn = step(minW, w1) * step(0.08, sRise - sClear);
  float sideCov = (PIXEL > 0.0 ? fill(dSide) : 1.0 - smoothstep(-aa, aa, dSide)) * sideOn;

  // Narrow inner highlight streak inside the central shaft, keeping the body rich c0 healing colour.
  float wCore = w0 * 0.42;
  float dCore = healBeam(uv, h, 0.0, wCore, p_clear + 0.06, p_rise - 0.05);
  float coreCov = (PIXEL > 0.0 ? fill(dCore) : 1.0 - smoothstep(-aa, aa, dCore)) * midOn * step(minW, wCore);

  float flatA = max(midCov, sideCov);
  vec3 flatBase = mix(c0, c1, clamp(coreCov * 0.72, 0.0, 1.0));
  float dFlat = min(dMid + (1.0 - midOn) * 2.0, dSide + (1.0 - sideOn) * 2.0);
  float inkD = dFlat * max(1.0, 0.12 / max(w0, 1e-4));
  vec3 flatC = inked(flatBase, inkD);

  return vec4(mix(softC, flatC, S), mix(softA, flatA, S));
}`,
});
