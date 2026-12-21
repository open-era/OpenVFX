import { defineShape } from '../core/define.ts';

/** A wave of hotter colour chases the previous one up a split, wind-bent flame. */
export const flashWick = defineShape({
  name: 'flash-wick',
  about: 'Curling flame with two side tongues and a travelling change of colour.',
  params: { phase: 0, bend: 1, split: 1, front: 0, back: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Leave space for the soft edge outside the silhouette on all four sides.
  vec2 wick = uv * 1.12;
  float y = (wick.y + 0.86) / 1.69;
  float h = clamp(y, 0.0, 1.0);
  float t = p_phase;
  float x = wick.x - p_bend*h*(0.17*sin(8.0*h-t) + 0.11*sin(4.0*h-0.57*t));
  float foot = sqrt(max(0.0, 1.0 - pow(max(0.0, 1.0-h*4.5), 2.0)));
  float body = (0.48 + 0.05*sin(15.0*h-1.3*t)) * foot * (1.0-h);
  float d = max(abs(x) - body, max(-y, y-1.0));
  for (int i = 0; i < 2; i++) {
    float side = float(i)*2.0-1.0;
    float lengthY = 0.47 + side*0.08 + 0.09*sin(t*0.87+side*1.8);
    float s = clamp((h-0.08)/lengthY, 0.0, 1.0);
    float curl = 0.18 + 0.41*sin(s*2.0) + 0.09*sin(7.0*s-t+side)*s;
    float wing = abs(side*x-curl*p_split) - 0.19*(1.0-s)*smoothstep(0.0,0.26,s);
    d = min(d, max(wing, max(0.08-y, y-0.08-lengthY)));
  }
  float travel = h + 0.12*abs(x) + 0.055*sin(9.0*x + t);
  float heat = smoothstep(travel, travel+0.17, p_front) * (1.0-smoothstep(travel, travel+0.23, p_back));
  float rim = smoothstep(-0.22, -0.015, d);
  vec3 cool = mix(c0, c1, 0.24 + 0.76*rim);
  vec3 hot = c2 * (1.0 - 0.32*rim);
  vec3 col = mix(cool, hot, heat);
  return vec4(inked(col, d*1.35), max(fillw(d, 0.46), EDGE*0.42*halo(max(d,0.0),0.17)));
}`,
});
