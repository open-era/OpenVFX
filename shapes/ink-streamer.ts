import { defineShape } from '../core/index.ts';

// Work in cloth coordinates so the wet edges, brush marks and hems bend together.
export const inkStreamer = defineShape({
  name: 'ink-streamer',
  about: 'A swallowtail pennant with soft, irregular brush tracks wicking into its weave.',
  params: { pass: 0, breadth: 0.21, wave: 0.23, phase: 0, lines: 3, bleed: 0.65, pressure: 1, reach: 1, hinge: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Outer panels turn around their shared seam with the middle panel.
  uv.x *= ASPECT;
  float join = p_pass < 0.5 ? 0.009 : 0.001;
  if (p_hinge == 0.0 ? abs(uv.x) > 0.32 + join : uv.x * sign(p_hinge) <= -join) return vec4(0.0);
  uv.x += p_hinge;
  float x = uv.x / 1.84 + 0.5;
  float a = 7.4 * x - p_phase + 0.48 * PLAY;
  float bend = sin(a) + 0.19 * sin(2.0 * a + 0.8);
  float axis = 0.31 * (x - 0.5) + p_wave * (0.48 + 0.52 * x) * bend;
  float w = p_breadth * (0.86 + 0.13 * sin(a + 1.1) + 0.07 * cos(1.45 * a));
  float y = (uv.y - axis) / w;
  float endCut = x - 1.0 + 0.098 * (1.0 - abs(y));
  float startCut = 0.036 * (1.0 - y) - x;
  float cloth = max((abs(y) - 1.0) * w, 1.6 * max(startCut, endCut));
  float wipe = max(x - p_reach + 0.041 * y, -p_reach - x + 1.0 - 0.041 * y);
  cloth = max(cloth, wipe);
  if (cloth > 0.06) return vec4(c0, 0.0);
  float fold = 0.5 + 0.5 * sin(a - 0.46 + 0.24 * y);
  if (p_pass < 0.5) {
    float grain = vnoise(vec2(x * 54.0, y * 24.0 + PLAY * 9.0));
    vec3 fabric = mix(c0, c1, 0.13 + 0.72 * fold * fold);
    fabric = mix(fabric, c2, 0.16 + 0.43 * smoothstep(0.58, 1.0, fold));
    fabric *= 0.84 + grain * 0.11 + 0.05 * y;
    return vec4(inked(fabric, cloth), fillw(cloth, 0.17));
  }
  if (p_pass > 2.5) {
    float piping = abs(abs(y) - 0.845) * w - max(0.036 * w, 0.48 * PIXEL);
    return vec4(mix(c0, c1, fold), fillw(max(piping, cloth), 0.028));
  }
  float row = (y / 1.42 + 0.5) * p_lines;
  float i = clamp(floor(row), 0.0, p_lines - 1.0);
  float seed = i * 6.31 + 13.0 * PLAY;
  float wash = vnoise(vec2(12.0 * x, seed));
  float fibres = vnoise(vec2(65.0 * x, 11.0 * y + seed));
  float centre = 0.5 + 0.12 * sin(x * 10.0 + i * 2.4 + PLAY) + 0.18 * (wash - 0.5);
  float d = abs(row - i - centre);
  float lo = 0.078 + 0.093 * hash21(vec2(seed, 3.0)) + 0.021 * fibres;
  float hi = 0.91 - 0.155 * hash21(vec2(seed, 7.0)) - 0.018 * fibres;
  float tip = smoothstep(lo, lo + 0.083, x) * (1.0 - smoothstep(hi - 0.19, hi, x));
  float drag = 0.72 + 0.28 * sin(16.0 * x + i * 4.2 + PLAY);
  float nib = p_pressure * (0.052 + 0.24 * wash + 0.095 * fibres) * tip * drag;
  float minNib = min(0.27, 0.5 * PIXEL * p_lines / (1.42 * w));
  nib = max(nib, min(1.0, 2.5 * tip) * minNib);
  float outside = max(lo - x, x - hi);
  float dist = max(d - nib, outside * 10.0);
  float mask = fillw(cloth, 0.04);
  if (p_pass < 1.5) {
    float wet = p_bleed * (0.31 + 0.42 * fibres + 0.18 * wash);
    float pool = 1.0 - smoothstep(-0.16, wet, dist);
    if (PIXEL > 0.0) {
      return vec4(mix(c0, c1, 0.48 + 0.34 * wash), mask * step(0.47, pool));
    }
    return vec4(mix(c0, c1, wash * 0.68) * 0.56, mask * pool * 0.83);
  }
  float pigment = 1.0 - smoothstep(-0.07, 0.035 + 0.12 * p_bleed, dist);
  if (PIXEL > 0.0) pigment = step(0.46, pigment);
  vec3 dye = mix(c0, c1, 0.23 * fibres + 0.14 * wash);
  return vec4(dye * (0.34 + 0.29 * wash), mask * pigment);
}`,
});
