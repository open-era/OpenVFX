// Shapes for the striped barrier arm: the painted boom, its hinge hub, and the post fallback used by 2D hosts.
// Colours arrive as roles: c0 is the body, c1 the diagonal warning stripes, c2 the accent bands and hinge cap.
import { defineShape } from '../core/define.ts';

/** The boom: a rounded pill bar with diagonal warning stripes and an accent tip cap. `aspect` is the quad's half-width over half-height. */
export const stripedArm = defineShape({
  name: 'striped-arm',
  about: 'A rounded barrier boom with diagonal stripes across it and a solid cap at its tip end.',
  params: { aspect: 6, stripes: 5, slant: 0.32, tip: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  // Isotropic coordinates: one unit is the quad's half-height, so the pill keeps an even thickness all along.
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float hx = 0.96 * p_aspect;
  float hy = 0.84;
  float r = hy;
  vec2 b = abs(q) - vec2(hx - r, 0.0);
  float sd = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - r;
  // Diagonal warning stripes along the boom.
  float s = (uv.x * 0.5 + 0.5) * p_stripes + uv.y * p_slant;
  float f = fract(s);
  float aa = min(fwidth(s) * 1.1 + 0.002, 0.3);
  float stripe = 1.0 - smoothstep(0.46 - aa, 0.46 + aa, f);
  vec3 col = mix(c0, c1, stripe);
  // Solid accent cap at the tip end.
  float tipX = 0.96 - p_tip * 1.92;
  float tipM = smoothstep(tipX - 0.02, tipX + 0.02, uv.x);
  col = mix(col, c2, tipM);
  // A soft roll from shadow under the boom to light along its top edge.
  float shade = 0.80 + 0.20 * smoothstep(-0.85, 0.85, uv.y);
  col *= shade;
  return vec4(inked(col, sd * 1.6 * SIZE.y), fillw(sd, 0.5));
}`,
});

/** The pivot hub: collar ring, shaded face plate and a slotted centre bolt. */
export const barrierHub = defineShape({
  name: 'barrier-hub',
  about: 'A round hinge hub with an accent collar, a shaded face and a slotted centre bolt.',
  params: { hub: 0.86, collar: 0.58, bolt: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_hub;
  vec3 col = mix(c1, c0, smoothstep(0.0, p_collar, r));
  float collar = smoothstep(p_collar - 0.06, p_collar + 0.06, r);
  col = mix(col, c2, collar);
  float bolt = 1.0 - smoothstep(p_bolt - 0.035, p_bolt + 0.035, r);
  col = mix(col, c2, bolt);
  float slot = max(1.0 - smoothstep(0.024, 0.044, abs(uv.x)), 1.0 - smoothstep(0.024, 0.044, abs(uv.y))) * bolt;
  col = mix(col, c1, slot);
  return vec4(inked(col, d * 1.6 * SIZE.y), fillw(d, 0.65));
}`,
});

/** 2D-host fallback for the post: a shaded upright housing with accent collars and a recessed centre panel. */
export const barrierPost = defineShape({
  name: 'barrier-post',
  about: 'An upright barrier post housing with accent collar bands, a recessed panel and a rounded cap.',
  params: { aspect: 0.52, panel: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float wx = 0.80 * p_aspect;
  float wy = 0.94;
  float wr = wx * 0.85;
  vec2 b = abs(q) - vec2(wx - wr, wy - wr);
  float sd = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - wr;
  float shade = 0.80 + 0.20 * (1.0 - smoothstep(0.0, 0.85, abs(uv.x)));
  vec3 col = c0 * shade;
  // Recessed centre panel.
  vec2 pq = abs(vec2(uv.x * p_aspect, uv.y + 0.05)) - vec2(0.30 * p_aspect, 0.34);
  float pd = length(max(pq, vec2(0.0))) - 0.06 * p_aspect;
  col = mix(col, c1 * shade, fillw(pd, 0.35));
  // Accent collar bands at the foot and just below the cap.
  float baseBand = 1.0 - smoothstep(-0.76, -0.68, uv.y);
  float topBand = smoothstep(0.56, 0.60, uv.y) * (1.0 - smoothstep(0.70, 0.74, uv.y));
  col = mix(col, c2 * shade, max(baseBand, topBand));
  return vec4(inked(col, sd * 1.6 * SIZE.y), fillw(sd, 0.6));
}`,
});

/** A clean ground ring band that thins to nothing without turning into an ink rim; shades from c1 inside to c0 outside. */
export const barrierRing = defineShape({
  name: 'barrier-ring',
  about: 'A clean ring band that thins to nothing cleanly, shading from c1 on its inner edge to c0 on its outer edge.',
  params: { radius: 0.7, width: 0.14, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = abs(r - p_radius) - p_width * 0.5;
  float inside = clamp(0.5 - (r - p_radius) / max(p_width, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, inside);
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), p_width * 1.25 + 0.015));
  return vec4(col, a);
}`,
});
