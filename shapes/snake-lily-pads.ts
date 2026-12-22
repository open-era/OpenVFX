// Shapes for the snake-and-lily-pad pond effect: the drawn snake head and paired water ripples.
import { defineShape } from '../core/define.ts';

/** A snake's head seen from above, pointing along +u: tapered wedge, dorsal stripe and two eyes. */
export const snakeHead = defineShape({
  name: 'snake-lily-head',
  about: 'A snake head seen from above: tapered wedge, dorsal stripe and two slit eyes.',
  params: { eye: 0.105, brow: 1, stripe: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  // Wedge-shaped head: narrow neck at -u, wide cheeks, rounded snout at +u.
  float w = 0.34 + 0.19 * smoothstep(-0.95, 0.30, uv.x);
  w *= 1.0 - 0.26 * smoothstep(0.55, 1.0, uv.x);
  float x = uv.x / 0.94;
  float y = uv.y / max(w, 0.001);
  float r = pow(abs(x), 2.3) + pow(abs(y), 2.3);
  float d = (pow(r, 1.0 / 2.3) - 1.0) * 0.40;
  // Flanks darker than the crown, with a lit dorsal stripe down the middle.
  float flank = smoothstep(0.15, 0.95, abs(y));
  vec3 col = mix(c0, c1, flank * 0.78);
  float stripe = (1.0 - smoothstep(0.0, 0.34, abs(y))) * smoothstep(-0.95, 0.45, uv.x);
  col = mix(col, c2, stripe * p_stripe);
  // Two pale eyes, each with a darker slit pupil.
  vec2 e = vec2(0.27, 0.21 * p_brow);
  vec2 q1 = uv - e;
  vec2 q2 = uv - vec2(e.x, -e.y);
  float eyeD = min(length(q1 * vec2(1.0, 1.4)), length(q2 * vec2(1.0, 1.4))) - p_eye;
  float slitD = min(length(q1 * vec2(2.4, 0.9)), length(q2 * vec2(2.4, 0.9))) - p_eye * 0.42;
  col = mix(col, c2, fill(eyeD) * (1.0 - fill(slitD)));
  col = mix(col, c1, fill(eyeD) * fill(slitD));
  return vec4(inked(col, d), max(fill(d), fill(eyeD)));
}`,
});

/** A notched lily pad seen from above, with glowing veins and a lit centre dimple. */
export const lilyPad = defineShape({
  name: 'snake-lily-pad',
  about: 'A round lily pad with a V notch, radial veins and a pale centre dimple, seen from above.',
  params: { notch: 0.3, inner: 0.17, radius: 0.9, veins: 8, sheen: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float R = p_radius;
  float sn = sin(p_notch);
  float e = length(vec2(R * sn, p_inner - R * cos(p_notch)));
  // Pad boundary: a circle with a V-shaped slit cut toward +u.
  float dC = r - R;
  float dW = (R * sn * uv.x + (p_inner - R * cos(p_notch)) * abs(uv.y) - p_inner * R * sn) / max(e, 1e-4);
  float d = max(dC, dW);
  // Shaded blade: brighter away from the notch, deeper toward the rim.
  vec3 col = mix(c0, c1, smoothstep(0.05, R, r) * 0.62);
  col = mix(col, c1, (0.5 + 0.5 * uv.x / R) * 0.18);
  // Radial veins fanning out from the centre.
  float gap = 6.2831853 / max(p_veins, 1.0);
  float da = abs(fract(ang / gap) - 0.5);
  float across = r * sin((0.5 - da) * gap);
  float vw = 0.055 * (1.0 - 0.72 * r);
  float vein = fill(abs(across) - vw) * smoothstep(0.1, 0.32, r) * (1.0 - smoothstep(R - 0.14, R, r));
  col = mix(col, c2, vein * p_sheen);
  // A pale dimple near the centre.
  col = mix(col, c2, fill(r - 0.085) * (1.0 - smoothstep(0.0, 0.35, R - r)) * 0.55);
  return vec4(inked(col, d), fill(d));
}`,
});

/** Two uneven rings of a water ripple spreading across the pond surface. */
export const pondRipple = defineShape({
  name: 'snake-lily-ripple',
  about: 'Two gently wobbly rings of a spreading water ripple.',
  params: { radius: 0.72, width: 0.12, inner: 0.52, innerWidth: 0.08, wobble: 0.03, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = p_wobble * sin(ang * 3.0 + SEED * 6.2831853)
    + p_wobble * 0.45 * sin(ang * 5.0 - SEED * 3.7);
  float d1 = abs(r - (p_radius + wob)) - p_width * 0.5;
  float d2 = abs(r - (p_radius * p_inner + wob * 0.7)) - p_innerWidth * 0.5;
  float a1 = max(fill(d1), EDGE * 0.55 * p_bloom * halo(max(d1, 0.0), p_width * 1.6 + 0.02));
  float a2 = max(fill(d2), EDGE * 0.45 * p_bloom * halo(max(d2, 0.0), p_innerWidth * 1.6 + 0.02));
  float ink1 = d1 * max(1.0, 0.12 / max(p_width, 1e-4));
  float ink2 = d2 * max(1.0, 0.12 / max(p_innerWidth, 1e-4));
  vec3 col1 = inked(mix(c0, c1, clamp(d1 / max(p_width, 0.001) + 0.5, 0.0, 1.0)), ink1);
  vec3 col2 = inked(mix(c1, c0, clamp(d2 / max(p_innerWidth, 0.001) + 0.5, 0.0, 1.0)), ink2);
  vec3 col = mix(col2, col1, clamp(a1 / max(a1 + a2, 1e-4), 0.0, 1.0));
  return vec4(col, max(a1, a2));
}`,
});
