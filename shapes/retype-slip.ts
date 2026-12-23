// Shapes for the corrected typewriter slip: a chamfered correction slip with an accent margin stripe, a slanted
// carriage cursor, a chunky two-tone rubber eraser, and the speckled smear the eraser leaves across the line.
import { defineShape } from '../core/define.ts';

export const retypeSlip = defineShape({
  name: 'retype-slip',
  about:
    'Chamfered correction slip: c0 paper body with a folded bottom shade, c1 rim outline and rivets, c2 accent margin stripe and baseline rule. Opens with reveal (0..1) and closes by shrinking its height with closeT (0..1).',
  params: { ratio: 3, reveal: 1, closeT: 0, border: 0.055, margin: 0.08, solid: 0, seed: 0.5 },
  glsl: `
float rsChamferBox(vec2 p, vec2 b, float c) {
  float d = max(abs(p.x) - b.x, abs(p.y) - b.y);
  float ch = (abs(p.x) + abs(p.y) - (b.x + b.y - c)) * 0.70710678;
  return max(d, ch);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rat = max(p_ratio, 0.9);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float rev = clamp(p_reveal, 0.0, 1.0);
  float cl = clamp(p_closeT, 0.0, 1.0);
  float alive = step(0.003, rev) * step(cl, 0.996);

  float hw = 0.88 * rat;
  float hh = 0.82 * (1.0 - cl);
  vec2 q = vec2(uv.x * rat, uv.y);

  float rightEdge = mix(-hw - 0.03, hw + 0.03, rev);
  float cut = min(0.20, 1.5 * hh + 0.002);
  float dBox = max(rsChamferBox(q, vec2(hw, max(hh, 0.001)), cut), q.x - rightEdge);

  float bw = max(p_border, 1.15 * PIXEL * S);
  float dInner = dBox + bw;

  float fold = (1.0 - smoothstep(-0.95, 0.25, q.y / max(hh, 0.04)));
  vec3 paper = mix(c0, mix(c0, c1, 0.30), fold * 0.55);
  float fib = vnoise(q * vec2(24.0, 31.0) + vec2(p_seed * 9.0, p_seed * 4.0));
  paper = mix(paper, c1, (1.0 - S) * 0.06 * (fib - 0.5));

  float mw = 2.0 * hw * clamp(p_margin, 0.015, 0.35);
  float marginEdge = -hw + mw;
  float innerY = max(hh - bw, 0.001);
  float dStripe = max(max(q.y - innerY, -q.y - innerY), q.x - marginEdge);
  dStripe = max(dStripe, dInner);
  float stripe = fillw(dStripe, 0.4);

  float rivetR = clamp(mw * 0.24, 0.015, 0.06);
  vec2 rq1 = q - vec2(-hw + mw * 0.5, 0.34 * hh);
  vec2 rq2 = q - vec2(-hw + mw * 0.5, -0.34 * hh);
  float dRiv = min(length(rq1), length(rq2)) - rivetR;
  dRiv = max(max(dRiv, dInner), q.x - marginEdge);
  float rivet = fillw(dRiv, 0.14);

  float ruleHalf = max(0.018, 0.85 * PIXEL * S);
  float dRule = max(abs(q.y + 0.60) - ruleHalf, marginEdge + 0.07 - q.x);
  dRule = max(dRule, q.x - (hw - bw * 1.6));
  dRule = max(dRule, dInner);
  float rule = fillw(dRule, 0.10);

  float onRim = fillw(abs(dBox + bw * 0.5) - bw * 0.52, 0.3);

  vec3 col = paper;
  col = mix(col, c2, stripe * 0.94);
  col = mix(col, c1, rivet * 0.92);
  col = mix(col, c2, rule * 0.58);
  col = mix(col, c1, onRim * 0.95);

  float bodyA = fill(dBox);
  float inkD = dBox * max(1.0, 0.085 / max(bw, 1e-4));
  col = inked(col, inkD);
  float aSoft = max(bodyA, EDGE * 0.30 * halo(max(dBox, 0.0), 0.14));
  float alpha = mix(aSoft, bodyA, S) * alive;
  return vec4(col, alpha);
}`,
});

export const slantCursor = defineShape({
  name: 'slant-cursor',
  about: 'Slanted slim carriage cursor: c0 bar body, c1 hot inner core, c2 bright foot tip. Blinks with lit; collapses with shrink.',
  params: { lit: 1, shrink: 1, solid: 0 },
  glsl: `
float scRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float sh = clamp(p_shrink, 0.0, 1.0);
  float lit = clamp(p_lit, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 q = uv;
  q.x -= 0.16 * q.y;
  vec2 halfExt = vec2(0.24, 0.52 * sh);
  float r = min(0.09, halfExt.x * 0.7);
  float d = scRound(q, halfExt, r);
  float on = step(0.02, halfExt.x) * step(max(0.02, 1.2 * px * max(S, 0.01)), halfExt.y);
  float body = fillw(d, 0.45);
  float inner = fillw(scRound(q, vec2(halfExt.x * 0.42, halfExt.y * 0.78), r * 0.4), 0.22);
  float tip = fillw(max(d, q.y + halfExt.y * 0.52), 0.28);
  vec3 col = mix(c0, c1, inner * 0.85);
  col = mix(col, c2, tip * 0.9);
  col = inked(col, d * 1.25);
  float aSoft = max(body, EDGE * 0.45 * halo(max(d, 0.0), 0.20)) * lit;
  float aFlat = body * step(0.45, lit);
  float alpha = mix(aSoft, aFlat, S) * on;
  return vec4(col, alpha);
}`,
});

export const eraserBlock = defineShape({
  name: 'eraser-block',
  about:
    'Chunky rubber eraser block: c0 primary rubber body with ribbed lines, c1 secondary cardboard sleeve, c2 accent sleeve band and bright rubbing tip.',
  params: { solid: 0 },
  glsl: `
float ebRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 halfExt = vec2(0.82, 0.70);
  float d = ebRound(uv, halfExt, 0.20);
  float body = fillw(d, 0.55);
  float seam = uv.y - (0.10 + 0.16 * uv.x);
  float sleeve = fillw(max(d, -seam), 0.45);
  float band = fillw(max(d, abs(seam) - 0.085), 0.30);
  float tip = fillw(max(d, uv.y + 0.42), 0.30);
  float ribD = min(abs(uv.y + 0.14), abs(uv.y + 0.27)) - 0.028;
  float ribs = fillw(max(max(d, ribD), seam), 0.12);
  vec3 col = mix(c0, mix(c0, c1, 0.28), (1.0 - smoothstep(-0.65, 0.15, uv.y)));
  col = mix(col, c1, sleeve * 0.96);
  col = mix(col, c2, band * 0.95);
  col = mix(col, c2, tip * 0.55);
  col = mix(col, c1, ribs * 0.55);
  col = inked(col, d * 1.1);
  float aSoft = max(body, EDGE * 0.40 * halo(max(d, 0.0), 0.16));
  float alpha = mix(aSoft, body, S);
  return vec4(col, alpha);
}`,
});

export const eraseStreak = defineShape({
  name: 'erase-streak',
  about:
    'Rubbed smear band left behind the eraser: c0 core mixed into c1 accent toward the older side, ragged with paper fibre noise. erased is the share of the line already wiped (0..1), thick its height and clear its cleanup (0..1).',
  params: { ratio: 3, erased: 0, thick: 0.82, clear: 0, solid: 0, seed: 0.5 },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rat = max(p_ratio, 0.8);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float ers = clamp(p_erased, 0.0, 1.0);
  float clr = clamp(p_clear, 0.0, 1.0);
  float th = 0.82 * clamp(p_thick, 0.0, 1.0) * (1.0 - clr);
  float on = step(max(0.012, 1.3 * px * max(S, 0.01)), th) * step(0.01, ers) * step(clr, 0.994);
  float hw = 0.88 * rat;
  vec2 q = vec2(uv.x * rat, uv.y);
  float leftBound = mix(hw, -hw, ers);
  float grain = vnoise(q * vec2(22.0, 30.0) + vec2(p_seed * 11.0, p_seed * 5.0));
  float grain2 = vnoise(q * vec2(62.0, 48.0) - vec2(p_seed * 4.0, p_seed * 9.0));
  float fib = 0.58 * grain + 0.42 * grain2;
  float span = max(hw - leftBound, 0.08);
  float age = clamp((q.x - leftBound) / span, 0.0, 1.0);
  float fade = pow(1.0 - age, 1.6);
  float ragged = th * (0.62 + 0.52 * grain);
  float d = max(max(abs(q.y) - ragged, q.x - hw), leftBound - q.x);
  float cover = fillw(d, 0.35);
  vec3 col = mix(c1, c0, 0.12 + 0.36 * fade);
  float aSoft = cover * (0.18 + 0.36 * fade) * (0.55 + 0.45 * fib);
  float aFlat = cover * step(mix(0.74, 0.36, fade), fib);
  float alpha = mix(aSoft, aFlat, S) * on;
  return vec4(col, alpha);
}`,
});
