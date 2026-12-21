// Logic gate chain flow shapes: a bevelled phenolic circuit plate carrying a painted D-shaped
// AND gate symbol with brass rivets and terminal pads, plus a luminous coincidence core overlay.
import { defineShape } from '../core/define.ts';

/**
 * Chamfered phenolic board plate with brass border, corner mounting rivets, terminal pins,
 * and painted D-shaped AND gate symbol that warms up as coincidence glow rises.
 * c0 = phenolic plate body (secondary), c1 = brass frame / rivets / pins (accent),
 * c2 = painted AND gate glyph & leads (primary).
 */
export const phenolicGatePlate = defineShape({
  name: 'phenolic-gate-plate',
  about: 'A chamfered phenolic circuit plate carrying corner rivets, dual input pins, output pin and a painted D-shaped AND gate symbol.',
  params: { lit: 0.5, glow: 1, open: 1, bloom: 1, trim: 0 },
  thin: '',
  glsl: `float sdSegGate(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdAndGate(vec2 p, float sc) {
  vec2 q = p / max(sc, 0.05);
  vec2 rb = abs(q - vec2(-0.12, 0.0)) - vec2(0.16, 0.28);
  float dRect = length(max(rb, 0.0)) + min(max(rb.x, rb.y), 0.0);
  float dCirc = length(q - vec2(0.04, 0.0)) - 0.28;
  return min(dRect, dCirc) * sc;
}
vec4 shape(vec2 uv) {
  if (p_open < 0.02) return vec4(0.0);
  float op = clamp(p_open, 0.0, 1.0);
  float lit = clamp(p_lit, 0.0, 1.0);
  float seedA = fract(PLAY * 11.73) * 5.0;

  // Chamfered rectangular phenolic board plate, inset generously inside [-1, 1] so bloom never clips.
  vec2 halfBox = vec2(0.70, 0.58) * op;
  float bevel = 0.08 * op;
  vec2 q = abs(uv) - (halfBox - vec2(bevel));
  float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - bevel;

  float plateFill = fill(dBox);
  float softHalo = EDGE * 0.32 * p_bloom * (0.45 + 0.55 * lit * clamp(p_glow, 0.0, 2.0)) * halo(max(dBox, 0.0), 0.16) * op;
  if (plateFill < 0.002 && softHalo < 0.002) return vec4(0.0);

  // Subtle phenolic fibre grain across the board surface (always follows c0).
  float weave = vnoise(vec2(uv.x * 16.0 + seedA, uv.y * 5.0)) * 0.5 + vnoise(vec2(uv.x * 4.5, uv.y * 14.0 + seedA)) * 0.5;
  float vig = clamp(length(uv / max(halfBox, vec2(0.05))), 0.0, 1.2);
  vec3 boardCol = c0 * (0.64 + 0.22 * weave + 0.16 * (1.0 - vig * 0.6));
  // Subtle warm lift across the centre of the plate when the AND gate ignites.
  boardCol = mix(boardCol, mix(c0, c2, 0.45), lit * 0.32 * (1.0 - smoothstep(0.0, 0.65 * op, length(uv))));

  // Inset brass bevel frame around the phenolic plate.
  float frameW = max(0.028 * op, PIXEL * 0.62);
  float dFrame = abs(dBox + 0.055 * op) - frameW * 0.5;
  float frameM = fillw(dFrame, max(frameW * 2.4, 0.06)) * plateFill;

  // Four corner brass mounting rivets.
  vec2 rOff = vec2(0.54, 0.43) * op;
  float dRiv = length(abs(uv) - rOff) - max(0.044 * op, PIXEL * 1.15);
  float rivM = fillw(dRiv, 0.09) * plateFill;

  // Two left input terminal pads and one right output terminal pad.
  float pinR = max(0.058 * op, PIXEL * 1.25);
  float dInTop = length(uv - vec2(-0.56, 0.20) * op) - pinR;
  float dInBot = length(uv - vec2(-0.56, -0.20) * op) - pinR;
  float dOutPin = length(uv - vec2(0.56, 0.0) * op) - pinR * 1.08;
  float dPins = min(dOutPin, min(dInTop, dInBot));
  float pinsM = fillw(dPins, 0.11) * plateFill;

  // Internal copper leads from terminal pads into the D-shaped AND gate symbol.
  float leadW = max(0.026 * op, PIXEL * 1.1);
  float dLeadT = sdSegGate(uv, vec2(-0.54, 0.20) * op, vec2(-0.26, 0.17) * op) - leadW;
  float dLeadB = sdSegGate(uv, vec2(-0.54, -0.20) * op, vec2(-0.26, -0.17) * op) - leadW;
  float dLeadO = sdSegGate(uv, vec2(0.32, 0.0) * op, vec2(0.54, 0.0) * op) - leadW;
  float dLeads = min(dLeadO, min(dLeadT, dLeadB));
  float leadsM = fillw(dLeads, 0.08) * plateFill;

  // Painted D-shaped AND gate symbol in the centre of the plate.
  float dAnd = sdAndGate(uv, op);
  float symW = max(0.042 * op, PIXEL * 0.72);
  float dSymStroke = abs(dAnd) - symW;
  float symFillM = fillw(dAnd, 0.12) * plateFill;
  float symStrokeM = fillw(dSymStroke, max(symW * 2.2, 0.08)) * plateFill;

  // Composite board -> frame/rivets -> darkened gate well -> bright painted leads & AND outline -> pins.
  vec3 col = mix(boardCol, c1, max(frameM * 0.72, rivM * 0.92));
  // Recessed painted gate interior: deep tint when idle, glowing primary/accent when both inputs match.
  vec3 wellCol = mix(c0 * 0.48, mix(c2, c1, 0.38), lit * 0.82);
  col = mix(col, wellCol, symFillM * 0.88);
  vec3 paintCol = mix(c2, mix(c2, c1, 0.45), lit * 0.75);
  col = mix(col, paintCol, max(leadsM * 0.88, symStrokeM * 0.96));
  col = mix(col, mix(c1, c2, lit * 0.4), pinsM * 0.96);

  float a = max(plateFill, p_trim > 0.5 ? 0.0 : softHalo);
  vec3 edgeCol = mix(c0 * 0.56, c1 * 0.45, 0.25);
  vec3 body = p_trim > 0.5 ? edgeCol : col;
  vec3 finalCol = mix(c2, inked(body, dBox), clamp(plateFill / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Luminous coincidence glow overlay for the painted AND gate symbol: stays subtle when inputs are
 * out of sync and blazes brightly when both inputs coincide within the beat.
 * c0 = hot core lamp glyph (core), c1 = main signal glow (primary), c2 = outer coincidence aura (accent).
 */
export const andGateCoreGlow = defineShape({
  name: 'and-gate-core-glow',
  about: 'Luminous D-shaped AND gate lamp overlay that flares brightly when both inputs arrive in coincidence.',
  params: { lit: 0.6, glow: 1, open: 1, pulse: 0, bloom: 1 },
  thin: '',
  glsl: `float sdAndCore(vec2 p, float sc) {
  vec2 q = p / max(sc, 0.05);
  vec2 rb = abs(q - vec2(-0.12, 0.0)) - vec2(0.16, 0.28);
  float dRect = length(max(rb, 0.0)) + min(max(rb.x, rb.y), 0.0);
  float dCirc = length(q - vec2(0.04, 0.0)) - 0.28;
  return min(dRect, dCirc) * sc;
}
vec4 shape(vec2 uv) {
  if (p_open < 0.02) return vec4(0.0);
  float op = clamp(p_open, 0.0, 1.0);
  float g = clamp(p_glow, 0.0, 2.0);
  float lit = clamp(p_lit, 0.0, 1.0);
  float level = clamp(0.18 + 0.82 * lit, 0.0, 1.0);

  // Inner lit AND symbol scaled subtly with lit strength so flat themes read the pulse cleanly by size!
  float sc = op * (0.76 + 0.24 * level);
  float dAnd = sdAndCore(uv, sc);
  float lineW = max((0.028 + 0.036 * level * min(g, 1.4)) * op, PIXEL * 0.62);
  float dStroke = abs(dAnd) - lineW;
  float strokeA = fillw(dStroke, max(lineW * 2.2, 0.06));

  // Inner filament lamp core inside the D-body: varies by radius in flat/pixel themes (never mid-alpha dither).
  float innerR = (0.04 + 0.135 * lit) * op;
  float dInner = length(uv - vec2(-0.02, 0.0) * op) - innerR;
  float innerFill = fillw(dInner, 0.1);
  float innerA = EDGE < 0.2 ? innerFill * step(0.24, lit) : innerFill * (0.4 + 0.6 * lit);

  // Expanding coincidence ring around the symbol when both inputs lock (fades inside quad bounds).
  float ringRad = (0.34 + 0.36 * clamp(p_pulse, 0.0, 1.0)) * op;
  float ringW = max(0.038 * (1.0 - 0.72 * clamp(p_pulse, 0.0, 1.0)) * op * lit, 0.0);
  float dRing = abs(length(uv) - ringRad) - ringW;
  float ringFade = 1.0 - smoothstep(0.68, 0.94, length(uv));
  float ringA = ringW > 0.006 ? fillw(dRing, 0.08) * (EDGE < 0.2 ? step(0.4, ringFade) : ringFade) : 0.0;

  // Soft lamp bloom in soft themes only; crisp solid shapes in flat/pixel themes.
  float bloomA = EDGE * p_bloom * min(g, 1.8) * (0.28 + 0.62 * lit) * halo(max(dAnd, 0.0), 0.26) * (1.0 - smoothstep(0.75, 0.98, length(uv)));

  float solidA = max(strokeA, max(innerA, ringA));
  float a = EDGE < 0.2 ? solidA : max(solidA * (0.65 + 0.35 * level), bloomA);
  if (a < 0.002) return vec4(0.0);

  vec3 col = mix(c2, c1, clamp(strokeA + ringA * 0.5, 0.0, 1.0));
  col = mix(col, c0, clamp(innerA * 0.92 + strokeA * lit * 0.58, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
