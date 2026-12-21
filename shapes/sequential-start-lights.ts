import { defineShape } from '../core/define.ts';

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
