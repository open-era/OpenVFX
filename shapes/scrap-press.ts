import { defineShape } from '../core/define.ts';

/** A scrap press with a split feed gate, a driven pulley and a louvred motor cover. */
export const scrapPress = defineShape({
  name: 'scrap-press',
  about: 'The two halves of the hopper kick apart as the flywheel turns.',
  params: { open: 0, turn: 0 },
  glsl: `float pressBox(vec2 v, vec2 b) {
  vec2 d = abs(v) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float body = pressBox(uv + vec2(0.0, 0.13), vec2(0.68, 0.40)) - 0.055;
  float feet = pressBox(q - vec2(0.49, -0.60), vec2(0.14, 0.085)) - 0.016;
  float rail = pressBox(uv - vec2(0.0, 0.26), vec2(0.80, 0.075)) - 0.022;
  float throat = pressBox(uv - vec2(0.0, 0.38), vec2(0.50, 0.062));
  vec2 flap = q - vec2(0.63, 0.44);
  float angle = p_open * (uv.x < 0.0 ? 1.23 : 0.88);
  vec2 lid = vec2(dot(flap, vec2(cos(angle), -sin(angle))), dot(flap, vec2(sin(angle), cos(angle))));
  float gate = pressBox(lid + vec2(0.31, 0.0), vec2(0.288, 0.046)) - 0.016;
  float hinge = length(flap) - 0.093;
  float d = min(min(body, feet), min(min(rail, throat), min(gate, hinge)));
  vec3 col = mix(c1, c0, 0.22 + 0.7 * fillw(body + 0.075, 0.1));
  col = mix(col, c1, fillw(min(feet, throat), 0.09));
  float band = pressBox(uv - vec2(0.0, 0.26), vec2(0.755, 0.058));
  float stripes = cos(28.0 * (uv.x - 0.75 * uv.y));
  col = mix(col, mix(c1, c2, smoothstep(-0.16, 0.16, stripes)), fillw(band, 0.06));
  vec2 hub = uv - vec2(-0.29, -0.16);
  float r = length(hub);
  col = mix(col, c1, fillw(r - 0.276, 0.25));
  float a = atan(hub.y, hub.x + 0.0001) + p_turn;
  float spokes = max(r - 0.20, abs(sin(3.0 * a)) * r - 0.036);
  col = mix(col, c2, fillw(min(spokes, abs(r - 0.20) - 0.026), 0.05));
  col = mix(col, c0, fillw(r - 0.078, 0.07));
  vec2 vent = uv - vec2(0.33, -0.18);
  vent.y = abs(vent.y) - 0.115;
  float slots = min(pressBox(vent, vec2(0.205, 0.028)), pressBox(uv - vec2(0.33, -0.18), vec2(0.205, 0.028)));
  col = mix(col, c1, fillw(slots - 0.012, 0.05));
  col = mix(col, c2, fillw(pressBox(uv - vec2(0.33, 0.052), vec2(0.20, 0.036)), 0.05));
  col = mix(col, c2, fillw(gate, 0.06));
  col = mix(col, c1, fillw(hinge, 0.09));
  col = mix(col, c0, fillw(hinge + 0.052, 0.04));
  return vec4(inked(col, d * 1.65), fillw(d, 0.15));
}`,
});
