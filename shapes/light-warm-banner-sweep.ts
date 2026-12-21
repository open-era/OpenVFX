import { defineShape } from '../core/define.ts';

/** The cloth and its moving highlight share a fold field, so the light follows the flying hem. */
export const festivalSilk = defineShape({
  name: 'festival-silk',
  about: 'A suspended swallowtail with rolled piping, a woven sun and a raking light across the pleats.',
  params: { phase: 0, wind: 0.08, slope: 0, bend: 0, notch: 0.3, front: 0, shine: 0, pass: 0, gilding: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (0.76 - uv.y + (p_slope + p_bend * uv.x) * uv.x) / 1.52;
  float wave = sin(5.5 * t - p_phase);
  float x = (uv.x - p_wind * t * wave) / (0.74 - 0.05 * t);
  float a = x * 6.5 + 1.6 * t + 0.54 * wave;
  float h = sin(a) + 0.26 * sin(2.0 * a);
  vec3 n = normalize(vec3(-0.58 * (cos(a) + 0.52 * cos(2.0 * a)), 0.19 * wave, 1.0));
  float diffuse = max(dot(n, normalize(vec3(-0.8, 0.45, 0.8))), 0.0);
  float hem = 1.0 - p_notch * (1.0 - abs(x)) + 0.018 * h;
  float d = max(0.7 * (abs(x) - 1.0), 1.68 * max(-t, t - hem));
  float sweep = t + 0.14 * x - 0.028 * h - p_front;
  float lit = 1.0 - smoothstep(-0.09, 0.09, sweep);
  float glint = 1.0 - smoothstep(0.0, 0.14, abs(sweep));
  float piping = max(stroke(d + 0.09, 0.059), stroke(t - 0.085, 0.045));
  vec2 q = vec2(x, (t - 0.40) * 3.6 + h * 0.025);
  float angle = atan(q.y, q.x + 0.00001);
  float ray = pow(abs(cos(4.0 * angle)), 5.0);
  float sun = max(fillw(length(q) - 0.23, 0.17), stroke(length(q) - 0.36 - 0.22 * ray, 0.11));
  float trim = max(piping, sun);
  float light = p_shine * (0.12 + 0.88 * diffuse);
  if (p_pass > 0.5) {
    float gleam = max(glint, trim * lit * 0.52);
    float coverage = fillw(d, 0.24) * gleam * light;
    if (EDGE < 0.2) coverage = step(0.55, coverage);
    return vec4(mix(c0, c2, trim * 0.72 + 0.24 * diffuse), coverage);
  }
  float pleat = smoothstep(0.32, 0.72, diffuse);
  vec3 shade = mix(c1, 0.62 * c0, p_gilding);
  vec3 silk = mix(shade, c0, pleat) * (0.43 + 0.18 * diffuse + 0.39 * lit * p_shine);
  silk = mix(silk, mix(c2, c0, 0.55 * p_gilding) * (0.67 + 0.33 * lit), trim);
  return vec4(inked(silk, d * 1.8), fillw(d, 0.3));
}`,
});
