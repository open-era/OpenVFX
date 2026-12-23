// Snowmobile race start-gate lamp gantry and snow-packed track ruts for vehicle.snowmobile-race-ruts.
import { defineShape } from '../core/define.ts';

/**
 * Overhead start-gate gantry housing holding 3..6 bold round countdown lamps that light one at a time from left
 * to right in c0 (countdown colour), blaze c2 (go colour) on the final lamp for the hold beat, then go dark.
 * Housing uses c1 (secondary). All colours come from c0/c1/c2 so recolouring reaches every lamp and frame part.
 */
export const startGateLamps = defineShape({
  name: 'start-gate-lamps',
  about: 'A racing start-gate gantry with sequential countdown lamps that light left to right, flip on go, and go dark.',
  params: { count: 4, gap: 1.0, progress: 0.5, go: 0.0, dark: 0.0, open: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open <= 0.01) return vec4(0.0);
  vec2 q = uv / p_open;
  float n = clamp(floor(p_count + 0.5), 3.0, 6.0);
  float spacing = clamp(0.26 * p_gap, 0.16, 0.34);
  float span = (n - 1.0) * spacing;
  float barHalfW = min(0.94, span * 0.5 + 0.21);
  float barHalfH = 0.28;

  // Overhead gantry housing + twin vertical truss support struts.
  vec2 bq = abs(q) - vec2(barHalfW, barHalfH);
  float barD = length(max(bq, vec2(0.0))) + min(max(bq.x, bq.y), 0.0) - 0.035;
  vec2 strutQ = abs(vec2(abs(q.x) - (barHalfW - 0.07), q.y + 0.42)) - vec2(0.055, 0.22);
  float strutD = length(max(strutQ, vec2(0.0))) + min(max(strutQ.x, strutQ.y), 0.0);
  float frameD = min(barD, strutD);

  // Evaluate each lamp bulb (bounded loop of 6, WGSL-safe).
  float lampR = min(0.145, spacing * 0.42);
  float bestLit = 0.0;
  float bestGo = 0.0;
  float bestLampD = 10.0;
  float lampGlow = 0.0;
  // Progress is in lamp intervals; each whole step is a countdown pop.
  float litCount = p_progress;

  for (int i = 0; i < 6; i += 1) {
    float fi = float(i);
    if (fi < n) {
      float lx = -span * 0.5 + fi * spacing;
      float ld = length(q - vec2(lx, 0.0)) - lampR;
      bestLampD = min(bestLampD, ld);
      float isLast = step(n - 1.5, fi);
      float countdown = step(fi, litCount);
      if (EDGE >= 0.2) countdown *= 0.5 + 0.5 * smoothstep(fi, fi + 0.15, litCount);
      float lit = (1.0 - p_dark) * (isLast > 0.5 ? p_go : countdown);
      float inLens = (1.0 - smoothstep(-0.025, 0.025, ld));
      if (inLens > 0.01) {
        bestLit = max(bestLit, lit * inLens);
        bestGo = max(bestGo, isLast * p_go * (1.0 - p_dark) * inLens);
      }
      float haloStrength = lit * (0.55 + 0.75 * isLast * p_go);
      lampGlow = max(lampGlow, haloStrength * halo(max(ld, 0.0), lampR * 2.4 + 0.05));
    }
  }

  vec3 housingCol = c1 * 0.56;
  vec3 bezelCol = c1 * 0.92;
  vec3 offLens = c1 * 0.26;
  vec3 litCol = mix(c0, c2, bestGo);

  if (EDGE < 0.2) {
    float cov = fill(frameD);
    vec3 col = mix(housingCol, bezelCol, step(0.0, barD + 0.065));
    float lensMask = step(bestLampD, 0.0);
    float ringBezel = step(abs(bestLampD), 0.026);
    col = mix(col, offLens, lensMask);
    col = mix(col, litCol, lensMask * step(0.35, bestLit));
    col = mix(col, mix(c1, c2, 0.38), ringBezel * (1.0 - step(0.35, bestLit)));
    return vec4(inked(col, frameD), cov);
  }

  float body = fill(frameD);
  float lensMask = fillw(bestLampD, lampR * 1.35);
  vec3 col = mix(housingCol, bezelCol, smoothstep(-0.075, -0.01, barD));
  col = mix(col, mix(offLens, litCol, bestLit), lensMask);
  float hotCore = smoothstep(lampR * 0.72, 0.0, bestLampD + lampR) * bestLit;
  col = mix(col, mix(litCol, c2, 0.42), hotCore * 0.55);
  float glowA = EDGE * 0.88 * lampGlow;
  vec3 finalCol = mix(litCol, col, clamp(body, 0.0, 1.0));
  float a = clamp(max(body, glowA), 0.0, 1.0);
  return vec4(inked(finalCol, frameD), a);
}`,
});

/**
 * Packed snow starting strip with deep parallel snowmobile race ruts carved beneath the starting line as the
 * sleds launch. Uses c0 (packed snow surface), c1 (shaded rut walls) and c2 (start chalk line & rut rim glints).
 */
export const snowStartRuts = defineShape({
  name: 'snow-start-ruts',
  about: 'A packed snow starting strip with parallel carved snowmobile race ruts and a bright starting line.',
  params: { ruts: 4, carve: 0.5, open: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open <= 0.01) return vec4(0.0);
  vec2 q = uv / p_open;
  vec2 stripQ = abs(q) - vec2(0.86, 0.42);
  float stripD = length(max(stripQ, vec2(0.0))) + min(max(stripQ.x, stripQ.y), 0.0) - 0.05;

  // Crisp starting chalk stripe across the front edge of the packed snow pad.
  float lineMask = (1.0 - smoothstep(0.015, 0.055, abs(q.y - 0.24)));

  // Deep parallel snowmobile track ruts carved backward from the starting line as p_carve grows 0 -> 1.
  float rn = clamp(floor(p_ruts + 0.5), 2.0, 6.0);
  float rutSpan = 1.34;
  float rutStep = rutSpan / max(rn - 1.0, 1.0);
  float rutDepth = 0.0;
  float rutRim = 0.0;
  float yCut = (1.0 - smoothstep(-0.38, 0.24, q.y)) * smoothstep(-0.42, mix(0.2, -0.36, p_carve), q.y);
  for (int i = 0; i < 6; i += 1) {
    float fi = float(i);
    if (fi < rn) {
      float rx = -rutSpan * 0.5 + fi * rutStep;
      float dx = abs(q.x - rx);
      rutDepth = max(rutDepth, (1.0 - smoothstep(0.032, 0.082, dx)) * yCut);
      rutRim = max(rutRim, exp(-pow(abs((dx - 0.082) / 0.028), 2.0)) * yCut);
    }
  }

  if (EDGE < 0.2) {
    float cov = fill(stripD);
    vec3 col = c0 * 0.88;
    col = mix(col, c1 * 0.72, step(0.32, rutDepth));
    col = mix(col, c2, clamp(step(0.5, lineMask) + step(0.52, rutRim), 0.0, 1.0));
    return vec4(inked(col, stripD), cov);
  }

  float body = fill(stripD);
  vec3 snowCol = mix(c0 * 0.78, c1 * 0.46, rutDepth * 0.88);
  snowCol = mix(snowCol, c2, clamp(lineMask * 0.85 + rutRim * 0.6, 0.0, 1.0));
  float rimGlow = EDGE * 0.24 * halo(max(stripD, 0.0), 0.11);
  float a = clamp(max(body * 0.94, rimGlow), 0.0, 1.0);
  return vec4(inked(snowCol, stripD), a);
}`,
});
