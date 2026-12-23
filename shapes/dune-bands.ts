import { defineShape } from '../core/define.ts';

/** Three cuts through the same wind-warped field, so a ridge can be lit independently of its lee. */
export const duneBands = defineShape({
  name: 'dune-bands',
  about: 'Tapered sand drifts with a shaded slip face, a rippled slope and a fine crest.',
  params: {
    rows: 5, bend: 0.16, phase: 0, drift: 0.1, thickness: 0.8, lip: 0.065,
    ripple: 0.5, cut: 0, tone: 1, travel: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
    float t = 6.2831853 * U;
    float phase = p_phase + uv.y * 2.2;
    float x = uv.x - p_drift * sin(t + phase) * (1.0 - uv.x * uv.x);
    float sway = p_travel * (sin(t - 2.4 * uv.y) + 0.28 * sin(2.0 * t + x * 4.0));
    float arch = sin(4.2 * x + phase) + 0.33 * sin(8.7 * x - phase + 0.6 * sway);
    float field = (uv.y - (p_bend * arch + 0.08 * sway) * (1.0 - uv.y * uv.y)) * p_rows / 1.82;
    float row = floor(field + 0.5);
    float v = field - row;
    float r = row * 2.39 + p_phase;
    float span = 0.87 - 0.23 * pow(abs(abs(row) * 2.0 / p_rows), 2.0) + 0.04 * cos(r);
    float s = (x - 0.085 * sin(r)) / max(0.35, span);
    float envelope = max(0.0, 1.0 - s * s);
    float depth = p_thickness * mix(envelope, sqrt(envelope), 0.1 * max(0.0, p_rows - 5.0))
      * (0.89 + 0.11 * sin(6.0 * x + r - sway));
    float ridge = 0.105 * sin(3.7 * x - r + sway) * envelope;
    float h = v - ridge;
    float lee = min(0.43 * depth, 0.48 + ridge);
    float slope = min(0.39 * depth, 0.48 - ridge);
    float d = max(-h - lee, h - slope);
    float shade = smoothstep(-lee, 0.015, h);
    vec3 pigment = mix(c1, c0, shade) * (0.36 + 0.54 * shade);
    if (p_cut > 0.5) {
      d = max(-h, h - slope);
      float grade = clamp(h / max(0.001, slope), 0.0, 1.0);
      float comb = sin(67.0 * h + 4.0 * s + 2.0 * sway + r);
      float grain = hash21(floor(uv * vec2(213.0, 151.0)) + floor(p_phase * 12.0));
      float sand = p_ripple * (0.13 * comb + 0.35 * (grain - 0.5));
      pigment = mix(c0, c1, smoothstep(0.15, 0.80, grade)) * (0.98 - 0.4 * grade + sand);
    }
    if (p_cut > 1.5) {
      float line = p_lip * depth * (0.68 + 0.32 * cos(8.0 * s - r + 1.2 * sway));
      d = abs(h - 0.016 * depth) - line;
      pigment = mix(c0, c1, 0.32 + 0.26 * cos(6.0 * s + r - sway));
    }
    d = max(d, max(abs(s) - 1.0, abs(row) - floor(0.5 * (p_rows - 1.0)) - 0.5));
    float edge = d * 1.82 / p_rows;
    return vec4(pigment * p_tone, fillw(edge, 0.045));
  }`,
});
