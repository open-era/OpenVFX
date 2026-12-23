import { defineShape } from '../core/define.ts';

/**
 * One course of overlapping roof tiles laid across the roof plane. A gust front sweeps the roof; as it
 * reaches each tile the toe lifts off the course below, showing a dark underlay, then rattles and settles.
 * Each tile takes one of the three roof colours from its own kiln hash.
 */
export const roofTileCourse = defineShape({
  name: 'roof-tile-course',
  about: 'A course of overlapping roof tiles whose toes lift and rattle as a gust front crosses the roof.',
  params: {
    row: 0, rows: 5, count: 8, roundness: 0.34, taper: 0.22, salt: 0,
    front: -0.5, span: 0.22, skew: 0.34, lift: 0.8, t: 0, rattle: 0.55, calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rise = (uv.y + 0.66) / 1.32;
  float breadth = 0.92 - p_taper * rise;
  float x = (uv.x - 0.055 * (rise - 0.5)) / max(breadth, 0.4);
  float slot = (x + 1.0) * 0.5 * p_count + 0.5 * mod(p_row, 2.0);
  float u = fract(slot) * 2.0 - 1.0;
  float col = floor(slot);
  float kiln = hash21(vec2(col + p_salt, p_row * 1.7 + 3.1));
  float h = 1.32 / p_rows;
  float v = rise * p_rows - p_row - 0.045 * (kiln - 0.5);
  float r = max(p_roundness, 0.02);
  float corner = clamp((abs(u) - (1.0 - r)) / r, 0.0, 1.0);
  float arc = r * corner * corner;
  float top = min(1.0 + r + 0.06, p_rows - p_row);
  float side = (abs(x) - 1.0) * breadth;

  // The gust reaches this tile at its own order across the roof; the front is a bell that lifts the toe.
  float xc = ((col + 0.5 - 0.5 * mod(p_row, 2.0)) / p_count) * 2.0 - 1.0;
  float across = clamp(xc * 0.5 + 0.5, 0.0, 1.0);
  float rowF = clamp(p_row / max(1.0, p_rows - 1.0), 0.0, 1.0);
  float ord = mix(across, rowF, p_skew) + 0.055 * (kiln - 0.5);
  float lead = (p_front - ord) / max(p_span, 0.01);
  float hit = exp(-lead * lead * 1.25);
  float tail = smoothstep(-0.12, 0.22, lead) * exp(-max(lead, 0.0) * 2.5);
  float wob = sin(p_t * (17.0 + 7.0 * kiln) + kiln * 15.0 + p_row * 1.3);
  float rattle = sin(p_t * (21.0 + 6.0 * kiln) + kiln * 11.0 + p_row * 0.9);
  float amp = clamp(p_lift * (0.70 * hit * (0.72 + 0.28 * wob) + p_rattle * 0.36 * tail * rattle), 0.0, 1.1);

  // The lifted toe rises up the tile; the gap it leaves shows the dark underlay.
  float toeLift = arc + amp * 0.94;
  float dTile = max(side, max(toeLift - v, v - top) * h);
  float dRest = max(side, max(arc - v, v - top) * h);

  float pick = hash21(vec2(col * 1.31 + p_salt * 0.7, p_row + 9.0));
  vec3 base = pick < 0.34 ? c0 : (pick < 0.68 ? c1 : c2);
  float groove = smoothstep(0.82, 1.0, abs(u));
  // The course above casts a shadow on the head of this tile, staggered half a tile across.
  float ua = fract(slot + 0.5) * 2.0 - 1.0;
  float cara = clamp((abs(ua) - (1.0 - r)) / r, 0.0, 1.0);
  float headShade = (1.0 - smoothstep(0.0, 0.28, (1.0 + r * cara * cara) - v));
  vec3 face = base * (0.78 + 0.22 * kiln);
  face *= 1.0 - 0.34 * headShade;
  face *= 1.0 - 0.46 * groove;
  face *= 0.93 + 0.14 * vnoise(vec2(u * 7.0 + p_row * 2.6, v * 15.0) + p_salt);
  float toeDist = v - toeLift;
  float lip = 1.0 - smoothstep(0.0, 0.14, toeDist);
  float calmK = 1.0 - 0.74 * step(0.5, p_calm);
  face = mix(face, c2, (0.5 * lip + 0.3 * amp) * calmK);
  face *= 1.0 + 0.3 * amp * calmK * (1.0 - smoothstep(0.0, 0.55, v));

  // The calm version keeps the revealed gap close to the tile shade so nothing flashes.
  vec3 gapCol = mix(c1 * 0.19 + c0 * 0.03, face * 0.84, p_calm);
  vec3 colr = mix(gapCol, face, smoothstep(-0.025, 0.025, toeDist));
  float dInk = min(dRest, dTile);
  return vec4(inked(colr, dInk * 4.0), fillw(dRest, 0.085));
}`,
});

/** A roll of half-round cap tiles along the ridge that rattles and brightens as the gust reaches the top. */
export const roofTileRidge = defineShape({
  name: 'roof-tile-ridge',
  about: 'A roll of half-round roof cap tiles along the ridge that rattle and glint as the gust arrives.',
  params: { count: 5, taper: 0.22, salt: 0, front: -0.5, span: 0.22, skew: 0.34, lift: 0.8, t: 0, rattle: 0.55, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float spanX = 0.92 - p_taper;
  float cx = uv.x - 0.03;
  float across = clamp(cx / max(spanX, 0.05) * 0.5 + 0.5, 0.0, 1.0);
  float seg = min(across, 0.9999) * p_count;
  float f = fract(seg);
  float sid = floor(seg);
  float kiln = hash21(vec2(sid + p_salt * 1.7, 5.5));
  float ord = mix(across, 1.0, p_skew) + 0.06 * (kiln - 0.5);
  float lead = (p_front - ord) / max(p_span, 0.01);
  float hit = exp(-lead * lead * 1.25);
  float tail = smoothstep(-0.12, 0.22, lead) * exp(-max(lead, 0.0) * 2.4);
  float wob = sin(p_t * (16.0 + 6.0 * kiln) + kiln * 13.0 + 0.7);
  float rattle = sin(p_t * (19.0 + 7.0 * kiln) + kiln * 9.0);
  float amp = clamp(p_lift * (0.72 * hit * (0.70 + 0.30 * wob) + p_rattle * 0.36 * tail * rattle), 0.0, 1.1);
  float rad = 0.082 * (0.94 + 0.06 * kiln);
  float y = uv.y - 0.665 - 0.055 * amp;
  float d = length(vec2(max(abs(cx) - spanX + rad, 0.0), y)) - rad;
  float t = clamp(y / max(rad, 0.001), -1.0, 1.0);
  float pick = hash21(vec2(sid * 1.9 + p_salt, 7.7));
  vec3 base = pick < 0.34 ? c0 : (pick < 0.68 ? c1 : c2);
  vec3 col = mix(base * 0.44, base, smoothstep(-1.0, 0.65, t));
  float seam = (1.0 - smoothstep(0.0, 0.07, min(f, 1.0 - f)));
  col *= 1.0 - 0.42 * seam;
  float calmK = 1.0 - 0.74 * step(0.5, p_calm);
  col = mix(col, c2, 0.42 * calmK * (1.0 - smoothstep(0.05, 0.34, abs(t - 0.42))));
  col *= 1.0 + 0.42 * amp * calmK;
  return vec4(inked(col, d * 3.5), fillw(d, 0.09));
}`,
});
