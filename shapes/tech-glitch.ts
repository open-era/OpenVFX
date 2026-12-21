// Depth-separated chromatic ghost planes for tech.glitch.
import { defineShape } from '../core/define.ts';

/**
 * Chromatic ghost strips split onto separate depth planes so 3D views show parallax between
 * the c0 (primary) and c1 (accent) copies, with c2 (core) highlights where they overlap.
 * side: -1 draws only the left (primary) plane, 1 draws the right (accent + core seam) plane, 0 draws both.
 */
export const glitchGhostPlane = defineShape({
  name: 'tech-glitch-ghost-plane',
  about: 'Depth-separable chromatic ghost strips in c0 (primary), c1 (accent) and c2 (core) overlap seams.',
  params: { strips: 9, split: 0.16, strength: 1, steps: 5, burst: 0, fill: 1, bloom: 1, side: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_fill <= 0.01 || abs(uv.y) > 0.84 || abs(uv.x) > 0.92) return vec4(0.0);

  float n = clamp(p_strips, 3.0, 20.0);
  float cellH = 1.68 / n;
  float sy = (uv.y + 0.84) / cellH;
  float row = floor(sy);
  float fy = (fract(sy) - 0.5) * cellH;

  float tick = floor(U * max(p_steps, 1.0)) + floor(fract(PLAY * 23.1 + p_burst * 0.53) * 43.0);
  float r0 = hash21(vec2(row + 3.1, tick));
  float r1 = hash21(vec2(row + 21.7, tick + 9.1));
  float r2 = hash21(vec2(row + 41.3, tick + 3.7));
  float r3 = hash21(vec2(row + 61.9, tick + 17.3));

  float rowY = ((row + 0.5) * cellH - 0.84) / 0.84;
  float env = 1.0 - 0.3 * rowY * rowY;
  if (r0 < 0.36) return vec4(0.0);

  float chunky = step(0.52, r3);
  float sep = clamp(p_split, 0.03, 0.32);
  float hw = mix(mix(0.14, 0.32, r1), mix(0.24, 0.44, r1), chunky) * env;
  float maxBase = max(0.0, 0.84 - hw - sep);
  float baseX = clamp((r2 * 2.0 - 1.0) * 0.38 * p_strength, -maxBase, maxBase);
  float hh = cellH * mix(mix(0.12, 0.2, r0), mix(0.28, 0.42, r0), chunky) * clamp(p_fill, 0.0, 1.0);
  float cy = (r3 - 0.5) * max(0.0, cellH * 0.86 - 2.0 * hh);

  vec2 qL = abs(vec2(uv.x - (baseX - sep), fy - cy)) - vec2(hw, hh);
  vec2 qR = abs(vec2(uv.x - (baseX + sep), fy - cy)) - vec2(hw, hh);
  float dL = min(max(qL.x, qL.y), 0.0) + length(max(qL, 0.0));
  float dR = min(max(qR.x, qR.y), 0.0) + length(max(qR, 0.0));

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = step(0.55 * px, hh);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));

  float aL = fillw(dL, clamp(hh * 3.0, 0.14, 0.5)) * vis;
  float aR = fillw(dR, clamp(hh * 3.0, 0.14, 0.5)) * vis;
  float gL = EDGE * 0.46 * p_bloom * halo(max(dL, 0.0), 0.09) * edgeFade * vis;
  float gR = EDGE * 0.46 * p_bloom * halo(max(dR, 0.0), 0.09) * edgeFade * vis;
  float overlap = aL * aR;

  if (p_side < -0.5) {
    float a = max(aL, gL);
    if (a <= 0.0001) return vec4(0.0);
    float inkD = dL * max(1.0, 0.16 / max(hh, 0.001));
    vec3 col = mix(c0, inked(c0, inkD), clamp(aL / a, 0.0, 1.0));
    return vec4(col, a);
  }
  if (p_side > 0.5) {
    float a = max(aR, gR);
    if (a <= 0.0001) return vec4(0.0);
    vec3 lit = mix(c1, c2, overlap * mix(0.45, 0.72, EDGE) * step(0.5, r1));
    float inkD = dR * max(1.0, 0.16 / max(hh, 0.001));
    vec3 col = mix(c1, inked(lit, inkD), clamp(aR / a, 0.0, 1.0));
    return vec4(col, a);
  }

  float dMin = min(dL, dR);
  float body = max(aL, aR);
  float a = max(body, max(gL, gR));
  vec3 tint = (c0 * (aL + gL) + c1 * (aR + gR)) / max(aL + aR + gL + gR, 0.0001);
  vec3 lit = mix(tint, c2, overlap * mix(0.35, 0.55, EDGE) * step(0.5, r1));
  float inkD = dMin * max(1.0, 0.16 / max(hh, 0.001));
  vec3 col = mix(tint, inked(lit, inkD), clamp(body / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});
