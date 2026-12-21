import { defineShape } from '../core/define.ts';

// The far end narrows with distance. A second pass puts the near rail in front of the kernels.
export const winnowingTray = defineShape({
  name: 'winnowing-tray',
  about: 'A shallow wooden pan with a rolled edge, a recessed bed and knots along the front board.',
  params: { rail: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float side = abs(x) + 0.089 * clamp(y, -0.54, 0.59);
  vec2 q = vec2(side - 0.83, (abs(y - 0.07) - 0.57) * 0.45);
  float outer = length(max(q, vec2(0.0))) + min(max(q.x,q.y),0.0) - 0.062;
  float bed = outer + 0.072;
  float knot = length(vec2((x + 0.37) * 3.7, (y + 0.675) * 9.0));
  float vein = y + 0.026 * sin(7.0*x + p_phase) + 0.012 * sin(14.0*x - y*5.0);
  float lines = sin(vein*45.0 + 1.6*sin(vein*14.0 + x) + p_phase);
  float whorl = mix(lines, sin(knot * 10.0), 1.0 - smoothstep(0.35, 1.25, knot));
  float timber = 0.66 + 0.084 * whorl + 0.075 * sin(22.0*vein + x);
  vec3 board = mix(c1,c0,0.48 + 0.17*y) * timber;
  vec3 lip = mix(c0,c2,0.34 + 0.1*lines);
  vec3 paint = mix(board,lip,fillw(abs(outer+0.027)-0.025,0.07));
  paint *= 1.0 - 0.35 * fillw(abs(bed)-0.019,0.045);
  if (p_rail > 0.5) {
    float end = abs(x) - 0.936 - 0.063 * (y+0.5);
    float face = max(end, (abs(y+0.67)-0.224)*0.45);
    outer = face + 0.014 * smoothstep(0.88,0.945,abs(x));
    paint = mix(c1,c0,0.3) * timber;
    paint = mix(paint,c0*0.78,fillw(abs(abs(x)-0.836)-0.044,0.07));
    paint = mix(paint,lip,fillw(abs(y+0.497)-0.062,0.12));
    paint *= 1.0 - 0.45*fillw(abs(y+0.825)-0.027,0.06);
  }
  return vec4(inked(paint,outer*2.6),fillw(outer,0.14));
}`,
});
