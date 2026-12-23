import { defineShape } from '../core/define.ts';

/**
 * One shell segment of a crab leg seen from the front: a tapering tube with rounded knuckle caps, a shaded belly
 * and a lit ridge. Used where a flat host draws the solid mesh as a silhouette; the shape's quad is sized so the
 * tube's caps sit just inside its half-width and half-height.
 */
export const crabShell = defineShape({
  name: 'crab-shell',
  about: 'A single shell segment of a crab leg seen from the front: a tapering tube with rounded knuckle caps and a bright ridge.',
  params: { ra: 0.5, rb: 0.5, bulge: 0.2, cap: 0.7, sheen: 0.55, glow: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y / max(p_cap, 0.05) + 1.0) * 0.5, 0.0, 1.0);
  float r = mix(p_ra, p_rb, t) + p_bulge * sin(3.14159265 * t) * sin(3.14159265 * t);
  float yy = max(abs(uv.y) - p_cap, 0.0);
  float d = length(vec2(uv.x, yy / max(ASPECT, 0.04))) - r;
  float body = fill(d);
  float lit = smoothstep(-0.72, 0.55, uv.x);
  vec3 col = mix(c1, c0, lit);
  // A bright ridge catching the light along the upper left of the shell.
  float ridge = stroke(d + 0.075, 0.022) * smoothstep(-0.72, -0.22, uv.x) * (1.0 - smoothstep(-0.18, 0.42, uv.x)) * (0.3 + 0.7 * sin(3.14159265 * t));
  col = mix(col, c2, clamp(p_sheen * ridge * 2.4, 0.0, 1.0));
  col = inked(col, d);
  float border = 1.0 - smoothstep(0.82, 0.99, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * p_glow * halo(max(d, 0.0), 0.16) * border;
  return vec4(col, clamp(max(body, glowA * 0.7), 0.0, 1.0));
}`,
});

/**
 * A four-pointed sparkle for a twinkle on the shell: two long rays, two short diagonal rays, a hot centre and a
 * soft aura in soft themes.
 */
export const crabStar = defineShape({
  name: 'crab-star',
  about: 'A four-pointed sparkle: two long rays, two short diagonal rays, a hot centre and a soft aura in soft themes.',
  params: { core: 0.3, thin: 0.22, ray: 0.82, diag: 0.5, aura: 0.26 },
  glsl: `float diamond(vec2 p, float rx, float ry) {
  p = abs(p);
  return (p.x / rx + p.y / ry - 1.0) * min(rx, ry) * 0.72;
}
vec4 shape(vec2 uv) {
  vec2 p = uv / 0.72;
  float thin = max(p_thin, 0.035);
  float dLong = min(diamond(p, p_ray, thin), diamond(p, thin, p_ray));
  vec2 q = vec2(p.x + p.y, p.y - p.x) * 0.70710678;
  float dShort = min(diamond(q, p_diag, thin * 1.2), diamond(q, thin * 1.2, p_diag));
  float d = min(min(dLong, dShort), length(p) - p_core);
  float body = fillw(d, 0.28);
  float border = 1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y)));
  float aura = EDGE * 0.9 * halo(max(d, 0.0), max(p_aura, 0.05)) * border;
  float heat = length(p);
  vec3 col = mix(c1, c0, smoothstep(0.0, p_core * 2.2, heat));
  col = mix(col, c2, clamp(aura * 1.5, 0.0, 1.0) * (1.0 - body));
  return vec4(col, clamp(max(body, aura * 0.7), 0.0, 1.0));
}`,
});
