import { defineShape } from '../core/define.ts';

/** A solid tapioca pearl: lit from the upper left, shaded lower right, with a wet gleam and a small star. */
export const tapiocaPearl = defineShape({
  name: 'tapioca-pearl',
  about: 'A solid round tapioca pearl: lit from the upper left, deep at the lower right, with a wet highlight and gleam.',
  params: { gloss: 0.55, gleam: 0.25, bounce: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.82;
  // Rounded body lit from the upper left, deepest at the lower right.
  float lit = dot(uv, vec2(-0.62, 0.78)) / 1.1;
  vec3 rgb = mix(c1, c0, smoothstep(-0.42, 0.78, lit));
  // Syrup bounce light riding the lower-right rim.
  float bd = length(uv - vec2(0.3, -0.36)) - 0.44;
  float bounce = (1.0 - smoothstep(-0.2, 0.04, bd)) * smoothstep(0.18, 0.68, r);
  rgb = mix(rgb, mix(c0, c2, 0.78), bounce * p_bounce * 0.85);
  // A deeper rim keeps overlapping pearls apart as separate solid balls.
  rgb = mix(rgb, c1, smoothstep(0.53, 0.86, r) * 0.62);
  // Wet specular, upper left, with a small satellite bead.
  float hl = 1.0 - smoothstep(0.0, max(0.05, p_gloss * 0.42), length((uv - vec2(-0.36, 0.37)) * vec2(0.84, 1.0)));
  float hl2 = 1.0 - smoothstep(0.0, max(0.026, p_gloss * 0.17), length(uv - vec2(-0.09, 0.56)));
  // A small four-point flare that twinkles on a pearl as it presses together.
  vec2 aq = abs(uv - vec2(-0.36, 0.37));
  float star = max(0.0, 1.0 - (aq.x + aq.y + aq.x * aq.y * 9.0) / max(0.015, 0.02 + 0.2 * p_gleam)) * clamp(p_gleam * 1.25, 0.0, 1.0);
  float shine = clamp(max(max(hl, hl2 * 0.82), star), 0.0, 1.0);
  rgb = mix(rgb, c2, shine);
  float alpha = max(fill(d), EDGE * 0.2 * halo(max(d, 0.0), 0.07));
  return vec4(inked(rgb, d), alpha);
}`,
});

/** Curling liquid current arms circling a clear centre, with a bright inner lip. */
export const syrupEddy = defineShape({
  name: 'syrup-eddy',
  about: 'Curled liquid current arms circling a clear centre, with a bright inner lip and a soft outer glow.',
  params: { arms: 2, twist: 4.2, width: 0.15, hole: 0.18, radius: 0.94, spin: 0, warm: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float c = cos(p_spin);
  float s = sin(p_spin);
  vec2 q = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float phase = ang * p_arms + r * p_twist + PLAY * 6.2831853;
  float tri = abs(fract(phase / 6.2831853) - 0.5) * 2.0;
  // Distance from the arm centreline across the gap, in uv units.
  float sdist = tri * (6.2831853 / p_arms) * 0.5 * max(r, 0.03);
  float width = p_width * (0.78 + 0.62 * smoothstep(0.12, 0.92, r));
  float d = max(sdist - width, max(r - p_radius, p_hole - r));
  float body = fillw(d, 0.35);
  float t = clamp(sdist / max(width, 1e-3), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.1, 0.95, t));
  // Bright syrup lip down the inner side of each arm.
  rgb = mix(rgb, c2, (1.0 - smoothstep(0.0, 0.5, t)) * p_warm);
  // A faint soft halo only in the soft themes.
  float dc = max(d, r - 0.9);
  float glowA = EDGE * 0.24 * halo(max(dc, 0.0), 0.05) * smoothstep(0.03, 0.3, r);
  return vec4(rgb, max(body, glowA));
}`,
});

/** A loose ring of four-point glints that twinkle and flare when the pearls bunch up. */
export const bobaSparkle = defineShape({
  name: 'boba-sparkle',
  about: 'A loose ring of twinkling four-point star glints around the cluster.',
  params: { grow: 1, spread: 0.6, spin: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float c = cos(p_spin);
  float s = sin(p_spin);
  vec2 q = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
  float dmin = 10.0;
  float inner = 0.0;
  for (int k = 0; k < 5; k++) {
    float fk = float(k);
    float h = fract(sin(PLAY * 43.7 + fk * 17.3) * 43758.5453);
    float a = PLAY * 6.2831853 + fk * 1.2566371 + 0.22 * (h - 0.5);
    float rad = p_spread * (0.72 + 0.42 * h);
    vec2 center = rad * vec2(cos(a), sin(a));
    float tw = 0.45 + 0.55 * sin(6.2831853 * 2.0 * U + fk * 2.1 + PLAY * 6.2831853);
    float size = max(p_grow * (0.06 + 0.08 * h) * (0.45 + 0.55 * max(tw, 0.0)), 0.0);
    vec2 rel = q - center;
    vec2 ar = abs(rel);
    float dd = ar.x + ar.y + ar.x * ar.y * 9.0 - size;
    if (dd < dmin) {
      dmin = dd;
      inner = clamp(1.0 - (ar.x + ar.y) / max(size, 1e-4), 0.0, 1.0);
    }
  }
  float body = fillw(dmin, 0.3);
  vec3 rgb = mix(c1, c0, inner * inner);
  float glowA = EDGE * 0.22 * halo(max(dmin, 0.0), 0.05);
  return vec4(rgb, max(body, glowA));
}`,
});
