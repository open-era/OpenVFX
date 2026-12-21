import { defineShape } from '../core/define.ts';

export const wakeLights = defineShape({
  name: 'wake-lights',
  about: 'Pools of light under the wicks or soft halos centred on the flame tongues.',
  params: { count: 3, spread: 1, body: 0, size: 1, heat0: 0, heat1: 0, heat2: 0, y0: 0, y1: 0, y2: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x * ASPECT, uv.y) * p_spread;
    vec3 light = vec3(0.0);
    float alpha = 0.0;
    for (int i = 0; i < 3; i++) {
      if (float(i) < p_count) {
        float heat = i == 0 ? p_heat0 : (i == 1 ? p_heat1 : p_heat2);
        float y = i == 0 ? p_y0 : (i == 1 ? p_y1 : p_y2);
        vec2 delta = q - vec2((float(i) - 0.5 * (p_count - 1.0)) * 1.46, y);
        vec2 radius = p_body > 0.5 ? vec2(max(0.001, heat * p_size)) : vec2(0.95, 0.42);
        float x = max(0.0, 1.0 - length(delta / radius));
        float a = heat * (p_body > 0.5 ? 0.5 * pow(x, 1.9) : 0.55 * pow(x, 1.7));
        light += a * mix(c0, c1, x * x);
        alpha += a;
      }
    }
    return vec4(light / max(alpha, 0.0001), alpha);
  }`,
});

export const snuffer = defineShape({
  name: 'wake-snuffer',
  about: 'A spun metal cone with a rolled lip, reflected light under the rim and a ball finial.',
  params: { heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float h = clamp((uv.y + 0.6) / 1.32, 0., 1.);
  float r = 0.8 - 0.74 * h;
  float wall = max((x - r) * 0.87, max(uv.y - 0.72, -0.62 - uv.y));
  float knob = length(uv - vec2(0., 0.77)) - 0.135;
  float lip = length(vec2(max(0., x - 0.79), uv.y + 0.585 + 0.1 * uv.x * uv.x)) - 0.105;
  float under = (length(vec2(uv.x, (uv.y + 0.6) * 5.0)) - 0.865) * 0.2;
  float d = min(min(knob, wall), min(lip, under));
  float side = uv.x / r;
  float band = smoothstep(-0.8, -0.22, side) * (1. - smoothstep(-0.2, 0.46, side));
  vec3 col = mix(c0, c1, 0.18 + 0.7 * band);
  col = mix(col, c2, 0.7 * fillw(abs(side + 0.44) - 0.075, 0.4));
  col = mix(col, c1, fillw(knob, 0.18));
  col = mix(col, c2, fillw(length(uv - vec2(-0.038, 0.82)) - 0.042, 0.15));
  col = mix(col, c1, fillw(lip, 0.22));
  col = mix(col, mix(c0, c2, p_heat * (1. - x)), fillw(under + 0.055, 0.18));
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});

export const waxColumn = defineShape({
  name: 'wake-wax',
  about: 'A pool of melted wax with two rivulets down the side of a pillar and a short curved wick.',
  params: { heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float foot = -0.9 + 0.16 * x*x + 0.08 * pow(abs(x), 8.0);
  float body = max(abs(x) - 0.82, max(foot - y, y - 0.51));
  float pool = (length(vec2(x, (y - 0.51) * 4.4)) - 0.82) * 0.23;
  float thread = max(abs(x + 0.08 * sin(10. * (y - 0.5))) - max(0.052, PIXEL * 0.55), abs(y - 0.68) - 0.177);
  float d = min(min(pool, body), thread);
  float stream = min(length(vec2(x + 0.49, min(y + 0.16, 0.))) - 0.139,
                     length(vec2(x - 0.29, min(y - 0.13, 0.))) - 0.102);
  float wax = min(stream, 0.365 - y + 0.034 * sin(9. * x));
  vec3 col = mix(c0, c1, 0.22 + 0.68 * (1. - abs(x + 0.21) * 0.88));
  col = mix(col, c0, 0.39 * fillw(y - foot - 0.105, 0.12));
  col = mix(col, c2, (0.4 + 0.34 * p_heat) * fillw(wax, 0.2));
  col = mix(col, c2, fillw(pool, 0.25));
  col = mix(col, mix(c1, c2, p_heat * 0.6), fillw(pool + 0.081, 0.2));
  col = mix(col, c0, fillw(thread, 0.14));
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});

export const rekindle = defineShape({
  name: 'wake-tongue',
  about: 'A plump foot narrowing to a curved flame tip, with a shorter tongue of white heat inside.',
  params: { bend: 0, sway: 0, width: 0.34 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 flame = uv * vec2(1.2, 1.76 / 1.3);
  float t = clamp(0.5 + flame.y / 1.76, 0., 1.);
  float x = flame.x - t*t*p_bend - p_sway * sin(5.8*t) * t;
  float r = p_width * sqrt(t) * (1. - t) * (3.8 - 2.42*t);
  float d = max(abs(x) - r, abs(flame.y) - 0.88);
  float inner = length(vec2((x + r*0.09) / p_width, (t - 0.26) * 2.24)) - (0.77 - t * 0.72);
  vec3 col = mix(c0, c1, fillw(inner, 0.47));
  col = mix(col, c2, fillw(inner + 0.29, 0.32));
  float a = max(fillw(d, 0.4), EDGE * 0.42 * halo(max(d, 0.), 0.23));
  return vec4(inked(col, d * 1.6), a);
}`,
});
