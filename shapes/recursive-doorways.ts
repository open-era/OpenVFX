import { defineShape } from '../core/define.ts';

// Each copy is projected about the same vanishing point by the effect. Work on
// one jamb at a time by folding at the centre of the opening.
export const recursiveDoor = defineShape({
  name: 'recursive-door',
  about: 'A rebated door surround, its travelling light and the spill on the next step.',
  params: { part: 0, span: 0.46, trim: 0.055, bevel: 0.07, rise: 1, heat: 1, spill: 0.17, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float w = p_trim;
  float h = 0.76;
  float side = x - p_span;
  float top = y - h;
  float contour = max(max(side, top), (side + top + p_bevel) * 0.7071);
  float foot = -h - y;
  float front = (h + y + max(0.0, -side - 0.02)) / (2.0 * h + p_span);
  float cutoff = front - p_reveal * 1.12;
  if (p_part < 0.5) {
    // A projecting sill and two jointed blocks on each side of the opening.
    float blocks = max(abs(side - w * 0.36) - w * 1.17, abs(y + h - 0.071) - 0.071);
    float energized = smoothstep(-0.04, 0.04, p_rise * 1.12 - front);
    float casing = max(abs(contour - w * 0.36) - w * (0.33 + 0.48 * energized), foot);
    float base = max(side - w * 1.65, abs(y + h) - 0.34 * w);
    float d = max(min(min(casing, blocks), base), cutoff);
    float edge = smoothstep(0.22 * w, 0.8 * w, contour);
    float rebate = stroke(contour - 0.82 * w, 0.15 * w);
    vec3 face = mix(c0, c1, 0.24 * edge + 0.42 * rebate);
    face = mix(face, c2, 0.55 * stroke(y + h - 0.12, 0.019) * step(-w, side));
    return vec4(inked(face, d * 5.0), fillw(d, w));
  }
  if (p_part < 1.5) {
    // A current runs up both uprights and meets in the middle of the lintel.
    float lit = min(p_rise, p_reveal) * 1.12 - front;
    float thickness = w * (0.61 + 0.89 * p_heat);
    float line = max(abs(contour + 0.16 * w) - thickness * 0.5, max(foot, -lit));
    float pin = max(abs(x) + abs(top) * 0.72 - w * 1.22, -lit);
    float d = min(line, pin);
    float ridge = 1.0 - smoothstep(0.0, thickness * 0.46, abs(contour + 0.16 * w));
    float inset = smoothstep(-0.18 * w, -0.04 * w, contour + 0.17 * w);
    vec3 lamp = mix(c0, c1, max(p_heat, 0.85 * (1.0 - inset)));
    lamp = mix(lamp, c2, p_heat * max(ridge, 1.0 - smoothstep(-w, 0.0, pin)));
    float bloom = EDGE * p_heat * 0.66 * halo(max(0.0, d), w * 1.7);
    return vec4(lamp, max(fillw(d, w), bloom));
  }
  // Foreshortened floor light, with two long reflections at the jambs.
  float z = foot / max(0.001, p_spill * min(p_rise, p_reveal));
  float flare = x / (1.0 + foot * 1.22);
  float inside = flare - p_span;
  float end = (z - 0.29 - 0.69 * smoothstep(-0.13, 0.0, inside)) * p_spill;
  float d = max(max(-foot, end), inside);
  float rim = 1.0 - smoothstep(0.0, 1.65 * w, abs(inside));
  vec3 floorLight = mix(c0, c1, rim);
  floorLight = mix(floorLight, c2, 1.0 - smoothstep(0.0, w * 0.42, abs(foot)));
  return vec4(floorLight, fillw(d, 0.08) * (1.0 - EDGE * clamp(z + 0.14, 0.0, 1.0)));
}`,
});
