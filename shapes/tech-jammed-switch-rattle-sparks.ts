// Shapes for tech.jammed-switch-rattle-sparks: a moulded wall-switch plate with screws and a recessed toggle slot,
// the jammed toggle lever that rattles in the slot, and the quiver arcs that show its rattle before it breaks loose.
import { defineShape } from '../core/define.ts';

/**
 * The wall-switch mounting plate: rounded chamfered body (c0 primary), shaded inner panel and recessed capsule
 * slot (c1 secondary), and two cross-head screws plus chamfer lip highlights (c2 accent).
 */
export const switchPlate = defineShape({
  name: 'switch-plate',
  about: 'A moulded wall-switch plate with bevel rim, recessed toggle slot and two cross-head screws.',
  params: { bevel: 1, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 q = uv - vec2(0.0, 0.02);
  float bev = clamp(p_bevel, 0.3, 2.0) * 0.055;

  // Rounded plate outline.
  vec2 hp = vec2(0.62, 0.80);
  vec2 qb = abs(q) - (hp - vec2(0.13));
  float dPlate = length(max(qb, vec2(0.0))) + min(max(qb.x, qb.y), 0.0) - 0.13;

  // Inset inner panel.
  vec2 hi = hp - vec2(bev + 0.05);
  vec2 qi = abs(q) - (hi - vec2(0.09));
  float dInner = length(max(qi, vec2(0.0))) + min(max(qi.x, qi.y), 0.0) - 0.09;

  // Recessed vertical capsule slot that holds the toggle pivot.
  vec2 sc = uv - vec2(0.0, -0.06);
  float dSlot = length(vec2(sc.x, max(abs(sc.y) - 0.22, 0.0))) - 0.175;

  // Two cross-head screws, one above and one below the slot.
  vec2 s1 = uv - vec2(0.0, 0.60);
  vec2 s2 = uv - vec2(0.0, -0.66);
  float dScrew = min(length(s1), length(s2)) - 0.108;
  float cx1 = min(max(abs(s1.x) - 0.064, abs(s1.y) - 0.016), max(abs(s1.y) - 0.064, abs(s1.x) - 0.016));
  float cx2 = min(max(abs(s2.x) - 0.064, abs(s2.y) - 0.016), max(abs(s2.y) - 0.064, abs(s2.x) - 0.016));
  float dCross = min(cx1, cx2);

  float covPlate = fill(dPlate);
  float covInner = fill(dInner);
  float covSlot = fill(dSlot);
  float covScrew = fillw(dScrew, 0.22);
  float covCross = fillw(dCross, 0.1);
  float covSolid = max(covPlate, covScrew);

  // Soft top-lit gradient over the plate.
  float lit = smoothstep(-0.7, 0.8, q.y - q.x * 0.28);
  vec3 body = mix(c1 * 0.86, c0, 0.35 + 0.65 * lit);

  // Raised bevel rim catches the light in c0/c2.
  float rim = clamp(covPlate - fill(dPlate + 0.075), 0.0, 1.0);
  body = mix(body, mix(c0, c2, 0.32 + 0.48 * lit), rim * 0.85);

  // Recessed inner panel sits a shade deeper.
  body = mix(body, mix(c1, c0, 0.22 + 0.5 * lit), covInner * 0.58);

  // Dark slot interior with a pocket shadow at the top and a lit lip at the bottom.
  float pocket = clamp(0.5 + 0.32 * smoothstep(-0.32, 0.16, sc.y), 0.15, 0.95);
  vec3 slotCol = mix(c1 * 0.38, c1 * 0.7, pocket);
  body = mix(body, slotCol, covSlot);
  float lip = clamp(covSlot - fill(dSlot + 0.028), 0.0, 1.0);
  body = mix(body, mix(c0, c2, 0.5), lip * 0.45);

  // Screw heads and their dark cross slots.
  vec3 screwCol = mix(c2, c0, 0.28 * lit);
  body = mix(body, screwCol, covScrew);
  body = mix(body, c1 * 0.35, covCross * covScrew);

  float dAll = min(min(dPlate, dScrew), min(dSlot, dCross));
  float edgeGlow = (1.0 - S) * EDGE * 0.35 * halo(max(dPlate, 0.0), 0.12)
    * (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float aSoft = clamp(max(covSolid, edgeGlow), 0.0, 1.0);
  float aFlat = covSolid * step(2.0 * px, 0.5);
  vec3 softRgb = mix(c0, body, clamp(covSolid / max(aSoft, 1e-4), 0.0, 1.0));
  vec3 outRgb = mix(softRgb, inked(body, dAll), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});

/**
 * The stuck toggle lever: a tapered bat with a rounded knob, turning about its pivot so it can rattle in the slot
 * and then snap free. c0 = accent body, c1 = core highlight stripe, c2 = secondary shaded flank e collar.
 */
export const switchLever = defineShape({
  name: 'switch-lever',
  about: 'A tapered toggle lever with rounded knob that turns about its pivot, highlighted in c1 over c0 and c2.',
  params: { angle: 0, len: 0.78, thick: 1, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 q = uv - vec2(0.0, -0.06);
  float ca = cos(-p_angle);
  float sa = sin(-p_angle);
  vec2 r = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);

  float L = clamp(p_len, 0.3, 1.1);
  float tw = clamp(p_thick, 0.55, 1.8);
  float ry = clamp(r.y / L, 0.0, 1.0);
  float hw = mix(0.098, 0.148, ry) * tw;

  // Tapered shaft from the pivot up to the knob.
  vec2 b = abs(r - vec2(0.0, (L - 0.06) * 0.5)) - vec2(hw, (L - 0.02) * 0.5);
  float dShaft = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.02;
  // Rounded knob at the tip.
  float dKnob = length(r - vec2(0.0, L - 0.02)) - (0.16 * tw);
  float d = min(dShaft, dKnob);
  // Pivot collar seated in the slot.
  float dCollar = length(r) - (0.118 * tw);
  d = min(d, dCollar);

  float cov = fillw(d, 0.35);
  float side = clamp(r.x / max(hw, 1e-3), -1.0, 1.0);
  vec3 body = mix(c0, c2, smoothstep(0.05, 1.0, side) * 0.8);
  body = mix(body, c1, (1.0 - smoothstep(-0.8, 0.15, side)) * 0.92);
  float tip = smoothstep(0.55, 1.0, ry);
  body = mix(body, mix(c0, c1, 0.55), tip * 0.32);
  body = mix(body, c2, fillw(dCollar, 0.18) * 0.75);

  float edgeGlow = (1.0 - S) * EDGE * 0.4 * halo(max(d, 0.0), 0.09)
    * (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float aSoft = clamp(max(cov, edgeGlow), 0.0, 1.0);
  float aFlat = cov * step(2.0 * px, 0.55);
  vec3 softRgb = mix(c1, body, clamp(cov / max(aSoft, 1e-4), 0.0, 1.0));
  vec3 outRgb = mix(softRgb, inked(body, d), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});

/**
 * Pairs of quiver arcs on either side of the toggle pivot, pulsing with the jammed lever's rattle.
 * c0 = accent arc body, c1 = core hot centre (c2 = primary outer arc rim), with a soft strain halo at the pivot.
 */
export const switchBuzz = defineShape({
  name: 'switch-buzz',
  about: 'Two pairs of quiver arcs on either side of the pivot, pulsing with the jammed lever rattle.',
  params: { pulse: 0.6, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float live = mix(smoothstep(0.03, 0.16, pulse), step(0.06, pulse), S);

  vec2 qs = uv + vec2(1e-4, 1e-4);
  float rad = length(uv);
  float ang = atan(qs.y, qs.x);
  float sideAng = min(abs(ang), abs(abs(ang) - 3.14159265));
  float span = 0.62;
  // Signed angular distance from the arc span: negative inside the span, so both sides of the band combine cleanly.
  float da = (sideAng - span) * rad;

  float R1 = 0.36;
  float R2 = 0.53;
  float w1 = 0.06 + 0.14 * pulse;
  float w2 = w1 * 0.7;
  float d1 = max(abs(rad - R1) - w1 * 0.5, da);
  float d2 = max(abs(rad - R2) - w2 * 0.5, da);

  float cov1 = fillw(d1, 0.2);
  float cov2 = fillw(d2, 0.2);
  float cov = max(cov1, cov2) * live;

  float k1 = clamp(1.0 - abs(rad - R1) / max(w1 * 0.5, 1e-3), 0.0, 1.0);
  float k2 = clamp(1.0 - abs(rad - R2) / max(w2 * 0.5, 1e-3), 0.0, 1.0);
  // Inner arc runs accent into core; outer arc runs primary into core, so each reads over the plate in every theme.
  vec3 col1 = mix(c0, c1, k1);
  vec3 col2 = mix(c2, c1, k2);
  vec3 paint = mix(col1, col2, cov2 / max(cov1 + cov2, 1e-4));

  float glow = (1.0 - S) * 0.85 * pulse * halo(rad, 0.3 + 0.14 * pulse);
  float aSoft = clamp(max(cov, glow), 0.0, 1.0);
  float aFlat = cov * step(2.0 * px, 0.55);
  vec3 softRgb = mix(mix(c0, c1, 0.55), paint, clamp(cov / max(aSoft, 1e-4), 0.0, 1.0));
  // A thin quiver line is drawn without the ink outline, which would swallow it whole in the flat themes.
  return vec4(softRgb, mix(aSoft, aFlat, S));
}`,
});
