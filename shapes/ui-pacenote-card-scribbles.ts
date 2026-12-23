// Shapes for ui.pacenote-card-scribbles ("Pacenote Hairpin Arrow Loop"):
// 1. pacenoteCard: ruled co-driver index card with top spiral-punch holes, header rule and subtle paper grain.
// 2. pacenotePenNib: crisp angled pen tip riding the exact hairpin curve with a wet-ink contact point.
// 3. pacenoteArrowDot: hand-drawn hairpin arrowhead chevron and closing dot of ink sealing the loop.
import { defineShape } from '../core/define.ts';

/**
 * Ruled rally co-driver pacenote index card.
 * Paint with color 'secondary' (index card paper face), color2 'primary' (ruled guide lines & header strip),
 * color3 'accent' (margin callout stripe & corner tab).
 * Stays cleanly inside |uv.x| <= 0.84, |uv.y| <= 0.84.
 */
export const pacenoteCard = defineShape({
  name: 'pacenote-card',
  about: 'A ruled pacenote index card with top spiral punch holes, header band and margin stripe.',
  params: { phase: 0, px: 0 },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  // Index card sits inside [-0.76, +0.76] x [-0.66, +0.66]
  float dCard = sdBox(uv, vec2(0.76, 0.66), 0.055);
  float cardMask = fillw(dCard, 0.34);
  if (cardMask <= 0.002) return vec4(0.0);

  // Subtle top spiral notebook punch holes (5 holes along y = 0.56)
  float holeMask = 0.0;
  for (int i = 0; i < 5; i++) {
    float hx = -0.52 + float(i) * 0.26;
    holeMask = max(holeMask, fillw(length(uv - vec2(hx, 0.56)) - 0.036, 0.2));
  }

  // Top header rule & 3 cleanly spaced horizontal index-card lines (avoids fract aliasing in pixel art)
  float lineW = max(mix(0.012, 0.018, cel), PIXEL * 0.72);
  float inX = step(abs(uv.x), 0.68);
  float headerBand = fillw(sdBox(uv - vec2(0.0, 0.43), vec2(0.70, 0.052), 0.012), 0.22);
  float headerLine = (1.0 - smoothstep(lineW * 0.4, lineW * 1.15, abs(uv.y - 0.35))) * step(abs(uv.x), 0.71);
  float dRow1 = abs(uv.y - 0.14);
  float dRow2 = abs(uv.y + 0.12);
  float dRow3 = abs(uv.y + 0.38);
  float rowDist = min(dRow1, min(dRow2, dRow3));
  float hRules = (1.0 - smoothstep(lineW * 0.35, lineW * 1.1, rowDist)) * inX;

  // Left vertical margin rule & top-right stage callout tab
  float vMargin = (1.0 - smoothstep(lineW * 0.5, lineW * 1.35, abs(uv.x + 0.50))) * step(-0.58, uv.y) * step(uv.y, 0.35);
  float dTab = sdBox(uv - vec2(0.50, 0.43), vec2(0.16, 0.055), 0.018);
  float tabMask = fillw(dTab, 0.22);

  // Subtle paper texture in c0 (secondary) — slightly muted so the ink hairpin loop pops crisply
  float grain = fbm(vec2(uv.x * 6.5 + 6.0 + fract(p_phase) * 5.0, uv.y * 6.5 + 9.0));
  float paperShade = mix(0.66 + 0.22 * grain, 0.80 + 0.14 * step(0.52, grain), cel);
  vec3 paperCol = c0 * paperShade;

  // Outer card rim bevel
  float rim = exp(-pow(abs(abs(dCard) / mix(0.042, 0.024, cel)), 2.0));

  // c0 = secondary (paper body), c1 = primary (ruled lines & rim bevel), c2 = accent (header band, margin rule & stage tab)
  vec3 col = mix(paperCol, c1, clamp(hRules * 0.52 + rim * 0.45, 0.0, 0.85));
  col = mix(col, c2, clamp(headerBand * 0.52 + headerLine * 0.82 + vMargin * 0.82 + tabMask * 0.94, 0.0, 0.95));
  // Darkened punch holes cut cleanly through the top margin
  col = mix(col, c0 * 0.28, holeMask * 0.9);
  col = inked(col, dCard);
  return vec4(col, cardMask);
}`,
});

/**
 * Hand-drawn hairpin arrowhead chevron and small round closing ink dot sealing the loop.
 * Paint with color 'accent' (closing ink dot & specular highlight), color2 'primary' (bold arrowhead chevron), color3 'core' (wet ink glint).
 * Stays cleanly inside |uv| <= 0.84.
 */
export const pacenoteArrowDot = defineShape({
  name: 'pacenote-arrow-dot',
  about: 'A sharp hand-drawn arrowhead chevron and small round dot of ink that closes the pacenote hairpin loop.',
  params: { open: 1, dotScale: 1, px: 0 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.004 || length(uv) > 0.86) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float sc = clamp(p_dotScale, 0.45, 1.85);
  float thick = max(mix(0.068, 0.082, cel) * op, PIXEL * 0.78);

  // Crisp hand-drawn V-shaped arrowhead pointing along +x (rotated by layer rot to match the hairpin exit tangent)
  vec2 tip = vec2(0.14 * op, 0.0);
  vec2 wingTop = vec2(-0.28 * op, 0.24 * op);
  vec2 wingBot = vec2(-0.28 * op, -0.24 * op);
  float dChev = min(sdSeg(uv, tip, wingTop), sdSeg(uv, tip, wingBot)) - thick;
  float chevMask = fillw(dChev, 0.24);

  // Crisp round closing ink dot sitting right ahead of the arrowhead tip to seal the loop
  vec2 dotPos = vec2(0.40 * op, 0.0);
  float dotR = clamp(0.145 * sqrt(sc) * op, 0.052, 0.23);
  float dDot = length(uv - dotPos) - dotR;
  float dotMask = fillw(dDot, 0.24);

  // Soft wet-ink sheen halo in soft themes only
  float softGlow = mix(halo(max(min(dChev, dDot), 0.0), 0.20 * op) * 0.58, 0.0, cel);
  float a = clamp(max(max(chevMask, dotMask), softGlow), 0.0, 1.0);
  if (a <= 0.002) return vec4(0.0);

  // c1 = primary (arrowhead chevron), c0 = accent (closing ink dot & sheen), c2 = core (wet dot glint)
  float dotGlint = fillw(length(uv - (dotPos + vec2(-0.04, 0.045))) - dotR * 0.38, 0.22);
  vec3 col = mix(c1, c0, clamp(dotMask * 0.94 + softGlow * 0.45, 0.0, 1.0));
  col = mix(col, c2, clamp(dotGlint * 0.85, 0.0, 1.0));
  if (chevMask > 0.4 || dotMask > 0.4) col = inked(col, min(dChev, dDot));
  return vec4(col, a);
}`,
});

/**
 * Sleek angled pen nib riding the live drawing tip of the hairpin loop.
 * Tip sits at uv = (0, 0), body extends cleanly up-right into (+0.65, +0.65).
 * Paint with color 'accent' (pen barrel & collar), color2 'core' (wet nib tip), color3 'primary' (grip stripe).
 */
export const pacenotePenNib = defineShape({
  name: 'pacenote-pen-nib',
  about: 'A stylized pen tip drawing live across the pacenote card with a bright wet-ink contact point.',
  params: { open: 1, px: 0 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.004 || length(uv) > 0.88) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));

  // Diagonal drafting-pen shaft tilted at 45 degrees pointing down-left to contact tip (0, 0)
  vec2 q = uv / max(op, 0.15);
  vec2 tip = vec2(0.0, 0.0);
  vec2 collar = vec2(0.24, 0.24);
  vec2 butt = vec2(0.64, 0.64);

  // Tapered metallic nib cone from tip to collar, with a distinct darker grip band so the pen pops off the card
  float along = dot(q, vec2(0.7071, 0.7071));
  float tNib = clamp(along / 0.34, 0.0, 1.0);
  float nibR = mix(0.032, 0.125, tNib);
  float dNib = sdSeg(q, tip, collar) - nibR;
  float dBarrel = sdSeg(q, collar, butt) - 0.145;
  float dAll = min(dNib, dBarrel);
  float penMask = fillw(dAll, 0.22);

  // Crisp wet-ink contact bead right at (0, 0)
  float tipDot = fillw(length(q) - 0.088, 0.22);
  float softGlow = mix(halo(length(q), 0.30) * 0.65, 0.0, cel);
  float a = clamp(max(max(penMask, tipDot), softGlow), 0.0, 1.0);
  if (a <= 0.002) return vec4(0.0);

  float isBarrel = step(dBarrel, dNib + 0.01);
  float gripBand = step(0.32, along) * step(along, 0.46) * isBarrel;
  float barrelStripe = (1.0 - smoothstep(0.02, 0.05, abs(dot(q, vec2(-0.7071, 0.7071)) - 0.045))) * isBarrel;
  vec3 col = mix(c0, c2, isBarrel * 0.58);
  col = mix(col, c0 * 0.42, gripBand * 0.85);
  col = mix(col, c1, clamp(tipDot * 0.92 + barrelStripe * 0.55 + (1.0 - isBarrel) * 0.3, 0.0, 1.0));
  if (penMask > 0.4) col = inked(col, dAll);
  return vec4(col, a);
}`,
});
