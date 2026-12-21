import { defineShape } from '../core/define.ts';

/** A framed playing card with a diamond sigil and sweeping sheen; its face unspools into light stripes. */
export const hoopCard = defineShape({
  name: 'hoop-card',
  about: 'A framed playing card with a diamond sigil and sweeping sheen that dissolves into light stripes.',
  params: { sheen: 0, unravel: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  // Rounded card outline, portrait: half width 0.54, half height 0.82.
  vec2 q = a - vec2(0.54, 0.80);
  float card = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.09;
  float frameLine = abs(card + 0.135) - 0.05;
  // Diamond sigil at the centre with a bright dot inside it.
  float dia = abs(uv.x) * 1.35 + abs(uv.y) + 0.02;
  float sigilRing = abs(dia - 0.34) - 0.045;
  float sigilDot = dia - 0.2;
  float pip = abs(a.x - 0.33) + abs(a.y - 0.585) - 0.1;
  float sheen = halo(abs(uv.x * 0.8 + uv.y * 0.6 - p_sheen), 0.2);
  // Unravel: light stripes sweep in from the leading edge and eat the face.
  float stripes = 0.5 + 0.5 * sin(uv.y * 22.0 + 3.0 * sin(uv.x * 4.0 + p_unravel * 5.0));
  float eaten = p_unravel * 1.85 - 0.25;
  float front = eaten - (uv.x * 0.82 + uv.y * 0.26 + 0.24 * stripes + 0.5);
  float body = max(card, front);
  float burn = halo(abs(front), 0.12) * step(0.004, p_unravel);
  vec3 face = mix(c1, c0, clamp(0.62 - 0.42 * uv.y, 0.0, 1.0));
  face = mix(face, c2, sheen * 0.5);
  face = mix(face, c2, max(fillw(frameLine, 0.24), fillw(sigilRing, 0.22)));
  face = mix(face, c2, fillw(sigilDot, 0.24));
  face = mix(face, c1, fillw(pip, 0.2));
  face = mix(face, c2, burn);
  return vec4(inked(face, body), fill(body));
}`,
});

/** A luminous hoop band ringed with turning bead lights and a thin white-hot core. */
export const hoopRim = defineShape({
  name: 'hoop-rim',
  about: 'A glowing hoop band with turning bead lights, a thin hot core and a soft outer bloom.',
  params: { radius: 0.84, width: 0.1, spin: 0, beads: 10, flare: 0.9, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float band = abs(r - p_radius) - p_width * 0.5;
  float core = abs(r - p_radius) - p_width * 0.13;
  float ang = atan(uv.y, uv.x) + p_spin;
  float n = max(p_beads, 1.0);
  float cell = fract(ang / 6.2831853 * n) - 0.5;
  float along = cell * (6.2831853 / n) * p_radius;
  float bead = length(vec2(along, r - p_radius)) - p_width * 0.62 * p_open;
  float spark = length(vec2(along, r - p_radius)) - p_width * 0.26 * p_open;
  vec3 col = mix(c1, c0, clamp(0.5 - band / max(p_width, 0.001), 0.0, 1.0));
  col = mix(col, c2, fillw(core, 0.14));
  col = mix(col, c2, fillw(bead, 0.22));
  col = mix(col, c0, fillw(spark, 0.12));
  float bloom = EDGE * p_flare * halo(max(band, 0.0), p_width * 1.8 + 0.03);
  float a = max(max(fillw(band, 0.26), fillw(bead, 0.24)), bloom * 0.8);
  float inkD = band * max(1.0, 0.13 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
