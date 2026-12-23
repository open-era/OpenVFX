// Shapes for text.stage-banner: the sliding banner band, its top/bottom bright rails, flanking accent chevrons, and
// a diagonal lock-in sheen. Distances are computed in world units (uv * SIZE) and divided by bandH so outlines,
// bevels, rail thickness and slant angles stay uniform as the banner wipes horizontally across the frame.
import { defineShape } from '../core/define.ts';

/**
 * The wide horizontal banner band. `c0` is secondary, `c1` is dark or primary, `c2` is accent.
 * In theme colours (`recolour < 0.5`) the body stays deeply in the dark role with subtle secondary flank accents;
 * when recoloured (`recolour >= 0.5`) the body takes a deep shade of c0 so recolours and colour lists read strongly.
 */
export const stageBand = defineShape({
  name: 'stage-band',
  about: 'A slanted horizontal banner band with subtle outer flank bars; dark role by default, deep c0 when recoloured.',
  params: { skew: 0.28, pad: 0.24, xPad: 0.22, shift: 0, recolour: 0, cx: 0, fullW: 3.6 },
  glsl: `vec4 shape(vec2 uv) {
  float hh = max(SIZE.y, 0.001);
  vec2 p = uv * SIZE;
  float bandH = hh * (1.0 - p_pad);
  float sx = p.y * p_skew;
  float sl = bandH * abs(p_skew);
  float bandW = max(0.0, SIZE.x - sl - bandH * p_xPad);
  if (bandW <= 0.002) return vec4(c0, 0.0);
  float invSkew = inversesqrt(1.0 + p_skew * p_skew);
  float dx = (abs(p.x - sx) - bandW) * invSkew;
  float dy = abs(p.y) - bandH;
  float d = max(dx, dy) / max(bandH, 0.001);
  float body = fillw(d, 0.26);
  float soft = smoothstep(0.2, 0.7, EDGE);
  float a = max(body, soft * 0.3 * halo(max(d, 0.0), 0.16));
  float wx = p.x + p_cx;
  float v = clamp(abs(p.y) / max(bandH, 0.001), 0.0, 1.0);
  float edgeBand = smoothstep(0.62, 0.88, v);
  float stripeCoord = (wx - sx - p_shift) / max(bandH * 1.05, 0.001);
  float flankMask = smoothstep(0.28, 0.62, abs(wx) / max(p_fullW, 0.5));
  float stripe = step(0.76, fract(stripeCoord * 0.55)) * flankMask;
  vec3 darkBase = mix(c1, c0, 0.05 + 0.11 * edgeBand + 0.18 * stripe);
  vec3 tintBase = mix(c0 * 0.44, c0 * 0.76, 0.25 * edgeBand + 0.55 * stripe);
  // Let the outer stripe echo the rail colour. Leave a dark centre for text.
  tintBase = mix(tintBase, c1 * 0.56, stripe * 0.48);
  tintBase = mix(tintBase, c2 * 0.72, 0.58 * edgeBand);
  vec3 rgb = mix(darkBase, tintBase, step(0.5, p_recolour));
  return vec4(inked(rgb, d), a);
}`,
});

/**
 * Thin bright lines running along the band's top and bottom edges, with a travelling core glint.
 * `c0` is primary, `c1` is core. Generous quad padding keeps soft neon glow strictly inside the quad border.
 */
export const stageRails = defineShape({
  name: 'stage-rails',
  about: 'Top and bottom bright edge rails for a stage banner, with an optional travelling highlight glint.',
  params: { skew: 0.28, pad: 0.44, xPad: 0.55, thick: 0.09, glint: -2, glintOn: 1, cx: 0, fullW: 3.6 },
  glsl: `vec4 shape(vec2 uv) {
  float hh = max(SIZE.y, 0.001);
  vec2 p = uv * SIZE;
  float bandH = hh * (1.0 - p_pad);
  float sx = p.y * p_skew;
  float sl = bandH * abs(p_skew);
  float bandW = max(0.0, SIZE.x - sl - bandH * p_xPad);
  if (bandW <= 0.002) return vec4(c0, 0.0);
  float invSkew = inversesqrt(1.0 + p_skew * p_skew);
  float hx = (abs(p.x - sx) - bandW) * invSkew / max(bandH, 0.001);
  float dy = abs(abs(p.y) - bandH) / max(bandH, 0.001);
  float pxBand = PIXEL * (hh / max(bandH, 0.001));
  float hw = max(p_thick * 0.5 / max(bandH, 0.001), 0.55 * pxBand);
  float d = max(dy - hw, hx);
  float line = fillw(d, 0.18);
  float soft = smoothstep(0.2, 0.7, EDGE);
  float haloR = min(hw * 2.8 + 0.12, max(0.08, (hh - bandH) / max(bandH, 0.001) - hw - 0.08));
  float glowA = soft * 0.72 * halo(max(d, 0.0), haloR);
  float a = max(line, glowA);
  float wx = p.x + p_cx;
  float gx = (p.y >= 0.0 ? p_glint : -p_glint) * p_fullW;
  float g = p_glintOn * exp(-pow(abs((wx - gx) / max(p_fullW * 0.22, 0.25)), 2.0));
  float coreBand = smoothstep(hw, 0.0, dy) * 0.3;
  vec3 rgb = mix(c0, c1, clamp(g * 0.92 + coreBand, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * Bold flanking accent chevrons anchored in world space near the ends of the banner and clipped to the wiping band.
 * `c0` is accent, `c1` is core. Drawn un-inked inside the dark outlined band so accent reads vividly in flat themes.
 */
export const stageEmblems = defineShape({
  name: 'stage-emblems',
  about: 'Flanking inward-pointing accent chevrons framing both ends of a stage banner.',
  params: { skew: 0.28, pad: 0.24, xPad: 0.22, count: 2, reveal: 1, pulse: 0, cx: 0, fullW: 3.6 },
  glsl: `vec4 shape(vec2 uv) {
  float hh = max(SIZE.y, 0.001);
  vec2 p = uv * SIZE;
  float bandH = hh * (1.0 - p_pad);
  float sx = p.y * p_skew;
  float sl = bandH * abs(p_skew);
  float bandW = max(0.0, SIZE.x - sl - bandH * p_xPad);
  if (bandW <= 0.04 || p_count < 0.5 || p_reveal <= 0.002) return vec4(c0, 0.0);
  float invSkew = inversesqrt(1.0 + p_skew * p_skew);
  float dBand = max((abs(p.x - sx) - bandW) * invSkew, abs(p.y) - bandH) / max(bandH, 0.001);
  float embH = bandH * 0.68;
  // Leave the middle of a narrow banner clear even with four bars on each side.
  float tilt = p_skew > 0.02 ? (0.24 + p_skew * 0.5) : 0.0;
  float span = 0.66 + tilt * 0.52 + max(0.0, p_count - 1.0) * 0.52;
  float unitW = min(bandH, p_fullW * 0.43 / span);
  float angle = tilt * unitW / max(0.001, bandH);
  float invAng = inversesqrt(1.0 + angle * angle);
  float wx = p.x + p_cx;
  float ax = abs(wx);
  float chevX = ax - abs(p.y) * angle;
  float barW = unitW * 0.3;
  float stepX = unitW * 0.52;
  float outerX = p_fullW - unitW * (0.48 + tilt * 0.52);
  float dMin = 10.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float onBar = step(fi + 0.5, p_count);
    float barX = outerX - fi * stepX;
    float localRev = clamp((p_reveal - fi * 0.12) / max(1.0 - fi * 0.12, 0.1), 0.0, 1.0);
    float hw = barW * 0.5 * localRev * onBar;
    float dx = (abs(chevX - barX) - hw) * invAng;
    float dy = abs(p.y) - embH * localRev;
    float db = max(dx, dy) / max(bandH, 0.001);
    float valid = step(0.002, hw);
    dMin = min(dMin, mix(10.0, db, valid));
  }
  float d = max(dMin, dBand);
  float body = fillw(d, 0.24);
  float soft = smoothstep(0.2, 0.7, EDGE);
  float a = max(body, soft * 0.42 * halo(max(d, 0.0), 0.12));
  vec3 rgb = mix(c0, c1, clamp(p_pulse * 0.55, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * Diagonal specular sheen sweeping across the banner right after the title settles.
 * Soft themes draw a luminous angled glow; flat themes draw a crisp solid angled glint bar (zero ghosts/checkers).
 */
export const stageSheen = defineShape({
  name: 'stage-sheen',
  about: 'A diagonal highlight sheen sweeping across a stage banner, clipped to its slanted edges.',
  params: { skew: 0.28, pad: 0.24, xPad: 0.22, pos: -1.5, width: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float hh = max(SIZE.y, 0.001);
  vec2 p = uv * SIZE;
  float bandH = hh * (1.0 - p_pad);
  float sx = p.y * p_skew;
  float sl = bandH * abs(p_skew);
  float bandW = max(0.0, SIZE.x - sl - bandH * p_xPad);
  if (bandW <= 0.05 || p_width <= 0.002) return vec4(c0, 0.0);
  float invSkew = inversesqrt(1.0 + p_skew * p_skew);
  float dBand = max((abs(p.x - sx) - bandW) * invSkew, abs(p.y) - bandH) / max(bandH, 0.001);
  float sheenSlope = p_skew + 0.32;
  float invS = inversesqrt(1.0 + sheenSlope * sheenSlope);
  float cx = p_pos * (bandW + bandH);
  float dist = abs(p.x - p.y * sheenSlope - cx) * invS;
  float soft = smoothstep(0.2, 0.7, EDGE);
  float dSolid = max((dist - p_width * 0.3) / max(bandH, 0.001), dBand);
  float flatBar = fillw(dSolid, 0.24);
  float softBar = smoothstep(p_width * 1.4, 0.0, dist) * 0.62 * fillw(dBand, 0.24);
  float a = mix(flatBar, softBar, soft);
  vec3 rgb = mix(c1, c0, smoothstep(p_width, 0.0, dist));
  return vec4(rgb, a);
}`,
});
