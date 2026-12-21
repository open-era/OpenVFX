import { defineShape } from '../core/define.ts';

export const stairSpill = defineShape({
  name: 'stair-spill',
  about: 'An oblique flight of steps with a fan of light folded over the treads and risers.',
  params: { part: 0, count: 6, run: 0.68, tread: 0.46, gap: 0.11, spread: 0.37, feather: 0.1, phase: 0, reach: 1, opening: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float y = 0.54 - uv.y;
    float z = y / 1.26;
    float row = clamp(z * p_count, 0.0, p_count - 0.0001);
    float f = fract(row);
    // Advance across a tread, then hold x fixed down its vertical face.
    float depth = (floor(row) + min(1.0, f / p_tread)) / p_count;
    float x = uv.x - p_run * (depth - 0.5);
    float side = abs(x) - (0.4 + 0.14 * depth);
    float stair = max(side, max(-y, y - 1.26));
    float lip = (f - p_tread) * 1.26 / p_count;
    float top = 1.0 - smoothstep(-0.004, 0.004, lip);
    float glint = 1.0 - smoothstep(0.0, 0.014, abs(lip));
    float hardEdge = 1.0 - step(0.2, EDGE);
    if (p_part < 0.5) {
      float shade = 0.15 + 0.15 * f + 0.24 * top;
      vec3 stone = mix(c0, c1, 0.34 * top) * shade;
      stone = mix(stone, c2 * 0.68, glint);
      return vec4(inked(stone, stair * 3.0), fillw(stair, 0.17));
    }
    float gap = p_gap * p_opening;
    float source = abs(uv.x + 0.5 * p_run);
    if (p_part > 2.5) {
      float slit = max(source - gap, abs(y + 0.18) - 0.2);
      float threshold = length(vec2(max(0.0, source - gap), y * 1.65));
      float shine = EDGE * (0.4 * halo(max(0.0, slit), 0.12) + 0.48 * halo(threshold, 0.14));
      vec3 light = mix(c0, c1, smoothstep(-0.38, 0.0, y));
      light = mix(light, c2, 0.72 * (1.0 - smoothstep(0.0, 0.095, abs(y))));
      return vec4(light, max(fillw(slit, 0.15), shine) * smoothstep(0.0, 0.08, p_opening));
    }
    float span = gap + p_spread * depth * p_opening;
    float dx = x - 0.035 * depth * sin(4.0 * depth + p_phase);
    float leading = z - p_reach + 0.1 * abs(dx) + 0.015 * sin(17.0 * dx + p_phase);
    float boundary = max(abs(dx) - span, leading);
    float mask = fillw(stair, 0.15) * smoothstep(0.0, 0.08, p_opening);
    float beam = 1.0 - smoothstep(-p_feather, p_feather, boundary);
    float middle = 1.0 - smoothstep(0.0, span + 0.01, abs(dx));
    if (p_part < 1.5) {
      vec3 wash = mix(c1, c0, 0.34 + 0.6 * beam);
      wash = mix(wash, c2, middle * (0.42 + 0.24 * top));
      wash *= (0.63 + 0.34 * top + 0.08 * f) * (1.0 - 0.22 * depth);
      return vec4(wash, mask * mix(beam, fillw(boundary, 0.12), hardEdge));
    }
    if (p_part < 1.9) {
      // Light reflected upward from each tread catches the face above it.
      float face = smoothstep(p_tread, 1.0, f);
      vec3 bounce = mix(c0, c1, 0.16 + 0.26 * middle);
      bounce = mix(bounce, c2, 0.23 * face * middle);
      return vec4(bounce * (0.63 + 0.29 * face), mask * (1.0 - top) * mix(beam, fillw(boundary, 0.12), hardEdge));
    }
    float rim = stroke(lip, 0.011 + 0.009 * middle);
    float reflection = rim * fillw(boundary + 0.035, 0.09);
    float haze = halo(abs(lip), 0.055) * beam * EDGE * 0.19;
    vec3 shine = mix(c1, c0, beam);
    shine = mix(shine, c2, middle * (1.0 - 0.55 * depth));
    return vec4(shine, mask * max(reflection, haze));
  }`,
});
