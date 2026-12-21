import { defineShape } from '../core/define.ts';

export const frostNet = defineShape({
  name: 'frost-net-swing',
  about: 'Granular rime with six-way crystal fans and the floor projection of a pendulous knotted net.',
  params: { pass: 0, seed: 1, tilt: 0, angle: 0, pitch: 0.32, cord: 0.015, sag: 0.14, crystals: 3.2, shade: 0.82 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 ice = uv * vec2(1.0, 1.22);
  vec2 grain = ice + vec2(p_seed, 0.35 * p_seed);
  float frost = vnoise(grain * 5.0);
  float dust = vnoise(grain * 29.0);
  float edge = length(ice) - 0.87 + 0.16 * (frost - 0.5) + 0.085 * (dust - 0.5);
  float iceMask = fillw(edge, 0.12);
  if (p_pass < 0.5) {
    float plane = vnoise(vec2(grain.x + grain.y * 0.63, grain.y) * vec2(6.0, 12.0));
    float facet = smoothstep(0.28, 0.72, plane + 0.2 * (dust - 0.5));
    vec3 body = mix(c1, c0, 0.06 + 0.86 * facet);
    float rim = smoothstep(-0.32, -0.06, edge);
    vec3 rime = mix(body, c2, 0.08 + 0.24 * dust + 0.53 * rim);
    return vec4(inked(rime, edge * 2.8), iceMask);
  }
  if (p_pass < 1.5) {
    // Fold the nearest crystal into one of six sectors. Each arm sprouts two pairs of needles.
    vec2 site = uv * p_crystals + vec2(0.23, 0.61);
    vec2 cell = floor(site);
    float h = hash21(cell + p_seed);
    vec2 q = fract(site) - 0.5 + 0.21 * (vec2(h, hash21(cell + p_seed + 3.7)) - 0.5);
    float a = atan(q.y, q.x + 0.00001) + 2.0 * h;
    float spoke = abs(mod(a + 0.523599, 1.047198) - 0.523599);
    vec2 arm = length(q) * vec2(cos(spoke), sin(spoke));
    float reach = 0.23 + 0.16 * h;
    float stem = max(arm.y, arm.x - reach);
    float forks = min(abs(arm.x - 0.39 * reach - arm.y), abs(arm.x - 0.66 * reach - arm.y));
    float d = min(stem, max(0.71 * forks, arm.y - 0.22 * reach)) / p_crystals;
    float crystal = fillw(d - max(0.011, 0.39 * PIXEL), 0.026);
    vec3 needles = mix(c1, c0, 0.63 + 0.37 * h);
    return vec4(needles, crystal * iceMask);
  }
  // Invert the cast on the floor: lower rows travel farther, and lift as the net turns up.
  float s = sin(p_angle);
  float c = cos(p_angle);
  vec2 local = vec2(uv.x + p_tilt * uv.y, uv.y - p_tilt * uv.x);
  float down = (0.81 - local.y) / (0.52 + 0.48 * c);
  float tension = sin(clamp(down / 1.23, 0.0, 1.0) * 3.141593);
  float across = (local.x - 0.46 * s * down - 0.08 * s * tension) / (0.92 + 0.08 * c - 0.46 * p_sag * tension);
  float drop = down - p_sag * (1.0 - pow(clamp(abs(across) / 0.62, 0.0, 1.0), 2.0));
  float hem = max(abs(across) - 0.62, drop - 1.23);
  vec2 weave = vec2(across + drop, across - drop) / p_pitch;
  vec2 thread = abs(fract(weave + 0.5) - 0.5) * p_pitch * 0.707107;
  float rope = max(p_cord, PIXEL * 0.52);
  float knots = length(thread) - 1.85 * rope;
  float net = min(min(thread.x, thread.y) - rope, knots);
  float shadowDist = min(max(net, hem), abs(hem) - 1.55 * rope);
  float blur = 0.008 + 0.055 * (1.0 - c) * down;
  float skirt = EDGE * (0.19 + 0.45 * (1.0 - c));
  float cover = mix(fillw(shadowDist, 0.035), fillw(shadowDist - blur, 0.055), skirt);
  vec3 shade = mix(c0, c1, 0.1 + 0.12 * frost) * (1.0 - 0.68 * p_shade + 0.3 * (1.0 - c));
  return vec4(shade, iceMask * cover);
}`,
});
