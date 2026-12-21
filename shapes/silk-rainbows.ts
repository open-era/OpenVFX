import { defineShape } from '../core/index.ts';

// A flowing silk sash, its bright stitched hem and the tiny rainbow flecks that catch the travelling folds.
// All three shapes share the same material coordinates so the flecks ride the cloth under wind and lift.

export const silkSash = defineShape({
  name: 'silk-sash',
  about: 'A long satin sash with rolling folds and a pearlescent sheen that sways across it.',
  params: { width: 0.34, gust: 0.13, flutterFreq: 2.2, sway: 0.08, phase: 0, calm: 1, twist: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float turn = 6.2831853;
  float t = turn * U;
  float ph = turn * p_phase;
  vec2 q = uv - vec2(p_sway * sin(t + ph), 0.05 * p_calm * sin(t + ph * 1.7 + 1.1));
  float tilt = -0.13;
  float rx = q.x * 1.04;
  float ry = q.y * 1.04 - tilt * rx;
  float x = rx / 0.84;
  float wave = p_gust * (sin(1.9 * p_flutterFreq * x - t + ph)
    + 0.42 * sin(3.1 * p_flutterFreq * x + t + 1.7 * ph)
    + 0.18 * sin(5.0 * p_flutterFreq * x - 2.0 * t + 0.4));
  float taper = max(0.0, 1.0 - x * x);
  float halfW = p_width * pow(taper, 0.42) * (0.92 + 0.08 * sin(2.4 * x * p_flutterFreq + t + ph));
  halfW = max(halfW, 0.0006);
  float dy = ry - wave;
  float v = dy / halfW;
  float edge = max((abs(x) - 1.0) * 0.84, abs(dy) - halfW);
  if (edge > 0.08) return vec4(0.0);
  float spiral = sin(1.7 * x - t + ph * 0.7);
  float fold = 1.8 * p_twist * turn * x + 1.15 * spiral + v * (0.85 + 0.55 * sin(1.3 * x + t + ph)) + t;
  float crest = 0.5 + 0.5 * sin(fold);
  float sheen = pow(crest, 4.0) * (0.72 + 0.28 * cos(v * 2.6 + t));
  float shade = clamp(0.14 + 0.62 * crest + 0.13 * sin(2.0 * fold + 0.6) + 0.10 * v, 0.0, 1.0);
  float film = 0.5 + 0.5 * sin(2.1 * v + 2.0 * x + 1.3 * spiral + t);
  if (EDGE < 0.2) {
    shade = floor(shade * 4.0 + 0.5) * 0.25;
    sheen = smoothstep(0.70, 0.80, sheen);
    film = floor(film * 3.0 + 0.5) * 0.5;
  }
  vec3 body = mix(c1, c0, shade);
  body = mix(body, c2, clamp(0.05 + 0.12 * film, 0.0, 1.0) * (0.35 + 0.65 * crest));
  body = mix(body, c2, sheen * 0.74);
  return vec4(inked(body, edge), fillw(edge, 0.14));
}`,
});

export const silkHem = defineShape({
  name: 'silk-hem',
  about: 'A fine luminous hem and running stitch edging the silk, following every fold.',
  params: { width: 0.34, gust: 0.13, flutterFreq: 2.2, sway: 0.08, phase: 0, calm: 1, twist: 0.75, trim: 0.02 },
  glsl: `vec4 shape(vec2 uv) {
  float turn = 6.2831853;
  float t = turn * U;
  float ph = turn * p_phase;
  vec2 q = uv - vec2(p_sway * sin(t + ph), 0.05 * p_calm * sin(t + ph * 1.7 + 1.1));
  float tilt = -0.13;
  float rx = q.x * 1.04;
  float ry = q.y * 1.04 - tilt * rx;
  float x = rx / 0.84;
  float wave = p_gust * (sin(1.9 * p_flutterFreq * x - t + ph)
    + 0.42 * sin(3.1 * p_flutterFreq * x + t + 1.7 * ph)
    + 0.18 * sin(5.0 * p_flutterFreq * x - 2.0 * t + 0.4));
  float taper = max(0.0, 1.0 - x * x);
  float halfW = p_width * pow(taper, 0.42) * (0.92 + 0.08 * sin(2.4 * x * p_flutterFreq + t + ph));
  halfW = max(halfW, 0.0006);
  float dy = ry - wave;
  float v = dy / halfW;
  float edge = max((abs(x) - 1.0) * 0.84, abs(dy) - halfW);
  if (edge > 0.06) return vec4(0.0);
  float spiral = sin(1.7 * x - t + ph * 0.7);
  float fold = 1.8 * p_twist * turn * x + 1.15 * spiral + v * (0.85 + 0.55 * sin(1.3 * x + t + ph)) + t;
  float crest = 0.5 + 0.5 * sin(fold);
  float spin = 0.5 + 0.5 * sin(1.7 * x - t + ph * 0.7);
  float hemDist = abs(abs(dy) - halfW * 0.86);
  float stitchDist = abs(abs(dy) - halfW * 0.68);
  float w = max(p_trim, PIXEL * 0.7);
  float border = stroke(hemDist, w);
  float dash = smoothstep(-0.15, 0.15, cos(26.0 * x + 6.0 * t + ph));
  float stitch = stroke(stitchDist, max(w * 0.55, PIXEL * 0.55)) * dash;
  float cover = max(border, stitch) * fillw(edge, 0.05);
  vec3 hcol = mix(c0, c1, spin);
  hcol = mix(hcol, c2, crest);
  return vec4(hcol, EDGE > 0.2 ? cover : step(0.4, cover));
}`,
});

export const silkPrisms = defineShape({
  name: 'silk-prisms',
  about: 'Tiny prismatic flecks scattered along the silk, each showing a small banded rainbow.',
  params: { width: 0.34, gust: 0.13, flutterFreq: 2.2, sway: 0.08, phase: 0, calm: 1, twist: 0.75, count: 6, jewel: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float turn = 6.2831853;
  float t = turn * U;
  float ph = turn * p_phase;
  vec2 q = uv - vec2(p_sway * sin(t + ph), 0.05 * p_calm * sin(t + ph * 1.7 + 1.1));
  float tilt = -0.13;
  float rx = q.x * 1.04;
  float ry = q.y * 1.04 - tilt * rx;
  float x = rx / 0.84;
  float wave = p_gust * (sin(1.9 * p_flutterFreq * x - t + ph)
    + 0.42 * sin(3.1 * p_flutterFreq * x + t + 1.7 * ph)
    + 0.18 * sin(5.0 * p_flutterFreq * x - 2.0 * t + 0.4));
  float taper = max(0.0, 1.0 - x * x);
  float halfW = p_width * pow(taper, 0.42) * (0.92 + 0.08 * sin(2.4 * x * p_flutterFreq + t + ph));
  halfW = max(halfW, 0.0006);
  float dy = ry - wave;
  float v = dy / halfW;
  float edge = max((abs(x) - 1.0) * 0.84, abs(dy) - halfW);
  if (edge > 0.05) return vec4(0.0);
  float spiral = sin(1.7 * x - t + ph * 0.7);
  float fold = 1.8 * p_twist * turn * x + 1.15 * spiral + v * (0.85 + 0.55 * sin(1.3 * x + t + ph)) + t;
  float crest = 0.5 + 0.5 * sin(fold);
  float cols = floor(p_count + 0.5);
  vec2 grid = vec2((x + 1.0) * 0.5 * cols, (v + 1.0) * 1.5);
  vec2 cell = floor(grid);
  vec2 f = fract(grid);
  float n1 = hash21(cell + 11.0 * PLAY);
  float n2 = hash21(cell + 3.1 + 17.0 * PLAY);
  float n3 = hash21(cell + 5.7 + 7.0 * PLAY);
  vec2 pin = vec2(0.34 + 0.32 * n2, 0.34 + 0.32 * n3);
  vec2 spacing = vec2(1.68 / max(cols, 1.0), 2.0 * halfW / 3.0);
  vec2 delta = (f - pin) * spacing;
  float beat = 0.5 + 0.5 * cos(2.0 * t + turn * (n1 + 0.37 * n2) + 1.4 * sin(1.9 * p_flutterFreq * x - t + ph));
  float pulse = pow(max(beat, 0.0), 2.0);
  float lit = mix(0.72, 0.38 + 0.62 * pulse, p_calm);
  lit *= 0.35 + 0.65 * pow(crest, 2.0);
  float radius = p_jewel * (0.62 + 0.5 * n1) * (0.6 + 0.62 * lit);
  vec2 room = spacing * min(pin, 1.0 - pin);
  radius = min(radius, min(room.x / 1.7, room.y / 0.65));
  radius = max(radius, PIXEL * 1.4);
  float ang = 0.28 * sin(1.2 * x + t + 0.7 * n2);
  vec2 l = rot2(ang) * (delta / max(radius, 0.0005));
  float rr = length(l * vec2(0.62, 1.55));
  float dist = (rr - 1.0) * radius * 0.5;
  float fleck = fillw(dist, 0.03);
  float b = clamp(0.5 + 0.34 * l.x, 0.0, 1.0);
  if (EDGE < 0.2) b = clamp(floor(b * 3.0) * 0.5, 0.0, 1.0);
  float aa = EDGE > 0.2 ? 0.05 : 0.001;
  vec3 spec = mix(c0, c1, smoothstep(0.28 - aa, 0.28 + aa, b));
  spec = mix(spec, c2, smoothstep(0.72 - aa, 0.72 + aa, b));
  float glow = halo(length(delta), radius * 2.6) * 0.9 * lit * EDGE;
  float alpha = min(1.0, fleck + glow * (1.0 - fleck)) * fillw(edge, 0.03);
  if (EDGE < 0.2) alpha = step(0.35, fleck * fillw(edge, 0.03));
  return vec4(spec, alpha);
}`,
});
