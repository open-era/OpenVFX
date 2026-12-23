// Custom shapes for ui.damage-number-float: a ruled brass ledger column frame with row ticks and index
// rivets, plus a crisp brass click stamp bar that flashes on every upward column nudge.
import { defineShape } from '../core/define.ts';

/**
 * Ruled vertical brass ledger column frame: twin side margin brackets with notched horizontal row ticks,
 * top/bottom brass corner studs, and a travelling detent highlight marking each upward tally step.
 * c0 is the ruled margin body, c1 the active brass brackets and corner studs, c2 the click-detent notch highlight.
 */
export const brassLedgerRail = defineShape({
  name: 'brass-ledger-rail',
  about: 'A ruled vertical brass ledger frame with row tick notches and corner index studs flanking stacked figures.',
  params: { rows: 3, width: 0.055, detent: 0, spanX: 0.82, spanY: 0.84 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, 0.0);
  if (w <= 0.0005) return vec4(0.0);

  float sx = clamp(p_spanX, 0.35, 0.9);
  float sy = clamp(p_spanY, 0.35, 0.9);
  float hw = max(w * 0.5, PIXEL > 0.0 ? PIXEL * 0.8 : 0.0);

  // Left and right vertical margin rails spanning [-sy, sy].
  float ay = abs(uv.y);
  float ax = abs(uv.x);
  float dyCap = max(ay - sy, 0.0);
  float dRail = length(vec2(ax - sx, dyCap)) - hw;

  // Short top and bottom horizontal bracket lips turning inward from the rails.
  float lipIn = sx * 0.68;
  float dxLip = max(max(lipIn - ax, ax - sx), 0.0);
  float dLip = length(vec2(dxLip, abs(ay - sy))) - hw * 0.95;

  // Corner brass index studs with subtle inner diamond notch at the four ends of the ledger rails.
  float studR = max(hw * 2.05, PIXEL > 0.0 ? PIXEL * 1.2 : 0.0);
  float dStud = length(vec2(ax - sx, ay - sy)) - studR;

  // Horizontal row tick marks protruding inward along the rails, plus small outer brass detent knobs.
  float count = clamp(floor(p_rows + 0.5), 2.0, 5.0);
  float dTicks = 9.0;
  float tickHot = 0.0;
  float tickSpan = sx * 0.24;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < count) {
      float frac = count > 1.5 ? fi / (count - 1.0) : 0.5;
      float ty = mix(-sy * 0.72, sy * 0.72, frac);
      float dxT = max(max((sx - tickSpan) - ax, ax - sx), 0.0);
      float dt = length(vec2(dxT, uv.y - ty)) - hw * 0.82;
      float dKnob = length(vec2(ax - (sx + hw * 1.35), uv.y - ty)) - hw * 1.15;
      float dRow = min(dt, dKnob);
      if (dRow < dTicks) {
        dTicks = dRow;
        tickHot = clamp(1.0 - abs(frac - p_detent) * 2.5, 0.0, 1.0);
      }
    }
  }

  float dFrame = min(min(dRail, dLip), dStud);
  float dAll = min(dFrame, dTicks);

  float soft = step(0.2, EDGE);
  float bodyA = fill(dAll);
  float glowA = soft * EDGE * 0.42 * halo(max(dAll, 0.0), w * 1.8 + 0.02);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, hw);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis;

  // Main side rails in c0, corner brackets & studs in c1, active detent row ticks in c2.
  float bracketMix = clamp(step(dLip, dRail + 0.005) + step(dStud, dRail + 0.005), 0.0, 1.0);
  vec3 col = mix(c0, c1, bracketMix * 0.9);
  float tickSel = (1.0 - smoothstep(-0.015, 0.02, dTicks));
  col = mix(col, c2, clamp(tickSel * (0.45 + 0.55 * tickHot), 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.11 / max(w, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Mechanical brass click stamp bar that flashes across the entry row whenever a new figure clicks into the
 * ledger column and nudges older numbers upward. c0 is the primary brass bar, c1 the accent notch pips,
 * c2 the hot metallic click core.
 */
export const ledgerClickBar = defineShape({
  name: 'ledger-click-bar',
  about: 'A tapered brass click stamp bar with end pips that flashes as each damage figure nudges the column up.',
  params: { span: 0.78, width: 0.075, pulse: 1, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, 0.0);
  if (w <= 0.0005) return vec4(0.0);

  float span = clamp(p_span, 0.25, 0.9);
  float ax = abs(uv.x);
  float dx = max(ax - span, 0.0);
  float taper = 0.55 + 0.45 * (1.0 - smoothstep(0.0, span, ax));
  float hw = max(w * 0.5 * taper, PIXEL > 0.0 ? PIXEL * 0.75 : 0.0);
  float dBar = length(vec2(dx, uv.y)) - hw;

  // Twin brass detent diamonds flanking the click bar ends.
  vec2 pip = abs(vec2(ax - span * 0.92, uv.y));
  float pipR = max(w * 0.95, PIXEL > 0.0 ? PIXEL * 1.15 : 0.0);
  float dPip = (pip.x + pip.y) * 0.7071 - pipR;

  float dAll = min(dBar, dPip);
  float soft = step(0.2, EDGE);
  float bodyA = fill(dAll);
  float glowA = soft * EDGE * 0.55 * p_bloom * halo(max(dAll, 0.0), w * 2.0 + 0.025);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, max(hw, pipR * 0.7));
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis;

  float coreBand = smoothstep(hw * 1.1, 0.0, abs(uv.y)) * (1.0 - smoothstep(0.0, span * 0.85, ax));
  vec3 col = dPip < dBar ? c1 : mix(c0, c2, clamp(coreBand * p_pulse, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.12 / max(w, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
