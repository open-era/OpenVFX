// Shapes for the icy floodlight starburst that thaws: the frozen star of crystalline rays around a faceted ice
// hub, and the round floodlight head the light pours out of.
import { defineShape } from '../core/define.ts';

/**
 * The frozen starburst: a six-pointed crystal hub crowned by tapered icy rays, each cell a slightly different
 * length, drawn inside the quad so the layer's own size curve pops it open and shrinks it away. `jag` roughens
 * the ray edges into icicle facets. c0 primary is the ray body, c1 secondary the deep ice at its root and hub,
 * c2 accent the bright spine through each ray and the hot heart of the hub.
 */
export const iceRays = defineShape({
  name: 'ice-rays',
  about: 'A frozen starburst: a faceted crystal hub and tapered icy rays of uneven length.',
  params: { radius: 0.92, spikes: 12, inner: 0.3, width: 0.24, jag: 0.45, turn: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float R = p_radius;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float full = 6.2831853;
  // Faceted crystal hub, a six-pointed ice star.
  float hubR = R * p_inner;
  float hex = abs(fract(ang / full * 6.0 + PLAY * 3.0) - 0.5) * 2.0;
  float dHub = r * (0.86 + 0.14 * hex) - hubR;
  float heart = (1.0 - smoothstep(0.0, 0.6, r / max(hubR, 1e-3)));
  vec3 hubCol = mix(c1, c0, hex);
  hubCol = mix(hubCol, c2, 0.55 * heart);
  // Tapered crystalline rays, each cell a different reach.
  float n = max(p_spikes, 2.0);
  float turn = (ang / full + p_turn) * n;
  float cell = floor(turn);
  float u = fract(turn) - 0.5;
  float rnd = hash21(vec2(cell, 4.7 + PLAY * 13.0));
  float len = R * (0.62 + 0.38 * rnd);
  float r0 = hubR * 0.84;
  float span = max(len - r0, 1e-2);
  float t = clamp((r - r0) / span, 0.0, 1.0);
  float zig = abs(fract(r * 6.0 - cell * 0.37) - 0.5) * 2.0;
  float halfW = p_width * span * (1.0 - t) * mix(1.0, 0.55 + 0.45 * zig, p_jag);
  float dArc = abs(u) * full / n * max(r, 1e-3);
  float dRay = max(dArc - halfW, max(r - len, r0 - r));
  float spine = 1.0 - smoothstep(0.0, 0.6, abs(u) * 2.0);
  vec3 rayCol = mix(c0, c1, smoothstep(0.45, 1.0, t));
  rayCol = mix(rayCol, c2, spine * (0.3 + 0.6 * t));
  float d = min(dRay, dHub);
  vec3 col = mix(hubCol, rayCol, step(dRay, dHub));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The floodlight head seen face on: a thick round bezel with a stepped lip around the lens and four bolts on its
 * diagonals, hung on a short bracket foot. The middle is hollow so the lens flare and rays show through.
 * c0 primary is the lit face, c1 secondary the shaded face and lip, c2 accent the bolts.
 */
export const floodLamp = defineShape({
  name: 'flood-lamp',
  about: 'A round floodlight head: a bolted bezel ring with a stepped lens lip and a short bracket foot.',
  params: { radius: 0.78, hole: 0.36, lip: 0.49, bolt: 0.41, foot: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 f = abs(uv - vec2(0.0, -p_foot)) - vec2(0.18, 0.11);
  float dFoot = length(max(f, 0.0)) + min(max(f.x, f.y), 0.0);
  float ring = max(r - p_radius, p_hole - r);
  float d = min(ring, dFoot);
  float shade = smoothstep(-0.85, 0.85, -uv.x * 0.5 + uv.y);
  vec3 col = mix(c1, c0, 0.38 * shade);
  float lip = fillw(max(r - p_lip, p_hole - r), 0.06);
  col = mix(col, c1, 0.9 * lip);
  float hi = (1.0 - smoothstep(0.0, 0.03, abs(r - 0.71) - 0.025)) * shade;
  col = mix(col, c0, 0.8 * hi);
  vec2 b = abs(uv) - vec2(p_bolt, p_bolt);
  float dBolt = length(b) - 0.057;
  col = mix(col, c2, fillw(dBolt, 0.065));
  return vec4(inked(col, d), fill(d));
}`,
});
