import { defineShape } from '../core/define.ts';

export const reefSleeper = defineShape({
  name: 'reef-sleeper',
  about: 'A resting reef fish with a folded side fin, a forked tail and a closed eyelid.',
  params: { breath: 0, stripes: 3, phase: 0 },
  glsl: `float sleeperOval(vec2 q, vec2 radii) {
  return (length(q / radii) - 1.0) * min(radii.x, radii.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y -= p_breath * (0.008 + 0.035 * smoothstep(0.31, 0.72, -q.x));
  float back = 0.29 + 0.09 * q.x + p_breath * 0.007;
  float body = sleeperOval(q - vec2(0.106, 0.0), vec2(0.55, back));
  q.x -= 0.064 * smoothstep(0.3, 0.66, -q.x);
  float fan = clamp((-q.x - 0.30) / 0.42, 0.0, 1.0);
  float fin = max(max(q.x + 0.29, abs(q.y) - 0.052 - 0.225 * fan * fan),
                  -q.x - 0.58 - 0.56 * abs(q.y));
  fin = max(fin, length((q + vec2(0.49, 0.0)) * vec2(1.0, 0.76)) - 0.29);
  float sail = sleeperOval(q - vec2(-0.025, 0.232 + 0.058 * q.x), vec2(0.306, 0.127));
  float keel = sleeperOval(q + vec2(0.065, 0.208), vec2(0.214, 0.095));
  float d = min(min(body, fin), min(sail, keel));
  float rays = sin(66.0 * q.y / (0.55 + fan) + q.x * 3.0);
  vec3 fins = mix(c1, c2, 0.38 + 0.30 * rays + 0.3 * fan);
  float stripe = cos((q.x + 0.36 * q.y * q.y + 0.13 * q.y + p_phase) * p_stripes * 9.5);
  float bars = smoothstep(0.12, 0.32, stripe) * smoothstep(-0.14, 0.15, q.y) * (1.0 - smoothstep(0.16, 0.26, q.x));
  vec3 skin = mix(c0, c1, 0.15 + 0.62 * bars + 0.16 * smoothstep(0.03, 0.24, q.y));
  skin = mix(skin, c2, 0.88 * (1.0 - smoothstep(-0.148, -0.115, q.y + 0.07 * q.x)));
  float gill = q.x - 0.235 - 1.85 * q.y * q.y + 0.009 * p_breath;
  skin = mix(skin, c1 * 0.55, stroke(gill, 0.024) * (1.0 - smoothstep(0.14, 0.2, abs(q.y))));
  vec2 wing = q - vec2(0.056, -0.06);
  float flap = sleeperOval(vec2(wing.x, wing.y - wing.x * 0.42), vec2(0.145, 0.065));
  skin = mix(skin, mix(c1, c2, smoothstep(-0.06, 0.05, wing.y)), fillw(flap, 0.13));
  vec2 eye = q - vec2(0.438, 0.064);
  float lid = max(abs(eye.x) - 0.088, abs(eye.y - 4.6 * eye.x * eye.x) - 0.018);
  float smile = max(0.54 - q.x, abs(q.y + 0.083 + 0.19 * (q.x - 0.6)) - 0.012);
  skin = mix(skin, c1 * 0.13, fillw(min(lid, smile), 0.055));
  vec3 fish = mix(fins, skin, fillw(body, 0.19));
  return vec4(inked(fish, d * 1.8), fillw(d, 0.23));
}`,
});

export const mucusMantle = defineShape({
  name: 'mucus-mantle',
  about: 'A thin elastic pouch with a bowed advancing lip and streaks of reflected light.',
  params: { wrap: 0, depth: 0.49, rim: 0.024, phase: 0, breath: 0, shine: 0, beads: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float budding = 1.0 - smoothstep(0.0, 0.36, p_wrap);
  float x = (uv.x + 0.221 * budding) / 0.855;
  float h = p_depth * (1.0 - 0.4 * budding) * (1.0 + 0.065 * x + 0.019 * sin(8.0 * x + p_phase) + 0.014 * p_breath);
  float y = (uv.y + 0.101 * budding + 0.012 * (1.0 - x * x) - 0.012 * x) / h;
  vec2 q = vec2(x, y);
  float r = length(q);
  float d = (r - 1.0) * mix(h, 0.855, x * x);
  float angle = atan(y, x + 0.00001);
  float edgeX = cos(p_wrap * 3.141593);
  float reach = sin(p_wrap * 3.141593);
  float bow = 0.19 + 0.045 * sin(8.5 * y + p_phase + p_wrap * 6.0);
  float front = (edgeX - x + bow * reach * max(0.0, 1.0 - r * r)) * 0.855;
  float sealed = smoothstep(0.90, 1.0, p_wrap);
  float wet = fillw(front - sealed * 0.15, 0.16);
  float seam = EDGE < 0.2 ? 1.0 - step(0.958, p_wrap) : 1.0 - sealed;
  float thick = p_rim * (1.0 + 0.25 * sin(5.0 * angle + p_phase) + 0.36 * max(-y, 0.0));
  if (p_shine > 0.5) {
    float gleam = abs(d + 0.05 + p_rim);
    float fleck = min(abs(angle - 1.04) - 0.32, abs(angle - 1.48) - 0.046);
    fleck = min(fleck, abs(angle + 2.38) - 0.25);
    float streak = fillw(max(gleam - 0.013, fleck * 0.45), 0.042);
    float t = (angle / 6.283185 + 0.5) * p_beads + p_phase;
    float bead = length(vec2((fract(t) - 0.5) * 4.0 / p_beads, d + 0.014)) - 0.026 - 0.009 * cos(floor(t) * 7.8);
    float pool = length(vec2((x - edgeX) * 0.855, (abs(y) - reach) * h));
    float tips = fillw(pool - 1.55 * p_rim * smoothstep(0.0, 0.16, reach), 0.055) * step(0.02, reach);
    return vec4(mix(c0, c1, max(streak, tips)), max(tips, max(streak, fillw(bead, 0.04)) * wet));
  }
  float rim = stroke(d, thick * 1.6) * wet;
  float lip = stroke(front, p_rim * 0.87) * fillw(d, 0.1) * seam;
  float film = EDGE * (0.10 + 0.28 * pow(min(1.0, r), 4.0)) * fillw(d, 0.23) * wet;
  vec3 tint = mix(c1, c0, smoothstep(-0.94, 0.48, y));
  tint = mix(tint, c2, 0.64 * lip + 0.33 * rim * smoothstep(-0.03, 0.012, d));
  return vec4(tint, max(max(rim, lip), film));
}`,
});
