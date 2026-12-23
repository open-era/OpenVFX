// The unzipping fork node of tech.biotech: a bright helicase glow with a thin horizontal ring marking the split point.
import { defineShape } from '../core/define.ts';

export const forkNode = defineShape({
  name: 'tech-biotech-fork',
  about: 'A helicase split-point node: bright c0 core, soft c1 halo, and a crisp c2 horizontal pinch ring.',
  params: { ring: 0.32, core: 0.2, power: 1.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float coreD = r - p_core;
  // Horizontal flattened ring wrapping the axis where the rungs part.
  vec2 rq = vec2(uv.x, uv.y * 2.4);
  float ringD = abs(length(rq) - p_ring) - 0.045;
  float haloA = EDGE > 0.2 ? pow(max(0.0, 1.0 - r), p_power) * 0.85 : 0.0;
  float coreA = EDGE > 0.2 ? (1.0 - smoothstep(-0.02, 0.06, coreD)) : fillw(coreD, 0.04);
  float ringA = EDGE > 0.2 ? (1.0 - smoothstep(-0.01, 0.05, ringD)) * 0.8 : fillw(ringD, 0.04);
  float bodyA = max(coreA, ringA);
  vec3 col = mix(c1, c2, clamp(ringA * 1.15, 0.0, 1.0));
  col = mix(col, c0, clamp(coreA * 1.2, 0.0, 1.0));
  float a = max(bodyA, haloA);
  vec3 rgb = mix(c1, col, clamp(bodyA / max(a, 0.001), 0.0, 1.0));
  return vec4(EDGE > 0.2 ? rgb : inked(rgb, min(coreD, ringD) * 4.0), a);
}`,
});
