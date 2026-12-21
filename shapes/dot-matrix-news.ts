import { defineShape } from '../core/define.ts';

// Two 21-bit words per row keep the lamps exact in a single-precision uniform.
export const newsLamps = defineShape({
  name: 'news-lamps',
  about: 'Seven rows of individually lit round diodes, read from left to right.',
  params: { a0: 0, a1: 0, a2: 0, a3: 0, a4: 0, a5: 0, a6: 0,
    b0: 0, b1: 0, b2: 0, b3: 0, b4: 0, b5: 0, b6: 0, span: 36, radius: 0.39 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 grid = vec2((uv.x * 1.08 + 1.0) * p_span * 0.5, (1.0 - uv.y * 1.2) * 3.5);
    if (grid.x < 0.0 || grid.x >= p_span || grid.y < 0.0 || grid.y >= 7.0) return vec4(c0, 0.0);
    vec2 cell = floor(grid);
    float right = step(21.0, cell.x);
    float row = mix(p_a0, p_b0, right);
    if (cell.y == 1.0) row = mix(p_a1, p_b1, right);
    if (cell.y == 2.0) row = mix(p_a2, p_b2, right);
    if (cell.y == 3.0) row = mix(p_a3, p_b3, right);
    if (cell.y == 4.0) row = mix(p_a4, p_b4, right);
    if (cell.y == 5.0) row = mix(p_a5, p_b5, right);
    if (cell.y == 6.0) row = mix(p_a6, p_b6, right);
    float on = mod(floor(row / exp2(cell.x - 21.0 * right)), 2.0);
    vec2 local = fract(grid) - 0.5;
    float r = length(local);
    if (PIXEL > 0.0) r = max(abs(local.x), abs(local.y)) * (0.58 + 0.38 * (p_radius - 0.3));
    float d = (r - p_radius) / 3.5;
    float lamp = fillw(d, 0.06);
    float bloom = EDGE * 0.6 * halo(max(d, 0.0), 0.055);
    vec3 lit = mix(c0, c1, smoothstep(-0.45, 0.95, uv.y) * 0.72);
    lit = mix(lit, c2, 0.32 * (1.0 - smoothstep(0.03, 0.3, length(local - vec2(-0.08, -0.08)))));
    return vec4(inked(lit, d * 1.7), on * max(lamp, bloom));
  }`,
});

export const newsPanel = defineShape({
  name: 'news-panel',
  about: 'A recessed display with clipped corners, unlit sockets and a fine bezel.',
  params: { span: 36, pad: 1.5, bevel: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 halfBox = vec2(0.5 * p_span + p_pad, 3.5 + p_pad);
    vec2 q = uv * vec2(1.06, 1.17) * halfBox;
    vec2 e = abs(q) - halfBox + 0.1;
    float d = max(max(e.x, e.y), (e.x + e.y + p_bevel) * 0.7071) / halfBox.y;
    float edge = fillw(d, 0.16);
    float rim = 1.0 - smoothstep(0.042, 0.082, abs(d + 0.07));
    vec2 hole = fract(q + vec2(0.0, 0.5)) - 0.5;
    float socket = fillw((length(hole) - 0.105) / halfBox.y, 0.03);
    socket *= step(abs(q.x), p_span * 0.5) * step(abs(q.y), 3.5);
    float ends = smoothstep(p_span * 0.5, p_span * 0.5 + 0.34, abs(q.x));
    float metal = max(rim, ends);
    vec3 trim = mix(c0, c2, smoothstep(-0.65, 0.65, uv.x));
    return vec4(mix(c1, trim, metal), edge * max(metal, socket));
  }`,
});

export const newsRail = defineShape({
  name: 'news-rail',
  about: 'Segmented signal rails with a lit travelling packet above and below the headline.',
  params: { count: 24, phase: 0, weight: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
    float x = (uv.x * 1.12 + 1.0) * 0.5;
    float t = x * p_count;
    float packet = abs(fract((floor(t) + 0.5) / p_count + p_phase + 0.5) - 0.5);
    float hot = 1.0 - smoothstep(0.025, 0.22, packet);
    float band = max(abs(fract(t) - 0.5) - 0.43, abs(uv.y) * 1.4 - p_weight * (0.56 + 0.42 * hot));
    return vec4(mix(c0, mix(c1, c2, hot * hot), hot), fillw(band, 0.14) * step(abs(uv.x) * 1.12, 1.0));
  }`,
});
