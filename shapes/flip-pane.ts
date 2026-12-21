import { defineShape } from '../core/define.ts';

/** A slanted cut of glass with a polished return edge and a pair of reflected strips. */
export const flipPane = defineShape({
  name: 'flip-pane',
  about: 'A beveled glass pane catching a moving reflection as light crosses its face.',
  params: { span: 0.32, sweep: 0, rim: 0.025 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x - 0.13 * uv.y;
  float y = uv.y + 0.32 * x;
  float w = max(p_rim, PIXEL * 0.8);
  float box = max(abs(x) - p_span, abs(y) - 0.74);
  float back = max(abs(x - 0.058) - p_span, abs(y + 0.047) - 0.74);
  float facet = fillw(back, 0.09) * (1.0 - fillw(box, 0.09));
  float rim = stroke(box, w);
  float stripe = y - 1.35 * x - p_sweep;
  float bars = max(stroke(stripe, 0.082), stroke(stripe - 0.146, 0.024));
  bars *= fillw(box + 0.035, 0.12);
  float sheen = 0.5 + 0.5 * cos(5.0 * y + 3.0 * x - p_sweep * 2.0);
  float shade = smoothstep(-0.12, 0.12, x - 0.44 * y);
  vec3 edge = mix(mix(c0, c2, sheen), c1, shade);
  vec3 rgb = mix(c1, edge, rim);
  rgb = mix(rgb, mix(c0, c2, sheen), bars);
  float glass = EDGE > 0.2 ? (0.09 + 0.13 * sheen) * fillw(box, 0.12) : 0.0;
  float reflection = bars * (EDGE > 0.2 ? 0.47 : 1.0);
  return vec4(rgb, max(max(rim, facet), max(reflection, glass)));
}`,
});
