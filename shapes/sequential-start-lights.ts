import { defineShape } from '../core/define.ts';
import type { Vec2 } from '../core/types.ts';

/** Thickness of the solid lamp bezel in local units (before the layer's size scales it). */
export const START_SOCKET_DEPTH = 0.36;

/** Round face of the solid lamp housing, cut from this outline in local right/up units. */
const BEZEL_RADIUS = 0.94;
const BEZEL_OUTLINE: Vec2[] = Array.from({ length: 16 }, (_, i) => {
  const a = i * Math.PI / 8;
  return [BEZEL_RADIUS * Math.cos(a), BEZEL_RADIUS * Math.sin(a)];
});

/** Solid lamp bezel: a turned metal housing with a chamfered rim, its axis along the scene's depth. */
export const startSocketSolid = {
  kind: 'extrude' as const,
  outline: BEZEL_OUTLINE,
  depth: START_SOCKET_DEPTH,
  bevel: 0.06,
};

/** Padding of the row quad around the end lamps and above/below them, in lamp radii, so no lamp touches its quad edge. */
export const START_ROW_PAD_X = 1.35;
export const START_ROW_PAD_Y = 1.06;

export const startSocket = defineShape({
  name: 'start-socket',
  about: 'Chamfered circular lamp bezel with a recessed seat and two opposing metal catches.',
  params: { seat: 0.65, tilt: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = max(r - 0.94, p_seat - r);
  float band = (r - p_seat) / (0.94 - p_seat);
  float face = smoothstep(0.12, 0.32, band) * (1.0 - smoothstep(0.76, 0.96, band));
  float shine = smoothstep(-0.72, 0.86, uv.y - uv.x * p_tilt);
  vec3 metal = mix(c0, c1, shine) * (0.28 + 0.62 * face);
  float catchMask = fillw(abs(uv.y) - 0.085, 0.12) * smoothstep(0.26, 0.38, band);
  metal = mix(metal, c2, catchMask);
  return vec4(inked(metal, d), fillw(d, 0.32));
}`,
});

export const startLens = defineShape({
  name: 'start-lens',
  about: 'A domed signal lens with a polished upper reflection and a fine concentric Fresnel pattern.',
  params: { ready: 0, gleam: -0.2, surge: 0, weight: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.92;
  vec3 lamp = mix(c0, c1, p_ready);
  float ribs = 0.5 + 0.5 * cos(36.0 * r);
  float dome = 1.0 - smoothstep(0.42, 0.95, r);
  vec3 glass = lamp * (0.64 + 0.36 * dome + 0.12 * ribs + 0.24 * p_surge);
  float shine = length((uv - vec2(p_gleam, 0.63)) * vec2(0.46, 1.0)) - 0.105;
  glass = mix(glass, c2, 0.74 * fillw(shine, 0.15) + 0.1 * p_surge);
  // The stop bar and check share the glass so they remain in register at small sizes.
  vec2 a = mix(vec2(-0.42, 0.0), vec2(-0.46, 0.03), p_ready);
  vec2 b = mix(vec2(0.0), vec2(-0.13, -0.31), p_ready);
  vec2 c = mix(vec2(0.42, 0.0), vec2(0.46, 0.3), p_ready);
  vec2 ab = b - a;
  vec2 bc = c - b;
  float left = length(uv - a - ab * clamp(dot(uv - a, ab) / dot(ab, ab), 0.0, 1.0));
  float right = length(uv - b - bc * clamp(dot(uv - b, bc) / dot(bc, bc), 0.0, 1.0));
  float bar = min(left, right) - max(p_weight, min(0.2, PIXEL * 0.64));
  vec3 mark = mix(lamp * 0.23, c2, fillw(bar, 0.1));
  glass = mix(glass, mark, fillw(bar - 0.065, 0.16));
  return vec4(inked(glass, d), fill(d));
}`,
});

/**
 * Shared row projection: one wide quad carries the whole line of lamps, each lamp drawn by the same formulas as
 * its single drawing at its own centre along the row. `stepx` is the spacing in effect units and `scale` the part
 * size the engine applied to the quad, so the lamps keep their places and grow in place as their radius changes.
 */
const rowPrelude = `
  float scale = SIZE.y / max(p_r * ${START_ROW_PAD_Y}, 1e-5);
  vec2 pt = uv * SIZE;
  float stepx = 2.0 * max(SIZE.x - ${START_ROW_PAD_X} * SIZE.y / ${START_ROW_PAD_Y}, 0.0) / (max(p_count - 1.0, 1.0) * max(scale, 1e-5));
  float span = 0.5 * (p_count - 1.0) * stepx;
  float idx = clamp(floor((pt.x + span) / max(stepx, 1e-5) + 0.5), 0.0, p_count - 1.0);
  vec2 centre = vec2((idx - 0.5 * (p_count - 1.0)) * stepx, 0.0);`;

export const startSocketRow = defineShape({
  name: 'start-socket-row',
  about: 'A line of chamfered circular lamp bezels drawn in one quad, each with a recessed seat and metal catches.',
  params: { count: 5, body: 1, seat: 0.65, tilt: 0.12, r: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_body <= 0.0 || p_count < 1.0 || p_r <= 0.0) return vec4(0.0);
  ${rowPrelude}
  vec2 q = (pt - centre) / (p_body * scale);
  if (abs(q.x) > 1.0 || abs(q.y) > 1.0) return vec4(0.0);
  float r = length(q);
  float d = max(r - 0.94, p_seat - r);
  float band = (r - p_seat) / (0.94 - p_seat);
  float face = smoothstep(0.12, 0.32, band) * (1.0 - smoothstep(0.76, 0.96, band));
  float shine = smoothstep(-0.72, 0.86, q.y - q.x * p_tilt);
  vec3 metal = mix(c0, c1, shine) * (0.28 + 0.62 * face);
  float catchMask = fillw(abs(q.y) - 0.085, 0.12) * smoothstep(0.26, 0.38, band);
  metal = mix(metal, c2, catchMask);
  return vec4(inked(metal, d), fillw(d, 0.32));
}`,
});

export const startLampRow = defineShape({
  name: 'start-lamp-row',
  about: 'A line of domed signal lenses in one quad: each turns from stop bar to check in its own time with its own gleam.',
  params: {
    count: 5, dur: 2.4, body: 1, first: 0.38, sweep: 1.28, calm: 0, lens: 0.73, weight: 0.12, r: 1,
    g0: -0.2, g1: -0.2, g2: -0.2, g3: -0.2, g4: -0.2, g5: -0.2, g6: -0.2,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_body <= 0.0 || p_count < 1.0 || p_r <= 0.0) return vec4(0.0);
  ${rowPrelude}
  float at = p_first + p_sweep * idx / max(p_count - 1.0, 1.0);
  float t = U * p_dur;
  float ready = t >= at ? 1.0 : 0.0;
  float surge = p_calm > 0.5 ? 0.0 : pow(max(0.0, 1.0 - abs(t - at) / 0.16), 2.0);
  float halfSize = p_body * scale * p_lens * (1.0 + 0.07 * surge);
  if (halfSize <= 1e-5) return vec4(0.0);
  vec2 q = (pt - centre) / halfSize;
  if (abs(q.x) > 1.0 || abs(q.y) > 1.0) return vec4(0.0);
  float gleam = idx < 0.5 ? p_g0 : idx < 1.5 ? p_g1 : idx < 2.5 ? p_g2 : idx < 3.5 ? p_g3
    : idx < 4.5 ? p_g4 : idx < 5.5 ? p_g5 : p_g6;
  float pix = uStyle.x > 0.5 ? length(vec2(dFdx(q.y), dFdy(q.y))) * uStyle.x : 0.0;
  float r = length(q);
  float d = r - 0.92;
  vec3 lamp = mix(c0, c1, ready);
  float ribs = 0.5 + 0.5 * cos(36.0 * r);
  float dome = 1.0 - smoothstep(0.42, 0.95, r);
  vec3 glass = lamp * (0.64 + 0.36 * dome + 0.12 * ribs + 0.24 * surge);
  float shine = length((q - vec2(gleam, 0.63)) * vec2(0.46, 1.0)) - 0.105;
  glass = mix(glass, c2, 0.74 * fillw(shine, 0.15) + 0.1 * surge);
  // The stop bar and check share the glass so they remain in register at small sizes.
  vec2 pa = mix(vec2(-0.42, 0.0), vec2(-0.46, 0.03), ready);
  vec2 pb = mix(vec2(0.0), vec2(-0.13, -0.31), ready);
  vec2 pc = mix(vec2(0.42, 0.0), vec2(0.46, 0.3), ready);
  vec2 ab = pb - pa;
  vec2 bc = pc - pb;
  float left = length(q - pa - ab * clamp(dot(q - pa, ab) / dot(ab, ab), 0.0, 1.0));
  float right = length(q - pb - bc * clamp(dot(q - pb, bc) / dot(bc, bc), 0.0, 1.0));
  float bar = min(left, right) - max(p_weight, min(0.2, pix * 0.64));
  vec3 mark = mix(lamp * 0.23, c2, fillw(bar, 0.1));
  glass = mix(glass, mark, fillw(bar - 0.065, 0.16));
  return vec4(inked(glass, d), fill(d));
}`,
});
