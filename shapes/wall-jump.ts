// Shapes for a vertical wall-jump kick-off against a surface on the -x side:
// - `wallScuff`: two thin, slightly staggered tapered vertical scuff marks on the wall that scrape in and thin away cleanly.
// - `wallKickWave`: a crisp vertical rebound crescent arc pressed against the -x wall plane, expanding into +x.
import { defineShape } from '../core/define.ts';

/**
 * Two thin vertical scuff marks on a wall surface.
 * c0 is the main scuff body, c1 the secondary scuff / outer scrape tint, c2 the hot kick-point sheen.
 * Ends cleanly by thinning `width` and shortening `len` to zero so flat themes never draw alpha ghosts.
 */
export const wallScuff = defineShape({
  name: 'wall-scuff',
  about: 'Two thin tapered vertical wall-kick scuff marks that scrape into place and thin cleanly away.',
  params: {
    /** Half-length of the scuffs as a fraction of the quad half-height (keep <= 0.84 for border margin). */
    len: 0.74,
    /** Half-width of each scuff mark in uv units; thins to 0 to end cleanly on flat themes. */
    width: 0.085,
    /** Horizontal separation between the two scuff marks in uv units. */
    gap: 0.42,
    /** Scrape-in progress 0..1 from top to bottom as the boot pushes down against the wall. */
    draw: 1,
    /** Subtle glow boost on soft themes (0 on flat themes). */
    bloom: 1,
  },
  glsl: `float scuffMark(vec2 uv, float cx, float cy, float halfLen, float halfW, float tilt, float bend, float drawProg, float seedOff) {
  float ny = clamp((uv.y - cy) / max(halfLen, 0.001), -1.0, 1.0);
  // Slight diagonal drag and gentle bow where the boot sole presses against the wall.
  float curveX = tilt * ny + bend * (1.0 - ny * ny);
  float dx = abs(uv.x - (cx + curveX));
  // Scrape draws downward from top (+halfLen) to bottom (-halfLen).
  float topY = cy + halfLen;
  float botY = topY - 2.0 * halfLen * clamp(drawProg, 0.0, 1.0);
  float midY = 0.5 * (topY + botY);
  float curHalf = max(0.0, 0.5 * (topY - botY));
  float dy = abs(uv.y - midY) - curHalf;
  // Taper cleanly to fine points at top and bottom, thickest near the push-off belly.
  float belly = smoothstep(0.0, 0.48, 1.0 - abs(ny - 0.1));
  float grain = 0.84 + 0.32 * vnoise(vec2(uv.x * 6.0 + seedOff, uv.y * 8.0 + seedOff));
  float localW = halfW * (0.14 + 0.86 * belly) * grain;
  float dSide = dx - localW;
  vec2 q = vec2(max(dSide, 0.0), max(dy, 0.0));
  return length(q) + min(max(dSide, dy), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float show = step(0.004, p_width) * step(0.02, p_len) * step(0.02, p_draw);
  float w = max(p_width, 0.75 * PIXEL) * step(0.45 * px, p_width);
  float halfGap = p_gap * 0.5;
  float s0 = fract(SEED * 13.7) * 7.0;

  // Two crisp staggered thin vertical scuff marks hugging the vertical wall plane.
  float d1 = scuffMark(uv, -halfGap, 0.09 * p_len, p_len * 0.92, w, -0.025, 0.04, p_draw, s0);
  float d2 = scuffMark(uv, halfGap, -0.11 * p_len, p_len * 0.76, w * 0.82, -0.02, -0.022, p_draw, s0 + 3.1);
  float d = min(d1, d2);

  float border = (1.0 - smoothstep(0.85, 0.98, max(abs(uv.x), abs(uv.y))));

  float body = fill(d) * show * border;
  float glowA = EDGE * 0.38 * p_bloom * halo(max(d, 0.0), w * 1.5 + 0.022) * show * border;
  float a = max(body, glowA);

  // Mark 1 leans c0 (primary), mark 2 leans c1 (secondary), with a c2 (accent) kick-contact sheen near the middle.
  float pickSecond = step(d2, d1);
  float centerHit = exp(-uv.y * uv.y * 6.0);
  vec3 col = mix(c0, c1, pickSecond * 0.78 + (1.0 - centerHit) * 0.2);
  col = mix(col, c2, centerHit * 0.45);

  float inkD = d * max(1.0, 0.14 / max(w, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * A vertical rebound crescent shock arc pressed against the -x wall plane (at uv.x = -0.52),
 * tapering smoothly to sharp points where it meets the wall and bowing outward into +x.
 * c0 is outer rim, c1 inner trailing band, c2 the hot push-off apex crest.
 */
export const wallKickWave = defineShape({
  name: 'wall-kick-wave',
  about: 'A vertical rebound crescent arc expanding off a -x wall into +x, tapering sharply at the wall tips and thinning cleanly to zero.',
  params: {
    /** Expansion radius in uv units (keep <= 0.78 for clean quad margin). */
    radius: 0.58,
    /** Band thickness in uv units; thins to 0 to end cleanly on flat themes. */
    width: 0.14,
    /** Outward +x bow factor (0.55 is shallow along wall, 1.0 is round). */
    bow: 0.76,
    /** Soft glow strength on glowing themes (0 on flat themes). */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float show = step(0.65 * px, w) * step(0.02, p_radius);

  // Wall plane sits at uv.x = -0.52 so the +x side has ample room for the rebounding crescent.
  vec2 q = vec2(uv.x + 0.52, uv.y);
  float bx = max(p_bow, 0.25);
  vec2 eq = vec2(q.x / bx, q.y);
  float r = length(eq);

  // Crescent swells thickest at the +x push-off apex and pinches to clean razor points at the wall plane.
  float forwardT = clamp(q.x / max(p_radius * bx, 0.01), 0.0, 1.0);
  float crescent = smoothstep(0.04, 0.65, forwardT);
  float tipMask = step(0.04, forwardT);
  float rawW = w * crescent;
  float arcW = max(rawW, 0.75 * PIXEL) * step(0.4 * px, rawW) * tipMask;

  // Curved +x shock crescent clipped cleanly at the vertical wall plane.
  float dRing = abs(r - p_radius) - arcW;
  float d = max(dRing, -q.x + 0.015);

  float border = (1.0 - smoothstep(0.85, 0.98, max(abs(uv.x), abs(uv.y))));

  float body = fill(d) * show * border * tipMask * step(0.4 * px, rawW);
  float glowA = EDGE * 0.52 * p_bloom * halo(max(d, 0.0), rawW * 2.0 + 0.035) * show * border * smoothstep(0.02, 0.24, forwardT);
  float a = max(body, glowA);

  // Outer rim c0 (primary), inner trailing half c1 (secondary), leading +x push-off apex c2 (accent).
  float radialT = clamp((r - p_radius) / max(arcW * 2.0, 0.001) + 0.5, 0.0, 1.0);
  float apex = smoothstep(0.18, 0.85, forwardT) * exp(-q.y * q.y * 4.0);
  vec3 col = mix(c1, c0, radialT);
  col = mix(col, c2, apex * 0.8);

  float inkD = d * max(1.0, 0.14 / max(arcW, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
