import { defineShape } from '../core/define.ts';

/**
 * One course of overlapping flat roof tiles. A wave runs across the roof and up the courses; each tile
 * drains from its role colour to grey, with a brief pale shimmer, as the wave passes its centre.
 */
export const greyRoofCourse = defineShape({
  name: 'grey-roof-course',
  about: 'A course of overlapping roof tiles whose faces drain to grey one tile after another as a wave reaches them.',
  params: {
    row: 0, rows: 5, count: 8, roundness: 0.3, taper: 0.2, salt: 0, wave: 0, turn: 0.14,
    sweep: 0, grey: 0.95, glint: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rise = (uv.y + 0.66) / 1.28;
  float breadth = 0.88 - p_taper * rise;
  float x = (uv.x - 0.07 * (rise - 0.5)) / max(breadth, 0.42);
  float slot = (x + 1.0) * 0.5 * p_count + 0.5 * mod(p_row, 2.0);
  float u = fract(slot) * 2.0 - 1.0;
  float col = floor(slot);
  float kiln = hash21(vec2(col + p_salt, p_row * 1.7 + 2.3));
  float h = 1.28 / p_rows;
  float v = rise * p_rows - p_row - 0.045 * (kiln - 0.5);
  float r = max(p_roundness, 0.02);
  float corner = clamp((abs(u) - (1.0 - r)) / r, 0.0, 1.0);
  float toe = v - r * corner * corner;
  float top = min(1.0 + r + 0.06, p_rows - p_row);
  float side = (abs(x) - 1.0) * breadth;
  float d = max(side, max(-toe, v - top) * h);
  // each tile takes one of the three roof colours, chosen by its own kiln hash
  float pick = hash21(vec2(col * 1.31 + p_salt * 0.7, p_row + 9.0));
  vec3 base = pick < 0.34 ? c0 : (pick < 0.68 ? c1 : c2);
  // the course above casts a shadow onto the heads of this one, half a tile over
  float ua = fract(slot + 0.5) * 2.0 - 1.0;
  float cara = clamp((abs(ua) - (1.0 - r)) / r, 0.0, 1.0);
  float under = (1.0 + r * cara * cara) - v;
  float shadow = (1.0 - smoothstep(0.0, 0.30, under));
  float groove = smoothstep(0.84, 1.0, abs(u));
  float lip = 1.0 - smoothstep(0.0, 0.10, toe);
  vec3 face = base * (0.80 + 0.20 * kiln);
  face = mix(face, face * 1.55, 0.55 * lip);
  face *= 1.0 - 0.40 * shadow;
  face *= 1.0 - 0.52 * groove;
  face *= mix(0.55, 1.0, smoothstep(0.0, 0.035, toe));
  // the wave's order at this tile: across the roof and up the courses
  float xc = ((col + 0.5 - 0.5 * mod(p_row, 2.0)) / p_count) * 2.0 - 1.0;
  float across = clamp(xc * 0.5 + 0.5, 0.0, 1.0);
  float rowF = clamp(p_row / max(1.0, p_rows - 1.0), 0.0, 1.0);
  float wA = 0.5 - 0.5 * p_sweep;
  float ord = wA * across + (1.0 - wA) * rowF + 0.04 * (kiln - 0.5);
  float hit = clamp((p_wave - ord) / max(p_turn, 0.01), 0.0, 1.0);
  float turn = smoothstep(0.0, 1.0, hit);
  float flash = 4.0 * hit * (1.0 - hit) * p_glint;
  float luma = dot(face, VFX_LUMA);
  vec3 greyed = vec3(luma);
  vec3 colr = mix(face * (1.0 + 0.5 * flash), greyed * (1.0 + 1.1 * flash), turn * p_grey);
  return vec4(inked(colr, d * 4.2), fillw(d, 0.085));
}`,
});

/** A roll of cap tiles along the ridge; it is the last part to drain to grey. */
export const greyRoofRidge = defineShape({
  name: 'grey-roof-ridge',
  about: 'A roll of overlapping cap tiles along the ridge of the roof, draining to grey last as the wave reaches the top.',
  params: { count: 5, taper: 0.2, salt: 0, wave: 0, turn: 0.14, sweep: 0, grey: 0.95, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float cx = uv.x - 0.035;
  float span = 0.80 - 0.85 * p_taper;
  float y = uv.y - 0.60;
  float cap = 0.105;
  float bar = length(vec2(max(abs(cx) - span, 0.0), y)) - cap;
  float across = clamp(cx / max(span, 0.02) * 0.5 + 0.5, 0.0, 1.0);
  float seg = min(across, 0.9999) * p_count;
  float f = fract(seg);
  float sid = floor(seg);
  float kiln = hash21(vec2(sid + p_salt * 1.7, 5.5));
  float t = clamp(y / cap, -1.0, 1.0);
  float pick = hash21(vec2(sid * 1.9 + p_salt, 7.7));
  vec3 base = pick < 0.34 ? c0 : (pick < 0.68 ? c1 : c2);
  float shade = smoothstep(-1.0, 0.55, t);
  vec3 face = base * (0.62 + 0.52 * shade);
  face = mix(face, face * 1.5, 0.45 * (1.0 - smoothstep(0.0, 0.32, abs(t - 0.34))));
  float groove = (1.0 - smoothstep(0.0, 0.07, min(f, 1.0 - f)));
  face *= 1.0 - 0.45 * groove;
  float wA = 0.5 - 0.5 * p_sweep;
  float ord = wA * across + (1.0 - wA) * 1.0 + 0.03 * (kiln - 0.5);
  float hit = clamp((p_wave - ord) / max(p_turn, 0.01), 0.0, 1.0);
  float turn = smoothstep(0.0, 1.0, hit);
  float flash = 4.0 * hit * (1.0 - hit) * p_glint;
  vec3 greyed = vec3(dot(face, VFX_LUMA));
  vec3 colr = mix(face * (1.0 + 0.5 * flash), greyed * (1.0 + 1.1 * flash), turn * p_grey);
  return vec4(inked(colr, bar * 4.2), fillw(bar, 0.09));
}`,
});

/**
 * The turning front: a pale band that crosses the roof at the same order and time as the tiles turning grey.
 * Soft in soft themes; a solid band in flat themes so no see-through paint is left behind.
 */
export const greyRoofFront = defineShape({
  name: 'grey-roof-front',
  about: 'A pale diagonal band sweeping across the roof at the turning front, where the tiles are draining to grey.',
  params: { wave: 0, turn: 0.14, sweep: 0, taper: 0.2, band: 0.1, hard: 0, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float rise = clamp((uv.y + 0.66) / 1.28, 0.0, 1.0);
  float breadth = 0.88 - p_taper * rise;
  float x = (uv.x - 0.07 * (rise - 0.5)) / max(breadth, 0.42);
  float across = clamp(x * 0.5 + 0.5, 0.0, 1.0);
  float wA = 0.5 - 0.5 * p_sweep;
  float s = wA * across + (1.0 - wA) * rise;
  float at = p_wave - p_turn * 0.5;
  float dist = abs(s - at) / max(p_band, 0.02);
  float envelope = smoothstep(0.0, 0.07, at) * (1.0 - smoothstep(0.93, 1.0, at));
  float nearRoof = smoothstep(0.0, 0.05, rise) * (1.0 - smoothstep(0.95, 1.0, rise));
  float border = smoothstep(0.0, 0.12, 1.0 - abs(uv.x)) * smoothstep(0.0, 0.16, 1.0 - abs(uv.y));
  float inX = step(abs(x), 1.0);
  float heart = exp(-dist * dist * 3.2);
  float halo = exp(-dist * dist * 0.55) - heart;
  float a;
  if (p_hard > 0.5) {
    a = step(dist, 1.0) * step(0.04, rise) * step(rise, 0.96) * inX * step(abs(uv.x), 0.9) * step(abs(uv.y), 0.92) * envelope * p_strength;
  } else {
    a = clamp((0.55 * heart + 0.22 * halo) * envelope * nearRoof * (1.0 - smoothstep(0.94, 1.02, abs(x))) * border * p_strength, 0.0, 1.0);
  }
  vec3 col = mix(c1, c0, (1.0 - smoothstep(0.25, 1.0, dist)));
  return vec4(col, a);
}`,
});
