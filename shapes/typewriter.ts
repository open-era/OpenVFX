// Shapes for a dialogue / terminal typewriter text readout:
// - `typewriterPlate`: compact rounded dialogue nameplate with a left accent status bar, prompt chevron (`>`),
//   and corner brackets. Opens and closes cleanly by geometric wipe/shrink (no alpha smear in flat themes).
// - `typewriterCaret`: crisp blinking rectangular cursor block with inner core gleam.
// - `typewriterRail`: slim carriage progress underline tracking right underneath the typed letters.
import { defineShape } from '../core/define.ts';

export const typewriterPlate = defineShape({
  name: 'typewriter-plate',
  about:
    'Compact rounded dialogue / terminal nameplate: c0 body and shadow bevel, c1 outer frame rim, ' +
    'c2 left status bar, corner brackets and prompt chevron. Wipes open cleanly via reveal (0..1) and closes via closeT (0..1).',
  params: {
    ratio: 2.4,
    reveal: 1,
    closeT: 0,
    border: 0.06,
    prompt: 1,
    solid: 0,
  },
  glsl: `
float twRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rat = max(p_ratio, 0.5);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float rev = clamp(p_reveal, 0.0, 1.0);
  float cl = clamp(p_closeT, 0.0, 1.0);
  float alive = step(0.01, rev) * step(cl, 0.98);

  // Generous margin inside [-1, 1] so soft neon outer glow never clips the quad border.
  float hw = 0.80 * rat;
  float hh = 0.72 * (1.0 - cl * 0.95);
  float rad = min(0.18, hh * 0.48);

  vec2 q = vec2(uv.x * rat, uv.y);
  float rightEdge = mix(-hw, hw, rev);
  float boxW = max(0.02, (rightEdge - (-hw)) * 0.5);
  float boxCx = (-hw + rightEdge) * 0.5;
  vec2 qb = vec2(q.x - boxCx, q.y);
  float dBox = twRoundBox(qb, vec2(boxW, max(hh, 0.01)), min(rad, boxW * 0.45));

  float bw = max(p_border, 1.2 * PIXEL * S);
  float dInner = dBox + bw;
  float bodyA = fill(dBox) * step(max(0.02, 1.4 * px * S), hh);

  // Left vertical accent status strip inside the dialogue card + four crisp accent corner brackets.
  float stripW = min(0.18, boxW * 0.35);
  float inStrip = fill(dInner) * (1.0 - smoothstep(-hw + bw + stripW - 0.02, -hw + bw + stripW + 0.02, q.x));
  float stripFlat = fill(dInner) * step(q.x, -hw + bw + stripW);
  float stripMask = mix(inStrip, stripFlat, S);

  vec2 cornerQ = abs(qb) - vec2(max(0.02, boxW - 0.22), max(0.02, hh - 0.18));
  float inCorner = step(0.0, cornerQ.x) * step(0.0, cornerQ.y);
  float onRim = fill(abs(dBox + bw * 0.5) - bw * 0.68);

  // Crisp left terminal prompt chevron ('>') just right of the status bar.
  float showPrompt = step(0.28, rev) * step(cl, 0.55) * clamp(p_prompt, 0.0, 1.0);
  vec2 pq = q - vec2(-hw + bw + stripW + 0.18, 0.0);
  float chevArm = abs(abs(pq.y) + pq.x * 0.92 - 0.09);
  float chevBounds = max(abs(pq.y) - 0.20, abs(pq.x - 0.01) - 0.14);
  float dChev = max(chevArm - max(0.048, 1.0 * PIXEL * S), chevBounds);
  float chevA = fillw(dChev, 0.18) * showPrompt * fill(dInner);

  // Two-tone vertical bevel on plate body (c0 secondary) + crisp c1 primary rim + c2 accent strip/brackets/chevron.
  float lowerBevel = mix((1.0 - smoothstep(-0.55, 0.35, q.y / max(hh, 0.05))), step(q.y, -hh * 0.18), S);
  float scan = (1.0 - S) * 0.07 * sin(q.y * 28.0);
  vec3 fillCol = mix(mix(c0, c1, 0.15 + scan), c0, lowerBevel);
  fillCol = mix(fillCol, c2, stripMask * 0.92);

  vec3 rimCol = mix(c1, c2, inCorner * 0.92);
  float rimMask = clamp(onRim, 0.0, 1.0);

  vec3 col = mix(fillCol, rimCol, rimMask);
  col = mix(col, c2, chevA);

  float fillSoftA = bodyA * (0.58 + 0.18 * lowerBevel + 0.22 * stripMask);
  float rimSoftA = max(rimMask * 0.96, EDGE * 0.38 * halo(max(dBox, 0.0), 0.12));
  float aSoft = max(max(fillSoftA, rimSoftA), chevA) * (1.0 - smoothstep(0.4, 0.98, cl));
  float aFlat = bodyA;
  float alpha = mix(aSoft, aFlat, S) * alive;

  float inkD = dBox * max(1.0, 0.08 / max(bw, 1e-4));
  return vec4(inked(col, inkD), alpha);
}`,
});

export const typewriterCaret = defineShape({
  name: 'typewriter-caret',
  about:
    'Blinking terminal cursor block: c0 main block body, c1 hot inner core, c2 outer rim highlight.',
  params: {
    lit: 1,
    shrink: 1,
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float sh = clamp(p_shrink, 0.0, 1.0);
  float lit = clamp(p_lit, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Padded inside [-0.55, 0.55] so soft neon bloom stays well inside the quad.
  vec2 halfExt = vec2(0.50, 0.56 * sh);
  vec2 q = abs(uv) - halfExt;
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);

  float onFlat = step(0.45, lit) * step(max(0.18, 2.2 * px), halfExt.y);
  float bodyA = fill(d);
  float inner = fill(d + 0.15);
  vec3 col = mix(c0, c1, inner * 0.52);
  col = mix(col, c2, (1.0 - inner) * 0.35);

  float aSoft = max(bodyA, EDGE * 0.5 * halo(max(d, 0.0), 0.22)) * lit * smoothstep(0.02, 0.15, sh);
  float aFlat = bodyA * onFlat;
  float alpha = mix(aSoft, aFlat, S);
  return vec4(inked(col, d), alpha);
}`,
});

export const typewriterRail = defineShape({
  name: 'typewriter-rail',
  about:
    'Carriage progress underline rail tracking under typed letters: c0 active bar, c1 dim track, c2 bright leading pip.',
  params: {
    ratio: 8,
    progress: 1,
    thick: 0.32,
    closeT: 0,
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rat = max(p_ratio, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float prog = clamp(p_progress, 0.0, 1.0);
  float cl = clamp(p_closeT, 0.0, 1.0);
  float hh = p_thick * (1.0 - cl);
  float on = step(max(0.02, 0.9 * px * S), hh) * step(0.01, prog) * step(cl, 0.96);

  float hw = 0.84 * rat;
  vec2 q = vec2(uv.x * rat, uv.y);
  float xLeft = -hw;
  float xHead = mix(-hw, hw, prog);
  float barW = max(0.02, (xHead - xLeft) * 0.5);
  float barCx = (xLeft + xHead) * 0.5;
  vec2 qb = abs(vec2(q.x - barCx, q.y)) - vec2(barW, hh);
  float dBar = length(max(qb, vec2(0.0))) + min(max(qb.x, qb.y), 0.0);

  // Subtle leading bright pip at the active carriage head.
  float dPip = length(q - vec2(xHead, 0.0)) - hh * 1.5;
  float d = min(dBar, dPip);
  float isPip = fill(dPip);

  float grad = clamp((q.x - xLeft) / max(xHead - xLeft, 0.05), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.45 + 0.55 * grad);
  col = mix(col, c2, isPip * 0.85);

  float aSoft = max(fill(d), EDGE * 0.45 * halo(max(d, 0.0), 0.24)) * (1.0 - smoothstep(0.35, 0.96, cl));
  float aFlat = fill(d);
  float alpha = mix(aSoft, aFlat, S) * on;
  return vec4(col, alpha);
}`,
});
