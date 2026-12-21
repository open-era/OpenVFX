import { defineShape } from '../core/define.ts';

// Reflect at the knot, then unrotate into the local grain of each loop. The outer
// end turns under the face: the bottom lip and the lining share one silhouette.
export const silkLoops = defineShape({
  name: 'silk-bow-loops',
  about: 'A pair of gathered satin loops with a rolled return and a travelling reflection.',
  params: { turn: 0.8, reach: 0.8, depth: 0.3, gloss: 0.7, gleam: 0.6, bias: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
    float hand = sign(uv.x);
    float a = p_turn * (1.0 + hand * p_bias);
    vec2 v = vec2(abs(uv.x), uv.y);
    vec2 axis = vec2(cos(a), sin(a));
    float x = dot(v, axis) / p_reach;
    float y = dot(v, vec2(-axis.y, axis.x)) / p_depth;
    float t = clamp(x, 0.0, 1.0);
    float arc = sin(3.141593 * t);
    float mid = 0.17 * arc + 0.09 * t;
    float breadth = 0.18 + 0.85 * smoothstep(-0.12, 0.89, t);
    float h = (y - mid) / breadth;
    vec2 corner = max(vec2((x - 0.76) / 0.24, (abs(h) - 0.46) / 0.54), 0.0);
    float d = max(max(-x * p_reach, (abs(h) - 1.0) * breadth * p_depth),
                  (length(corner) - 1.0) * min(0.24 * p_reach, 0.54 * p_depth));
    float seam = h + 0.88 - 0.66 * smoothstep(0.44, 1.08, t) + 0.09 * arc;
    float fold = h - 0.16 * arc + 0.12;
    float pleat = exp(-19.0 * fold * fold) * (1.0 - smoothstep(0.22, 0.83, t));
    float lightBand = t - p_gleam - 0.08 * h * h + 0.06 * h + hand * p_bias;
    float shine = exp(-57.0 * lightBand * lightBand);
    float light = 0.32 + 0.54 * arc + 0.16 * h - 0.53 * pleat;
    vec3 silk = mix(c1 * 0.53, c0, clamp(light, 0.0, 1.0));
    silk = mix(silk, c2, p_gloss * (0.8 * shine + 0.17 * exp(-45.0 * (fold - 0.33) * (fold - 0.33))));
    silk += c2 * p_gloss * (0.36 * exp(-450.0 * lightBand * lightBand) + 0.42 * exp(-180.0 * (h - 0.84) * (h - 0.84)));
    float rim = smoothstep(0.7, 0.98, -h);
    vec3 lining = mix(c1 * 0.27, c1, 0.72 * rim + 0.26 * smoothstep(0.8, 1.0, t));
    silk = mix(lining, silk, smoothstep(-0.025, 0.025, seam));
    float hem = 1.0 - smoothstep(0.0, max(0.085, PIXEL / p_depth), abs(seam - 0.04));
    silk = mix(silk, c2, (0.29 + 0.34 * p_gloss) * hem * smoothstep(0.28, 0.72, t));
    return vec4(inked(silk, d * 2.6), fillw(d, 0.18));
  }`,
});

export const silkEnds = defineShape({
  name: 'silk-bow-ends',
  about: 'Two fishtail cuts in curved strips of silk below the knot.',
  params: { spread: 0.55, curl: 0.08, bias: 0.02, gloss: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
    float hand = sign(uv.x);
    float t = -uv.y / (0.87 + hand * p_bias);
    float x = abs(uv.x) - t * p_spread - p_curl * sin(4.1 * t) * smoothstep(0.0, 0.53, t);
    float w = 0.135 + 0.054 * smoothstep(0.0, 0.75, t);
    float s = x / w;
    float d = max(abs(x) - w, max(-t, t - 1.0 + 0.19 * (1.0 - abs(s))) * 0.64);
    float roll = sin(8.0 * t - 0.85 * s);
    vec3 silk = mix(c1 * 0.56, c0, 0.43 + 0.35 * roll + 0.17 * s);
    silk = mix(silk, c2, p_gloss * (0.44 * pow(max(roll, 0.0), 6.0) + 0.57 * smoothstep(0.72, 0.84, abs(s))));
    return vec4(inked(silk, d * 2.25), fillw(d, 0.2));
  }`,
});

export const silkWrap = defineShape({
  name: 'silk-bow-wrap',
  about: 'The central turn of silk with a tucked edge and a rounded ridge.',
  params: { gloss: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x + 0.09 * uv.y, uv.y);
    vec2 b = abs(q) - vec2(0.45 + 0.09 * q.y * q.y, 0.59);
    float d = min(max(b.x, b.y), 0.0) + length(max(b, 0.0)) - 0.26;
    float across = q.x - 0.14 * sin(q.y * 3.0);
    float shine = exp(-15.0 * (across + 0.22) * (across + 0.22));
    vec3 silk = mix(c1 * 0.58, c0, clamp(0.94 - 1.24 * q.x * q.x + 0.23 * q.y, 0.0, 1.0));
    silk = mix(silk, c2, p_gloss * (0.83 * shine + 0.15 * smoothstep(0.49, 0.7, q.y)));
    return vec4(inked(silk, d), fillw(d, 0.5));
  }`,
});
