import { defineShape } from '../core/index.ts';

export const rackVeil = defineShape({
  name: 'rack-veil',
  about: 'A wide soft band of darkness sliding across the racks, swallowing their light as it passes.',
  params: { width: 0.62, feather: 0.36, show: 1, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
    float w = max(p_width, 0.001);
    float f = max(p_feather, 0.001);
    float show = clamp(p_show, 0.0, 1.0);
    float ax = abs(uv.x);
    float ay = abs(uv.y);
    float body = 1.0 - smoothstep(w - f, w + f, ax);
    float cap = 1.0 - smoothstep(0.68, 1.0, ay);
    float core = 1.0 - smoothstep(0.0, w, ax);
    float softMask = body * cap;
    float jag = (vnoise(vec2(uv.y * 5.0, PLAY * 7.0)) - 0.5) * 0.24;
    float jag2 = (vnoise(vec2(uv.x * 4.0 + 3.0, PLAY * 5.0)) - 0.5) * 0.16;
    float hardMask = step(ax + jag * show, w * show) * step(ay + jag2 * show, 0.92) * step(0.005, show);
    float a = mix(softMask * (0.36 + 0.32 * core), hardMask, p_solid);
    vec3 shade = mix(c0 * 0.48, c1, 0.04);
    return vec4(shade, a);
  }`,
});

export const rackFloorShadow = defineShape({
  name: 'rack-floor-shadow',
  about: 'A soft contact shadow on the floor under the racks that widens as their light goes out.',
  params: { solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv) - vec2(0.62, 0.30);
    float sd = length(max(q, 0.0)) - 0.26;
    float mask = fill(sd);
    float inner = 1.0 - smoothstep(-0.34, 0.04, sd);
    float a = mix(mask * (0.30 + 0.42 * inner), step(sd, 0.0), p_solid);
    vec3 shade = mix(c0 * 0.48, c1, 0.04);
    return vec4(shade, a);
  }`,
});
