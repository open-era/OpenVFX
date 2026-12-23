// Shapes for summon.cockatrice-hatch-spark: a warm brooding straw-and-ember nest bed, a nestled ovoid cockatrice
// egg, branching glowing fracture seams across the shell, and rising thermal heat-shimmer waves.
// Every shape colours strictly from c0, c1, c2 (and inked() for flat-theme outlines), uses no breaks or while loops,
// and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * The warm brooding heap bed on the ground: an organic tufted straw nest mound with a glowing inner heat pit.
 * c0 is the nest mound body (secondary), c1 the glowing inner pit/rim (primary), c2 the hot brooding heart (core).
 */
export const broodBed = defineShape({
  name: 'brood-bed',
  about: 'An organic tufted brooding nest mound on the floor with a pulsing warm heat pit at its centre.',
  params: {
    radius: 0.78,
    pit: 0.48,
    glow: 1,
    breath: 0,
    tufts: 7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Irregular organic mound perimeter using multi-harmonic noise so it reads as a heaped straw nest, not a gear.
  float ph = PLAY * 6.2831853;
  float n1 = cos(ang * 3.0 + ph) * 0.045;
  float n2 = cos(ang * p_tufts - ph * 1.4) * 0.032;
  float n3 = sin(ang * (p_tufts + 4.0) + ph * 0.7) * 0.018;
  float edgeR = p_radius * (0.94 + n1 + n2 + n3);
  float d = r - edgeR;

  // Inner warm heat pit and layered straw-ring striations cradling the egg.
  float pitR = edgeR * p_pit * (0.94 + 0.1 * p_breath);
  float dPit = r - pitR;
  float straw = vnoise(vec2(ang * 4.0 + ph, r * 9.0 + PLAY * 7.0));
  float ringBand = 0.5 + 0.5 * cos(r * 18.0 - ang * 2.0 + ph);
  float weave = smoothstep(0.32, 0.82, straw * 0.65 + ringBand * 0.35) * smoothstep(pitR * 0.7, edgeR * 0.95, r);

  float body = fill(d);
  float haloA = EDGE * clamp(p_glow, 0.0, 2.0) * 0.32 * halo(max(d, 0.0), 0.22) * (1.0 - smoothstep(0.86, 1.0, r));
  float a = max(body, haloA);

  // Colour blend: deep mound straw (c0) -> warm glowing nest rim & embers (c1) -> hot pit heart under egg (c2).
  float pitMask = fill(dPit);
  float hotCore = smoothstep(pitR * 0.92, 0.0, r) * clamp(0.42 + 0.34 * p_glow + 0.2 * p_breath, 0.0, 1.0);
  vec3 mound = mix(c0, c1, weave * 0.34 + smoothstep(edgeR * 0.82, pitR, r) * 0.32);
  vec3 pitCol = mix(c1, c2, hotCore * mix(0.55, 0.9, EDGE));
  vec3 solidCol = mix(mound, pitCol, pitMask);
  vec3 col = mix(c1, inked(solidCol, d), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

// Both layers lose the crown along the same broken lip as the chips fly out.
const shellProfile = `
  float rx = max(p_rx, 0.05);
  float ry = max(p_ry, 0.05);
  float ny = uv.y / sqrt(uv.y * uv.y + ry * ry * 0.82);
  float taper = 1.0 - 0.22 * ny;
  vec2 e = vec2(uv.x / max(rx * taper, 0.02), uv.y / ry);
  float lenE = length(e);
  float teeth = abs(fract(e.x * 1.85 + PLAY) - 0.5) - 0.25;
  float lip = (e.y - (1.55 * p_crown - 0.13 + 0.84 * teeth + 0.17 * e.x * e.x)) * ry;
  float dEgg = max((lenE - 1.0) * min(rx, ry), lip * 0.55);
`;

/**
 * The nestled cockatrice egg: a proud ovoid silhouette (plump rounded base, tapered crown) with speckled
 * shell mottling and crisp shading so the egg stands out clearly from the brooding bed beneath it.
 * c0 is main shell (primary), c1 mottled base shade (secondary), c2 crown rim/under-glow (accent).
 */
export const hatchEgg = defineShape({
  name: 'hatch-egg',
  about: 'An ovoid cockatrice egg with mottled shell markings and warm under-lit shading.',
  params: {
    rx: 0.58,
    ry: 0.78,
    glow: 1,
    breath: 0,
    crown: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  ${shellProfile}
  float d = dEgg;
  float body = fillw(d, 0.22);
  float warmRim = EDGE * clamp(p_glow, 0.0, 2.0) * 0.24 * halo(max(d, 0.0), 0.14) * (1.0 - smoothstep(0.86, 1.0, length(uv)));
  float a = max(body, warmRim);

  // Organic cockatrice shell speckles and clean volume shading.
  vec2 nUv = uv * 4.8 + vec2(PLAY * 13.7, PLAY * 7.3);
  float mottle = vnoise(nUv) * 0.6 + vnoise(nUv * 2.2 + 3.1) * 0.4;
  float spot = smoothstep(0.55, 0.7, mottle);
  float shade = smoothstep(-0.55, 0.65, e.y * 0.65 - e.x * 0.45);
  float flatStep = mix(step(0.36, shade), shade, clamp(EDGE * 2.5, 0.0, 1.0));
  vec3 shell = mix(c1, c0, 0.34 + 0.66 * flatStep);
  shell = mix(shell, c1, spot * 0.45);

  // Crisp edge rim separation so the egg silhouette always reads cleanly against the brooding bed in neon too.
  float rimSpec = smoothstep(0.68, 0.95, lenE) * smoothstep(-0.2, 0.75, e.y - e.x * 0.35);
  float underBounce = (1.0 - smoothstep(-0.95, 0.15, e.y)) * clamp(0.2 + 0.22 * p_glow + 0.15 * p_breath, 0.0, 0.65);
  shell = mix(shell, c2, rimSpec * mix(0.28, 0.5, EDGE) + underBounce * 0.28);

  shell *= 1.0 - EDGE * (0.24 + 0.46 * smoothstep(0.76, 0.97, lenE));
  float fracture = (1.0 - p_crown) * smoothstep(-0.17, -0.07, lip);
  shell = mix(shell, c2, fracture);
  vec3 col = mix(c2, inked(shell, d), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Branching jagged fracture seams glowing across the cockatrice egg surface.
 * Uses the exact same egg SDF as hatchEgg so cracks hug the shell cleanly.
 * c0 is the vivid crack glow (accent), c1 is the hot filament core (core), c2 is warm seam bleed (primary).
 */
export const eggCracks = defineShape({
  name: 'egg-cracks',
  about: 'Glowing jagged fracture seams branching across the cockatrice egg shell.',
  params: {
    rx: 0.58,
    ry: 0.78,
    count: 4,
    width: 0.072,
    reach: 0.9,
    pulse: 1,
    crown: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  ${shellProfile}

  // Fracture focal point slightly above the middle of the shell.
  vec2 origin = vec2(0.04 * rx, 0.1 * ry);
  vec2 p = uv - origin;
  float nCount = clamp(floor(p_count + 0.5), 2.0, 7.0);
  int nInt = int(nCount);
  float ph = PLAY * 6.2831853;
  float minD = 10.0;

  for (int i = 0; i < 7; i++) {
    if (i < nInt) {
      float fi = float(i);
      float ang = (fi + 0.26 * sin(fi * 2.3 + ph)) * (6.2831853 / nCount) + 0.42;
      float ca = cos(ang);
      float sa = sin(ang);
      vec2 q = vec2(p.x * ca + p.y * sa, -p.x * sa + p.y * ca);
      float segLen = p_reach * min(rx, ry) * (0.76 + 0.24 * fract(sin(fi * 19.7 + PLAY * 31.3) * 17.1));
      float along = clamp(q.x, 0.0, segLen);
      float uSeg = along / max(segLen, 0.01);
      // Crisp angular eggshell zigzag built from two triangle waves.
      float t1 = abs(fract(along * 4.2 + fi * 0.37 + PLAY * 0.5) - 0.5) - 0.25;
      float t2 = abs(fract(along * 8.6 + fi * 0.61) - 0.5) - 0.25;
      float zig = (t1 * 0.28 + t2 * 0.11) * smoothstep(0.0, 0.15, uSeg);
      float perp = abs(q.y - zig);
      float tip = max(0.0, q.x - segLen) + max(0.0, -q.x);
      float wHere = p_width * (1.08 - 0.58 * uSeg);
      float dRay = length(vec2(perp, tip)) - wHere * 0.5;
      minD = min(minD, dRay);
    }
  }

  // Hot glowing knot at the fracture centre.
  float dKnot = length(p) - p_width * 0.95;
  float dRaw = min(minD, dKnot);
  // Clip cleanly inside the egg shell boundary.
  float d = max(dRaw, dEgg + 0.015);

  // Keep cracks bold and readable across neon, toon, and pixel themes.
  float pxW = max(p_width * 0.55, PIXEL * 0.9);
  float seam = fillw(d, max(pxW * 2.0, 0.055));
  float inner = fillw(d + pxW * 0.42, max(pxW * 1.3, 0.038));
  float softGlow = EDGE * clamp(p_pulse, 0.0, 2.2) * 0.64 * halo(max(dRaw, 0.0), p_width * 2.6 + 0.07) * fill(dEgg - 0.04);
  float a = max(seam, softGlow);

  vec3 seamCol = mix(c0, c1, clamp(inner * (0.58 + 0.35 * clamp(p_pulse, 0.0, 1.5)), 0.0, 1.0));
  vec3 haloCol = mix(c2, c0, 0.72);
  vec3 col = mix(haloCol, seamCol, clamp(seam / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Visible rising thermal heat-shimmer waves hovering above the brooding heap.
 * In soft themes draws luminous rising mirage veils; in flat themes draws delicate, staggered
 * undulating heat-ripple wisps that rise and dissolve cleanly without looking like solid stalks.
 * c0 is primary heat veil, c1 is secondary warm base, c2 is accent shimmer crest.
 */
export const heatShimmer = defineShape({
  name: 'heat-shimmer',
  about: 'Rising undulating thermal heat-shimmer ripples hovering above a warm nest.',
  params: {
    columns: 3,
    cycles: 2,
    strength: 1,
    thickness: 0.1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Plume envelope: widest low above the heap, gently tapering upward, cleanly 0 before quad edges.
  float h = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float xScale = mix(0.92, 0.66, h);
  vec2 q = vec2(uv.x / max(xScale, 0.1), uv.y);
  float env = (1.0 - smoothstep(0.35, 0.94, length(q))) * smoothstep(0.0, 0.22, h) * (1.0 - smoothstep(0.74, 0.98, h));
  if (env <= 0.001) return vec4(c0, 0.0);

  float ph = PLAY * 6.2831853;
  float cyc = floor(p_cycles + 0.5);
  float colN = clamp(floor(p_columns + 0.5), 2.0, 5.0);
  int nInt = int(colN);
  float minD = 10.0;
  float waveGlow = 0.0;

  for (int i = 0; i < 5; i++) {
    if (i < nInt) {
      float fi = float(i);
      float slot = (fi + 0.5) / colN * 2.0 - 1.0;
      // Spread across the brooding heap with organic rising S-wave undulation.
      float cx = slot * 0.68 * xScale;
      float phase = uv.y * 4.8 - U * 6.2831853 * max(cyc, 1.0) + fi * 2.15 + ph;
      float sway = sin(phase) * (0.11 + 0.05 * h);
      float dx = abs(uv.x - cx - sway);
      // Travelling vertical pulse breaks each shimmer column into rising floating wave wisps in flat themes.
      float travel = 0.5 + 0.5 * sin(uv.y * 3.4 - U * 6.2831853 * max(cyc, 1.0) + fi * 1.9 + ph * 0.7);
      float pulseW = smoothstep(0.24, 0.78, travel);
      float colEnv = smoothstep(0.06, 0.26, h) * (1.0 - smoothstep(0.7, 0.94, h));
      float flatHalfW = max(p_thickness * 0.42 * (0.55 + 0.35 * clamp(p_strength, 0.2, 2.0)) * colEnv * pulseW, 0.0);
      float softHalfW = p_thickness * (0.65 + 0.45 * clamp(p_strength, 0.2, 2.0)) * colEnv;
      float dCol = dx - flatHalfW;
      // Only include the wisp where pulseW is active so flat ribbons break into airy rising heat waves.
      float dMask = mix(10.0, dCol, step(0.18, pulseW * colEnv));
      minD = min(minD, dMask);
      waveGlow = max(waveGlow, exp(-dx * dx / max(softHalfW * softHalfW * 4.4 + 0.015, 0.005)) * colEnv * (0.55 + 0.45 * travel));
    }
  }

  // Soft themes: glowing translucent mirage plumes; flat themes: airy, delicate rising wavy shimmer wisps.
  float flatLine = fillw(minD, max(PIXEL * 1.4, 0.06)) * step(0.15, env);
  float softPlume = waveGlow * env * clamp(0.32 + 0.28 * p_strength, 0.0, 0.78);
  float a = mix(flatLine, softPlume, smoothstep(0.08, 0.3, EDGE));

  float crest = 1.0 - smoothstep(0.0, max(p_thickness * 0.8, 0.04), max(minD, 0.0));
  vec3 baseCol = mix(c1, c0, smoothstep(0.1, 0.78, h));
  vec3 col = mix(baseCol, c2, crest * 0.52);
  return vec4(col, a);
}`,
});
