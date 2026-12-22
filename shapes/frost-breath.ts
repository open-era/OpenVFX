// Shapes for ice.frost-breath: a slow, heavy, billowing freezing vapour cone built from rolling, expanding, sinking
// mist clouds, and jagged crystalline floor frost patches that form and linger beneath the breath.
import { defineShape } from '../core/define.ts';

/**
 * A slow, heavy, billowing cone of freezing mist stretching from the left nozzle (uv.x = -0.78) toward +x.
 * Built from six scrolling, widening, downward-sinking mist lobes merged with crisp cloud humps and fbm vapour curls,
 * so the silhouette reads as rolling cold clouds in every theme (soft neon, inked toon, and chunky pixel).
 * p_open (1 while blowing, dropping to 0 on stop) sweeps the tail forward so the mist detaches and rolls on.
 * c0 is the icy mist body, c1 the heavy cold underbelly, c2 the frosty bright core stream.
 */
export const frostCone = defineShape({
  name: 'frost-cone',
  about: 'A billowing cone of heavy, sinking freezing mist clouds; c0 body, c1 cold underbelly, c2 frosty core.',
  params: { opening: 0.28, open: 1, spread: 0.48, sink: 0.3, billow: 1, flow: 0.85, solid: 0, shade: 1, noHalo: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Generous quad margins on all four sides (nozzle -0.78 to tip +0.58) so rolling billows never clip the quad edge.
  float span = 1.36;
  float xNorm = (uv.x + 0.78) / span;
  float start = 1.0 - clamp(T / p_opening, 0.0, 1.0);
  float reach = 1.0 - 0.84 * start * start * start;
  float tail = clamp(1.0 - p_open, 0.0, 0.99);
  float len = max(reach - tail, 0.02);

  // Smooth union of six scrolling billowing cloud lobes drifting slowly from nozzle to tip while widening and sinking.
  float dCloud = 2.0;
  float tFlow = T * p_flow;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float age = fract(tFlow * 0.48 + fi / 6.0 + PLAY * 0.37);
    float px = tail + age * len;
    // Heavy cold clouds sink increasingly downward along their travel and billow up/down into distinct cloud humps.
    float lobeWave = sin(age * 6.2831853 + fi * 2.3 + PLAY * 6.28);
    float py = -p_sink * px * px + 0.13 * p_billow * lobeWave * (0.2 + 0.8 * px);
    // Lobe radius grows from a tight cold jet at the nozzle into wide heavy rolling billows, then shrinks cleanly at tip.
    float env = smoothstep(0.0, 0.14, age) * (1.0 - smoothstep(0.62, 1.0, age));
    float endTaper = 1.0 - 0.55 * smoothstep(0.65, 1.0, px);
    float rad = mix(0.08, p_spread * 0.68, pow(px, 0.72)) * (0.76 + 0.28 * sin(fi * 2.7 + 0.9)) * (0.3 + 0.7 * env) * endTaper;
    vec2 q = uv - vec2(-0.78 + px * span, py);
    float dLobe = length(q * vec2(0.92, 1.08)) - rad;
    // Tight smooth-min preserves distinct puffy cloud humps around the widening silhouette.
    float k = 0.075;
    float h = clamp(0.5 + 0.5 * (dCloud - dLobe) / k, 0.0, 1.0);
    dCloud = mix(dCloud, dLobe, h) - k * h * (1.0 - h);
  }

  // Add a compact nozzle jet anchored at the mouth while open, so the breath visibly originates at (0, 0).
  float along = clamp(xNorm, 0.0, 1.0);
  float droop = -p_sink * along * along;
  float dy = uv.y - droop;
  float jetProg = clamp((xNorm - tail) / max(len * 0.42, 0.05), 0.0, 1.0);
  float jetW = mix(0.065, p_spread * 0.36, jetProg) * (1.0 - smoothstep(0.62, 1.0, jetProg)) * p_open;
  float dJet = max(abs(dy) - jetW, max((tail - xNorm) * span, (xNorm - (tail + len * 0.45)) * span));
  float kj = 0.08;
  float hj = clamp(0.5 + 0.5 * (dCloud - dJet) / kj, 0.0, 1.0);
  float dBase = mix(dCloud, dJet, hj) - kj * hj * (1.0 - hj);

  // Rolling mist surface turbulence (scrolling slowly forward) adds frothy cold detail to the billowing edges.
  vec2 nUv = vec2(uv.x * 2.8 - tFlow * 1.4, (dy + 0.14 * along) * 3.2 + PLAY * 5.7);
  float n1 = fbm(nUv);
  float n2 = vnoise(nUv * 2.2 + vec2(3.7, -1.9));
  float d = dBase - (n1 - 0.48) * 0.15 * p_billow * (0.3 + 0.7 * along);

  // Soft themes fade gently well before the quad border; flat themes stay 100% opaque inside the SDF (zero soft-cut ghosts).
  float softEdge = (1.0 - smoothstep(0.84, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.96, abs(uv.y)));
  float vis = step(0.02, reach - tail) * mix(softEdge, step(max(abs(uv.x), abs(uv.y)), 0.96), p_solid);

  // Cold volumetric shading: bright frosty core stream at mouth & upper puffs, primary body, deep secondary underbelly.
  float belly = 1.0 - smoothstep(-0.42, 0.22, dy * (p_sink < 0.0 ? -1.0 : 1.0) / max(p_spread, 0.12));
  float fold = clamp(belly * 0.7 + (0.58 - n1) * 0.48 + along * 0.2, 0.0, 1.0);
  float coreJet = (1.0 - smoothstep(0.0, 0.46, along)) * (1.0 - smoothstep(0.0, 0.18, abs(dy))) * p_open;
  float crest = smoothstep(-0.04, 0.34, dy / max(p_spread, 0.12)) * smoothstep(0.48, 0.76, n2) * 0.45;

  vec3 shaded = mix(c0, c1, p_solid > 0.5 ? smoothstep(0.38, 0.54, fold) : fold);
  shaded = mix(shaded, c2, clamp(coreJet * 0.85 + crest, 0.0, 0.88));
  vec3 inkedRgb = inked(shaded, d * 1.15);

  float body = fillw(d, 0.2) * vis;
  float softMist = (1.0 - step(0.5, p_noHalo)) * (1.0 - p_solid) * EDGE * 0.55 * halo(max(d, 0.0), 0.2) * softEdge * step(0.02, reach - tail);
  float softFade = mix(1.0, 1.0 - 0.25 * smoothstep(0.65, 1.0, along), 1.0 - p_solid);
  float a = max(body * mix(0.88 * softFade, 1.0, p_solid), softMist);
  vec3 rgb = mix(shaded, inkedRgb, clamp(body / max(a, 0.0001), 0.0, 1.0)) * p_shade;
  return vec4(rgb, a);
}`,
});

/**
 * Crystalline rime frost patches that form along the floor where the sinking cold breath settles.
 * Draws three bold six-pointed crystalline frost patches with radiating accent veins and core frosted edges.
 * c0 is the icy rime base (secondary), c1 the bright crystal veins (accent), c2 the frosty rim highlight (core).
 */
export const frostRime = defineShape({
  name: 'frost-rime',
  about: 'Jagged crystalline floor frost patches with star-like ice veins; c0 rime base, c1 crystal veins, c2 frosty highlight.',
  params: { grow: 1, opening: 0.34, shimmer: 1, solid: 0 },
  glsl: `float patchSdf(vec2 q, float rad, float phase) {
  float r = length(q);
  float ang = atan(q.y, q.x + 1e-6);
  float spikes = 0.72 + 0.26 * cos(ang * 6.0 + phase) + 0.11 * cos(ang * 12.0 - phase * 1.5);
  return r - rad * spikes;
}

float veinSdf(vec2 q, float rad, float phase) {
  float r = length(q);
  float ang = atan(q.y, q.x + 1e-6) + phase * 0.1666;
  float sector = abs(fract(ang / 1.0471975 + 0.5) - 0.5) * 1.0471975;
  float lineD = r * sin(sector);
  return max(lineD - 0.056 * rad * 3.0, r - rad * 0.96);
}

vec4 shape(vec2 uv) {
  float start = 1.0 - clamp(T / p_opening, 0.0, 1.0);
  float g = p_grow * (1.0 - 0.92 * start * start * start);
  float vis = step(0.03, g);
  // Three bold crystalline frost patches spread along the floor zone under the sinking cone.
  vec2 p1 = (uv - vec2(-0.44, 0.1)) * vec2(1.0, 1.38);
  vec2 p2 = (uv - vec2(0.02, -0.02)) * vec2(0.92, 1.32);
  vec2 p3 = (uv - vec2(0.46, -0.12)) * vec2(1.02, 1.38);

  float r1 = 0.39 * smoothstep(0.0, 0.5, g);
  float r2 = 0.47 * smoothstep(0.1, 0.74, g);
  float r3 = 0.39 * smoothstep(0.22, 1.0, g);

  float d1 = patchSdf(p1, r1, PLAY * 6.28 + 0.4);
  float d2 = patchSdf(p2, r2, PLAY * 6.28 + 2.5);
  float d3 = patchSdf(p3, r3, PLAY * 6.28 + 4.7);
  float dBase = min(d1, min(d2, d3));

  float v1 = veinSdf(p1, r1, PLAY * 6.28 + 0.4);
  float v2 = veinSdf(p2, r2, PLAY * 6.28 + 2.5);
  float v3 = veinSdf(p3, r3, PLAY * 6.28 + 4.7);
  float dVein = min(v1, min(v2, v3));

  float softEdge = (1.0 - smoothstep(0.84, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.95, abs(uv.y)));
  float maskVis = vis * mix(softEdge, step(max(abs(uv.x), abs(uv.y)), 0.96), p_solid);
  float baseMask = fillw(dBase, 0.16) * maskVis;
  float veinMask = fillw(dVein, 0.12) * baseMask;
  float edgeRim = smoothstep(-0.1, -0.005, dBase) * baseMask;
  float glint = 0.5 + 0.5 * sin(uv.x * 11.0 + uv.y * 7.0 - T * 3.14159 * p_shimmer);

  vec3 baseRgb = mix(c0, c1, edgeRim * 0.65);
  vec3 veinRgb = mix(c1, c2, glint * 0.25);
  vec3 fillRgb = mix(baseRgb, veinRgb, veinMask);
  vec3 inkedRgb = inked(fillRgb, dBase * 1.35);

  float glowAmt = (1.0 - p_solid) * EDGE * 0.56 * halo(max(dBase, 0.0), 0.16) * vis * softEdge;
  float a = max(baseMask * mix(0.92, 1.0, p_solid), glowAmt);
  vec3 rgb = mix(c1, inkedRgb, clamp(baseMask / max(a, 0.0001), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
