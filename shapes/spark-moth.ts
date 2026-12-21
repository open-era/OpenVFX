import { defineShape } from '../core/define.ts';

// A single annulus with a moving gap in each sector keeps all the stitches in one draw.
export const mothThread = defineShape({
  name: 'moth-thread',
  about: 'A circle traced in several arcs at once, lit at the advancing tips.',
  params: { count: 7, offset: 0, head: 1, tail: 0, width: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  float radius = length(uv);
  float turn = (atan(uv.y, uv.x + 0.00001) - p_offset) / 6.2831853;
  float s = fract(turn * p_count);
  float arc = (p_head - p_tail) * 0.5;
  float gap = abs(fract(s - p_tail - arc + 0.5) - 0.5) - arc;
  float side = abs(radius - 0.78) - p_width * 0.5;
  float end = mix(gap * 4.90 / p_count, -0.2, smoothstep(0.475, 0.5, arc));
  float d = max(side, end);
  vec3 shade = mix(c0, c1, smoothstep(0.0, 0.55, s));
  shade = mix(shade, c2, smoothstep(0.55, 1.0, s));
  float a = max(fillw(d, 0.065), 0.45 * EDGE * halo(max(d, 0.0), p_width * 1.4));
  return vec4(inked(shade, d * 5.0), a);
}`,
});

/** Paired swept forewings above two scalloped hindwings. Local up points along the flight. */
export const sparkMoth = defineShape({
  name: 'spark-moth',
  about: 'A luminous moth with paired eyespots, curled feelers and folding wings.',
  params: { open: 1, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y) * 1.22;
  vec2 w = vec2(q.x / p_open, q.y);
  w.y -= (1.0 - p_open) * w.x * 0.42;
  vec2 fore = w - vec2(0.424, 0.18);
  vec2 hind = w - vec2(0.302, -0.188);
  float top = length(vec2(dot(fore, vec2(0.878, 0.478)) * 0.51, dot(fore, vec2(-0.478, 0.878)))) - 0.253;
  top = max(top, w.x * 0.56 + w.y - 0.908);
  float lower = length(vec2(dot(hind, vec2(0.76,-0.65)) * 0.64, dot(hind, vec2(0.65,0.76)))) - 0.231;
  lower += 0.018 * cos(w.x * 32.0);
  float wing = min(top, lower) * p_open;
  float body = length(vec2(q.x, (q.y + 0.042) * 0.245)) - 0.094;
  float head = length(q - vec2(0.0, 0.257)) - 0.105;
  float feeler = abs(q.x - 0.055 - 1.82 * (q.y - 0.267) * (q.y - 0.267)) - 0.024;
  feeler = max(feeler, abs(q.y - 0.451) - 0.16);
  float spine = min(min(body, head), feeler);
  float d = min(wing, spine);
  float eye = length(w - vec2(0.584, 0.255));
  vec3 wingCol = mix(c1, c0, smoothstep(0.025, 0.12, -top));
  wingCol = mix(wingCol, c2, 1.0 - smoothstep(0.063, 0.097, eye));
  float scallop = 1.0 - smoothstep(0.012, 0.043, abs(lower + 0.087));
  wingCol = mix(wingCol, c2, 0.7 * scallop * step(0.0, top));
  vec3 color = mix(wingCol, c2, 1.0 - smoothstep(-0.02, 0.02, spine));
  float light = EDGE * p_shine * halo(max(d, 0.0), 0.167);
  return vec4(inked(color, d * 1.6), max(fillw(d, 0.29), light * 0.68));
}`,
});
