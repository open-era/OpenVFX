// Shapes for tech.lag-spike-ripple (Jitter Shear on a Hallway Wall).
// All shapes are pure SDF GLSL ES 3.00 written to convert cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * A framed architectural plaster hallway wall section (cornice, arched central doorway niche,
 * recessed wainscot bays, chair-rail moulding, baseboard) that slices into horizontal shear bands
 * on each late-data burst and eases back straight in discrete stepped frames.
 * c0: lit plaster wall and cornice trim; c1: recessed doorway/bays, pilasters and baseboard; c2: shear-seam highlight.
 */
export const hallwayShearWall = defineShape({
  name: 'hallway-shear-wall',
  about: 'A framed plaster hallway wall with an arched doorway that slides sideways in stepped horizontal shear bands.',
  params: { open: 1, shear: 0, bands: 8, cycles: 2, settle: 6, pulse: 0 },
  thin: '',
  glsl: `float boxSdf(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.02, 0.16, hard)) return vec4(0.0);

  // Keep geometry well inside 0.74 of the quad so sideways shear + soft glow never clip the quad border.
  float sc = open * 0.74;
  vec2 q = uv / sc;

  // Seamless periodic burst envelope over layer time U (0..1) using integer cycles so loops close cleanly.
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = fract(U * cyc);
  // Discrete stepped settle frames: crisp sideways jolt at phase=0, easing back straight frame by frame.
  float steps = max(2.0, floor(p_settle + 0.5));
  float stepP = floor(phase * steps) / steps;
  float settleDecay = pow(max(0.0, 1.0 - stepP * 1.18), 1.65);
  float burstAmp = (settleDecay * (0.45 + 0.55 * p_pulse) + 0.08 * sin(U * cyc * 6.2831853)) * p_shear;

  // Horizontal slice index across the hallway wall height (-0.82..0.82).
  float bands = max(3.0, floor(p_bands + 0.5));
  float bandY = (q.y + 0.82) / 1.64 * bands;
  float bandIdx = floor(bandY);
  float bandFrac = fract(bandY);
  float burstIdx = floor(U * cyc);

  // Deterministic per-band sideways displacement using PLAY (fixed across loop periods) + band index.
  float h1 = hash21(vec2(bandIdx + 1.3, fract(PLAY * 31.7) + burstIdx * 0.19)) * 2.0 - 1.0;
  float h2 = hash21(vec2(bandIdx * 2.1 + 7.4, fract(PLAY * 17.3) + 0.37));
  float bandWeight = 0.45 + 0.55 * step(0.25, h2);
  float shiftX = clamp(h1 * bandWeight * burstAmp * 0.25, -0.25, 0.25);

  float nextShift = clamp((hash21(vec2(bandIdx + 2.3, fract(PLAY * 31.7) + burstIdx * 0.19)) * 2.0 - 1.0) * 0.8 * burstAmp * 0.25, -0.25, 0.25);
  float seamDelta = abs(shiftX - nextShift);

  vec2 p = vec2(q.x - shiftX, q.y);

  // Outer hallway wall slab framed by a crisp crown cornice and floor baseboard plinth.
  float dWall = boxSdf(p, vec2(0.84, 0.72));
  float dCornice = boxSdf(p - vec2(0.0, 0.63), vec2(0.87, 0.08));
  float dBase = boxSdf(p - vec2(0.0, -0.63), vec2(0.87, 0.09));
  float dOuter = min(dWall, min(dCornice, dBase));

  // Recessed central arched hallway doorway (rectangular jambs + semicircular transom arch).
  float dDoorRect = boxSdf(p - vec2(0.0, -0.18), vec2(0.22, 0.36));
  float dDoorArch = length(p - vec2(0.0, 0.18)) - 0.22;
  float dDoor = min(dDoorRect, dDoorArch);

  // Flanking upper plaster frames and lower wainscot dado panels so it reads unmistakably as an interior hallway.
  float dUpperL = boxSdf(p - vec2(-0.55, 0.24), vec2(0.17, 0.22));
  float dUpperR = boxSdf(p - vec2(0.55, 0.24), vec2(0.17, 0.22));
  float dLowerL = boxSdf(p - vec2(-0.55, -0.32), vec2(0.17, 0.16));
  float dLowerR = boxSdf(p - vec2(0.55, -0.32), vec2(0.17, 0.16));
  float dPanels = min(min(dUpperL, dUpperR), min(dLowerL, dLowerR));
  float dRecess = min(dDoor, dPanels);

  // Horizontal chair-rail moulding crossing between upper wall and lower wainscot (broken at doorway).
  float railMask = (1.0 - smoothstep(0.008, 0.036, abs(p.y + 0.07))) * step(0.26, abs(p.x)) * step(abs(p.x), 0.82);

  float dScaled = dOuter * sc;
  float bodyA = fillw(dScaled, 0.28);
  float softHalo = EDGE * 0.30 * halo(max(dScaled, 0.0), 0.10 * open);
  float a = max(bodyA, softHalo);
  if (a < 0.002) return vec4(0.0);

  // Subtle plaster trowel grain texture across the wall surface.
  float grain = vnoise(p * vec2(7.0, 9.0) + PLAY * 13.0) * 0.16 - 0.08;

  // Architectural shading with strong figure-ground separation in all themes:
  // - Main plaster wall: c0 (primary)
  // - Recessed central arched doorway & wainscot panels + baseboard: c1 (secondary)
  // - Moulding bevel rims, cornice highlight & luminous shear fault seams: c2 (accent)
  float inDoor = (1.0 - smoothstep(-0.018, 0.018, dDoor));
  float inPanels = (1.0 - smoothstep(-0.018, 0.018, dPanels));
  float doorRim = (1.0 - smoothstep(0.0, 0.032, abs(dDoor)));
  float panelRim = (1.0 - smoothstep(0.0, 0.025, abs(dPanels)));
  float inTrim = (1.0 - smoothstep(-0.018, 0.018, min(dCornice, dBase)));

  float shade = clamp(0.08 + 0.88 * inDoor + 0.48 * inPanels + 0.36 * inTrim + 0.28 * railMask - grain, 0.0, 1.0);
  vec3 wallCol = mix(c0, c1, shade);
  // Crisp architectural trim sheen along doorway arch jambs, panel moulding, and cornice top.
  float archHighlight = doorRim * 0.72 + panelRim * 0.40 + (1.0 - smoothstep(0.0, 0.035, abs(p.y - 0.68))) * 0.50;
  float archBand = mix(clamp(archHighlight, 0.0, 1.0), step(0.38, archHighlight), hard);
  wallCol = mix(wallCol, c2, archBand * 0.62);

  // Luminous horizontal shear-fault glow along active slice seams and sheared outer plaster edges.
  float nearSeam = (1.0 - smoothstep(0.0, 0.16, min(bandFrac, 1.0 - bandFrac)));
  float seamStrength = clamp(seamDelta * 7.8, 0.0, 1.0);
  float edgeFault = (1.0 - smoothstep(0.0, 0.11, abs(abs(p.x) - 0.80))) * clamp(abs(shiftX) * 7.5, 0.0, 1.0);
  float glitchMix = clamp(nearSeam * seamStrength * 0.95 + edgeFault * 0.90, 0.0, 1.0);
  float glitchBand = mix(glitchMix, step(0.30, glitchMix), hard);
  vec3 col = mix(wallCol, c2, glitchBand * 0.94);

  // Crisp ink outline along outer wall AND deep doorway opening in flat themes.
  float inkD = dScaled * 1.25;
  vec3 finalRgb = mix(c0, inked(col, inkD), bodyA / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});

/**
 * Horizontal glitch-echo displacement bars that jut sideways off the sheared hallway wall on each burst,
 * then step back inward as the frame settles.
 * c0: main glitch echo slice; c1: hot leading edge tip; c2: secondary trailing smear.
 */
export const lagShearBands = defineShape({
  name: 'lag-shear-bands',
  about: 'Horizontal jitter-shear echo bars jutting past the wall edges and stepping back in.',
  params: { open: 1, shear: 1, reach: 1, bands: 6, cycles: 2, settle: 6 },
  thin: '',
  glsl: `float barBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.02, 0.16, hard)) return vec4(0.0);

  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = fract(U * cyc);
  float steps = max(2.0, floor(p_settle + 0.5));
  float stepP = floor(phase * steps) / steps;
  float decay = pow(max(0.0, 1.0 - stepP * 1.15), 1.5);
  float amp = clamp((0.18 + 0.82 * decay) * p_shear, 0.0, 1.5);
  float burstIdx = floor(U * cyc);

  float dMin = 1e3;
  float bestEdge = 0.0;
  int count = int(clamp(floor(p_bands + 0.5), 2.0, 8.0));

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float live = fi < float(count) ? 1.0 : 0.0;
    float h0 = hash21(vec2(fi * 4.3 + 1.1, fract(PLAY * 23.1) + burstIdx * 0.27));
    float h1 = hash21(vec2(fi * 7.9 + 2.7, fract(PLAY * 41.3) + burstIdx * 0.31));
    float side = h0 < 0.5 ? -1.0 : 1.0;
    float yPos = ((fi + 0.5) / max(float(count), 1.0) * 2.0 - 1.0) * 0.56 + (h1 - 0.5) * 0.06;
    float halfW = (0.12 + 0.18 * h1) * clamp(p_reach, 0.2, 1.4) * (0.45 + 0.55 * decay) * open;
    float halfH = (0.022 + 0.018 * h0) * open;
    float xPos = side * min(0.74 - halfW, (0.44 + 0.22 * amp * (0.6 + 0.4 * h0)) * open);

    float db = barBox(uv - vec2(xPos, yPos * open), vec2(max(halfW, 0.005), max(halfH, 0.005)));
    db += (1.0 - live) * 9.0;
    if (db < dMin) {
      dMin = db;
      bestEdge = clamp((uv.x - xPos) * side / max(halfW, 0.01) * 0.5 + 0.5, 0.0, 1.0);
    }
  }

  float bodyA = fillw(dMin, 0.22);
  float softHalo = EDGE * 0.40 * halo(max(dMin, 0.0), 0.08 * open);
  float a = max(bodyA, softHalo);
  if (a < 0.002) return vec4(0.0);

  vec3 col = mix(c2, mix(c0, c1, smoothstep(0.55, 0.95, bestEdge)), smoothstep(0.05, 0.55, bestEdge));
  float inkD = dMin * 1.45;
  vec3 finalRgb = mix(c0, inked(col, inkD), bodyA / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});

/**
 * Scene warp: bends the game's picture sideways in horizontal stepped bands across the hallway wall area.
 * Used with fx.post(..., { fallback: 'none' }).
 */
export const hallwayShearWarp = defineShape({
  name: 'hallway-shear-warp',
  about: 'Horizontal stepped jitter-shear distortion across a rectangular scene region.',
  params: { width: 1.5, height: 1.3, strength: 0.08, bands: 8, cycles: 2, settle: 6 },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 norm = q / vec2(max(p_width, 0.1), max(p_height, 0.1));
  float mask = (1.0 - smoothstep(0.75, 1.0, abs(norm.x))) * (1.0 - smoothstep(0.75, 1.0, abs(norm.y)));
  if (mask <= 0.001) return vec2(0.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = fract(U * cyc);
  float steps = max(2.0, floor(p_settle + 0.5));
  float stepP = floor(phase * steps) / steps;
  float decay = pow(max(0.0, 1.0 - stepP * 1.18), 1.6);
  float bandIdx = floor((norm.y + 1.0) * 0.5 * max(3.0, floor(p_bands + 0.5)));
  float burstIdx = floor(U * cyc);
  float dir = hash21(vec2(bandIdx + 2.1, fract(PLAY * 29.3) + burstIdx * 0.23)) * 2.0 - 1.0;
  return vec2(dir * decay * mask * p_strength * UNIT, 0.0);
}`,
});
