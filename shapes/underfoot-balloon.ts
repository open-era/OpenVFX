import { defineShape } from '../core/define.ts';

/** Local coordinates are measured from the centre in balloon half-heights. */
export const underfootBalloon = defineShape({
  name: 'underfoot-balloon',
  about: 'A backlit rubber balloon with a pinched neck, folded lip and two window reflections.',
  params: { roundness: 0.83, gleam: 0, pulse: 0.5, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.28;
  float taper = 1.0 - 0.38 * pow(clamp(0.5 - 0.5*q.y, 0.0, 1.0), 3.0);
  vec2 v = vec2(q.x / (p_roundness * taper), q.y);
  float r = length(v);
  float d = (r - 1.0) * 0.69;
  float throat = clamp((-q.y - 1.0) / 0.17, 0.0, 1.0);
  float lip = max(abs(q.x) - (0.048 + 0.094 * throat), abs(q.y + 1.068) - 0.093);
  float tie = length(vec2(q.x * 0.72, q.y + 1.002)) - 0.064;
  float rim = min(d, min(lip, tie));
  float pool = length((v - vec2(-0.14, 0.18)) * vec2(1.0, 0.89));
  float shade = smoothstep(0.42, 1.18, pool);
  float lamp = 1.0 - smoothstep(0.02, 0.8 + 0.12*p_pulse, pool);
  float edge = smoothstep(0.83, 0.98, r);
  if (EDGE < 0.2) {
    shade = step(0.81, pool);
    float sheen = length((v - vec2(-0.32, 0.37)) * vec2(1.08, 0.93));
    lamp = 0.73 * step(sheen, 0.34 + 0.045*p_pulse);
    edge = step(0.93, r);
  }
  vec3 skin = mix(mix(c0, c1, shade), c2, lamp);
  skin = mix(skin, c0, edge * 0.85);
  vec2 a = v - vec2(-0.46 + p_gleam, 0.54);
  vec2 b = vec2(a.x + a.y, a.y - a.x) * 0.7071;
  float window = length(b * vec2(0.46, 1.0)) - 0.112;
  float bead = length(v - vec2(-0.68 + p_gleam, 0.22)) - 0.062;
  float bounce = abs(length(v + vec2(0.085, 0.055)) - 0.94) - 0.026;
  bounce = max(bounce, max(0.27-v.x, v.y+0.16));
  if (p_shine > 0.5) {
    float reflection = max(d + 0.048, min(window, min(bead, bounce)));
    return vec4(c0, fillw(reflection, 0.09));
  }
  vec3 knot = mix(c1, c0, smoothstep(-0.08, 0.04, q.x));
  knot = mix(knot, c2, fillw(tie, 0.1));
  skin = mix(skin, knot, smoothstep(0.94, 1.0, -q.y));
  return vec4(inked(skin, rim * 1.5), fillw(rim, 0.32));
}`,
});

export const balloonThread = defineShape({
  name: 'underfoot-thread',
  about: 'A loose ribbon curving out from the knot, with a wave that trails the balloon.',
  params: { length: 1.06, wave: 0, bend: 0, width: 0.027 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.68, 1.17 + p_length);
  float t = clamp((-q.y - 1.07) / p_length, 0.0, 1.0);
  float x = t * p_bend + (0.16 + p_wave) * sin(6.1*t) * smoothstep(0.0, 0.3, t);
  float d = length(q - vec2(x, -1.07 - t*p_length)) - max(PIXEL * 1.55, p_width * (1.0 - 0.22*t));
  return vec4(mix(c0, c1, t), fillw(d, 0.06));
}`,
});

export const balloonLight = defineShape({
  name: 'underfoot-light',
  about: 'Light escaping through the balloon skin, with a crisp luminous border in flat styles.',
  params: { roundness: 0.83, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 2.0;
  q.x /= p_roundness * (1.0 - 0.24 * pow(clamp(0.5 - 0.5*q.y, 0.0, 1.0), 3.0));
  float d = length(q) - 1.0;
  float a = EDGE < 0.2 ? fill(d - 0.13*p_bloom) : halo(max(d, 0.0), 0.41*p_bloom) * 0.76;
  return vec4(mix(c0, c1, smoothstep(0.0, 0.6, d)), a);
}`,
});

export const balloonGlint = defineShape({
  name: 'underfoot-glint',
  about: 'A four-point pin of reflected light.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = (q.x + q.y + 3.8*q.x*q.y - 0.88) * 0.5;
  return vec4(mix(c0, c1, smoothstep(0.1, 0.7, length(q))), fill(d));
}`,
});
