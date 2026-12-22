import { defineShape } from '../core/define.ts';

export const woodRain = defineShape({
  name: 'rain-wood-grain',
  about: 'A rain-wet plank whose raised grain catches a reflection racing along it, with the drop impact ripple.',
  params: {
    pass: 0, aspect: 2, grain: 5.5, knot: 0.26, kx: 0, eye: 0, phase: 1,
    head: 0, wake: 0.55, shine: 1, glint: 1, rad: 0.1, fade: 1, clock: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  vec2 P = vec2(x * p_aspect, y);
  float wav = 0.050 * sin(P.x * 2.1 + p_phase) + 0.023 * sin(P.x * 4.7 - p_phase * 1.6 + 0.9);
  vec2 K = vec2(p_kx * p_aspect, p_eye);
  vec2 V = P - K;
  float rk = length(V) / max(0.07, p_knot);
  float bend = V.y * 1.42 * exp(-rk * rk * 0.58);
  float line = y + wav - bend;
  float ring = rk + 0.07 * (vnoise(P * 2.6 + p_phase) - 0.5);
  float eye = 1.0 - smoothstep(0.76, 1.06, rk);
  float g = cos(6.2831853 * p_grain * line + 0.55 * sin(P.x * 1.35 + p_phase));
  float c = cos(6.2831853 * p_grain * 1.12 * ring);
  float wave = mix(g, c, eye);
  float ridge = smoothstep(0.30, 0.93, wave);
  float fibre = vnoise(vec2(P.x * 5.2 + p_phase, line * 52.0 + 11.0));
  vec2 q = abs(uv) - vec2(0.865, 0.795);
  float board = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.078;
  float mask = fillw(board, 0.14);
  if (p_pass < 0.5) {
    float bevel = smoothstep(-0.13, -0.008, board);
    float lip = 0.5 + 0.5 * smoothstep(-0.30, -0.06, board);
    float crest = smoothstep(0.74, 0.96, wave);
    vec3 wood = mix(c0, c1, smoothstep(0.34, 0.82, wave));
    wood *= 0.44 + 0.56 * (0.34 + 0.30 * ridge + 0.20 * (fibre - 0.5) + 0.14 * lip);
    wood = mix(wood, c2, clamp(crest * (0.72 + 0.28 * fibre) + 0.30 * bevel, 0.0, 1.0));
    wood *= 0.50 + 0.50 * smoothstep(0.0, 0.10, -board);
    return vec4(inked(wood, board), mask);
  }
  float gain = p_glint;
  if (p_pass < 1.5) {
    float s = abs(x);
    float wakeStart = max(0.0, p_head - p_wake);
    float behind = 1.0 - smoothstep(p_head - 0.035, p_head + 0.055, s);
    float aheadOfWake = smoothstep(wakeStart - 0.09, wakeStart + 0.07, s);
    float body = behind * aheadOfWake;
    float capD = (s - p_head) / 0.045;
    float cap = exp(-capD * capD);
    float lane = p_eye * 0.55 + 0.16;
    float ld = (line - lane) / 0.26;
    float ld2 = (line + 0.38) / 0.20;
    float laneW = exp(-ld * ld);
    float laneW2 = exp(-ld2 * ld2);
    float flick = 0.62 + 0.38 * sin(P.x * 37.0 - p_clock * 6.0 + line * 11.0);
    float spe = smoothstep(0.50, 0.94, ridge) * flick;
    float k = (body * (0.24 + 0.60 * laneW + 0.26 * laneW2) * (0.32 + 0.68 * ridge)
      + cap * (0.50 + 0.85 * laneW) * flick + 0.18 * spe * body) * gain * p_shine;
    vec3 tint = mix(c2, c1, smoothstep(0.24, 0.72, k));
    tint = mix(tint, c0, smoothstep(0.72, 1.16, k));
    float cover = EDGE > 0.2 ? clamp(k, 0.0, 1.0) : fillw((0.34 - k) * 0.18, 0.045);
    return vec4(tint, mask * cover);
  }
  float rad = p_rad;
  float w = 0.055 + 0.055 * clamp(rad, 0.0, 1.0);
  float rr = length(P);
  float d1 = (rr - rad) / w;
  float d2 = (rr - rad * 0.58) / (w * 0.85);
  float r1 = exp(-d1 * d1);
  float r2 = exp(-d2 * d2);
  float crownD = rr / 0.16;
  float crown = exp(-crownD * crownD);
  float shimmer = 0.62 + 0.38 * sin(P.x * 17.0 + P.y * 13.0 + p_clock * 5.0);
  float k = ((r1 + 0.42 * r2) * (0.32 + 0.68 * ridge) * shimmer + crown * 1.35) * p_fade * gain;
  vec3 tint = mix(c0, c1, smoothstep(0.32, 0.78, k));
  tint = mix(tint, c2, smoothstep(0.78, 1.16, k));
  float cover = EDGE > 0.2 ? clamp(k, 0.0, 1.0) : fillw((0.34 - k) * 0.18, 0.045);
  return vec4(tint, mask * cover);
}`,
});

export const rainBead = defineShape({
  name: 'rain-bead',
  about: 'A single falling raindrop, round beneath and tapering to a point above, with a bright crescent glint.',
  params: { slim: 0.68 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float uy = clamp((y + 1.0) * 0.5, 0.0, 1.0);
  float e = 2.0 * uy - 1.0;
  float w = 0.42 * sqrt(max(0.0, 1.0 - e * e)) * (1.0 - p_slim * uy);
  float d = (abs(x) - w) * 0.92;
  float nx = x / max(w, 0.02);
  float rim = smoothstep(0.15, 0.95, abs(nx));
  vec3 body = mix(c1, c2, smoothstep(0.1, 0.85, rim));
  float gl = smoothstep(0.15, 0.85, -nx * 0.85 + uy * 0.55 - 0.25);
  body = mix(body, c0, clamp(gl, 0.0, 1.0) * 0.92);
  body *= 0.62 + 0.38 * smoothstep(0.0, 0.55, 1.0 - abs(nx));
  return vec4(inked(body, d), fillw(d, 0.12));
}`,
});
