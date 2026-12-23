// Custom shapes for tech.heat-shrink-tube-shrink: a stripped horizontal insulated wire lead with splayed
// copper strands, and a sliding translucent tubing sleeve with a traveling thermal shrink wave.
import { defineShape } from '../core/define.ts';

/**
 * Horizontal insulated wire lead terminating in gleaming braided copper strands on the right.
 * c0 = deep lower insulation bevel (secondary), c1 = wire insulation jacket (primary), c2 = copper strands & specular strip (accent).
 */
export const wireLead = defineShape({
  name: 'wire-lead',
  about: 'A horizontal cylindrical wire lead with a stripped insulation shoulder and bare copper strands on the right.',
  params: { gauge: 0.24, split: 0.36, sheen: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float g = clamp(p_gauge, 0.0, 0.48);
  if (g < 0.04) return vec4(0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (soft < 0.01 && g < 1.6 * px) return vec4(0.0);

  // Insulated jacket spans left (-0.86) to the stripped shoulder (p_split).
  float jMin = -0.86;
  float jMax = clamp(p_split, -0.05, 0.56);
  float jMid = (jMin + jMax) * 0.5;
  float jHalf = max(0.08, (jMax - jMin) * 0.5);
  vec2 jq = abs(uv - vec2(jMid, 0.0)) - vec2(jHalf, g);
  float jacketD = length(max(jq, vec2(0.0))) + min(max(jq.x, jq.y), 0.0) - 0.028;

  // Exposed braided copper strands extend from shoulder (jMax - 0.04) to right tip (+0.84) with subtle 3-strand splay.
  float cMin = jMax - 0.04;
  float cMax = 0.84;
  float cMid = (cMin + cMax) * 0.5;
  float cHalf = max(0.08, (cMax - cMin) * 0.5);
  float cg = g * 0.60;
  float tipT = smoothstep(jMax + 0.12, cMax, uv.x);
  // Subtle braided bundle silhouette with delicate strand notches near the cut tip.
  float splay = 0.018 * sin(uv.y * 26.0) * tipT;
  vec2 cq = abs(uv - vec2(cMid, 0.0)) - vec2(cHalf + splay, cg * (1.0 + 0.14 * tipT));
  float strandD = length(max(cq, vec2(0.0))) + min(max(cq.x, cq.y), 0.0) - 0.018;

  float d = min(jacketD, strandD);
  float isCopper = step(jMax, uv.x);

  // Cylindrical 3D shading on the wire jacket + twisted strand ridges on the bare copper end.
  float cylY = clamp(uv.y / max(g, 1e-4), -1.0, 1.0);
  float specLine = (1.0 - smoothstep(0.04, 0.28, abs(cylY - 0.44)));
  float sweepX = mix(-0.85, 0.85, clamp(p_sheen, 0.0, 1.0));
  float lampGlint = (1.0 - smoothstep(0.0, 0.26, abs(uv.x - sweepX)));

  vec3 jacketCol = mix(c0, c1, smoothstep(-0.72, 0.35, cylY));
  jacketCol = mix(jacketCol, c2, clamp(0.44 * specLine + 0.40 * lampGlint * smoothstep(-0.2, 0.7, cylY), 0.0, 1.0));

  float braid = 0.5 + 0.5 * sin(uv.x * 36.0 + uv.y * 30.0);
  float copY = clamp(uv.y / max(cg, 1e-4), -1.0, 1.0);
  vec3 copperCol = mix(c0, c2, clamp(0.48 + 0.44 * braid + 0.32 * smoothstep(-0.3, 0.65, copY), 0.0, 1.0));
  vec3 col = mix(jacketCol, copperCol, isCopper);

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  float softGlow = soft * 0.26 * halo(max(d, 0.0), 0.10) * edgeFade;
  float a = max(body * edgeFade, softGlow);

  float inkD = d * max(1.0, 0.12 / max(g * 1.8, 1e-4));
  vec3 outCol = mix(c0, inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});

/**
 * Sliding heat-shrink tubing sleeve with loose-to-tight thermal ripple contraction and moving inner-wall highlight ring.
 * c0 = sleeve main wall (primary), c1 = shaded lower wall & inner depth (secondary), c2 = leading bench-light rim & shrink collar (accent).
 */
export const shrinkSleeve = defineShape({
  name: 'shrink-sleeve',
  about: 'A tubular heat-shrink sleeve that tightens along a traveling shrink wave with a bright moving highlight ring.',
  params: { halfLen: 0.62, looseH: 0.42, tightH: 0.25, shrink: 0.0, glowAmt: 1.0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float hl = clamp(p_halfLen, 0.0, 0.82);
  if (hl < 0.08 || p_looseH < 0.05) return vec4(0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (soft < 0.01 && p_tightH < 1.5 * px) return vec4(0.0);

  // Normalized coordinate along the sleeve: 0 at trailing left end, 1 at leading right end.
  float xNorm = clamp((uv.x + hl) / max(2.0 * hl, 1e-4), 0.0, 1.0);
  float front = clamp(p_shrink, 0.0, 1.15);
  // Shrink wave sweeps smoothly from the leading copper-side end back toward the left.
  float wavePos = 1.0 - clamp(front, 0.0, 1.0);
  float shrunk = smoothstep(wavePos - 0.18, wavePos + 0.18, xNorm) * step(0.01, front);
  float activeWave = smoothstep(0.02, 0.16, front) * (1.0 - smoothstep(0.85, 1.05, front));
  float ripple = exp(-pow(abs((xNorm - wavePos) / 0.13), 2.0)) * activeWave;

  float halfH = mix(p_looseH, p_tightH, shrunk) + 0.05 * ripple;
  vec2 q = abs(uv) - vec2(hl, max(0.04, halfH));
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.035;

  // Cylindrical sleeve shading: lower wall secondary, main sleeve body primary, upper gloss + end rings + shrink wave accent.
  float cylY = clamp(uv.y / max(halfH, 1e-4), -1.0, 1.0);
  float topGloss = (1.0 - smoothstep(0.03, 0.24, abs(cylY - 0.56)));
  float leadLip = (1.0 - smoothstep(0.0, 0.17, abs(uv.x - hl * 0.90)));
  float tailLip = (1.0 - smoothstep(0.0, 0.13, abs(uv.x + hl * 0.90)));
  float gl = clamp(p_glowAmt, 0.3, 1.8);

  vec3 col = mix(c1, c0, smoothstep(-0.68, 0.25, cylY));
  float rimLight = clamp((0.82 * leadLip + 0.38 * tailLip + 0.90 * ripple + 0.64 * topGloss) * (0.65 + 0.35 * gl), 0.0, 1.0);
  col = mix(col, c2, rimLight);

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));
  float sleeveHalo = soft * (0.34 + 0.32 * ripple) * halo(max(d, 0.0), 0.12) * edgeFade;
  float a = max(body * edgeFade, sleeveHalo);

  float inkD = d * max(1.0, 0.13 / max(halfH * 1.8, 1e-4));
  vec3 outCol = mix(mix(c0, c2, ripple), inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});
