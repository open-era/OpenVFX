import { defineShape } from '../core/define.ts';

// Ordinary-shape fallback for the broken hull mesh (Canvas 2D hosts and portraits).
export const wreckHull = defineShape({
  name: 'wreck-hull',
  about: 'A torn fuselage shell with a gaping breach, bulkhead ring and glowing snapped edge.',
  params: { fold: 0.25, breach: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // The folded hull is sheared by its twist.
  q.x += p_fold * (0.24 * q.y + 0.08 * q.y * q.y);
  q.y -= p_fold * 0.07 * q.x;
  float ang = atan(q.y, q.x);
  vec2 b = abs(q) - vec2(0.74, 0.60) + 0.20;
  float panel = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.20;
  panel += 0.035 * sin(ang * 5.0 + 0.7) + 0.018 * sin(q.x * 6.0 - 0.4);
  // A jagged tear cuts the upper right shell away.
  float tearAxis = q.x * 0.84 + q.y * 0.54;
  float tear = tearAxis - (0.30 + 0.13 * sin(q.y * 9.5 + 1.1) + 0.055 * sin(q.y * 20.0 - 0.6));
  float hull = max(panel, tear);
  // A bite out of the lower left rim.
  float bite = length((q - vec2(-0.60, -0.42)) * vec2(1.0, 1.3)) - 0.27 + 0.035 * sin(ang * 8.0);
  hull = max(hull, -bite);
  float inner = panel + 0.16;
  float rib = abs(length(q * vec2(0.84, 0.98)) - 0.45) - 0.05;
  float rivet = min(length(q - vec2(-0.34, 0.34)) - 0.045, length(q - vec2(-0.10, 0.50)) - 0.045);
  float edge = abs(tear) - 0.04;
  float heat = p_breach * (halo(max(edge, 0.0), 0.13) * 0.9 + halo(max(edge, 0.0), 0.03) * 0.7);
  vec3 paint = mix(c1, c0, smoothstep(-0.55, 0.45, q.y - q.x * 0.55));
  paint = mix(paint, c1 * 0.55, fillw(inner, 0.06));
  paint = mix(paint, c2, fillw(rib, 0.07) * 0.85);
  paint = mix(paint, c2, fillw(rivet, 0.06));
  paint = mix(paint, c0, fillw(abs(panel) - 0.028, 0.05) * 0.55);
  paint = mix(paint, c2, clamp(heat, 0.0, 1.0));
  paint = mix(paint, c0, clamp(heat * heat * 0.85, 0.0, 1.0));
  return vec4(inked(paint, hull), fillw(hull, 0.085));
}`,
});

// Ordinary-shape fallback for the torn plates shed as mesh shards.
export const hullPlate = defineShape({
  name: 'hull-plate',
  about: 'A jagged torn plate of hull skin with an exposed rib and a glowing snapped seam.',
  params: { shear: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x += p_shear * 0.35 * q.y;
  float d = max(max(q.x * 0.82 + q.y * 0.36 - 0.66, -q.x * 0.90 + q.y * 0.42 - 0.68),
            max(max(-q.x * 0.86 - q.y * 0.40 - 0.72, -q.y * 0.95 - 0.05 * q.x - 0.62),
                q.y * 0.90 + q.x * 0.15 - 0.66));
  d = max(d, 0.22 - length(q - vec2(0.56, -0.42)) + 0.03 * sin(atan(q.y, q.x) * 6.0));
  d = max(d, 0.16 - length(q - vec2(-0.62, 0.38)));
  d = max(d, 0.13 - length(q - vec2(0.06, 0.68)));
  float seam = abs(q.x * 0.5 + q.y * 0.86 - 0.12) - 0.05;
  float heat = halo(max(abs(q.x * 0.5 + q.y * 0.86 - 0.12) - 0.055, 0.0), 0.09);
  vec3 paint = mix(c1, c0, smoothstep(-0.35, 0.5, -q.x * 0.4 + q.y * 0.7));
  paint = mix(paint, c2, fillw(seam, 0.07) * 0.8);
  paint = mix(paint, c2, heat * 0.45);
  return vec4(inked(paint, d), fillw(d, 0.1));
}`,
});
