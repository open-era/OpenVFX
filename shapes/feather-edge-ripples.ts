import { defineShape } from '../core/define.ts';

// Two shapes share one feather silhouette: the vane body, and the tiny ripple band that runs along its margin.
// The effect places both quads at the same projected 3D pose, so ripples sit exactly on the feather edge.

const SILHOUETTE = `
  // The whole feather grows from the centre of its quad by p_open (0..1), so the quad border is always clear.
  vec2 q = uv / max(p_open, 1e-4);
  float h = q.y * 0.5 + 0.5;
  float sx = p_bend * sin(3.14159265 * h);
  float xloc = q.x - sx;
  float lx = xloc * ASPECT;
  float t = clamp((h - 0.11) / 0.875, 0.0, 1.0);
  float side = step(0.0, xloc);
  float fringe = 0.5 + 0.5 * cos(6.2831853 * (p_barbs * h + 0.37 * side + p_grain));
  float w = 0.78 * pow(max(sin(3.14159265 * t), 0.0), 0.66) * (1.0 - 0.22 * t);
  w *= 1.0 - p_scallop * 0.12 * pow(fringe, 2.0);
  w *= 0.94 + 0.12 * (1.0 - side);
  float hw = w * ASPECT;
`;

export const featherVane = defineShape({
  name: 'feather-vane',
  about: 'A curved flight feather vane with swept barbs, a fringed margin and a pale shaft; a soft sheen runs along the barbs.',
  params: { bend: 0.16, scallop: 0.7, barbs: 14, grain: 0, sheen: 0.45, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
${SILHOUETTE}
  // Vane body ends: vane starts a little above the quill and ends in a rounded tip.
  float dy = max(-0.76 - q.y, q.y - 0.94);
  float dVane = max(abs(lx) - hw, dy);
  // Shaft and bare quill running down the middle.
  float sw = (0.082 * (1.0 - 0.80 * t) + 0.012) * ASPECT;
  float dShaft = max(abs(lx) - sw, max(-0.93 - q.y, q.y - 0.90));
  float aVane = fillw(dVane, 0.46);
  float aShaft = fillw(dShaft, 0.07);
  float a = max(aVane, aShaft);
  // Slanting barb rows and a sheen across the vane.
  float across = clamp(abs(lx) / max(hw, 0.0001), 0.0, 1.0);
  float row = p_barbs * (h - 0.23 * abs(xloc)) + p_grain * 2.0;
  float stripe = 0.5 + 0.5 * cos(6.2831853 * row);
  float shade = clamp(0.08 + 0.36 * across + 0.16 * stripe + 0.22 * t, 0.0, 1.0);
  vec3 vcol = mix(c0, c1, shade);
  vcol = mix(vcol, c2, p_sheen * (0.26 + 0.30 * stripe) * smoothstep(0.66, 0.98, across));
  vec3 scol = mix(c1, c2, clamp(0.55 + 0.42 * t, 0.0, 1.0));
  vec3 rgb = inked(vcol, dVane);
  rgb = mix(rgb, scol, smoothstep(0.15, 0.65, aShaft) * 0.94);
  a *= step(0.01, p_open);
  return vec4(rgb, a);
}`,
});

export const featherEdgeRipple = defineShape({
  name: 'feather-edge-ripple',
  about: 'Scalloped ripple bands that crest and trail inward from a feather vane margin, travelling from quill to tip.',
  params: { bend: 0.16, scallop: 0.7, barbs: 14, grain: 0, waves: 8, size: 0.12, width: 0.09, phase: 0, grow: 1, seed: 0, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
${SILHOUETTE}
  // Signed distance from the vane margin: positive inside the vane, negative outside it (half-height units).
  float edge = hw - abs(lx);
  // Cell coordinate along the margin; the phase slides the crests from quill to tip.
  float sc = h * p_waves + p_seed - p_phase;
  float fr = fract(sc + 0.5) - 0.5;
  float wave = 0.5 + 0.5 * cos(6.2831853 * fr);
  // Main crest band hugs the margin, spilling a hair outside at each crest and reaching deeper at its crest.
  float reach = p_width * p_grow * (0.24 + 0.76 * wave);
  float spill = p_width * 0.42 * p_grow * (0.15 + 0.85 * wave);
  float band = fillw(max(edge - reach, -(edge + spill)), 0.20);
  // A thinner trailing ripple ring runs just inside the crest band, so the edge reads as small waves.
  float trail = fillw(max(edge - reach * 1.52, reach * 1.12 - edge), 0.16);
  float kGate = smoothstep(0.10, 0.16, h) * (1.0 - smoothstep(0.93, 0.985, h));
  // Flat themes have no see-through paint: the crests vanish by geometry, never by a translucent alpha.
  float amp = step(0.03, p_grow) * step(0.01, p_open);
  float a = max(band, trail * 0.85) * kGate * amp;
  vec3 col = mix(c2, c1, 0.30 + 0.70 * wave);
  col = mix(col, c0, 0.30 + 0.55 * wave * wave);
  col = mix(col, c1, 0.35 * trail);
  return vec4(col, a);
}`,
});
