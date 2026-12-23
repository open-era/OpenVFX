// Shapes for tech.reflow-oven-solder-melt: a sliding PCB circuit board with copper traces, central IC footprint with
// SMD leads and solder pads that liquefy into glowing domes as the thermal wave sweeps across, plus rails & oven mouth.
import { defineShape } from '../core/define.ts';

/**
 * Circuit board plate with copper traces, a central SMD IC package with leads and paired solder pads along top/bottom
 * rows. `front` sweeps from +1 (leading right edge) to -1 (trailing left edge): pads behind the front liquefy into
 * bright molten solder domes lit in c2 (accent) with glowing reflow meniscus highlights.
 * Uses at most a 6-step loop (<= 8 max) and fits cleanly inside [-0.82, 0.82] of the quad.
 * Paint with color 'primary', color2 'secondary', color3 'accent'.
 */
export const reflowBoard = defineShape({
  name: 'tech-reflow-board',
  about: 'A PCB circuit board with traces, SMD chip and solder pads that melt into bright domes as a thermal front creeps across.',
  params: { front: 1, glow: 1, cols: 5, melt: 1, shrink: 1, px: 0 },
  thin: 'shrink',
  glsl: `float rRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(c0, 0.0);
  float sc = 1.0 / max(p_shrink, 0.15);
  vec2 p = uv * sc;
  float hard = step(0.5, p_px);
  float soft = smoothstep(0.15, 0.4, EDGE);

  // Rounded PCB substrate (wide aspect inside quad, strictly inside [-0.82, 0.82]).
  float dBoard = rRect(p, vec2(0.76, 0.46), 0.06) / sc;
  float fBoard = mix(fillw(dBoard, 0.14), step(dBoard, 0.0), hard);

  // Inner copper routing perimeter trace and horizontal bus lines.
  float dTraceFrame = abs(rRect(p, vec2(0.68, 0.39), 0.04)) - 0.017;
  float dBus = min(abs(p.y - 0.13), abs(p.y + 0.13)) - 0.015;
  dBus = max(dBus, abs(p.x) - 0.62);
  float dTraces = min(dTraceFrame, dBus) / sc;
  float fTraces = mix(fillw(dTraces, 0.1), step(dTraces, 0.0), hard) * fBoard;

  // Central SMD IC chip package footprint plus gull-wing side leads.
  float dChip = rRect(p, vec2(0.19, 0.16), 0.025) / sc;
  float fChip = mix(fillw(dChip, 0.12), step(dChip, 0.0), hard) * fBoard;
  vec2 leadP = vec2(abs(p.x) - 0.24, abs(p.y) - 0.08);
  float dLeadA = rRect(leadP, vec2(0.045, 0.024), 0.008) / sc;
  float dLeadB = rRect(vec2(abs(p.x) - 0.24, p.y), vec2(0.045, 0.024), 0.008) / sc;
  float dChipLeads = min(dLeadA, dLeadB);

  // Paired solder pad rows (top and bottom, up to 6 columns; loop of 6 <= 8 max).
  float cols = clamp(floor(p_cols + 0.5), 3.0, 6.0);
  float dPads = dChipLeads;
  float chipHot = smoothstep(p_front - 0.14, p_front + 0.18, 0.0);
  float padMelted = chipHot;
  float padSpec = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, cols);
    float uCol = cols > 1.5 ? (fi / (cols - 1.0)) * 2.0 - 1.0 : 0.0;
    float cx = uCol * 0.54;
    // Melted state: front creeps from +0.85 (leading edge) back to -0.85 (trailing edge).
    float hot = smoothstep(p_front - 0.14, p_front + 0.18, cx);
    float swell = 1.0 + 0.24 * hot * clamp(p_melt, 0.2, 2.0);
    vec2 dpTop = vec2(p.x - cx, abs(p.y) - 0.295);
    float dP = rRect(dpTop, vec2(0.066 * swell, 0.054 * swell), 0.024 * swell) / sc;
    if (on > 0.5 && dP < dPads) {
      dPads = dP;
      padMelted = hot;
      float specR = length(dpTop - vec2(0.014, 0.014)) - 0.026 * swell;
      padSpec = hot * mix(fillw(specR / sc, 0.1), step(specR, 0.0), hard);
    }
  }
  float fPads = mix(fillw(dPads, 0.1), step(dPads, 0.0), hard) * fBoard;

  // Sweeping thermal chamber glow across the board surface from the leading edge (+x) back.
  float waveHeat = smoothstep(p_front - 0.28, p_front + 0.24, p.x);
  float frontBand = exp(-pow(abs((p.x - p_front) / 0.18), 2.0));
  float gAmt = clamp(p_glow, 0.2, 2.0);

  // Substrate base in c0 (primary), darkened slightly toward trailing cool side, warmed toward leading edge.
  vec3 boardCol = mix(c0 * 0.72, mix(c0, c2, 0.34 * min(1.0, gAmt * 0.65)), waveHeat);
  boardCol = mix(boardCol, c2, frontBand * 0.48 * min(1.0, gAmt * 0.7) * soft);
  boardCol = mix(boardCol, mix(c1, c2, 0.45 * waveHeat), fTraces * 0.8);
  boardCol = mix(boardCol, inked(c1, dChip), fChip);

  // Solder pads & IC leads shift from cool matte c1 (secondary) to gleaming hot c2 (accent) with specular crest.
  vec3 padCol = mix(c1 * 0.9, c2, 0.3 + 0.7 * padMelted);
  padCol = mix(padCol, mix(c2, c0, 0.2) * (1.0 + 0.36 * min(1.0, p_melt)), padSpec * 0.78);
  vec3 col = mix(inked(boardCol, dBoard), inked(padCol, dPads * 1.5), fPads);

  float glowA = soft * EDGE * (0.35 + 0.25 * min(1.0, gAmt * 0.7)) * p_shrink * halo(max(dBoard, 0.0), 0.12);
  vec3 outCol = mix(mix(c0, c2, 0.55 * waveHeat), col, fBoard);
  return vec4(outCol, max(fBoard, glowA));
}`,
});

/**
 * Twin horizontal steel conveyor rails and the glowing reflow oven tunnel mouth on the right (+x) edge.
 * Kept strictly inside [-0.82, 0.82] of the quad so halo never clips quad borders.
 * Paint with color 'secondary', color2 'primary', color3 'accent'.
 */
export const reflowTunnelMouth = defineShape({
  name: 'tech-reflow-tunnel-mouth',
  about: 'Twin steel conveyor guide rails leading into a glowing reflow oven tunnel mouth.',
  params: { open: 1, heat: 0.6, px: 0 },
  thin: 'open',
  glsl: `float bDist(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  if (p_open <= 0.04) return vec4(c0, 0.0);
  float hard = step(0.5, p_px);
  float soft = smoothstep(0.15, 0.4, EDGE);
  float op = clamp(p_open, 0.0, 1.0);
  float railW = max(0.038 * op, hard * max(PIXEL * 1.1, 0.016));

  // Twin parallel conveyor guide rails flanking the board top and bottom.
  vec2 rp = vec2(uv.x, abs(uv.y) - 0.56);
  float dRails = bDist(rp, vec2(0.78 * op, railW));

  // Oven tunnel mouth arch frame on the leading (+x) side.
  float mouthX = 0.68;
  float dArch = bDist(vec2(uv.x - mouthX, uv.y), vec2(0.068 * op, 0.66 * op));
  float dSlot = bDist(vec2(uv.x - (mouthX - 0.015), uv.y), vec2(0.042 * op, 0.52 * op));
  float dFrame = max(dArch, -dSlot);

  // Radiant heater aperture glow slit inside the tunnel mouth.
  float dHeater = bDist(vec2(uv.x - (mouthX + 0.015), uv.y), vec2(0.03 * op, 0.5 * op));

  float fRails = mix(fillw(dRails, 0.1), step(dRails, 0.0), hard);
  float fFrame = mix(fillw(dFrame, 0.1), step(dFrame, 0.0), hard);
  float fHeater = mix(fillw(dHeater, 0.1), step(dHeater, 0.0), hard);

  float inkScale = max(1.0, 0.12 / max(railW, 0.006));
  vec3 col = inked(c0, dRails * inkScale);
  float a = fRails;
  col = mix(col, inked(c1, dFrame * inkScale), fFrame);
  a = max(a, fFrame);
  col = mix(col, inked(c2, dHeater * inkScale), fHeater);
  a = max(a, fHeater);

  // Soft warm chamber glow spilling leftward from the oven mouth on soft themes.
  float mouthGlow = soft * EDGE * (0.28 + 0.34 * clamp(p_heat, 0.0, 1.5)) * op * halo(max(dHeater, 0.0), 0.16);
  vec3 outCol = mix(c2, col, a);
  return vec4(outCol, max(a, mouthGlow));
}`,
});
