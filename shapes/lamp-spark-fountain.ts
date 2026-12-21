import { defineShape } from '../core/index.ts';

export const socketFlare = defineShape({
  name: 'lamp-socket-flare',
  about: 'A sharp electrical flare with a long upper point and a hot centre.',
  params: { reach: 0.87 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv);
    float v = q.y / (uv.y > 0.0 ? p_reach : 0.34);
    float d = min(q.x + 0.16 * v - 0.16, q.y + 0.13 * q.x - 0.105);
    float crossRay = abs(q.x - q.y) + 0.17 * (q.x + q.y) - 0.103;
    d = min(d, crossRay);
    vec3 hot = mix(c0, c1, smoothstep(0.09, 0.46, length(uv)));
    return vec4(hot, fillw(d, 0.20));
  }`,
});

// The socket at the top of the shade sits at uv.y = 0.86.
export const tableLamp = defineShape({
  name: 'spark-fountain-lamp',
  about: 'A pleated table lamp with a stepped foot, turned stem and a dangling pull chain.',
  params: { flare: 0.32, heat: 0.5, swing: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = uv.y;
    float stem = max(x - 0.068, abs(y + 0.30) - 0.44);
    float collar = length(vec2(uv.x, (y + 0.54) * 0.92)) - 0.134;
    float foot = max(x - 0.40 + 0.98 * (y + 0.78), abs(y + 0.72) - 0.07);
    float plinth = max(x - 0.45, abs(y + 0.83) - 0.052) - 0.012;
    float cap = max(x - 0.092, abs(y - 0.77) - 0.09);
    float metal = min(min(stem, collar), min(min(foot, plinth), cap));
    float cordX = uv.x - 0.32 - p_swing * (0.08 - y);
    float cord = max(abs(cordX) - 0.016, abs(y + 0.08) - 0.20);
    float bead = length(vec2(cordX, y + 0.28)) - 0.058;
    float body = min(metal, min(cord, bead));
    float bevel = smoothstep(-0.075, -0.026, uv.x) * (1.0 - smoothstep(-0.026, 0.012, uv.x));
    vec3 brass = mix(c1, c0, 0.19 + 0.65 * bevel);
    brass = mix(brass, c2, 0.78 * (1.0 - smoothstep(0.009, 0.022, abs(y + 0.79))));
    if (bead < 0.0 || y > 0.70) brass = c2;
    float bulb = length(vec2(uv.x, (y - 0.105) * 1.15)) - 0.212;
    float h = clamp((0.71 - y) / 0.65, 0.0, 1.0);
    float w = 0.32 + p_flare * h;
    float pleat = cos(uv.x / w * 15.708);
    float shade = max((x - w) * 0.87, max(y - 0.71, 0.066 - y - 0.016 * pleat));
    float trim = max(smoothstep(0.628, 0.642, y), 1.0 - smoothstep(0.13, 0.144, y + 0.016 * pleat));
    vec3 silk = mix(c1, c0, 0.72 - 0.30 * x / w + 0.15 * pleat);
    silk = mix(silk, c2, p_heat * (0.78 - 0.54 * x / w) * (0.35 + 0.65 * h));
    silk = mix(silk, mix(c1, c2, 0.28), trim);
    float d = min(body, min(bulb, shade));
    vec3 paint = mix(brass, c2, fillw(bulb, 0.16));
    paint = mix(paint, silk, fillw(shade, 0.24));
    return vec4(inked(paint, d), fillw(d, 0.20));
  }`,
});
