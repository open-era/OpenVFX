import { defineShape } from '../core/index.ts';

// All three passes use the same breathing cavity, even when the skin is hidden.
export const gasSac = defineShape({
  name: 'gas-sac',
  about: 'Two compliant pear-shaped chambers joined by a curved throat, with rolling vapour inside.',
  params: { span: 0.52, radius: 0.31, neck: 0.1, bend: 0.07, swell: 0.12, curls: 3, phase: 0, drift: 0, layer: 0, side: 0 },
  glsl: `vec4 shape(vec2 uv) {
    if (p_side < -0.5 && uv.x > 0.0) return vec4(0.0);
    if (p_side > 0.5 && uv.x <= 0.0) return vec4(0.0);
    float side = uv.x < 0.0 ? -1.0 : 1.0;
    float x = abs(uv.x);
    float t = clamp(uv.x / p_span, -1.0, 1.0);
    float arch = sin(3.141593 * t);
    float lane = uv.y - p_bend * arch;
    float wave = cos(p_phase - 1.8 * t);
    float inflate = 1.0 + p_swell * wave;
    float r = p_radius * inflate;
    vec2 q = vec2(x - p_span + side * 0.16 * uv.y, uv.y) / r;
    q.x *= 1.09 + 0.23 * clamp(q.y, -1.0, 1.0);
    q.y *= 0.77;
    float angle = atan(q.y, q.x + 0.0001);
    float sac = (length(q) - 0.91 + 0.033 * sin(3.0 * angle + side) + 0.017 * cos(5.0 * angle)) * r;
    float bore = p_neck * (1.0 + 0.17 * wave + 0.16 * t * t);
    float tube = length(vec2(max(x - p_span, 0.0), lane)) - bore;
    float join = min(p_radius * 0.52, 0.14);
    float h = clamp(0.5 + 0.5 * (tube - sac) / join, 0.0, 1.0);
    float d = mix(tube, sac, h) - join * h * (1.0 - h);
    float depth = -d / mix(bore, r, h);
    if (p_layer < 0.5) {
      float rim = 1.0 - smoothstep(0.025, 0.21, depth);
      float rib = abs(sin(5.0 * angle + 2.4 * length(q) + side));
      float veins = (1.0 - smoothstep(0.0, 0.14, rib)) * h * smoothstep(0.53, 0.85, length(q));
      float reflection = smoothstep(0.37, 0.77, q.y - 0.42 * side * q.x) * h;
      float glint = (1.0 - smoothstep(0.018, 0.075, abs(depth - 0.145))) * reflection;
      vec3 skin = mix(c1 * 0.42, c1, 0.35 + 0.55 * rim + 0.09 * wave);
      skin = mix(skin, c0, clamp(0.52 * rim + 0.45 * veins + 0.4 * reflection, 0.0, 1.0));
      float lining = (1.0 - smoothstep(0.02, 0.105, abs(depth - 0.18))) * (1.0 - h);
      skin = mix(skin, c2, max(glint, 0.7 * lining));
      return vec4(inked(skin, d), fillw(d, 0.37));
    }
    // Advect a periodic noise field on a circle. A full turn brings every eddy home.
    float a = p_curls * 3.141593 * uv.x - p_drift + 4.0 * PLAY;
    vec2 eddy = vec2(cos(a), sin(a));
    float n = vnoise(eddy * 0.92 + vec2(uv.x * 2.4, lane * 7.0 + PLAY));
    float fold = sin(a + 1.2 * n + lane * 5.0);
    float offset = mix(bore, r, h) * (0.21 * fold + 0.19 * (n - 0.5));
    float stream = abs(lane - offset) / mix(bore, r, h);
    float surge = 0.5 + 0.5 * cos(a - 0.7 + 1.4 * n);
    if (p_layer < 1.5) {
      float edge = depth - 0.25 - h * (0.22 - 0.31 * wave) + 0.34 * (n - 0.5) + 0.09 * fold;
      float body = min(edge, depth - 0.25 + 0.15 * h);
      float heat = clamp(0.53 * surge + 0.55 * n + 0.3 * depth - 0.17 * stream, 0.0, 1.0);
      vec3 fog = mix(c1, c0, smoothstep(0.14, 0.72, heat));
      fog = mix(fog, c2, smoothstep(0.65, 1.0, heat) * 0.76);
      float coverage = fillw(-body * 0.18, 0.42);
      if (EDGE > 0.2) coverage = smoothstep(-0.16, 0.33, body) * (0.7 + 0.3 * n);
      return vec4(fog, coverage);
    }
    float width = (0.12 + 0.4 * surge * surge) * (1.0 - 0.55 * h);
    float thread = (stream - width) * mix(bore, r, h);
    float tip = max(thread, max(d + 0.033, (0.27 - surge) * 0.11));
    float gleam = fillw(tip, 0.13);
    if (EDGE > 0.2) gleam = max(gleam, 0.46 * halo(max(tip, 0.0), 0.048));
    return vec4(mix(c0, c1, surge * surge), gleam);
  }`,
});
