import { defineShape } from '../core/define.ts';

export const foxNap = defineShape({
  name: 'fox-fur-breath',
  about: 'A sleeping fox with a curled brush and overlapping locks rooted to a breathing flank.',
  params: { layer: 0, rise: 0, fan: 0, locks: 15, length: 0.14, sweep: 0.32, ruff: 0.54, seed: 0, piece: 0, shade: 1 },
  glsl: `float ovalNap(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.17, -0.12);
  vec2 axes = vec2(0.592 + 0.024 * p_rise, 0.425 + p_rise);
  vec2 polar = q / axes;
  float rad = length(polar);
  float a = atan(polar.x, polar.y + 0.00001);
  if (p_layer < 0.5) {
    float body = ovalNap(q, vec2(axes.x, q.y < 0.0 ? 0.425 : axes.y));
    vec3 coat = mix(c1, c0, smoothstep(-0.28, 0.23, q.y + 0.14 * q.x));
    return vec4(inked(coat * p_shade, body * 2.0), fillw(body, 0.26));
  }
  if (p_layer < 3.5) {
    // Unroll the ellipse into rows of locks. The root follows the flank;
    // only the free part bends, with a small delay after the rib cage lifts.
    float row = p_layer - 1.0;
    float n = p_locks * (1.0 + 0.23 * row);
    float pitch = 2.83 / n;
    float ripple = sin(a * 4.0 + p_seed) * 0.045 + sin(a * 7.0 - p_seed) * 0.024;
    float foot = 1.0 - p_ruff * (1.0 - 0.37 * row) + ripple;
    float h = rad - foot;
    float bend = p_sweep * (1.65 - 0.86 * p_fan) * h * (1.0 + 0.5 * h);
    float along = (a - bend + 1.4 + 0.033 * sin(9.0 * (a - bend) + p_seed)) / pitch + p_seed + 0.38 * row;
    float id = floor(along);
    float grain = hash21(vec2(id + p_seed, 3.1 + row));
    float x = fract(along) - 0.5;
    float point = 0.13 + 0.32 * (grain - 0.5);
    float tip = 1.0 - abs(x - point) / (0.5 - sign(x - point) * point);
    float freeEnd = p_length * (0.53 + 0.72 * grain) * (0.61 + 0.43 * p_fan);
    float bound = 1.0 - (0.21 - 0.17 * row) * p_ruff;
    float cap = bound + freeEnd * (0.18 + 0.96 * tip * mix(1.0, tip, 0.56));
    float base = foot - (0.09 + 0.18 * grain) * tip;
    if (row > 1.5) {
      cap = 0.94 + 0.63 * freeEnd;
      base = 0.92 - 0.58 * p_ruff * grain;
    }
    float d = max(rad - cap, base - rad);
    d = max(d, abs(a) - 1.44 + 0.15 * max(h, 0.0));
    if (row > 1.5) {
      float mid = (cap + base) * 0.5;
      float spine = 1.0 - abs(rad - mid) / max(0.001, cap - mid);
      d = max(d, (abs(x) - (0.08 + 0.17 * grain) * spine) * pitch);
    }
    vec3 strand = mix(c0, c1, smoothstep(foot - 0.05, cap + 0.08, rad) * (0.49 + 0.42 * grain));
    if (row < 0.5) strand = mix(strand, c1, 0.28 + 0.29 * grain);
    strand = mix(strand, c2, 0.48 * smoothstep(cap - 0.065, cap, rad));
    return vec4(inked(strand, d * 6.0), fillw(d * 0.48, 0.055));
  }
  // A pointed, cream-tipped brush folds under the chin.
  vec2 b = uv - vec2(0.10, -0.42);
  b.y -= 0.62 * b.x * b.x + 0.15 * b.x;
  float t = clamp((b.x + 0.83) / 1.58, 0.0, 1.0);
  float tail = ovalNap(b, vec2(0.775, 0.255 * (0.35 + 0.93 * t)));
  float seam = b.x + 0.235 + 0.052 * sin(54.0 * b.y + 1.0) - 0.54 * b.y;
  float arc = b.y - 0.065 * sin(4.6 * t + 0.6) + 0.035 * cos(t * 9.0 + 14.0 * b.y);
  float grainLine = arc * (9.0 + 0.4 * p_locks) + p_seed;
  float fillet = hash21(vec2(floor(grainLine), p_seed));
  float strokeEnd = abs(t - 0.32 - 0.45 * fillet) * 1.9;
  float strands = fillw((abs(fract(grainLine) - 0.5) - 0.24 + strokeEnd) * 0.065, 0.03);
  vec3 brush = mix(c1, c0, smoothstep(-0.16, 0.16, b.y + 0.035 * sin(22.0 * b.y + 5.0 * t)));
  brush = mix(brush, mix(c0, c2, 0.36), strands * 0.68);
  brush = mix(brush, c2, fillw(seam, 0.06));
  if (p_piece > 0.5 && p_piece < 1.5) return vec4(inked(brush * p_shade, tail * 2.6), fillw(tail, 0.14));
  vec2 face = uv - vec2(-0.47, -0.065 + p_rise * 0.075);
  face.y += 0.10 * face.x;
  vec2 f = vec2(abs(face.x), face.y);
  float ear = max(abs(f.x - 0.166 - 0.33 * f.y) - (0.415 - f.y) * 0.47, 0.035 - f.y);
  float head = ovalNap(face, vec2(0.313, 0.28));
  float jaw = max(max(f.x - 0.359 - 0.28 * f.y, -0.29 - f.y + 0.55 * f.x), f.y + 0.025 + 0.42 * f.x);
  float mask = min(head, jaw);
  float animal = min(mask, ear);
  vec3 fur = mix(c0, c1, 0.32 * smoothstep(0.12, 0.34, f.x));
  float cheek = f.y + 0.177 - 0.49 * sqrt(f.x + 0.001);
  fur = mix(fur, c2, fillw(cheek, 0.08));
  float lid = length(vec2(f.x - 0.149, f.y - 0.098)) - 0.113;
  float eye = max(abs(lid) - 0.013, abs(f.x - 0.149) - 0.083);
  float nose = max(abs(f.y + 0.177) - 0.035, f.x - 0.048 - 0.58 * (f.y + 0.177));
  vec3 line = c1 * 0.23;
  fur = mix(fur, line, fillw(min(max(eye, f.y - 0.049), nose), 0.036));
  vec3 inner = mix(line, c0, 0.35 * fillw(ear + 0.037, 0.035));
  vec3 portrait = mix(inner, fur, fillw(mask, 0.09));
  if (p_piece > 1.5) return vec4(inked(portrait * p_shade, animal * 2.4), fillw(animal, 0.14));
  vec3 paint = mix(inked(brush, tail * 2.6), inked(portrait, animal * 2.4), fillw(animal, 0.14));
  return vec4(paint * p_shade, fillw(min(animal, tail), 0.14));
}`,
});
