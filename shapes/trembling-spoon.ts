// Shapes for the trembling metal spoon on a counter: the counter slab seen from above or on the floor, the
// vibration rings running across it, and the top-down outlines of the spoon's bowl and handle for flat hosts.
// In GLSL each parameter is read as p_<name>; c0, c1, c2 are the layer's three colours; U is layer time 0..1.
import { defineShape } from '../core/define.ts';

/** A rounded counter slab: a grain field in the deeper role inside a wide accent border band and beveled lip. */
export const counterTop = defineShape({
  name: 'counter-top',
  about: 'A rounded counter slab with brushed grain, plank seams, an accent border band and a soft top sheen.',
  params: { corner: 0.2, band: 0.18, grain: 1, seams: 2, gloss: 0.55, turn: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  vec2 halfSize = vec2(ASPECT, 1.0) * 0.94;
  float rad = p_corner;
  vec2 q = abs(p) - (halfSize - vec2(rad));
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
  float inside = max(-d, 0.0);
  // brushed grain along the slab length, gently bent
  vec2 g = rot2(p_turn) * p;
  float n1 = vnoise(vec2(g.x * 1.7, g.y * 21.0));
  float n2 = vnoise(vec2(g.x * 4.0 + 5.3, g.y * 58.0));
  float streak = 0.55 * n1 + 0.28 * sin((g.y + 0.035 * sin(g.x * 2.2)) * 54.0) + 0.17 * n2;
  float grain = clamp(streak * 0.5 + 0.5, 0.0, 1.0) * p_grain;
  // inner field: deeper role streaked with the main one
  vec3 fieldCol = mix(c1, c0, 0.14 + 0.4 * grain);
  float seamD = 10.0;
  for (int i = 1; i <= 4; i++) {
    float on = step(float(i), p_seams + 0.5);
    float sy = mix(-halfSize.y, halfSize.y, float(i) / (p_seams + 1.0));
    float sd = abs(p.y - sy - 0.008 * sin(p.x * 1.6 + float(i)));
    seamD = min(seamD, mix(10.0, sd, on));
  }
  fieldCol = mix(fieldCol, c1, (1.0 - smoothstep(0.0, 0.014, seamD)) * 0.6);
  // wide accent border band, a darker seam line inside it and a bright lip on the very edge
  float band = 1.0 - smoothstep(p_band - 0.012, p_band, inside);
  vec3 bandCol = mix(c2, c0, 0.2 * grain);
  float seamLine = 1.0 - smoothstep(0.0, 0.022, abs(inside - p_band));
  float lip = 1.0 - smoothstep(0.0, 0.03, inside);
  vec3 col = mix(fieldCol, bandCol, band * 0.9);
  col = mix(col, c1, seamLine * 0.55);
  col = mix(col, c2, lip * 0.55);
  // soft sheen from the upper-left corner
  float sheen = p_gloss * halo(length(p - vec2(-ASPECT * 0.45, 0.42)), 1.15);
  col = mix(col, c2, sheen * 0.32);
  return vec4(inked(col, d), fill(d));
}`,
});

/** Expanding elliptical vibration rings across a surface, buzzed a little around the rim. */
export const counterRipple = defineShape({
  name: 'counter-ripple',
  about: 'Expanding vibration rings on a surface, their circumference slightly buzzed and thinning as they spread.',
  params: { rings: 4, width: 0.055, wobble: 0.024, phase: 0, span: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float buzz = 1.0 + p_wobble * (0.55 * sin(ang * 7.0 + U * 46.0) + 0.32 * sin(ang * 13.0 - U * 58.0) + 0.22 * sin(ang * 4.0 + U * 23.0));
  float a = 0.0;
  vec3 col = c0;
  for (int i = 0; i < 8; i++) {
    float on = step(float(i), p_rings - 0.5);
    float born = fract(p_phase + float(i) / max(p_rings, 1.0)) * 0.72;
    float life = max(0.86 - born, 0.1);
    float ph = clamp((U - born) / life, 0.0, 1.0);
    float act = on * step(0.0, (U - born) / life) * step((U - born) / life, 0.999);
    float ease = 1.0 - (1.0 - ph) * (1.0 - ph);
    float rad = mix(0.07, p_span, ease) * buzz;
    float w = p_width * (1.0 - 0.7 * ph) * (0.82 + 0.18 * cos(float(i) * 2.1 + p_phase * 6.283));
    float band = stroke(r - rad, w) * act;
    if (band > a) { a = band; col = mix(c0, c1, ph * ph); }
  }
  return vec4(col, a);
}`,
});

/** The spoon bowl seen from above: an oval dish with a bright rim, a lit crescent and a shaded far lip. */
export const spoonBowlTop = defineShape({
  name: 'spoon-bowl-top',
  about: 'An oval spoon bowl seen from above, with a shaded dish, a bright rim band and a lit crescent.',
  params: { gloss: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dOut = r - 0.94;
  float lit = clamp(dot(uv / max(r, 0.0001), normalize(vec2(0.55, -0.83))), -1.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.5 + 0.4 * lit + 0.18 * r, 0.0, 1.0));
  float shade = smoothstep(0.55, 0.95, r) * smoothstep(0.25, 0.95, -lit);
  col = mix(col, c1, shade * 0.5);
  float rim = smoothstep(0.775, 0.845, r) * (1.0 - smoothstep(0.9, 0.945, r));
  col = mix(col, mix(c0, c2, 0.68), rim * 0.9);
  float cres = smoothstep(0.6, 0.9, r) * smoothstep(0.2, 0.95, lit);
  col = mix(col, c2, cres * p_gloss);
  return vec4(inked(col, dOut), fill(dOut));
}`,
});

/** The spoon handle seen from above: a tapered bar swelling into a paddle, a bright centre ridge and lit tip. */
export const spoonHandleTop = defineShape({
  name: 'spoon-handle-top',
  about: 'A tapered spoon handle seen from above, with a bright centre ridge and a rounded paddle tip.',
  params: { gloss: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp((uv.x + 1.0) * 0.5, 0.0, 1.0);
  float w = 0.100 - 0.030 * smoothstep(0.05, 0.32, s) + 0.064 * smoothstep(0.44, 0.86, s);
  float cap = max(0.0, (s - 0.88) / 0.12);
  w *= sqrt(max(0.0, 1.0 - cap * cap));
  float wu = w / 0.175;
  float d = abs(uv.y) - wu;
  float across = clamp(abs(uv.y) / max(wu, 0.0001), 0.0, 1.0);
  vec3 col = mix(c1, c0, 1.0 - across * across * 0.62);
  float ridge = 1.0 - smoothstep(0.0, 0.46, across);
  col = mix(col, c2, ridge * ridge * p_gloss * 0.82);
  float tip = smoothstep(0.6, 0.94, s) * ridge;
  col = mix(col, c2, tip * 0.62);
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});
