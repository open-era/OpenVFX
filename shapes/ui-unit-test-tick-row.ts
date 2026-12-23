// Shapes for ui.unit-test-tick-row: recessed bench bar, square assertion tiles with procedural pass ticks,
// scanning light lance, and adaptive pass glow / confirmation brackets.
import { defineShape } from '../core/define.ts';

/** Recessed test bench with per-tile socket wells and a lit bottom progress rail. */
export const tickBench = defineShape({
  name: 'tick-bench',
  about: 'A bevelled horizontal bench bar with recessed square sockets and a progress rail.',
  params: {
    count: 5,
    slot: 0.72,
    side: 0.56,
    bw: 2.0,
    bh: 0.48,
    open: 1,
    progress: 0.5,
    tint: 0.14,
    lightBg: 0,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  if (p_open < 0.16) return vec4(0.0);
  float ratio = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * ratio, uv.y);

  // Outer bench bar scales cleanly on entry and exit.
  float openX = 0.28 + 0.72 * p_open;
  float bw = p_bw * openX;
  float bh = p_bh * p_open;
  float rad = min(bh * 0.28, 0.16);
  float dOuter = sdRoundBox(q, vec2(bw, bh), rad);
  float cov = fill(dOuter);
  if (cov < 0.002) return vec4(0.0);

  // Neutral slate when unrecoloured; vivid tinted bezel when recoloured.
  float lum = dot(c0, VFX_LUMA);
  vec3 baseHue = mix(vec3(max(lum, 0.28)), c0, p_tint);
  float bodyScale = mix(0.36 + 0.30 * p_tint, 0.56 + 0.24 * p_tint, p_lightBg);
  float rimScale = mix(0.66 + 0.30 * p_tint, 0.78 + 0.20 * p_tint, p_lightBg);
  float wellScale = mix(0.18 + 0.18 * p_tint, 0.34 + 0.16 * p_tint, p_lightBg);

  vec3 col = baseHue * bodyScale;

  // Subtle machined top-to-bottom shading and bevel rim.
  float grad = clamp(q.y / max(bh, 1e-4) * 0.5 + 0.5, 0.0, 1.0);
  col = mix(col * 0.82, baseHue * rimScale, grad * 0.42);

  // Crisp inner bevel frame line (softly muted in pixel themes so bench edges stay clean).
  float pixMask = 1.0 - step(0.001, PIXEL);
  float bevelW = max(bh * 0.075, 0.01);
  float bevelMask = stroke(dOuter + bevelW * 1.4, bevelW * 0.65) * pixMask;
  col = mix(col, baseHue * rimScale, bevelMask * 0.62);

  // Recessed square tile sockets (O(1) cell lookup, no loops).
  float slot = max(p_slot * openX, 1e-4);
  float halfSpan = 0.5 * p_count * slot;
  float rawIdx = floor((q.x + halfSpan) / slot);
  float inRow = step(0.0, rawIdx) * step(rawIdx, p_count - 0.5);
  float idx = clamp(rawIdx, 0.0, max(p_count - 1.0, 0.0));
  float cx = -halfSpan + (idx + 0.5) * slot;
  float wellHalf = 0.5 * p_side * 1.06 * p_open;
  float dWell = sdRoundBox(q - vec2(cx, 0.05 * bh), vec2(wellHalf), wellHalf * 0.16);
  float wellMask = fillw(dWell, 0.25) * inRow;
  col = mix(col, baseHue * wellScale, wellMask * 0.88);

  // Thin bottom progress rail that fills left-to-right in c1 as tiles light.
  float railY = -bh * 0.73;
  float railHalfW = halfSpan;
  float railHalfH = max(bh * 0.075, PIXEL * 0.55);
  float dTrack = sdRoundBox(q - vec2(0.0, railY), vec2(railHalfW, railHalfH), railHalfH * 0.5);
  float trackMask = fillw(dTrack, 0.12);
  col = mix(col, baseHue * wellScale * 0.72, trackMask);

  float fillEnd = mix(-railHalfW, railHalfW, clamp(p_progress, 0.0, 1.0));
  float litMask = trackMask * (1.0 - smoothstep(fillEnd - 0.03, fillEnd + 0.03, q.x)) * step(0.005, p_progress);
  col = mix(col, c1, litMask);

  return vec4(inked(col, dOuter), cov);
}`,
});

/** Row of square assertion tiles that flush left-to-right from dark to pass green with crisp checkmarks. */
export const assertionTiles = defineShape({
  name: 'assertion-tiles',
  about: 'A row of square assertion tiles that flush to pass colour in turn with crisp checkmarks and glow.',
  params: {
    count: 5,
    slot: 0.72,
    side: 0.56,
    sweep: 0,
    open: 1,
    glowAmt: 1,
    shimmer: 0,
    popAmt: 1,
    tint: 0.14,
    bevelMix: 0.25,
    lightBg: 0,
    recol: 0,
  },
  glsl: `float sdBox2(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  if (p_open < 0.16) return vec4(0.0);
  float ratio = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * ratio, uv.y);

  float openX = 0.28 + 0.72 * p_open;
  float slot = max(p_slot * openX, 1e-4);
  float halfSpan = 0.5 * p_count * slot;
  float rawIdx = floor((q.x + halfSpan) / slot);
  float idx = clamp(rawIdx, 0.0, max(p_count - 1.0, 0.0));
  float cx = -halfSpan + (idx + 0.5) * slot;

  // Offset slightly above bench centre so bottom progress rail sits clearly beneath.
  vec2 tp = q - vec2(cx, 0.025);

  // Per-tile flush timing (0 unlit .. 1 fully lit).
  float lit = clamp((p_sweep - idx) / 0.80, 0.0, 1.0);
  float pop = 1.0 + 0.13 * p_popAmt * sin(lit * 3.14159265) * (1.0 - 0.35 * lit);
  float hs = 0.5 * p_side * p_open * pop;
  float rad = hs * 0.17;

  float dTile = sdBox2(tp, vec2(hs), rad);
  float bodyCov = fillw(dTile, max(hs, 0.18));

  // Unlit dark face (neutral dark slate unless recoloured).
  float lum = dot(c1, VFX_LUMA);
  vec3 unlitHue = mix(vec3(max(lum, 0.28)), c1, p_tint);
  float unlitScale = mix(0.24 + 0.24 * p_tint, 0.42 + 0.20 * p_tint, p_lightBg);
  vec3 unlitCol = unlitHue * unlitScale;
  float isPix = step(0.001, PIXEL);
  float unlitRim = stroke(dTile + hs * 0.12, max(hs * 0.055, 0.008)) * (1.0 - isPix);
  unlitCol = mix(unlitCol, unlitHue * (unlitScale + 0.22), unlitRim * 0.65);

  // Smooth left-to-right flush wipe across each tile face.
  float nx = tp.x / max(hs, 1e-4);
  float ny = tp.y / max(hs, 1e-4);
  float wipe = smoothstep(nx - 0.42, nx + 0.42, lit * 2.5 - 1.25) * step(0.001, lit);

  // Bright highlight colour: stays clean mint-white on light backdrop when unrecoloured; uses c2 (accent/core) otherwise.
  vec3 cleanHi = mix(c0, vec3(1.0), 0.78);
  vec3 hiCol = mix(c2, cleanHi, p_lightBg * (1.0 - p_recol));

  // Lit tile face: clean pass green (c0) with bevel depth (c1) and subtle bright top sheen.
  vec3 litTop = mix(c0, hiCol, 0.22 * (1.0 - 0.5 * isPix));
  vec3 litBot = mix(c0, c1, p_bevelMix);
  vec3 litCol = mix(litBot, litTop, clamp(ny * 0.5 + 0.5, 0.0, 1.0));

  // Brief bright flush crest as the wavefront passes through the tile.
  float flash = exp(-pow(abs((lit - 0.34) * 4.5), 2.0)) * wipe;
  litCol = mix(litCol, mix(hiCol, c0, 0.3), flash * (0.55 - 0.2 * isPix));

  // All-pass completion diagonal sheen across the finished row.
  float diagPos = (q.x / max(halfSpan, 1e-4)) * 0.5 + 0.5 - ny * 0.08;
  float sheenBand = exp(-pow(abs((diagPos - (p_shimmer * 1.4 - 0.2)) * 7.5), 2.0)) * step(0.005, p_shimmer) * step(p_shimmer, 0.995);
  litCol = mix(litCol, hiCol, sheenBand * (0.52 - 0.22 * isPix) * lit);

  vec3 faceCol = mix(unlitCol, litCol, wipe);

  // Crisp inner highlight bevel on lit tiles (omitted in chunky pixel themes so the green tile body stays vivid).
  float innerW = max(hs * (0.06 + 0.05 * clamp(p_glowAmt, 0.0, 2.0)), 0.008);
  float innerRim = stroke(dTile + innerW * 1.35, innerW * 0.65) * wipe * (1.0 - isPix);
  faceCol = mix(faceCol, mix(hiCol, litTop, 0.35 * (1.0 - 0.7 * p_recol)), innerRim * (0.48 + 0.28 * clamp(p_glowAmt, 0.0, 2.0)));

  // Procedural pass checkmark / tick glyph inside each lit tile.
  vec2 tu = tp / max(hs, 1e-4);
  float tickShow = smoothstep(0.22, 0.78, lit);
  vec2 pA = vec2(-0.40, 0.04);
  vec2 pB = vec2(-0.10, -0.28);
  vec2 pC = vec2(0.42, 0.32);
  float leg1T = clamp(tickShow / 0.45, 0.0, 1.0);
  float leg2T = clamp((tickShow - 0.38) / 0.62, 0.0, 1.0);
  float dLeg1 = sdSeg(tu, pA, mix(pA, pB, leg1T));
  float dLeg2 = leg2T > 0.01 ? sdSeg(tu, pB, mix(pB, pC, leg2T)) : 9.0;
  float dTick = min(dLeg1, dLeg2) * hs;
  float tickW = max(hs * (0.135 - 0.025 * isPix), PIXEL * 0.48);
  float tickMask = fillw(dTick - tickW, max(hs * 0.32, 0.08)) * step(0.05, tickShow) * wipe;
  // Keep checkmark crisp even on 1-colour recolours where accent is close to primary, while preserving pure c2 in multi-colour lists.
  float contrastDiff = length(hiCol - c0);
  vec3 tickCol = mix(hiCol, vec3(1.0), (1.0 - smoothstep(0.16, 0.48, contrastDiff)) * 0.68 + 0.12 * (1.0 - p_lightBg) * (1.0 - p_recol));
  faceCol = mix(faceCol, tickCol, tickMask * 0.96);

  // Outer pass halo around lit tiles (soft glow in soft themes; solid rim in toon; clean solid pixels in pixel themes — never fractional alpha).
  float haloR = hs * (0.38 + 0.40 * p_glowAmt);
  float edgeGuard = (1.0 - smoothstep(0.80, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.78, 1.0, abs(uv.y)));
  float softHalo = EDGE * 0.50 * clamp(p_glowAmt, 0.0, 2.2) * lit * halo(max(dTile, 0.0), max(haloR, 0.05)) * edgeGuard;
  float flatRimW = max(hs * (0.045 + 0.06 * clamp(p_glowAmt, 0.0, 2.0)), PIXEL * 0.52);
  float toonRim = (1.0 - step(0.2, EDGE)) * (1.0 - isPix) * step(0.35, lit) * stroke(dTile - flatRimW * 0.85, flatRimW * 0.55) * step(0.45, p_glowAmt);
  float pixRim = isPix * step(0.35, lit) * step(1.35, p_glowAmt) * stroke(dTile - PIXEL * 0.55, PIXEL * 0.45);
  float flatRim = max(toonRim, pixRim);

  // Guard ink outline on small tiles so it stays crisp and never turns tiles all-ink.
  float inkD = dTile * max(1.0, 0.14 / max(hs, 1e-4));
  vec3 bodyInked = inked(faceCol, inkD);

  vec3 outCol = mix(mix(c0, hiCol, 0.22 + 0.25 * p_recol), bodyInked, clamp(bodyCov, 0.0, 1.0));
  if (flatRim > 0.01 && bodyCov < 0.5) {
    outCol = mix(c0, hiCol, 0.35 + 0.55 * p_recol);
  }
  float outA = max(bodyCov, max(softHalo, flatRim));
  return vec4(outCol, clamp(outA, 0.0, 1.0));
}`,
});

/** Thin optical scanning lance at the leading edge of the running light beam. */
export const runnerLance = defineShape({
  name: 'runner-lance',
  about: 'A sharp optical scanner needle and diamond glint riding the leading edge of a light sweep.',
  params: {
    width: 1,
    open: 1,
    lightBg: 0,
    recol: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open < 0.05) return vec4(0.0);
  float ratio = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * ratio, uv.y);

  // Crisp vertical scanner bar + diamond optical flare (kept well inside the quad so glow never clips borders).
  float barW = max(0.052 * p_width * p_open, PIXEL * 0.65);
  float barH = 0.50 * p_open;
  vec2 bd = abs(q) - vec2(barW, barH);
  float dBar = length(max(bd, 0.0)) + min(max(bd.x, bd.y), 0.0);

  float diaR = (0.15 + 0.06 * p_width) * p_open;
  float dDia = (abs(q.x) * 0.85 + abs(q.y) * 1.15 - diaR) * 0.7071;

  float d = min(dBar, dDia);
  float cov = fillw(d, 0.30);
  float edgeGuard = (1.0 - smoothstep(0.76, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.76, 1.0, abs(uv.y)));
  float glowA = EDGE * 0.65 * p_open * halo(max(d, 0.0), 0.30 * p_open + 0.04) * edgeGuard;
  float hot = fillw(dDia + diaR * 0.38, 0.18);

  vec3 coreCol = mix(c1, mix(c0, vec3(1.0), 0.72), p_lightBg * (1.0 - p_recol));
  vec3 col = mix(c0, coreCol, clamp(hot * 0.85 + 0.22, 0.0, 1.0));
  float inkD = d * max(1.0, 0.12 / max(barW, 1e-4));
  vec3 finalCol = mix(c0, inked(col, inkD), cov);
  return vec4(finalCol, clamp(max(cov, glowA), 0.0, 1.0));
}`,
});

/** Pass luminescence wash behind the row (soft pool in soft themes; crisp confirmation brackets in flat themes). */
export const passGlow = defineShape({
  name: 'pass-glow',
  about: 'An expanding horizontal pass glow behind the tile row, drawn as crisp brackets and rail in flat themes.',
  params: {
    bw: 2.0,
    bh: 0.56,
    progress: 0.5,
    glowAmt: 1,
    open: 1,
    pulse: 0,
    recol: 0,
  },
  glsl: `float sdBoxG(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  if (p_open < 0.16) return vec4(0.0);
  float ratio = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * ratio, uv.y);

  float prog = clamp(p_progress, 0.0, 1.0);
  float openX = 0.28 + 0.72 * p_open;
  float bw = p_bw * openX;
  float bh = p_bh * p_open;

  if (EDGE > 0.2) {
    // Soft themes: lush horizontal pass glow expanding along the lit section of the row.
    float leftX = -bw;
    float rightX = mix(-bw, bw, prog);
    float cx = 0.5 * (leftX + rightX);
    float hx = max(0.5 * (rightX - leftX), 0.08 * bw);
    float d = sdBoxG(q - vec2(cx, 0.0), vec2(hx, bh * 0.45), bh * 0.22);
    float spread = (0.34 + 0.26 * p_glowAmt + 0.14 * p_pulse) * p_open;
    float edgeGuard = (1.0 - smoothstep(0.78, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.74, 1.0, abs(uv.y)));
    float h = halo(max(d, 0.0), max(spread, 0.08)) * edgeGuard;
    float strength = (0.28 + 0.24 * clamp(p_glowAmt, 0.0, 2.2) + 0.22 * p_pulse) * p_open * smoothstep(0.0, 0.12, prog);
    float edgeT = clamp(max(d, 0.0) / max(spread, 0.08), 0.0, 1.0);
    vec3 col = mix(mix(c0, c2, 0.22 * p_pulse + 0.18 * p_recol), c1, edgeT * 0.72);
    return vec4(col, clamp(h * strength, 0.0, 0.92));
  }

  // Flat themes (toon / pixel): crisp hard-edged confirmation underline + framing end brackets.
  float thick = max(0.055 * (0.7 + 0.35 * clamp(p_glowAmt, 0.0, 2.2)) * p_open, PIXEL * 0.75);
  float barY = -bh * 0.96;
  float leftX = -bw;
  float rightX = mix(-bw, bw, prog);
  float cx = 0.5 * (leftX + rightX);
  float hx = max(0.5 * (rightX - leftX), 0.02);
  float dLine = sdBoxG(q - vec2(cx, barY), vec2(hx, thick * 0.72), thick * 0.25);

  float brX = bw + thick * 1.9 + 0.06 * p_pulse;
  float brH = bh * (0.74 + 0.12 * p_pulse);
  float brArm = 0.20 * p_open;
  float dLeftV = sdBoxG(q - vec2(-brX, 0.0), vec2(thick * 0.65, brH), thick * 0.2);
  float dLeftT = sdBoxG(q - vec2(-brX + brArm * 0.5, brH), vec2(brArm * 0.5, thick * 0.6), thick * 0.2);
  float dLeftB = sdBoxG(q - vec2(-brX + brArm * 0.5, -brH), vec2(brArm * 0.5, thick * 0.6), thick * 0.2);
  float dLeft = min(dLeftV, min(dLeftT, dLeftB));

  float dRightV = sdBoxG(q - vec2(brX, 0.0), vec2(thick * 0.65, brH), thick * 0.2);
  float dRightT = sdBoxG(q - vec2(brX - brArm * 0.5, brH), vec2(brArm * 0.5, thick * 0.6), thick * 0.2);
  float dRightB = sdBoxG(q - vec2(brX - brArm * 0.5, -brH), vec2(brArm * 0.5, thick * 0.6), thick * 0.2);
  float dRight = min(dRightV, min(dRightT, dRightB));

  float dBr = prog > 0.85 ? min(dLeft, dRight) : dLeft;
  float dAll = min(dLine, dBr);
  float cov = fillw(dAll, 0.25);
  vec3 brCol = mix(c0, c2, p_recol);
  vec3 lineCol = mix(c1, c2, p_recol * 0.85);
  vec3 flatCol = mix(brCol, lineCol, step(dLine, dBr - 0.001));
  float inkD = dAll * max(1.0, 0.14 / max(thick, 1e-4));
  return vec4(inked(flatCol, inkD), cov * smoothstep(0.0, 0.08, prog));
}`,
});
