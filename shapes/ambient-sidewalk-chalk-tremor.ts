import { defineShape } from '../core/define.ts';

// All three passes use one coordinate field. The digits shake with their boxes, but
// the pores in the paving stay still as the pigment moves across them.
export const chalkCourt = defineShape({
  name: 'sidewalk-chalk-court',
  about: 'Hand-ruled hopscotch squares, numerals and shake marks with loose grains of chalk.',
  params: { pass: 0, phase: 0, beat: 0, reach: 0.04, width: 0.025, grit: 0.6, lean: 0.12, ticks: 2 },
  glsl: `float chalkLine(vec2 v, vec2 a, vec2 b) {
  vec2 ab = b - a;
  vec2 av = v - a;
  return length(av - ab * clamp(dot(av, ab) / dot(ab, ab), 0.0, 1.0));
}
float chalkNumber(vec2 v, float n) {
  vec2 tl = vec2(-0.066, 0.103);
  vec2 tr = vec2(0.066, 0.103);
  vec2 bl = -tr;
  vec2 br = -tl;
  vec2 ml = vec2(-0.066, 0.0);
  vec2 mr = vec2(0.066, 0.0);
  if (n < 1.5) {
    return min(chalkLine(v, vec2(-0.059, 0.05), vec2(0.01, 0.107)),
               chalkLine(v, vec2(0.01, 0.107), vec2(0.008, -0.102)));
  }
  if (n < 2.5) {
    return min(min(chalkLine(v, tl, tr), chalkLine(v, tr, mr)),
               min(chalkLine(v, mr, bl), chalkLine(v, bl, br)));
  }
  if (n < 3.5) {
    return min(min(chalkLine(v, tl, tr), chalkLine(v, tr, br)),
               min(chalkLine(v, br, bl), chalkLine(v, vec2(-0.026, 0.0), mr)));
  }
  if (n < 4.5) {
    return min(chalkLine(v, vec2(0.04, 0.095), vec2(0.04, -0.109)),
               min(chalkLine(v, vec2(-0.017, 0.108), ml), chalkLine(v, ml, mr)));
  }
  if (n < 5.5) {
    return min(min(chalkLine(v, tl, tr), chalkLine(v, tl, ml)),
               min(chalkLine(v, ml, mr), min(chalkLine(v, mr, br), chalkLine(v, br, bl))));
  }
  return min(chalkLine(v, vec2(0.027, 0.112), vec2(-0.062, -0.021)),
             abs(length(v + vec2(0.0, 0.042)) - 0.064));
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_lean * q.y;
  float t = p_beat + p_phase;
  float surge = p_reach * (0.72 + 0.28 * cos(t - p_phase + q.y * 3.0));
  q += surge * vec2(sin(t + q.y * 4.3) + 0.22 * cos(2.0*t + q.y * 13.0),
                    0.64 * cos(t + 4.7*q.x) + 0.20 * sin(2.0*t + 11.0*q.x));
  q += 0.012 * vec2(sin(13.0*q.y + p_phase), cos(11.0*q.x + 4.0*q.y + p_phase));
  q += 0.014 * p_grit * (vec2(vnoise(q * 54.0), vnoise(q.yx * 63.0)) - 0.5);
  float row = clamp(floor((q.y + 0.8) / 0.4), 0.0, 3.0);
  float pair = mod(row, 2.0);
  vec2 v = vec2(abs(q.x), q.y);
  float d = 2.0;
  float w = p_width;
  if (p_pass < 0.5) {
    // A single square alternates with a pair. Run the cross strokes past the corners.
    float y = -0.6 + 0.4 * row;
    d = chalkLine(v, vec2(0.29*(1.0+pair), y-0.21), vec2(0.29*(1.0+pair), y+0.21));
    if (pair > 0.5) d = min(d, length(vec2(v.x, max(0.0, abs(v.y-y) - 0.202))));
    float edge = clamp(floor(q.y / 0.4 + 0.5), -2.0, 2.0);
    d = min(d, chalkLine(v, vec2(0.0, 0.4*edge), vec2(edge < -1.5 ? 0.32 : 0.615, 0.4*edge)));
  } else if (p_pass < 1.5) {
    float n = 1.0 + row + floor(row * 0.5) + pair * step(0.0, q.x);
    vec2 local = vec2(q.x - sign(q.x) * 0.29 * pair, q.y + 0.6 - row*0.4);
    local.x -= local.y * 0.09;
    d = chalkNumber(local, n);
    w *= 0.79;
  } else {
    // Short, bowed action lines echo the actual displacement near opposite corners.
    float side = sign(q.x);
    float h = q.y - side * 0.24;
    float index = clamp(floor((v.x - 0.665) / 0.071 + 0.5), 0.0, p_ticks - 1.0);
    float arc = 0.665 + index * 0.071 + surge * sin(t + side) * 0.32;
    d = length(vec2(v.x - arc + h*h*0.83, max(0.0, abs(h) - 0.146 + index*0.034)));
    w *= 0.72;
  }
  float grain = hash21(floor(uv * 132.0 + PLAY * 28.0));
  float tooth = hash21(floor(uv * 242.0));
  float radius = max(w, PIXEL * 0.54) * (1.0 + p_grit * (grain - 0.48));
  float sd = d - radius;
  float body = fillw(sd, 0.032);
  float crumbs = step(1.0 - 0.16*p_grit, tooth) * fillw(d - radius * 2.24, 0.018);
  vec3 pigment = mix(c0, c1, smoothstep(0.34, 1.12, d / max(radius, 0.001)) * 0.81);
  pigment = mix(pigment, c2, (0.14 + p_grit * 0.63) * smoothstep(0.49, 0.96, tooth));
  vec3 chalk = mix(mix(c0, c1, grain), inked(pigment, sd * max(8.0, 0.22 / max(w, 0.001))), body);
  return vec4(chalk, max(body, crumbs));
}`,
});
