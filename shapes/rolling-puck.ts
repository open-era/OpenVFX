import { defineShape } from '../core/define.ts';

// Orthographic projection of a cylinder. In this basis its end caps are ellipses
// and the visible wall is a sweep between them along the projected axis.
export const rollingPuck = defineShape({
  name: 'rolling-puck',
  about: 'Bevelled rubber puck with a grooved edge and a rotating broken stripe on its face.',
  params: { nx: 0, ny: 0.8, nz: 0.6, half: 0.27, angle: 0, stripe: 0.14, stamp: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 axis = vec2(p_nx, p_ny);
  float span = length(axis);
  axis /= max(span, 0.001);
  vec2 q = 1.18 * vec2(dot(uv, vec2(axis.y, -axis.x)), dot(uv, axis));
  float rise = span * p_half;
  float depth = max(0.035, p_nz);
  float front = sqrt(max(0.0, 1.0 - q.x*q.x));
  vec2 face = vec2(q.x, (q.y - rise) / depth);
  float r = length(face);
  float ca = cos(p_angle), sa = sin(p_angle);
  vec2 mark = vec2(ca*face.x + sa*face.y, ca*face.y - sa*face.x);
  if (p_stamp > 0.5) {
    float stripe = max(abs(r - 0.665) - p_stripe*0.5, mark.x - 0.46);
    float chevron = max(abs(mark.x + abs(mark.y)*0.88 - 0.43) - 0.12, abs(mark.y) - 0.34);
    float tail = max(abs(mark.y) - 0.085, abs(mark.x + 0.17) - 0.21);
    float badge = min(chevron, tail);
    float printD = min(stripe, badge - 0.045);
    vec3 paint = mix(c0, c2 * 0.48, fillw(badge - 0.045, 0.08));
    paint = mix(paint, c1, fillw(badge, 0.08));
    return vec4(paint, fillw(printD, 0.12));
  }
  float outer = length(vec2(q.x, max(abs(q.y)-rise, 0.0)/depth)) - 1.0;
  float wall = clamp((q.y + front*depth) / (2.0*rise) + 0.5, 0.0, 1.0);
  float azimuth = atan(-max(0.001,front), q.x) - p_angle;
  float knurl = smoothstep(0.23, 0.76, cos(azimuth*32.0 + abs(wall-0.5)*6.0));
  float grip = smoothstep(0.1, 0.2, wall) * (1.0 - smoothstep(0.8, 0.9, wall));
  float spec = pow(max(0.0, 0.91*front - 0.41*q.x), 9.0);
  vec3 rubber = mix(c1, c0, 0.08 + 0.19*spec + 0.16*grip*knurl);
  rubber *= 0.49 + 0.34*wall;
  rubber = mix(rubber, c2, 0.65*fillw(abs(wall-0.85)-0.045, 0.05));
  vec3 cap = mix(c0, c1, 0.20 + 0.30*smoothstep(-0.8, 0.8, face.x-face.y));
  cap = mix(cap, c1*0.54, 0.9*fillw(abs(r-0.825)-0.027, 0.04));
  cap = mix(cap, mix(c1, c2, 0.7 - 0.3*q.x), smoothstep(0.91, 0.965, r));
  vec3 rgb = mix(rubber, cap, fillw(r-1.0, 0.28));
  return vec4(inked(rgb, outer), fillw(outer, 0.5));
}`,
});
