import { defineShape } from '../core/index.ts';

// One segment of a wet wooden plank seen from above: grain along the board, a bevelled rim and glossy wet streaks.
// It is the 2D fallback for the solid plank meshes, so flat hosts draw the whole curling board face continuously:
// the ends are cut along the miter slopes s0 and s1, so neighbouring segments meet flush as the chain bends, and
// the bevel and ink outline are drawn only on the exposed outer edges (cap0 and cap1 mark the two board ends).
export const plankBoard = defineShape({
  name: 'plank-board',
  about: 'A wet wooden board segment with grain along its length, a bevel rim and glossy wet streaks.',
  params: { seg: 0, s0: 0, s1: 0, wet: 0.85, cap0: 0, cap1: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Board strip inside the card: x from -0.4167 to 0.4167, cut at the ends along the miter slopes s0 and s1.
  float x0 = -0.4167 + uv.y * p_s0;
  float x1 = 0.4167 - uv.y * p_s1;
  // Neighbouring boards overlap slightly across the miter cut so no anti-aliased seam shows at the joint.
  float d = max(max(x0 - 0.04 - uv.x, uv.x - (x1 + 0.04)), abs(uv.y) - 0.806);
  // Only the exposed edges carry the bevel rim and ink outline; internal miter cut lines stay invisible.
  float e0 = mix(-1.0, x0 - uv.x, step(0.5, p_cap0));
  float e1 = mix(-1.0, uv.x - x1, step(0.5, p_cap1));
  float dOuter = max(max(e0, e1), abs(uv.y) - 0.806);
  // Grain runs along the board; coordinates are continuous across segments.
  float gx = (p_seg + 0.5 + 1.2 * uv.x) * 0.42 + PLAY * 9.7;
  float gy = uv.y * 1.24;
  float wob = sin(gx * 4.1 + uv.y * 1.3) * 0.16 + sin(gx * 9.3) * 0.07;
  float grain = vnoise(vec2(gx * 0.95, gy * 2.6 + wob));
  float fine = vnoise(vec2(gx * 3.4, gy * 7.5 + wob * 2.0));
  float wood = grain * 0.64 + fine * 0.36;
  vec3 col = mix(c0, c1, smoothstep(0.36, 0.80, wood) * 0.80);
  // Darker underside edge.
  col = mix(col, c1, smoothstep(0.30, 0.80, -uv.y) * 0.45);
  // Wet gloss streaks along the board.
  float streak = vnoise(vec2(gx * 0.9, gy * 3.8 + 1.7));
  float gloss = smoothstep(0.58, 0.84, streak + 0.12 * (1.0 - abs(uv.y))) * clamp(p_wet, 0.0, 1.5);
  col = mix(col, c2, clamp(gloss, 0.0, 1.0) * 0.72);
  // Bevel rim highlight only on the exposed edges.
  float rim = smoothstep(-0.12, -0.015, dOuter) * clamp(p_wet, 0.0, 1.5);
  col = mix(col, c2, clamp(rim, 0.0, 1.0) * 0.55);
  return vec4(inked(col, dOuter), fillw(d, 0.16));
}`,
});

// A puddle of water on the floor under the wet plank: an irregular wet pool with soft reflected streaks, a couple of
// faint ripple rings spreading through it and a few broken glints. It lies on the ground in 3D and reads as a flat
// wet patch in 2D.
export const wetPuddle = defineShape({
  name: 'wet-puddle',
  about: 'An irregular puddle on the floor with reflected sheen, faint ripple rings and wet glints.',
  params: { grow: 1, ripple: 0, gloss: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float sd = PLAY * 17.3;
  float r = length(uv);
  float th = atan(uv.y, uv.x);
  float edge = 0.70 + 0.055 * sin(3.0 * th + sd) + 0.04 * sin(5.0 * th + sd * 2.3) + 0.025 * sin(8.0 * th + sd * 0.7);
  edge *= clamp(p_grow, 0.0, 1.0);
  float d = r - edge;
  float n = vnoise(uv * vec2(2.2, 3.0) + sd);
  float streak = vnoise(vec2(uv.x * 1.1 + sd, uv.y * 4.4 + sd * 1.7));
  // Wet dark pool with soft reflected streaks.
  vec3 col = mix(c0, c1, smoothstep(0.42, 0.88, n * 0.5 + streak * 0.5) * 0.72);
  float rr = r / max(edge, 0.06);
  // Faint ripple rings drifting outward through the puddle.
  float ring = smoothstep(0.84, 0.98, 1.0 - abs(fract(rr * 2.1 - p_ripple) - 0.5) * 2.0);
  float rip = ring * smoothstep(0.10, 0.28, rr) * (1.0 - smoothstep(0.66, 0.94, rr));
  // A few broken glints on the sheen.
  float gl = smoothstep(0.70, 0.86, vnoise(vec2(uv.x * 1.6 + sd * 1.3, uv.y * 5.5 + sd)) + 0.22 * streak);
  float gmask = gl * (1.0 - smoothstep(0.30, 0.95, rr)) * clamp(p_gloss, 0.0, 1.5);
  col = mix(col, c2, clamp(rip * 0.42 + gmask * 0.62, 0.0, 1.0));
  col = mix(col, c0, smoothstep(-0.16, 0.0, d) * 0.35);
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});
