// Shapes for light.digital-thermometer-beep-glow: a sleek digital thermometer casing,
// sequential seven-segment LCD readout with per-segment afterglow, backlight halo, and beep pulse.
import { defineShape } from '../core/define.ts';

/**
 * Rounded handheld digital thermometer casing with tapered stainless probe tip on the left,
 * recessed backlit LCD display window in the centre, and power button + speaker grille on the right.
 * c0: thermometer body & bezel (secondary), c1: LCD backlight panel & metallic sheen (primary),
 * c2: glass reflection & button rim highlight (core).
 */
export const thermometerCase = defineShape({
  name: 'thermometer-case',
  about:
    'A handheld digital thermometer housing with a tapered left probe tip, recessed LCD window, and right speaker grille. ' +
    'c0 is the casing body, c1 the LCD backlight panel, c2 the glossy bevel highlight.',
  params: {
    backlight: 1,
    fillHue: 0.5,
    solid: 0,
    chunk: 1,
    lockFlash: 0,
  },
  thin: '',
  glsl: `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 caseOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Quad aspect is ~2.1:1; work in stretched round coordinates matching the quad's proportions.
  vec2 p = vec2(uv.x * ASPECT, uv.y);

  // Main rounded handheld casing from x = -0.68 to +1.46, y = -0.56 to +0.56.
  float dMain = sdRoundBox(p - vec2(0.36, 0.0), vec2(1.08, 0.54), 0.40);
  // Tapered probe collar & metal sensor tip extending left from x = -0.64 to -1.66.
  float tipT = clamp((-0.62 - p.x) / 1.02, 0.0, 1.0);
  float tipHalfH = mix(0.28, 0.095, tipT);
  float dProbe = max(abs(p.y) - tipHalfH, max(-1.64 - p.x, p.x + 0.56));
  // Smooth rounded probe tip cap at x = -1.62.
  float dTipCap = length(p - vec2(-1.62, 0.0)) - 0.098;
  float dBody = min(dMain, min(dProbe, dTipCap));

  float bodyMask = fillw(dBody, 0.45);
  float probeMask = fillw(min(dProbe, dTipCap), 0.35) * step(p.x, -0.66);
  float tipCapMask = fillw(dTipCap, 0.25);

  // Subtle top-down plastic shell shading (keeps c0 chroma vivid in flat styles for clean recolouring).
  float topLight = clamp(0.55 + 0.45 * (p.y / 0.54), 0.0, 1.0);
  float topBand = mix(topLight, floor(topLight * 2.5 + 0.3) / 2.5, S * 0.75);
  vec3 shellCol = mix(c0 * mix(0.72, 0.88, S), mix(c0, c2, 0.24), topBand * 0.68);
  // Metallic sensor tip on the left end.
  vec3 probeCol = mix(c0 * 0.78, mix(c1, c2, 0.52), 0.40 + 0.46 * topBand);
  probeCol = mix(probeCol, c2, tipCapMask * 0.65);
  vec3 bodyCol = mix(shellCol, probeCol, probeMask);

  // Recessed LCD display bezel frame & deep-contrast backlit glass window in the middle.
  float dBezel = sdRoundBox(p - vec2(0.14, 0.0), vec2(0.78, 0.39), 0.09);
  float dGlass = sdRoundBox(p - vec2(0.14, 0.0), vec2(0.71, 0.33), 0.06);
  float bezelMask = fillw(dBezel, 0.35);
  float glassMask = fillw(dGlass, 0.3);

  // Bezel recessed shadow ring.
  vec3 bezelCol = c0 * mix(0.32, 0.48, S);
  // Deep-contrast backlit LCD glass interior so lit 7-segment bars pop sharply in neon, toon & pixel.
  float bl = clamp(p_backlight, 0.25, 2.0);
  float glassGrad = 1.0 - 0.38 * length((p - vec2(0.14, 0.0)) / vec2(0.74, 0.36));
  vec3 lcdDark = mix(c0 * mix(0.22, 0.38, S), c1 * 0.24, 0.38);
  vec3 lcdLit = mix(c0 * mix(0.36, 0.52, S), c1 * mix(0.46, 0.54, S), clamp(0.42 + 0.16 * bl, 0.3, 0.72));
  vec3 glassCol = mix(lcdDark, lcdLit, clamp(glassGrad * (0.38 + 0.32 * bl), 0.18, 0.88));
  glassCol = mix(glassCol, c2, clamp(p_lockFlash * 0.26, 0.0, 0.3));
  // Subtle diagonal glass specular reflection across upper-left corner of the LCD window.
  float diag = smoothstep(0.22, 0.46, (p.y - (p.x - 0.14) * 0.32)) * glassMask;
  glassCol = mix(glassCol, c2, diag * 0.15 * (1.0 - S * 0.4));

  // Small circular power button & 3 speaker pinhole dots on the right end of the casing.
  float dBtn = length(p - vec2(1.14, 0.10)) - 0.14;
  float btnMask = fillw(dBtn, 0.28);
  float btnRing = stroke(dBtn, max(0.024 * p_chunk, 0.75 * px));
  vec3 btnCol = mix(c1 * 0.88, c2, 0.32 + p_lockFlash * 0.5);

  // Three tiny speaker grille dots tucked below the power button.
  float dDot0 = length(p - vec2(1.05, -0.18)) - 0.036;
  float dDot1 = length(p - vec2(1.14, -0.18)) - 0.036;
  float dDot2 = length(p - vec2(1.23, -0.18)) - 0.036;
  float dotMask = fillw(min(dDot0, min(dDot1, dDot2)), 0.2);

  // Composite casing -> bezel -> LCD glass -> button & speaker dots.
  vec4 outCol = vec4(inked(bodyCol, dBody), bodyMask);
  outCol = caseOver(vec4(bezelCol, bezelMask), outCol);
  outCol = caseOver(vec4(glassCol, glassMask), outCol);
  outCol = caseOver(vec4(btnCol, btnMask), outCol);
  outCol = caseOver(vec4(c2, btnRing * 0.75), outCol);
  outCol = caseOver(vec4(mix(c0 * 0.28, c2, p_lockFlash * 0.85), dotMask), outCol);

  return outCol;
}`,
});

/**
 * Three chamfered seven-segment LCD digits ("36.8") + decimal dot + degree ring lighting up
 * one by one from left to right, each leaving a luminous afterglow that fades as the display settles.
 * c0: primary segment colour, c1: accent segment colour (blended via fillHue), c2: hot ignition core.
 */
export const sevenSegDisplay = defineShape({
  name: 'seven-seg-display',
  about:
    'Seven-segment LCD readout ("36.8") whose bars ignite one by one from left to right with per-segment afterglow. ' +
    'c0 and c1 blend via fillHue, c2 is the ignition core highlight.',
  params: {
    progress: 0.5,
    afterglow: 1,
    fillHue: 0.5,
    thick: 1,
    settle: 0,
    solid: 0,
    chunk: 1,
  },
  thin: '',
  glsl: `
float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
// Evaluates one 7-segment bar: updates ghost mask, lit core mask, and ignition afterglow intensity.
void addBar(
  vec2 p, vec2 a, vec2 b, float r, float ord, float prog, float decay, float settleFade, float S, float glowR,
  inout float ghost, inout float lit, inout float bloom, inout float surge
) {
  float d = sdSeg(p, a, b, r);
  float m = fillw(d, 0.25);
  ghost = max(ghost, m);
  if (ord >= 0.0) {
    float tOn = ord / 19.5;
    float on = smoothstep(tOn - 0.018, tOn + 0.025, prog);
    float age = max(prog - tOn, 0.0);
    float flash = exp(-age * decay) * smoothstep(tOn - 0.012, tOn + 0.022, prog) * settleFade;
    lit = max(lit, m * on);
    surge = max(surge, m * flash);
    float h = (1.0 - S) * EDGE * halo(max(d, 0.0), glowR) * on * (0.28 + 0.92 * flash);
    bloom = max(bloom, h);
  }
}
// Evaluates all 7 segments of one digit centred at origin of local space dp (width ~0.28, height ~0.40).
// ordsA..G: ignition order 0..18, or -1.0 if unlit ghost segment.
void evalDigit(
  vec2 dp, float r, float oA, float oB, float oC, float oD, float oE, float oF, float oG,
  float prog, float decay, float settleFade, float S, float glowR,
  inout float ghost, inout float lit, inout float bloom, inout float surge
) {
  float hw = 0.105;
  float hh = 0.195;
  float gap = 0.032;
  // a: top, b: top-right, c: bot-right, d: bottom, e: bot-left, f: top-left, g: middle
  addBar(dp, vec2(-hw + gap, hh), vec2(hw - gap, hh), r, oA, prog, decay, settleFade, S, glowR, ghost, lit, bloom, surge);
  addBar(dp, vec2(hw, hh - gap), vec2(hw, gap), r, oB, prog, decay, settleFade, S, glowR, ghost, lit, bloom, surge);
  addBar(dp, vec2(hw, -gap), vec2(hw, -hh + gap), r, oC, prog, decay, settleFade, S, glowR, ghost, lit, bloom, surge);
  addBar(dp, vec2(-hw + gap, -hh), vec2(hw - gap, -hh), r, oD, prog, decay, settleFade, S, glowR, ghost, lit, bloom, surge);
  addBar(dp, vec2(-hw, -gap), vec2(-hw, -hh + gap), r, oE, prog, decay, settleFade, S, glowR, ghost, lit, bloom, surge);
  addBar(dp, vec2(-hw, hh - gap), vec2(-hw, gap), r, oF, prog, decay, settleFade, S, glowR, ghost, lit, bloom, surge);
  addBar(dp, vec2(-hw + gap, 0.0), vec2(hw - gap, 0.0), r, oG, prog, decay, settleFade, S, glowR, ghost, lit, bloom, surge);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 p = vec2(uv.x * ASPECT, uv.y);

  // Align inside the thermometer's LCD glass window centred at (0.14, 0.0).
  vec2 lcd = p - vec2(0.14, 0.0);
  // Slight authentic LCD italic slant.
  lcd.x -= lcd.y * 0.08;

  float barR = max(0.025 * clamp(p_thick, 0.55, 1.6) * mix(1.0, 1.05, S), 0.7 * px);
  float ag = clamp(p_afterglow, 0.2, 2.0);
  float decay = mix(8.5, 2.6, clamp((ag - 0.25) / 1.75, 0.0, 1.0));
  float settleFade = 1.0 - clamp(p_settle, 0.0, 1.0) * 0.78;
  float glowR = (0.05 + 0.06 * ag) * (0.65 + 0.35 * settleFade);
  float prog = clamp(p_progress, 0.0, 1.25);

  float ghost = 0.0;
  float lit = 0.0;
  float bloom = 0.0;
  float surge = 0.0;

  // Digit 1 ("3"): segments a(0), b(1), g(2), c(3), d(4) — e, f remain faint LCD ghosts.
  evalDigit(lcd - vec2(-0.42, 0.0), barR, 0.0, 1.0, 3.0, 4.0, -1.0, -1.0, 2.0, prog, decay, settleFade, S, glowR, ghost, lit, bloom, surge);

  // Digit 2 ("6"): segments a(5), f(6), g(7), e(8), c(9), d(10) — b remains faint LCD ghost.
  evalDigit(lcd - vec2(-0.05, 0.0), barR, 5.0, -1.0, 9.0, 10.0, 8.0, 6.0, 7.0, prog, decay, settleFade, S, glowR, ghost, lit, bloom, surge);

  // Decimal dot (11) between digit 2 and digit 3.
  float dDot = length(lcd - vec2(0.145, -0.18)) - barR * 1.18;
  float dotM = fillw(dDot, 0.25);
  ghost = max(ghost, dotM);
  float tDot = 11.0 / 19.5;
  float dotOn = smoothstep(tDot - 0.018, tDot + 0.025, prog);
  float dotFlash = exp(-max(prog - tDot, 0.0) * decay) * smoothstep(tDot - 0.012, tDot + 0.022, prog) * settleFade;
  lit = max(lit, dotM * dotOn);
  surge = max(surge, dotM * dotFlash);
  bloom = max(bloom, (1.0 - S) * EDGE * halo(max(dDot, 0.0), glowR) * dotOn * (0.28 + 0.92 * dotFlash));

  // Digit 3 ("8"): segments a(12), f(13), b(14), g(15), e(16), c(17), d(18).
  evalDigit(lcd - vec2(0.35, 0.0), barR, 12.0, 14.0, 17.0, 18.0, 16.0, 13.0, 15.0, prog, decay, settleFade, S, glowR, ghost, lit, bloom, surge);

  // Tiny degree symbol ring at top-right of digit 3 (19).
  float dDeg = abs(length(lcd - vec2(0.57, 0.145)) - 0.048) - barR * 0.68;
  float degM = fillw(dDeg, 0.25);
  ghost = max(ghost, degM);
  float tDeg = 18.5 / 19.5;
  float degOn = smoothstep(tDeg - 0.018, tDeg + 0.025, prog);
  lit = max(lit, degM * degOn);
  bloom = max(bloom, (1.0 - S) * EDGE * halo(max(dDeg, 0.0), glowR * 0.75) * degOn * 0.65);

  // Fill colour controlled by fillHue (0 -> c0 primary, 1 -> c1 accent), surging toward c2 core on ignition.
  float hMix = clamp(p_fillHue, 0.0, 1.0);
  vec3 segBase = mix(c0, c1, mix(hMix, 0.22 + 0.78 * hMix, S));
  vec3 glowTint = mix(c1, c0, hMix * 0.65);
  vec3 ghostCol = mix(c0, c1, 0.5) * 0.34;
  vec3 litCol = mix(segBase, c2, clamp(0.22 + surge * 0.72 * clamp(ag, 0.4, 1.4), 0.0, 0.96));

  // Soft themes: faint unlit ghost bars + bright lit segments + trailing afterglow bloom.
  float ghostA = ghost * (1.0 - lit) * mix(0.24, 0.0, S);
  float a = clamp(max(lit, max(ghostA, bloom * clamp(ag * 0.85, 0.25, 1.35))), 0.0, 1.0);
  vec3 col = mix(glowTint, ghostCol, clamp(ghostA * 2.5, 0.0, 1.0));
  col = mix(col, litCol, clamp(lit * 1.15, 0.0, 1.0));

  return vec4(col, a);
}`,
});

/**
 * Backlit rectangular LCD glow halo radiating gently past the thermometer bezel.
 * c0: primary backlight, c1: accent fringe, c2: inner bright rim.
 */
export const lcdBacklight = defineShape({
  name: 'lcd-backlight',
  about:
    'A soft rectangular LCD backlight halo around the thermometer display. ' +
    'c0 is the main backlight, c1 the accent outer rim, c2 the inner core.',
  params: {
    strength: 1,
    fillHue: 0.5,
    scanX: 0,
    solid: 0,
    chunk: 1,
    pad: 1.42,
  },
  thin: '',
  glsl: `
float sdBox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float pad = max(p_pad, 1.0);
  // Scale by pad so the taller quad gives generous headroom above/below the casing with zero edge clip.
  vec2 p = vec2(uv.x * ASPECT, uv.y) * pad;

  // Soft halo radiating out from the LCD window at (0.14, 0.0).
  float dWin = sdBox2(p - vec2(0.14, 0.0), vec2(0.74, 0.34), 0.10);
  float edgeFadeX = 1.0 - smoothstep(0.72, 0.98, abs(uv.x));
  float edgeFadeY = 1.0 - smoothstep(0.68, 0.98, abs(uv.y));
  float quadGuard = edgeFadeX * edgeFadeY;
  float st = clamp(p_strength, 0.2, 2.0);
  float haloOut = halo(max(dWin, 0.0), 0.52 + 0.22 * st) * quadGuard;
  // Subtle glow concentration tracking the active left-to-right segment climb.
  float scanGlow = exp(-pow(abs((p.x - p_scanX) / 0.38), 2.0)) * halo(max(dWin, 0.0), 0.42) * quadGuard;

  float softA = clamp((haloOut * 0.54 + scanGlow * 0.42) * st, 0.0, 0.88);
  vec3 softCol = mix(c0, c1, clamp(p_fillHue * 0.65 + 0.22, 0.0, 0.92));
  softCol = mix(softCol, c2, clamp(scanGlow * 0.52, 0.0, 0.72));

  // Flat themes (toon / pixel): crisp opaque backlit glow frame brackets around the thermometer casing.
  float brW = max(0.088 * clamp(st, 0.55, 1.35), 1.45 * px * pad);
  float dFrame = abs(sdBox2(p - vec2(0.24, 0.0), vec2(1.08, 0.66), 0.22)) - brW * 0.5;
  // Crisp top/bottom accent glow bars outside the casing so the backlight reads boldly in toon & pixel.
  float barMask = step(0.14, abs(p.y)) * (1.0 - step(0.98, abs(p.x - 0.24)));
  float flatA = fillw(dFrame, 0.35) * barMask;
  vec3 flatCol = mix(c1, c0, clamp((1.0 - p_fillHue) * 0.18, 0.0, 0.22));
  flatCol = inked(flatCol, dFrame * 2.6);

  return vec4(mix(softCol, flatCol, S), mix(softA, flatA, S));
}`,
});

/**
 * Confirmation beep ring pulsing outward from the thermometer speaker grille when the readout locks.
 * c0: beep ring (accent), c1: bright core flare (core), c2: trailing tint (primary).
 */
export const beepPulse = defineShape({
  name: 'beep-pulse',
  about:
    'A crisp concentric beep-confirmation ring around the thermometer speaker. ' +
    'c0 is the accent ring, c1 the core flare, c2 the trailing primary edge.',
  params: {
    radius: 0.5,
    width: 0.12,
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float w = max(p_width, 0.0);
  float wOn = step(mix(1e-4, 0.75 * px, S), w);
  float d = abs(r - p_radius) - w * 0.5;
  float softA = max(fill(d), (1.0 - S) * EDGE * 0.65 * halo(max(d, 0.0), w * 1.8 + 0.03));
  float flatA = stroke(r - p_radius, max(w * 0.5, 0.75 * PIXEL));
  float a = mix(softA, flatA, S) * wOn;
  float t = clamp((r - p_radius) / max(w, 1e-3) + 0.5, 0.0, 1.0);
  vec3 col = mix(c2, c0, mix(t, 0.65 + 0.35 * t, S));
  col = mix(col, c1, (1.0 - abs(t - 0.5) * 2.0) * 0.55);
  float inkD = d * max(1.0, 0.12 / max(w, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
