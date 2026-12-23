import { defineShape } from '../core/define.ts';

/** A rectangular woven mesh screen in a bevelled rim; apertures stay open and square in the quad's own frame. */
export const sieveMesh = defineShape({
  name: 'sieve-mesh',
  about: 'A framed woven wire sieve with square openings, open between the strands.',
  params: { cells: 11, rim: 0.075, wire: 0.022 },
  glsl: `vec4 shape(vec2 uv) {
  float a = 1.0 / max(ASPECT, 0.08);
  vec2 q = vec2(uv.x, uv.y * a);
  float r = 0.045;
  vec2 outer = vec2(0.88, a * 0.88);
  vec2 qa = abs(q) - (outer - r);
  float dOuter = length(max(qa, 0.0)) + min(max(qa.x, qa.y), 0.0) - r;
  vec2 ih = vec2(max(outer.x - p_rim, 0.06), max(outer.y - p_rim, 0.06));
  vec2 qi = abs(q) - ih;
  float dInner = max(qi.x, qi.y);
  float dFrame = max(dOuter, -dInner);
  float cols = max(2.0, floor(p_cells + 0.5));
  float rows = max(2.0, floor(cols * ih.y / max(ih.x, 0.05) + 0.5));
  vec2 span = ih * 2.0;
  vec2 g = (q + ih) / span * vec2(cols, rows);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float w = max(p_wire, PIXEL * 0.45);
  float dx = (0.5 - abs(f.x)) * span.x / cols;
  float dy = (0.5 - abs(f.y)) * span.y / rows;
  float over = mod(cell.x + cell.y, 2.0);
  float dWire = max(min(dx, dy) - w, dInner);
  float sd = min(dFrame, dWire);
  float bevel = clamp(-dOuter / max(p_rim, 1e-3), 0.0, 1.0);
  vec3 frameCol = mix(c1, c0, 0.32 + 0.55 * bevel);
  float lip = 1.0 - smoothstep(0.0, 0.034, abs(dOuter + 0.022));
  frameCol = mix(frameCol, c2, lip * 0.75);
  float inner = 1.0 - smoothstep(0.0, 0.032, abs(dInner - 0.018));
  frameCol = mix(frameCol, c1, inner * 0.55);
  float across = mix(f.x, -f.y, over);
  float lit = 1.0 - smoothstep(0.05, 0.5, abs(across));
  float glint = 0.5 + 0.5 * cos(g.x * 2.1 + g.y * 2.7);
  vec3 wireCol = mix(c1, c0, 0.42 + 0.5 * lit);
  wireCol = mix(wireCol, c2, lit * (0.16 + 0.36 * glint));
  vec3 col = mix(wireCol, frameCol, step(0.0, dInner));
  return vec4(inked(col, sd * 2.6), fillw(sd, 0.022));
}`,
});

/** A low conical heap of fine grain on the floor: lit crest, shaded foot and speckled grit. */
export const grainMound = defineShape({
  name: 'grain-mound',
  about: 'A low settled heap of powder or grain with a lit crest and a speckled skirt.',
  params: { radius: 0.88, speckle: 9 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float dome = clamp(1.0 - r / p_radius, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.9, dome));
  float crest = clamp(1.0 - length(uv - vec2(-0.14, 0.2)) / 0.74, 0.0, 1.0);
  col = mix(col, c2, pow(crest, 3.0) * 0.55);
  vec2 g = floor((uv * 0.5 + 0.5) * p_speckle);
  float sp = hash21(g + 3.7);
  col *= 0.72 + 0.4 * sp;
  col = mix(col, c2, step(0.86, sp) * 0.4 * (0.25 + 0.75 * dome));
  col = mix(col, c1, smoothstep(0.58, 1.0, r / p_radius) * 0.55);
  return vec4(inked(col, d * 1.6), fill(d));
}`,
});

/** An angular pebble silhouette, used where a host cannot draw the solid mesh geometry. */
export const pebble = defineShape({
  name: 'pebble',
  about: 'A faceted angular pebble, an outline for a solid chunk of gravel.',
  params: { jag: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float edge = 0.76 + 0.11 * cos(3.0 * ang + 0.6) + 0.07 * p_jag * cos(5.0 * ang - 0.5);
  float d = (r - edge) * 1.1;
  float facet = smoothstep(-0.12, 0.2, uv.x * 0.62 + uv.y * 0.78 + 0.08);
  float shade = smoothstep(0.1, 0.72, r);
  vec3 col = mix(c1, c0, facet * (0.45 + 0.55 * (1.0 - shade)));
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.4, length(uv - vec2(-0.2, 0.24)))) * 0.65);
  return vec4(inked(col, d * 1.3), fill(d));
}`,
});
