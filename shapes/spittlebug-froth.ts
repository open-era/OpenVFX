import { defineShape } from '../core/define.ts';

export const frothCell = defineShape({
  name: 'froth-cell',
  about: 'A wet cell with a thin meniscus, reflected crescent and paired window glints.',
  params: { film: 0.12, sheen: 1, x0: 0, y0: 0, r0: 1, x1: 0, y1: 0, r1: 0, x2: 0, y2: 0, r2: 0 },
  glsl: `vec4 cell(vec2 uv, vec2 centre, float radius) {
    if (radius <= 0.0) return vec4(0.0);
    vec2 q = (uv - centre) / radius;
    float d = length(q) - 0.88;
    float lip = fillw(-d - p_film, 0.16);
    float crown = smoothstep(-0.6, 0.6, q.y - q.x * 0.35);
    float pool = smoothstep(0.1, 0.84, length(q + vec2(0.10, -0.18)));
    vec3 body = mix(c1, c0, 0.13 + 0.56 * pool + 0.13 * crown);
    float fold = smoothstep(0.0, 0.12, d + p_film + 0.12);
    body *= 0.96 - 0.32 * fold - 0.14 * (1.0 - crown);
    vec3 edge = mix(c0, c2, 0.27 + 0.61 * crown);
    vec3 col = mix(body, edge, lip);
    float arc = max(abs(length(q) - 0.66) - 0.055 * p_sheen, 0.78 + dot(q, vec2(-0.72, 1.15)));
    float bead = length(q - vec2(-0.43, 0.39)) - 0.135 * p_sheen;
    float spot = length(q - vec2(-0.13, 0.59)) - 0.066 * p_sheen;
    float gleam = fillw(min(arc, min(bead, spot)), 0.12);
    col = mix(col, c2, gleam);
    float film = 1.0 - EDGE * (0.58 - 0.3 * pool) * (1.0 - max(lip, gleam));
    return vec4(inked(col, d), fillw(d, 0.42) * film);
  }
  vec4 overlap(vec4 back, vec4 front) {
    float behind = back.a * (1.0 - front.a);
    float a = front.a + behind;
    return vec4((front.rgb * front.a + back.rgb * behind) / max(a, 0.0001), a);
  }
  vec4 shape(vec2 uv) {
    vec4 a = cell(uv, vec2(p_x0, p_y0), p_r0);
    vec4 b = cell(uv, vec2(p_x1, p_y1), p_r1);
    vec4 c = cell(uv, vec2(p_x2, p_y2), p_r2);
    return overlap(overlap(a, b), c);
  }`,
});

export const frothNymph = defineShape({
  name: 'froth-nymph',
  about: 'A shield-shaped nymph peeking out of its foam with feelers and a bright eye.',
  params: { flex: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.16 + vec2(0.02, 0.10);
    float cheek = length((q - vec2(-0.23, 0.01)) * vec2(1.0, 1.12)) - 0.42;
    float back = length((q - vec2(0.29, 0.05)) * vec2(0.78, 1.03)) - 0.47;
    float d = min(cheek, back);
    float antenna = 1.0;
    for (int i = 0; i < 2; i++) {
      float f = float(i);
      vec2 a = vec2(-0.42 + 0.21 * f, 0.16);
      vec2 v = vec2(-0.43 + 0.26 * f + p_flex, 0.45 + 0.24 * f);
      float t = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
      float stem = length(q - a - t * v) - (0.046 - t * 0.014);
      antenna = min(antenna, min(stem, length(q - a - v) - 0.061));
    }
    vec3 shell = mix(c1, c0, smoothstep(-0.3, 0.4, q.y));
    shell = mix(shell, c1, 0.7 * fillw(abs(cheek) - 0.034, 0.07));
    float eye = length(q - vec2(-0.38, 0.105));
    shell = mix(shell, c2, fillw(eye - 0.168, 0.14));
    shell = mix(shell, 0.24 * c1, fillw(eye - 0.135, 0.1));
    shell = mix(shell, c2, fillw(length(q - vec2(-0.43, 0.154)) - 0.048, 0.05));
    float dist = min(d, antenna);
    return vec4(inked(mix(c0, shell, fillw(d, 0.12)), dist * 1.6), fillw(dist, 0.16));
  }`,
});
