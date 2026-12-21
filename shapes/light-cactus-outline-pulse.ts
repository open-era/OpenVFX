import { defineShape } from '../core/define.ts';

/** The same signed contour locates both the plant and the two bands of light. */
export const cactusContour = defineShape({
  name: 'cactus-contour',
  about: 'A ribbed saguaro with bent arms, a luminous rim and an outer pulse.',
  params: { layer: 0, reach: 0.5, girth: 0.155, lift: 0.5, offset: 0, line: 0.04, spread: 0.1, beat: 0.5, rows: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float side = sign(uv.x);
  float base = -0.215 + side * 0.108;
  float top = base + p_lift + side * (0.034 + p_offset);
  float bend = 0.176;
  vec2 q = vec2(x - p_reach + bend, uv.y - base - bend);
  // A quarter circle tangent to a horizontal root and a vertical tip.
  float branch = length(q) - bend;
  if (q.x < 0.0) branch = q.y + bend;
  else if (q.y > 0.0) branch = length(vec2(x - p_reach, max(0.0, uv.y - top)));
  float arm = abs(branch) - p_girth * 0.72;
  vec2 foot = vec2(x - p_girth, -uv.y - 0.744) + 0.038;
  float bottom = length(max(foot, vec2(0.0))) + min(max(foot.x, foot.y), 0.0) - 0.038;
  float stem = max(bottom, length(vec2(x, max(0.0, uv.y - 0.586))) - p_girth);
  float joint = max(0.0, 0.05 - abs(stem - arm));
  float d = min(stem, arm) - 5.0 * joint * joint;
  float w = max(0.65 * PIXEL, p_line * (0.55 + p_beat * 0.82));
  if (p_layer < 0.5) {
    float across = uv.x / p_girth;
    float along = uv.y;
    if (arm < stem) {
      float arc = atan(max(0.0, q.x), max(0.0001, -q.y));
      along = min(q.x, 0.0) + bend * arc + max(0.0, q.y);
      float rib = q.y > 0.0 && q.x > 0.0 ? x - p_reach : branch;
      across = side * rib / (p_girth * 0.72);
    }
    float flute = 0.5 + 0.5 * cos(10.0 * across);
    float shade = clamp(0.34 - 0.28 * across + 0.22 * flute, 0.0, 1.0);
    vec2 cell = vec2(across * 1.65, along * p_rows + 0.5 * floor(across * 1.65 + 0.5));
    vec2 pin = abs(fract(cell + 0.5) - 0.5);
    float bud = fillw((pin.x + pin.y * 0.8 - 0.224) * 0.1, 0.025);
    float ridge = smoothstep(0.38, 0.86, flute);
    vec3 skin = mix(c1 * (0.28 + 0.32 * shade), c0, 0.14 + 0.86 * ridge);
    return vec4(mix(skin, c2, 0.91 * bud), fillw(d, 0.15));
  }
  if (p_layer < 1.5) {
    float r = p_spread * (0.36 + 0.64 * p_beat);
    float edge = abs(d) - w * 0.54;
    float a = halo(max(0.0, edge), r) * (0.38 + 0.5 * p_beat);
    if (EDGE <= 0.2) a = fillw(edge - r * 0.51, 0.06);
    return vec4(mix(c0, c1, smoothstep(0.0, r, edge)), a);
  }
  float hot = smoothstep(-0.65, 0.75, uv.y) * 0.36 + 0.58 * p_beat;
  vec3 rim = mix(c0, c1, hot);
  float inner = 1.0 - smoothstep(0.06, 0.38, abs(d) / w);
  return vec4(mix(rim, c2, inner * (0.36 + 0.64 * p_beat)), stroke(d, w));
}`,
});

/** A soft pool of contact light on the floor under the cactus, breathing with its pulse. */
export const cactusFoot = defineShape({
  name: 'cactus-foot',
  about: 'A radial pool of light on the floor beneath the cactus, swelling and fading with its beat.',
  params: { beat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float R = 0.62 + 0.24 * p_beat;
  float r = length(uv);
  float a = halo(r, R) * (0.42 + 0.36 * p_beat);
  if (EDGE <= 0.2) a = fillw(r - R * 0.72, 0.08);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.85, R - r));
  return vec4(col, a);
}`,
});
