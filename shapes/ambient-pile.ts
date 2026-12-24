// Shapes for a woven pile cloth that a blade shears row by row. The panel and its blade share one sweep, so each
// is a shape of its own (a game can recolour, hide or restyle either) and both work out the blade's place from the
// same numbers: the angle, the pass share and the clock.
import { defineShape } from '../core/define.ts';

/**
 * A raffia panel: rows of pile loops, bordered. A blade crosses it once every `period` seconds, top to bottom, tilted
 * by `angle`. A row it has just cut lifts from loops into a soft ridge, and a pool of light (c2) sits in the fresh cut
 * and fades. The loops slide sideways by `drift` cells each period. c0 is the pile, c1 its shade and valleys, c2 the
 * light and border. hx and hy are the panel's half-size inside the quad (uv units); `clock` is seconds already played.
 */
export const pileCloth = defineShape({
  name: 'pile-cloth',
  about: 'A panel of pile loops in rows that a blade shears into lit ridges, once every period.',
  params: {
    hx: 0.86, hy: 0.66, rows: 9, loops: 13, angle: 0.3, relief: 1, light: 1, fade: 7, drift: 1, sweep: 0.8, period: 3, clock: 0, cutW: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hs = vec2(p_hx, p_hy);
  vec2 qd = abs(uv) - hs;
  float dBox = length(max(qd, 0.0)) + min(max(qd.x, qd.y), 0.0) - 0.02;
  float ph = fract((T + p_clock) / p_period);

  // Where the blade has been: 0 along its top edge of the panel, 1 at the far one, along its normal.
  float sa = sin(p_angle);
  float ca = cos(p_angle);
  float reach = abs(sa) * hs.x + ca * hs.y;
  float sc = (reach - dot(uv, vec2(-sa, ca))) / (2.0 * reach);
  float age = fract(ph - (sc + 0.08) / 1.16 * p_sweep);
  float cut = max(p_cutW, 0.05);
  float ca2 = age / cut;
  float ridge = smoothstep(0.0, 0.05, ca2) * (1.0 - smoothstep(0.3, 0.7, ca2));
  float lit = exp(-ca2 * p_fade);

  // Rows of loops, every other row half a loop along.
  float rc = (0.5 - uv.y / hs.y * 0.5) * p_rows;
  float rid = floor(rc);
  float rf = fract(rc) - 0.5;
  float cellW = 2.0 * hs.x / p_loops;
  float rowH = 2.0 * hs.y / p_rows;
  float xx = (uv.x + hs.x) / cellW + 0.5 * mod(rid, 2.0) + p_drift * ph;
  vec2 lp = vec2((fract(xx) - 0.5) * cellW / rowH, rf);
  float tone = hash21(vec2(floor(xx), rid));
  float bump = clamp(1.0 - length(vec2(lp.x * 0.9, (rf + 0.08) * 1.15)) * 1.7, 0.0, 1.0) * (0.8 + 0.3 * tone);
  float bar = clamp(1.0 - abs(rf + 0.06) * 2.0, 0.0, 1.0);
  float h = mix(bump, bar * (0.85 + 0.2 * tone), ridge);

  float flatLook = 1.0 - smoothstep(0.05, 0.4, EDGE);
  float shade = clamp(0.5 + p_relief * (h - 0.4) * 1.1, 0.0, 1.0);
  shade *= 1.0 - 0.55 * smoothstep(0.34, 0.5, abs(rf)) * min(p_relief, 1.2);
  shade = mix(shade, floor(shade * 3.0 + 0.5) / 3.0, flatLook);
  float pool = lit * bar;
  pool = mix(pool, step(0.45, pool) * 0.9, flatLook);

  vec3 col = mix(c1, c0, shade);
  col = mix(col, c2, clamp(pool * p_light, 0.0, 1.0));
  // A few loops are embroidered in the light colour, until the blade lifts the row.
  col = mix(col, c2, step(0.84, tone) * step(0.3, bump) * (1.0 - ridge));
  float border = 1.0 - fill(dBox + 0.07);
  col = mix(col, mix(c1, c2, step(0.5, fract((uv.x + uv.y) * 7.0))), border);
  return vec4(inked(col, dBox), fill(dBox));
}`,
});

/**
 * The blade: a bright line clipped to the panel (a little over its sides), crossing it top to bottom on the same sweep
 * as pileCloth. c0 is its edge, c1 its flank. Parked outside the panel for the rest of the period.
 */
export const pileBlade = defineShape({
  name: 'pile-blade',
  about: 'A bright shearing line that crosses a pile panel on the sweep of pileCloth, clipped to the panel.',
  params: { hx: 0.86, hy: 0.66, angle: 0.3, width: 0.1, sweep: 0.8, period: 3, clock: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hs = vec2(p_hx, p_hy);
  float ph = fract((T + p_clock) / p_period);
  float sa = sin(p_angle);
  float ca = cos(p_angle);
  float reach = abs(sa) * hs.x + ca * hs.y;
  float bpos = -0.08 + 1.16 * min(ph / p_sweep, 1.0);
  float sc = (reach - dot(uv, vec2(-sa, ca))) / (2.0 * reach);
  float dl = (sc - bpos) * 2.0 * reach;
  vec2 qd = abs(uv) - hs - 0.05;
  float clipD = max(qd.x, qd.y);
  float w = p_width * 0.5;
  float d = max(abs(dl) - w, clipD);
  float t = clamp(abs(dl) / max(w, 0.001), 0.0, 1.0);
  float bloom = EDGE * 0.6 * halo(max(abs(dl) - w, 0.0), w * 2.5 + 0.04) * (1.0 - smoothstep(-0.18, 0.0, clipD));
  float a = max(fill(d), bloom);
  return vec4(inked(mix(c0, c1, t * t), d), a);
}`,
});
