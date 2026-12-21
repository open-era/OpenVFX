import { defineShape } from '../core/define.ts';

/** Folded carnival half-mask. The eye apertures cut all the way through to the scene. */
export const dominoMask = defineShape({
  name: 'domino-mask-snap',
  about: 'A winged eye mask with a scalloped brow, gilded eye rims and a lozenge at the bridge.',
  params: { arch: 0.3, gleam: -0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float upper = 0.2 + 0.15 * sin(4.9 * x) + p_arch * smoothstep(0.48, 0.93, x);
  float lower = -0.36 + 0.17 * smoothstep(0.0, 0.18, x) - 0.12 * sin(4.7 * x)
                + 0.46 * smoothstep(0.49, 1.0, x);
  float edge = max(max(y - upper, lower - y), x - 0.815 - 0.24 * y);
  vec2 eye = vec2(x - 0.39, y - 0.22 * (x - 0.39));
  float hole = length(vec2(eye.x * 0.56, eye.y)) - 0.127 + 0.07 * abs(eye.x);
  float d = max(edge, -hole);
  float facet = 0.15 + 0.72 * smoothstep(-0.17, 0.12, y + 0.16 * uv.x);
  vec3 paint = mix(c1, c0, facet);
  float piping = min(abs(edge + 0.063) - 0.019, abs(hole - 0.054) - 0.027);
  float stone = x + abs(y - 0.1) * 0.64 - 0.096;
  float stud = length(vec2(x - 0.745, y - 0.103)) - 0.046;
  paint = mix(paint, c2, fillw(min(min(stone, stud), piping), 0.09));
  float sheen = 1.0 - smoothstep(0.0, 0.105, abs(uv.x + y * 0.37 - p_gleam));
  paint = mix(paint, c2, sheen * 0.55);
  return vec4(inked(paint, d * 1.7), fillw(d, 0.22));
}`,
});
