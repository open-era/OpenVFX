import { defineShape } from '../core/index.ts';

// A broad diagonal sheen band with a hot core stripe and a thin trailing echo, clipped to the round coin face.
export const coinSheen = defineShape({
  name: 'coin-sheen',
  about: 'A travelling sheen band, its hot core stripe and a thin echo, clipped to a disc.',
  params: { nx: 1, ny: 0, travel: 0, width: 0.17, core: 0.42, echo: 0.34, echow: 0.3, mask: 0.93 },
  glsl: `vec4 shape(vec2 uv) {
  float disc = length(uv) - p_mask;
  vec2 n = vec2(p_nx, p_ny);
  float t = dot(uv, n) - p_travel;
  float dBody = max(abs(t) - p_width, disc);
  float dCore = max(abs(t) - p_width * p_core, disc);
  float dEcho = max(abs(t + p_echo) - p_width * p_echow, disc);
  float ab = fill(dBody);
  float ac = fill(dCore);
  float ae = fill(dEcho);
  vec3 col = c2;
  col = mix(col, c1, ab);
  col = mix(col, c0, ac);
  return vec4(col, max(ae, ab));
}`,
});

// A four-point sparkle star with a hot round heart and, in soft styles, a faint glow around its points.
export const coinGlint = defineShape({
  name: 'coin-glint',
  about: 'A four-point star sparkle with a bright heart and a soft halo.',
  params: { radius: 0.72, pinch: 0.5, core: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) / max(p_radius, 0.01);
  float f = pow(q.x, p_pinch) + pow(q.y, p_pinch) - 1.0;
  float d = f * p_radius * 0.3;
  float dc = length(uv) - p_core;
  float inside = fillw(d, 0.28);
  float heart = fillw(dc, 0.4);
  vec3 col = mix(c1, c0, heart);
  vec3 rgb = mix(c2, col, smoothstep(0.0, 0.25, inside));
  float rr = length(uv) / max(p_radius, 0.01) - 1.0;
  float glow = EDGE * 0.32 * halo(max(rr, 0.0), 0.1);
  return vec4(rgb, max(inside, glow));
}`,
});

// The hand-drawn coin used where a flat host draws the silhouette instead of the solid: outer disc and rolled lip.
export const coinBody = defineShape({
  name: 'coin-body',
  about: 'A round coin disc with a rolled lip and a lit rim.',
  params: { radius: 0.99, rim: 0.13 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float inner = p_radius - p_rim;
  float side = dot(uv / max(r, 1e-4), vec2(-0.58, 0.81));
  vec3 col = mix(c0, c1, 0.12 + 0.3 * smoothstep(p_radius * 0.35, p_radius, r));
  float lip = smoothstep(inner - 0.025, inner + 0.03, r);
  col = mix(col, c1, lip * 0.85);
  col = mix(col, c2, fill(abs(r - inner) - 0.016) * smoothstep(0.35, 0.95, side) * 0.9);
  col = mix(col, c2, fill(abs(r - (p_radius - 0.022)) - 0.013) * smoothstep(0.1, 0.9, side) * 0.65);
  return vec4(inked(col, d), fill(d));
}`,
});

// The raised inner field of the coin, with a groove ring and a rim highlight.
export const coinField = defineShape({
  name: 'coin-field',
  about: 'A raised inner coin face with a groove line near the edge.',
  params: { radius: 0.71, groove: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float side = dot(uv / max(r, 1e-4), vec2(-0.58, 0.81));
  vec3 col = mix(c0, c1, 0.1 + 0.22 * smoothstep(p_radius * 0.25, p_radius, r));
  col = mix(col, c1, fill(abs(r - (p_radius - p_groove * 0.45)) - p_groove * 0.2) * 0.65);
  col = mix(col, c2, stroke(r - (p_radius - p_groove * 1.3), p_groove * 0.12) * smoothstep(0.4, 0.95, side) * 0.8);
  return vec4(inked(col, d), fill(d));
}`,
});

// The embossed four-point star minted in the middle of the coin.
export const coinMark = defineShape({
  name: 'coin-mark',
  about: 'A four-point minted star emblem with concave sides.',
  params: { radius: 0.38, inner: 0.32 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float c = abs(uv.x * uv.x - uv.y * uv.y) / max(r * r, 1e-5);
  float star = p_radius * (p_inner + (1.0 - p_inner) * c);
  float d = (r - star) * 0.62;
  vec3 col = mix(c1, c0, 1.0 - smoothstep(0.0, p_radius, r));
  return vec4(inked(col, d), fill(d));
}`,
});
