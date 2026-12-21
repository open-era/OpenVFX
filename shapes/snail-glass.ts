import { defineShape } from '../core/define.ts';

// Shared cut line keeps the wipe and the dew on the near face of the pane.
const paneEdge = `float windowEdge(vec2 v) {
  vec2 b = abs(v) - vec2(0.865, 0.585);
  return length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.082;
}`;

export const fogPane = defineShape({
  name: 'snail-fog-pane', about: 'Clouded glass, with a twin bevel catching the light.',
  params: { seed: 1, tilt: 0.4, smear: 0.65 },
  glsl: `${paneEdge}
vec4 shape(vec2 uv) {
  float d = windowEdge(uv);
  float grain = vnoise(uv * vec2(6.0, 4.0) + p_seed);
  float lightness = clamp(0.74 + uv.y * 0.37 - 0.31 * length(uv) + 0.22 * grain, 0.0, 1.0);
  float strip = uv.x + uv.y * p_tilt;
  vec3 glass = mix(c1, c0, lightness);
  glass = mix(glass, c2, 0.15 + 0.38 * smoothstep(-0.52, 0.63, uv.y + 0.16 * grain));
  float arc = uv.y - uv.x*p_tilt + 0.33*uv.x*uv.x + 0.024*sin(uv.x*5.0 + p_seed);
  float wipe = min(abs(arc - 0.33), abs(arc + 0.17));
  float ridges = vnoise(vec2(uv.x*2.0, arc*87.0) + p_seed);
  float wipeMask = 1.0 - smoothstep(0.02, 0.24*p_smear, wipe);
  glass = mix(glass, c1, wipeMask * (0.16 + 0.44*ridges));
  glass = mix(glass, c2, 0.23 * (1.0 - smoothstep(0.0, 0.034, abs(wipe - 0.16*p_smear))));
  glass = mix(glass, c1, 0.72 * smoothstep(-0.078, -0.035, d));
  float rim = stroke(d + 0.029, 0.012) * (0.6 + 0.39 * sin(8.0 * strip));
  return vec4(inked(mix(glass, c2, rim), d * 2.2), fillw(d, 0.24));
}`,
});

export const snailShade = defineShape({
  name: 'snail-umbra', about: 'Coiled shadow with a contracting foot, a lifting neck and two searching feelers.',
  params: { shift: 0, shell: 0.33, reach: 0.29, blur: 0.044, seed: 1, motion: 1 },
  glsl: `float stalk(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  float t = clamp(dot(q-a, v) / dot(v, v), 0.0, 1.0);
  return length(q-a-t*v) - mix(r, r*0.62, t);
}
vec4 shape(vec2 uv) {
  float phase = 18.85 * U + p_seed;
  float bend = sin(phase) * p_motion;
  vec2 q = uv - vec2(p_shift, 0.0);
  q.x += p_blur * 0.21 * sin(42.0 * uv.y + 5.0 * uv.x + p_seed);
  float x = clamp((q.x + 0.59 - 0.032*bend) / (0.98 - 0.054*bend), 0.0, 1.0);
  float foot = length(q - vec2(x * (0.98 - 0.054*bend) - 0.59 + 0.032*bend, -0.342 + 0.061*x))
             - (0.012 + 0.113 * sin(x * 2.22) + 0.008 * sin(x*21.0 - phase)*p_motion);
  vec2 head = vec2(0.412 + 0.038*bend, -0.084 + 0.04*cos(phase)*p_motion);
  float neck = stalk(q, vec2(0.27, -0.28), head, 0.125);
  float body = min(min(foot, neck), length(q - head) - 0.103);
  vec2 leftEye = head + vec2(-0.052 + 0.044*bend, p_reach);
  vec2 rightEye = head + vec2(0.158 + 0.032*sin(phase + 0.9)*p_motion, p_reach*0.84);
  float stem = max(0.026, 0.82 * PIXEL);
  float feelers = min(stalk(q, head, leftEye, stem), stalk(q, head, rightEye, stem));
  feelers = min(feelers, min(length(q - leftEye), length(q - rightEye)) - max(0.038, PIXEL));
  vec2 centre = vec2(-0.108 - 0.014*bend, -0.272 + p_shell + 0.009*bend);
  vec2 z = (q - centre) / p_shell;
  z.x += z.y * (0.072 + 0.031*bend);
  float r = length(z);
  float angle = atan(z.y, z.x);
  float hull = (r - 1.0) * p_shell;
  float d = min(min(body, hull), feelers);
  float band = abs(fract(1.66*r - angle*0.15915 + 0.03*bend) - 0.5);
  float spiral = (1.0 - smoothstep(0.034, 0.115, band)) * smoothstep(0.045, 0.14, r) * (1.0 - smoothstep(0.83, 0.98, r));
  float softness = p_blur * (d == feelers ? 0.52 : 1.0);
  vec3 shade = mix(c0, c1, 0.13 + 0.24*smoothstep(-0.085, 0.04, d)) * 0.185;
  shade += c2 * (0.28 * spiral + 0.045 * smoothstep(-0.15, 0.32, q.y));
  float coverage = mix(fillw(d, 0.12), 1.0 - smoothstep(-softness, softness, d), 0.84);
  return vec4(inked(shade, d * 3.5), EDGE < 0.2 ? fillw(d, 0.12) : coverage);
}`,
});

export const wipeMarks = defineShape({
  name: 'snail-window-wipe', about: 'Arcing finger smears with fine parallel wipe lines across the shadow.',
  params: { tilt: 0.4, smear: 0.65, seed: 1, motion: 1 },
  glsl: `${paneEdge}
vec4 shape(vec2 uv) {
  float slope = uv.y - uv.x * p_tilt + 0.33 * uv.x * uv.x;
  float pos = slope + 0.024 * sin(uv.x * 5.0 + p_seed);
  float mark = min(abs(pos - 0.33), abs(pos + 0.17));
  float cut = abs(mark - 0.088*p_smear);
  float fibres = vnoise(vec2(uv.x*3.0, pos*157.0) + p_seed);
  float smear = 1.0 - smoothstep(0.018*p_smear, 0.19*p_smear, mark);
  float beam = uv.x + 0.42*uv.y + 0.53 - 0.24*U*p_motion;
  float glint = 1.0 - smoothstep(0.004, 0.09, abs(beam));
  float edge = stroke(cut, 0.009*p_smear) * smoothstep(0.21, 0.7, fibres);
  float a = smear * (0.08 + 0.21*fibres) + edge * 0.35 + glint * 0.21;
  vec3 col = mix(mix(c0, c1, fibres), c2, glint + 0.18*edge);
  if (EDGE < 0.2) {
    float streak = step(cut, 0.014*p_smear) * step(uv.x, -0.32) * step(0.38, fibres);
    float pair = max(step(abs(beam), 0.019), step(abs(beam + 0.064), 0.008) * step(0.41, uv.y));
    a = max(streak, pair * step(0.26 + 0.07*sin(uv.x*12.0), uv.y) * step(0.053, mark));
  }
  return vec4(col, a * fillw(windowEdge(uv) + 0.055, 0.16));
}`,
});

export const glassBeads = defineShape({
  name: 'snail-glass-beads', about: 'Fine scattered condensation with a dark lip and a pin of reflected light.',
  params: { beads: 9, seed: 1, motion: 1 },
  glsl: `${paneEdge}
vec4 shape(vec2 uv) {
  vec2 grid = uv * p_beads * 0.53 + p_seed;
  vec2 cell = floor(grid);
  float h = hash21(cell + p_seed);
  vec2 q = fract(grid) - 0.5 - (vec2(h, hash21(cell + 9.1)) - 0.5) * 0.57;
  q.y *= 0.76 + 0.17*h;
  float rad = 0.036 + 0.108 * h*h;
  float d = (length(q) - rad) / (0.53*p_beads);
  float spark = 1.0 - smoothstep(0.23, 0.56, length(q/rad - vec2(-0.31, 0.38 + 0.12*sin(U*6.28)*p_motion)));
  vec3 col = mix(c1 * 0.42, c0, smoothstep(-0.45, 0.83, -q.y/rad));
  float mask = step(0.36, h) * fillw(windowEdge(uv) + 0.087, 0.1);
  return vec4(mix(col, c2, spark), mask * fillw(d, 0.04));
}`,
});
