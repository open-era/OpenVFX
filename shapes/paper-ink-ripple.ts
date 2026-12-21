import { defineShape } from '../core/define.ts';

/** All four passes sample the same flexed sheet, so the writing rides the crest. */
export const inkRipple = defineShape({
  name: 'paper-ink-ripple',
  about: 'A dog-eared page with pen strokes lifted by a travelling corrugation.',
  params: { pass: 0, front: 0, bend: 0.05, spacing: 0.3, rows: 5, nib: 1, blot: 0.11, tap: 0, hand: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lag = (p_front - r) / p_spacing;
  float envelope = smoothstep(-0.35, 0.1, lag) * (1.0 - smoothstep(0.12, 1.9, lag));
  float phase = 6.283185 * lag;
  float crest = envelope * sin(phase);
  float slope = envelope * cos(phase);
  vec2 radial = uv / max(r, 0.025);
  float flex = min(p_bend, 0.19 * p_spacing) * (1.0 - 0.42 * smoothstep(0.45, 0.82, r));
  vec2 q = uv - flex * (vec2(0.0, crest) + radial * slope * 0.36);
  float fold = q.x + q.y - 1.27;
  float edge = max(max(abs(q.x) - 0.84, abs(q.y) - 0.66), fold * 0.707);
  float paper = fillw(edge, 0.08);
  if (p_pass < 0.5) {
    float fibre = vnoise(q * vec2(32.0, 138.0) + p_hand);
    float tint = 0.12 + 0.06 * q.y + 0.06 * fibre + 0.12 * slope;
    vec3 page = mix(c0, c1, tint);
    float binding = fillw(q.x + 0.722, 0.05);
    float punch = length(vec2(q.x + 0.776, fract(q.y * 4.0 + 0.5) * 0.25 - 0.125)) - 0.028;
    page = mix(page, mix(c2, c1, fillw(punch, 0.04)), binding);
    float flap = min(q.x - 0.61, q.y - 0.43);
    float rule = abs(q.x + 0.687) - 0.006;
    float top = max(abs(q.y - 0.445) - 0.008, abs(q.x + 0.045) - 0.72);
    page = mix(page, c1, fillw(min(rule, top), 0.015) * 0.8);
    page = mix(page, c2, smoothstep(-0.036, -0.022, edge) * 0.7);
    page = mix(page, mix(c1, c2, 0.35), fillw(-flap, 0.035));
    return vec4(inked(page, edge * 2.8), paper);
  }
  if (p_pass < 1.5) {
    float band = abs(fract(lag + 0.5) - 0.5);
    float ridge = (band - 0.115) * p_spacing;
    float lip = (abs(fract(lag + 0.29) - 0.5) - 0.074) * p_spacing;
    float mask = fillw(min(ridge, lip), 0.035) * envelope * (1.0 - 0.45 * smoothstep(0.4, 1.2, lag));
    vec3 wave = mix(c0, c1, fillw(lip, 0.035));
    return vec4(mix(wave, c2, 0.22 * (1.0 + radial.y)), mask * paper);
  }
  if (p_pass < 2.5) {
    // The wet nib trembles for another beat after the fibres pass their peak.
    float wake = smoothstep(0.0, 0.25, lag) * (1.0 - smoothstep(0.3, 2.2, lag));
    vec2 pen = q - flex * wake * vec2(0.34 * sin(phase * 1.5), 0.52 * sin(phase * 1.7 + 0.5));
    float line = (pen.y + 0.54) * p_rows / 0.94;
    float row = floor(line);
    float seed = hash21(vec2(row, p_hand));
    float h = (fract(line) - 0.46) * 0.94 / min(p_rows, 5.0);
    float x = pen.x - h * 0.38 + 0.61;
    float cell = x * (8.0 + 3.0 * seed);
    float pick = hash21(vec2(floor(cell) + p_hand, row));
    float a = 6.283185 * fract(cell);
    float arch = (0.022 + 0.02 * pick) * sin(a) + 0.009 * sin(2.0 * a);
    float strokeD = abs(h - arch) / (1.0 + 1.35 * abs(cos(a)));
    float down = max(abs(fract(cell) - 0.46) * 0.1, abs(h - 0.014) - 0.044);
    float nib = max(0.018 * p_nib, PIXEL * 0.5);
    float script = min(strokeD, mix(0.2, down, step(0.65, pick))) - nib;
    float span = max(-x, x - (1.03 + 0.28 * seed));
    float gap = (0.095 - abs(fract(cell * 0.255 + seed) - 0.5)) * 0.38;
    float lines = max(max(script, max(gap, span)), max(-line, line - p_rows));
    float title = max(abs(pen.x + 0.305) - 0.305, abs(pen.y - 0.533) - 0.035 * p_nib);
    float dot = length(pen - vec2(0.1, 0.533)) - 0.038 * p_nib;
    float d = min(lines, min(dot, title));
    vec3 ink = mix(c0, c1, step(0.0, -min(dot, title)));
    return vec4(inked(ink, d * 4.0), fillw(d, 0.025) * paper);
  }
  vec2 dab = q / max(p_blot, 0.001);
  float stain = length(dab) - p_tap * (0.83 + 0.29 * vnoise(dab * 3.0 + p_hand));
  float beads = min(length(dab - vec2(-1.22, 0.75)) - 0.26 * p_tap,
                    length(dab - vec2(1.34, -0.46)) - 0.32 * p_tap);
  float wet = length(dab - vec2(-0.29, 0.32)) - 0.25 * p_tap;
  float d = min(stain, beads) * p_blot;
  vec3 paint = mix(mix(c0, c1, smoothstep(0.0, 1.0, length(dab))), c2, fillw(wet * p_blot, 0.02));
  return vec4(inked(paint, d * 3.0), fillw(d, 0.04) * smoothstep(0.0, 0.2, p_tap));
}`,
});
