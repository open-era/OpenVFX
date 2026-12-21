import { defineShape } from '../core/define.ts';

// A clipped rectangle in pane-local coordinates. Both the lens and its painted rim use this cut.
const cut = `float paneEdge(vec2 q) {
  vec2 b = abs(q) - vec2(0.91, 0.93);
  return max(max(b.x, b.y), (b.x + b.y + 0.21) * 0.7071);
}`;

export const rowRefraction = defineShape({
  name: 'rising-pane-refraction',
  about: 'A bank of convex glass flutes, each with its own optical centre and dispersive edges.',
  warp: true, channels: [1.17, 1, 0.83],
  params: { count: 5, pitch: 0.76, y: 0, halfX: 0.36, halfY: 0.6, bend: 0.6, lean: 0 },
  glsl: `${cut}
vec2 warp(vec2 uv) {
  vec2 p = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  float last = p_count - 1.0;
  float cell = clamp(floor(p.x / p_pitch + 0.5 * p_count), 0.0, last) - 0.5 * last;
  vec2 span = max(vec2(p_halfX, p_halfY), vec2(0.0001));
  vec2 q = (p - vec2(cell * p_pitch, p_y)) / span;
  float mask = 1.0 - smoothstep(-0.13, 0.0, paneEdge(q));
  vec2 ray = vec2(q.x * (0.62 + q.x * q.x) + p_lean, 0.38 * q.y - 0.16);
  return -ray * span * (0.5 * UNIT * p_bend * mask);
}`,
});

export const glassFacet = defineShape({
  name: 'rising-pane-facet',
  about: 'A bevel with a darker foot, curved internal reflection and a moving double catchlight.',
  params: { pass: 0, bevel: 0.14, line: 0, bend: 0.6, glint: 0.15, count: 5, aperture: 1, phase: 0 },
  glsl: `${cut}
vec4 shape(vec2 row) {
  float indexX = (row.x + 1.0) * 0.5 * p_count;
  float cell = clamp(floor(indexX), 0.0, p_count - 1.0);
  vec2 uv = vec2((indexX - cell - 0.5) / max(0.0001, 0.49 * p_aperture), row.y);
  float d = paneEdge(uv);
  float side = smoothstep(-0.7, 0.6, uv.y - 0.58 * uv.x);
  float rim = max(p_bevel, PIXEL);
  if (p_pass < 0.5) {
    float border = abs(d + 0.5 * rim) - 0.5 * rim;
    vec3 tint = mix(c1, c0, side);
    float face = EDGE > 0.2 ? 0.11 + 0.25 * pow(abs(uv.x), 3.0) : 0.0;
    float a = max(fillw(border, rim), face * fill(d));
    return vec4(inked(tint, border * 2.5), a);
  }
  float clipFace = fillw(d + rim * 0.86, 0.1);
  if (p_pass < 1.5) {
    float arc = uv.y + 0.56 - 0.42 * p_bend * uv.x * uv.x - 0.14 * uv.x;
    float band = stroke(arc, 0.13 + 0.055 * uv.x);
    float edge = stroke(uv.x - 0.63 + 0.13 * uv.y * uv.y, 0.09) * fillw(0.14 - arc, 0.08);
    return vec4(mix(c0, c1, side), max(band, edge) * clipFace);
  }
  float offset = 0.17 * sin(cell * 4.7 + p_phase) - 1.35 * ((cell + 0.5) / p_count - 0.5);
  float s = uv.x - 0.72 * uv.y + p_bend * 0.29 * uv.y * uv.y - p_line - offset;
  float twin = PIXEL < p_glint * 0.72 ? stroke(s + 2.0 * p_glint, p_glint * 0.36) : 0.0;
  float shine = max(stroke(s, p_glint), twin);
  float tip = stroke(uv.y - 0.85, 0.074) * fillw(abs(uv.x + 0.24) - 0.36, 0.2);
  return vec4(mix(c0, c1, side), max(shine * clipFace, tip));
}`,
});
