// Shapes for the crossing boards rhythm: the sawn wooden board lying flat in the ground plane, its soft cast
// shadow, the upright turned peg that carries a column mesh's 2D fallback, and the ground shock ring of a clack.
// Colours arrive as roles: c0 body, c1 shade and grain, c2 lit bevel and lightning.
import { defineShape } from '../core/define.ts';

/** A long sawn board seen flat, with wavy grain, a bevel lit from a world-fixed direction, a hinge bolt near one
 * end and a bright sheen band swept along it on each clack. `bolt` is the hinge's share from the near end, `flash`
 * the clack brightness, `sweep` the sheen band's place along the board, `ang` its ground-plane rotation in radians
 * and `grain` a per-board offset for the wood pattern. */
export const crossingBoard = defineShape({
  name: 'crossing-board',
  about: 'A long sawn wooden board lying flat, with wavy grain, a world-lit bevel, a hinge bolt and a clack sheen.',
  params: { bolt: 0.14, flash: 0, sweep: 0, ang: 0, grain: 0 },
  glsl: `float cbBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float bx = ASPECT * 0.955;
  float by = 0.78;
  float rr = 0.34;
  vec2 ab = vec2(bx, by);
  float sd = cbBox(q, ab, rr);
  // Outward normal from the signed distance, turned into the ground plane for a world-fixed light.
  vec2 e = vec2(0.03, 0.0);
  vec2 g = vec2(cbBox(q + e.xy, ab, rr) - cbBox(q - e.xy, ab, rr),
                cbBox(q + e.yx, ab, rr) - cbBox(q - e.yx, ab, rr));
  g = g / (length(g) + 1e-5);
  float ca = cos(p_ang), sa = sin(p_ang);
  vec2 nw = vec2(ca * g.x - sa * g.y, sa * g.x + ca * g.y);
  float lit = dot(nw, vec2(-0.543, 0.840));
  float hi = clamp(lit, 0.0, 1.0);
  float shade = clamp(-lit, 0.0, 1.0);
  // Wavy wood grain running along the board, plus finer pore streaks.
  float wave = vnoise(vec2(q.x * 1.15 + p_grain, 2.3));
  float grain = fbm(vec2(q.x * 0.9 + p_grain, q.y * 5.4 + wave * 1.3));
  vec3 col = mix(c0, c1, smoothstep(0.46, 0.72, grain) * 0.52);
  float pore = vnoise(vec2(q.x * 3.2 + p_grain * 3.0, q.y * 13.0));
  col = mix(col, c1, smoothstep(0.72, 0.92, pore) * 0.28);
  // Sawn end grain darkened at both ends.
  col = mix(col, c1, smoothstep(0.84, 0.97, abs(uv.x)) * 0.42);
  // Chamfered rim: shaded on the far side of the light, accent on the near side.
  float rim = smoothstep(-0.34, -0.02, sd);
  col = mix(col, c1, rim * 0.5);
  col = mix(col, c2, rim * hi * 0.85);
  col = mix(col, c0 * 0.5, rim * shade * 0.5);
  // Clack sheen: a bright band swept from the hinge toward the tip, plus an overall lift.
  float bd = (q.x / max(bx, 0.001) - mix(-0.92, 0.92, p_sweep)) * 2.7;
  col = mix(col, c2, exp(-bd * bd) * p_flash * 0.62);
  col = mix(col, c2, p_flash * 0.14);
  // Hinge bolt: an iron pin head with a groove and a glint.
  vec2 bq = q - vec2((-1.0 + 2.0 * p_bolt) * ASPECT, 0.0);
  float br = length(bq);
  col = mix(col, c1, fillw(br - 0.44, 0.32) * 0.92);
  col = mix(col, c2, stroke(br - 0.32, 0.055) * (0.4 + 0.6 * p_flash));
  col = mix(col, c1 * 0.5, fillw(br - 0.13, 0.22));
  return vec4(inked(col, sd * 0.3), fill(sd));
}`,
});

/** A soft dark cast shadow strip for a board hovering over the ground plane and the board below it. */
export const boardShadow = defineShape({
  name: 'board-shadow',
  about: 'A soft dark cast shadow of a board, drawn on the ground plane beneath it.',
  params: { opacity: 0.45 },
  glsl: `float cbsBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float sd = cbsBox(q, vec2(ASPECT * 0.93, 0.74), 0.34);
  float a = p_opacity * (1.0 - smoothstep(-0.42, 0.14, sd));
  return vec4(c0 * 0.26, a);
}`,
});

/** An upright turned wooden peg: the 2D fallback of the column mesh that pins each board's hinge. */
export const pegPost = defineShape({
  name: 'peg-post',
  about: 'An upright turned wooden peg with a rounded head, a shaded flank and a small pale nail glint.',
  params: { aspect: 0.42 },
  glsl: `float cbpBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float hw = p_aspect * 0.78;
  float sd = cbpBox(q - vec2(0.0, -0.10), vec2(hw, 0.86), hw * 0.72);
  float across = clamp(q.x / max(hw, 0.001), -1.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(-0.15, 0.95, across) * 0.72);
  col = mix(col, c2, smoothstep(0.25, 0.95, -across) * 0.42);
  // Two shallow turn marks around the peg.
  float groove = 1.0 - smoothstep(0.025, 0.07, abs(abs(q.y - 0.05) - 0.36));
  col = mix(col, c1, groove * 0.5);
  // Rounded head cap with a small pale nail glint.
  float cap = length(vec2(q.x, (q.y - 0.48) * 1.15)) - 0.20;
  col = mix(col, c1 * 0.75, fillw(cap, 0.4) * 0.6);
  col = mix(col, c2, (1.0 - smoothstep(0.03, 0.10, length(q - vec2(-0.08, 0.56)))) * 0.75);
  return vec4(inked(col, sd * 0.6), fillw(sd, 0.7));
}`,
});

/** A ground shock ring with short radial ticks, drawn outward from each wooden clack. `width` is its thickness
 * (which flat themes thin as it fades), `ticks` the strength of the notches outside the line. */
export const clackRing = defineShape({
  name: 'clack-ring',
  about: 'A ground shock ring with short radial ticks, drawn at each wooden clack.',
  params: { radius: 0.6, width: 0.14, bloom: 1, ticks: 0.8 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ringD = abs(r - p_radius) - p_width * 0.5;
  float ang = atan(uv.y, uv.x) / 6.2831853 + SEED;
  float cell = fract(ang * 14.0);
  float notch = 1.0 - smoothstep(0.04, 0.09, abs(cell - 0.5));
  float tickD = max(r - (p_radius + p_width * 2.3), (p_radius - p_width * 0.05) - r);
  float tickA = fillw(tickD, 0.3) * notch * p_ticks;
  float band = fillw(ringD, 0.35);
  float a = max(band, tickA);
  a = max(a, EDGE * 0.5 * p_bloom * halo(max(ringD, 0.0), p_width * 1.7 + 0.04));
  vec3 col = mix(c1, c0, smoothstep(-p_width * 0.5, p_width * 0.5, r - p_radius) * 0.7 + 0.3);
  col = mix(col, c2, tickA * 0.85);
  return vec4(col, a);
}`,
});
