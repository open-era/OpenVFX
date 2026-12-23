import { defineShape } from '../core/define.ts';

/** A wide slab of soap foam pressed flat against a ceiling, its underside lobed and full of wet cells. */
export const ceilingSuds = defineShape({
  name: 'ceiling-suds',
  about: 'A slab of pearly soap foam with a flat pressed top, lobed underside and packed wet cells.',
  params: { froth: 1, sag: 1, shine: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float t = U * 6.2831853 + PLAY * 6.2831853;
  float hang = (1.0 - smoothstep(-0.9, 0.88, uv.y));
  vec2 q = uv;
  q.y += 0.05 * p_sag * sin(t) * hang;
  q.x *= 1.0 + 0.02 * p_sag * sin(t + 1.3) * hang;
  // Packed soap cells: nearest of four jittered bubbles in each warped grid tile.
  float grain = 2.15 * p_froth;
  vec2 grid = vec2(q.x, (q.y - 0.1) * 1.22) * grain + vec2(0.31 + PLAY * 3.0, 0.77 + PLAY * 5.0);
  grid += 0.55 * (vec2(vnoise(grid * 0.52 + vec2(1.7, 4.2)), vnoise(grid * 0.52 + vec2(8.3, 2.1))) - 0.5);
  vec2 base = floor(grid);
  float best = 4.0;
  vec2 dir = vec2(0.0);
  float shade = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 id = base + vec2(float(i % 2), float(i / 2));
    float h = hash21(id + vec2(4.3, 11.7) + PLAY * 19.0);
    vec2 centre = id + 0.5 + 0.32 * vec2(sin(6.2831853 * h), cos(6.2831853 * h * 1.73 + 1.1));
    vec2 delta = grid - centre;
    float rad = 0.44 + 0.17 * h;
    float dd = length(delta) - rad;
    if (dd < best) { best = dd; dir = delta / rad; shade = h; }
  }
  // Hanging mound: widest where it is pressed to the ceiling, with bulging sides and a lobed underside.
  vec2 m = vec2(q.x / 0.9, (q.y - 0.86) / 1.46);
  float d = (length(m) - 1.0) * 0.5;
  for (int i = 0; i < 5; i++) {
    float fi = float(i) - 2.0;
    float h = hash21(vec2(fi + 4.0, 9.0 + PLAY * 13.0));
    vec2 c = vec2(fi * 0.3 + 0.07 * (h - 0.5), -0.32 - 0.2 * h - 0.08 * (1.0 - abs(fi) / 2.0));
    float r = 0.2 + 0.11 * h;
    d = min(d, length(q - c) - r);
  }
  float hs = hash21(vec2(2.0, 6.0 + PLAY * 9.0));
  d = min(d, length(q - vec2(-0.78, 0.46)) - 0.18 - 0.05 * hs);
  d = min(d, length(q - vec2(0.78, 0.44)) - 0.17 - 0.05 * hs);
  d = max(d, q.y - 0.88);
  // Pearly shading over the packed cells.
  float crevice = smoothstep(-0.12, -0.02, best);
  float lit = clamp(0.52 + 0.36 * dir.y - 0.16 * dir.x + 0.24 * (shade - 0.5) + 0.1 * q.y, 0.0, 1.0);
  float wash = EDGE < 0.2 ? smoothstep(0.3, 0.42, lit) : lit;
  vec3 film = mix(c1, c0, 0.2 + 0.8 * wash);
  film = mix(film, c2, 0.5 * smoothstep(0.46, 0.72, shade) * (0.4 + 0.6 * smoothstep(-0.35, 0.45, dir.y)));
  film = mix(film, mix(c1, c2, 0.2), 0.42 * crevice);
  float gleam = fillw(length((dir - vec2(-0.3, 0.34)) * vec2(0.86, 1.0)) - 0.16, 0.15);
  gleam = max(gleam, 0.6 * fillw(length(dir - vec2(-0.06, 0.56)) - 0.06, 0.1));
  float rim = smoothstep(0.74, 0.97, length(dir)) * (1.0 - smoothstep(-0.65, 0.05, dir.y));
  film = mix(film, c2, p_shine * clamp(gleam + 0.4 * rim, 0.0, 1.0));
  film = mix(film, c2, p_shine * 0.2 * smoothstep(0.68, 0.86, q.y));
  return vec4(inked(film, d * 2.4), fillw(d, 0.45));
}`,
});

/** One foam clump: a hanging bulb of wet cells with a small bead on its side. */
export const sudsClump = defineShape({
  name: 'ceiling-suds-clump',
  about: 'A single rounded clump of soap bubbles with a pearly rim and wet gleams.',
  params: { froth: 1, shine: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float belly = (1.0 - smoothstep(-0.8, 0.82, uv.y));
  float body = length(vec2(uv.x / mix(0.48, 0.86, belly), (uv.y + 0.02) / 0.88)) - 1.0;
  float d = body * 0.55;
  d = min(d, length(uv - vec2(0.55, -0.47)) - 0.24);
  float grain = 2.8 * p_froth;
  vec2 grid = uv * grain + vec2(0.83 + PLAY * 4.0, 0.29 + PLAY * 7.0);
  vec2 base = floor(grid);
  float best = 4.0;
  vec2 dir = vec2(0.0);
  float shade = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 id = base + vec2(float(i % 2), float(i / 2));
    float h = hash21(id + vec2(8.1, 2.6) + PLAY * 23.0);
    vec2 centre = id + 0.5 + 0.27 * vec2(sin(6.2831853 * h * 1.31), cos(6.2831853 * h + 0.4));
    vec2 delta = grid - centre;
    float rad = 0.5 + 0.12 * h;
    float dd = length(delta) - rad;
    if (dd < best) { best = dd; dir = delta / rad; shade = h; }
  }
  float crevice = smoothstep(-0.13, -0.01, best);
  float lit = clamp(0.5 + 0.4 * dir.y - 0.16 * dir.x + 0.22 * (shade - 0.5), 0.0, 1.0);
  float wash = EDGE < 0.2 ? smoothstep(0.3, 0.42, lit) : lit;
  vec3 film = mix(c1, c0, 0.2 + 0.8 * wash);
  film = mix(film, c2, 0.42 * smoothstep(0.48, 0.74, shade));
  film = mix(film, mix(c1, c2, 0.28), 0.42 * crevice);
  float gleam = fillw(length((dir - vec2(-0.30, 0.35)) * vec2(0.84, 1.0)) - 0.18, 0.16);
  gleam = max(gleam, 0.6 * fillw(length(dir - vec2(-0.07, 0.57)) - 0.07, 0.1));
  float rim = smoothstep(0.7, 0.97, length(dir)) * (1.0 - smoothstep(-0.65, 0.08, dir.y));
  film = mix(film, c2, p_shine * clamp(gleam + 0.45 * rim, 0.0, 1.0));
  return vec4(inked(film, d * 2.4), fillw(d, 0.48));
}`,
});
