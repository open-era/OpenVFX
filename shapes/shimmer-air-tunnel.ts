// Shapes for ambient.shimmer-air-tunnel: a receding tunnel of shimmering air and its scene warp.
import { defineShape } from '../core/define.ts';

/** A receding tunnel mouth of wobbling, shimmering rings and spiral ribs around the vanishing point. */
export const shimmerTunnel = defineShape({
  name: 'shimmer-tunnel',
  about: 'A tunnel of shimmering rings receding to a bright mouth. Animate cycles to stream rings outward.',
  params: { rings: 8, twist: 0.55, wobble: 0.55, cycles: 2, mouth: 0.34, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float inside = fillw(r - 0.94, 0.25);
  float a = atan(uv.y, uv.x) + p_turn;
  float rr = r + 0.3;
  float cyc = max(1.0, floor(p_cycles + 0.5));
  // Two octaves of drifting noise bend the tunnel walls like hot air.
  float n = vnoise(vec2(a * 1.7 + U * 6.2831853, r * 2.8 - U * 12.5663706 + PLAY * 7.0)) - 0.5;
  float n2 = vnoise(vec2(a * 3.1 - U * 6.2831853 * cyc + 5.0, r * 5.2 + U * 12.5663706 + PLAY * 3.0)) - 0.5;
  float wob = (n + 0.55 * n2) * p_wobble;
  float wobR = wob * 0.85;
  // Rings tighten toward the vanishing point and travel outward with U.
  float phase = p_rings * 0.78 * log(rr) - U * cyc + wobR * 1.5;
  float band = abs(fract(phase) - 0.5) * 2.0;
  float deriv = p_rings * 0.78 / rr;
  float dRing = (band - 0.42) / max(2.0 * deriv, 2.5);
  // Spiral ribs twist around the tunnel like refracted light rays.
  float ang = a + p_twist * 1.7 * log(rr) + wobR * 2.4;
  float spokes = max(2.0, floor(p_rings * 0.5 + 0.5));
  float rib = abs(fract(ang * spokes / 6.2831853) - 0.5) * 2.0;
  float dRib = (rib - 0.10) * 3.14159265 * max(r, 0.12) / spokes;
  // Colour moves from a hot accent near the mouth through primary to secondary at the rim.
  vec3 col = mix(c2, c0, smoothstep(0.08, 0.46, r));
  col = mix(col, c1, smoothstep(0.56, 0.98, r));
  float sheen = 0.74 + 0.26 * sin(ang * 3.0 + U * 6.2831853 * 2.0 + r * 14.0);
  col *= (0.66 + 0.34 * (0.5 + n)) * sheen;
  float cover = fillw(dRing, 0.07) * inside;
  cover = max(cover, fillw(dRib, 0.08) * inside * smoothstep(0.1, 0.35, r));
  cover = max(cover, EDGE * 0.55 * halo(max(dRing, 0.0), 0.09) * inside);
  // Keep the very centre clear for the bright mouth drawn on top.
  cover *= 1.0 - fillw(r - p_mouth * 0.5, 0.25);
  return vec4(col, cover);
}`,
});

/** Shimmering tunnel air that bends the picture behind it in concentric wobbling rings. */
export const tunnelWarp = defineShape({
  name: 'tunnel-warp',
  about: 'A tunnel of shimmering air that bends the picture behind it around the anchor.',
  params: { radius: 1.8, rings: 8, twist: 0.55, wobble: 0.55, strength: 0.085, cycles: 2, turn: 0 },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  float r = length(q);
  float mask = halo(max(r - p_radius * 0.86, 0.0), max(p_radius * 0.3, 0.001));
  if (mask <= 0.0) return vec2(0.0);
  float a = atan(q.y, q.x) + p_turn;
  float rr = r / max(p_radius, 0.001) + 0.3;
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float n = vnoise(vec2(a * 1.7 + U * 6.2831853, rr * 3.4 - U * 12.5663706 + PLAY * 7.0)) - 0.5;
  float wave = sin(p_rings * 0.55 * log(rr) * 6.2831853 + U * 6.2831853 * cyc + n * 4.0 * p_wobble);
  vec2 dir = q / max(r, 0.0001);
  vec2 tang = vec2(-dir.y, dir.x);
  vec2 off = dir * wave + tang * (sin(a * 2.0 + p_twist * 2.2 * log(rr) + n * 3.0) * 0.5);
  return off * mask * p_strength * p_wobble * UNIT * 0.5;
}`,
});
