import { defineShape } from '../core/define.ts';

export const pistonMist = defineShape({
  name: 'piston-mist',
  about: 'A windward roll of fog with a curled, breaking upper edge.',
  params: { age: 0, curl: 0.6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv;
    q.x += 0.15 * q.y * q.y;
    vec2 eddy = rot2(p_age * (1.0 + p_curl) + 1.5 * dot(q, q)) * q;
    vec2 st = eddy * 3.3 + vec2(p_phase, p_age * 1.7);
    float wisps = fbm(st) - 0.5;
    float d = length(q) - 0.70 + wisps * (0.32 + 0.33 * p_curl) + 0.08 * sin(q.x * 8.0 + p_phase);
    float rim = smoothstep(-0.38, 0.07, d + 0.18 * q.y);
    float shade = clamp(0.52 + 0.39 * q.y - 0.34 * q.x + 0.84 * wisps, 0.0, 1.0);
    vec3 mist = mix(mix(c0, c1, shade), c2, rim * 0.58);
    float soft = 1.0 - smoothstep(-0.56, 0.19, d);
    return vec4(mist, EDGE > 0.2 ? soft * 0.89 : fillw(d, 0.42));
  }`,
});

export const bore = defineShape({
  name: 'rail-bore',
  about: 'A recessed tunnel mouth with a segmented masonry arch and a pair of footings.',
  params: { rim: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x * 0.76, uv.y - 0.18);
    float arch = length(vec2(q.x, max(q.y, 0.0))) - 0.69;
    float d = max(arch, -uv.y - 0.91);
    float a = atan(max(q.y, 0.001), q.x) * 2.865;
    float joint = abs(fract(q.y > 0.0 ? a : q.y * 3.7) - 0.5);
    vec3 stone = mix(c0, c1, 0.23 + 0.47 * smoothstep(0.43, 0.49, joint));
    stone = mix(stone, c2, 0.68 * stroke(arch + 0.04, 0.035));
    vec3 wall = mix(c1 * 0.16, c1 * 0.61, smoothstep(-0.52, -0.14, arch));
    vec3 col = mix(stone, wall, fillw(arch + p_rim, 0.12));
    return vec4(inked(col, d), fillw(d, 0.34));
  }`,
});

export const carriage = defineShape({
  name: 'tunnel-carriage',
  about: 'A railcar unmasked from the rear, with a raked windscreen, sill stripe and rolling bogies.',
  params: { length: 2, wheel: 0, lamp: 1 },
  glsl: `float railBox(vec2 q, vec2 b, float r) {
    vec2 e = abs(q) - b + r;
    return length(max(e, vec2(0.0))) + min(max(e.x, e.y), 0.0) - r;
  }
  vec4 shape(vec2 uv) {
    float x = (0.94 - uv.x) * p_length * 0.5;
    float y = uv.y;
    float rake = 0.52 * max(y + 0.04, 0.0);
    float back = x - 0.95 * p_length;
    float body = max(railBox(vec2(x - rake - 2.5, y - 0.02), vec2(2.5, 0.72), 0.21), back);
    float glass = railBox(vec2(x - rake - 0.31, y - 0.35), vec2(0.30, 0.235), 0.045);
    float pane = abs(fract((x - 1.03) / 0.58) - 0.5) * 0.58;
    float windows = max(1.06 - x, railBox(vec2(pane, y - 0.32), vec2(0.208, 0.187), 0.043));
    float trim = abs(y + 0.19 - 0.12 * smoothstep(0.1, 0.94, x)) - 0.063;
    vec3 paint = mix(c0, c1, 0.24 + 0.60 * smoothstep(-0.25, -0.19, -y + 0.5));
    paint = mix(paint, c1 * 0.45, fillw(y + 0.49, 0.12));
    paint = mix(paint, c2, fillw(trim, 0.08));
    vec3 sky = mix(c1 * 0.22, c2, 0.35 * smoothstep(0.15, 0.56, y) + 0.38 * stroke(pane - y * 0.19, 0.05));
    paint = mix(paint, sky, fillw(min(glass, windows), 0.13));
    float lamp = length(vec2(x - 0.142, y + 0.345)) - 0.078 * p_lamp;
    paint = mix(paint, c2, fillw(lamp, 0.1));
    vec2 axle = vec2(mod(x + 0.19, 1.36) - 0.68, y + 0.705);
    float wheel = max(length(axle) - 0.195, back);
    float spoke = abs(dot(axle, vec2(cos(p_wheel), sin(p_wheel))));
    vec3 hub = mix(c1 * 0.19, c2, 0.72 * stroke(length(axle) - 0.103, 0.034) + 0.26 * fillw(spoke - 0.02, 0.05));
    float d = min(body, wheel);
    return vec4(inked(mix(hub, paint, fillw(body, 0.22)), d * 1.4), fillw(d, 0.22));
  }`,
});

export const sleepers = defineShape({
  name: 'tunnel-sleepers',
  about: 'Two rails over cross ties on the ground plane.',
  params: { gauge: 0.47 },
  glsl: `vec4 shape(vec2 uv) {
    float rail = abs(abs(uv.y) - p_gauge) - 0.083;
    float tie = max(abs(fract(uv.x * 6.5) - 0.5) - 0.115, abs(uv.y) - 0.79);
    float d = max(min(tie, rail), abs(uv.x) - 0.955);
    return vec4(mix(c1 * 0.56, c0, fillw(rail, 0.13)), fillw(d, 0.12));
  }`,
});
