// Shapes for the flickering gap barrier: the upright gap curtain, its glowing floor emitter seam,
// and the pillar fallback that 2D hosts draw in place of the 3D column meshes.
import { defineShape } from '../core/define.ts';

/**
 * Upright energy curtain of vertical bars with gaps between them that blink open and shut as it rises.
 * `rise` sweeps the crest from the floor line up to full height; `bars` sets the bars across the wall,
 * `gapOpen` how wide a gap opens when it blinks on, `blink` the blink cycles per layer life and `flicker`
 * how strongly the gaps open. Gaps are cut right through the bars, and the bright rim follows the cut.
 */
export const gapCurtain = defineShape({
  name: 'gap-curtain',
  about: 'An upright wall of blue energy bars whose gaps snap open and shut as it rises from the floor.',
  params: {
    rise: 1,
    aspect: 1.5,
    bars: 7,
    gapOpen: 0.62,
    gapClose: 0.045,
    blink: 6,
    flicker: 0.85,
    edgeW: 0.05,
    flow: 4,
    solid: 0,
    phase: 0,
  },
  glsl: `float sdRect(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 curtainOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
// How far gap j is open right now: each gap has its own phase from a hash and snaps open then shut.
float gapBlink(float j, float phase) {
  float h = hash21(vec2(j * 1.73 + 0.41, 4.7 + phase * 7.3));
  float c = fract(U * max(1.0, floor(p_blink + 0.5)) + h);
  return smoothstep(0.0, 0.05, c) * (1.0 - smoothstep(0.18, 0.28, c));
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  const float SX = 0.84;
  const float SY = 0.84;
  float S = clamp(p_solid, 0.0, 1.0);
  float rise = clamp(p_rise, 0.0, 1.0);
  float alive = step(mix(0.02, 0.05, S), rise);
  float y0 = -SY;
  float y1 = mix(y0, SY, rise);
  float ym = 0.5 * (y0 + y1);
  float hy = max(0.008, 0.5 * (y1 - y0));
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float halfW = SX * p_aspect;
  float dBox = sdRect(q - vec2(0.0, ym), vec2(halfW, hy));
  float inBox = fillw(dBox, 0.05) * alive;

  // World-anchored height fraction: 0 at the floor line, 1 at full height, so the pattern holds still while it rises.
  float wy = clamp((uv.y + SY) / (2.0 * SY), 0.0, 1.0);
  float ew = max(0.02, p_edgeW);

  // Bars and the blinking gaps cut between them.
  float nb = max(2.0, floor(p_bars + 0.5));
  float wx = clamp((uv.x + SX) / (2.0 * SX), 0.0, 0.9999);
  float cell = wx * nb;
  float ci = floor(min(cell, nb - 0.0001));
  float fr = cell - ci;
  float cw = (2.0 * halfW) / nb;
  float hwMin = clamp(p_gapClose, 0.0, 0.12);
  float hwMax = max(hwMin, clamp(p_gapOpen, 0.0, 0.86));
  float fl = clamp(p_flicker, 0.0, 1.0);
  float openL = gapBlink(ci, p_phase);
  float openR = gapBlink(ci + 1.0, p_phase);
  float hwL = mix(hwMin, mix(hwMin, hwMax, fl), openL);
  float hwR = mix(hwMin, mix(hwMin, hwMax, fl), openR);
  float dL = (hwL - fr) * cw;
  float dR = (hwR - (1.0 - fr)) * cw;
  float dBar = max(dBox, max(dL, dR));
  float inBar = fillw(dBar, clamp(1.0 / nb, 0.06, 0.2)) * alive;
  float dMax = max(max(dL, dR), abs(q.x) - halfW);
  float inBarX = fillw(dMax, clamp(1.0 / nb, 0.06, 0.2));

  // Distance inside a bar from its nearest edge: a gap cut or the outer wall end.
  float dCut = min(-max(dL, dR), halfW - abs(q.x));

  // Upward-travelling energy bands, anchored in world height, a whole number of cycles per loop.
  float flowTurns = max(0.0, floor(p_flow + 0.5));
  float band = pow(0.5 + 0.5 * cos(TURN * (wy * 3.0 - U * flowTurns)), 4.0);
  float crest = smoothstep(0.55, 1.0, wy) * 0.35;
  // Each bar twinkles on its own clock so the whole wall crackles with energy.
  float bh = hash21(vec2(ci + 0.5, 2.7 + p_phase * 5.1));
  float tw = 0.74 + 0.26 * hash21(vec2(ci * 3.1 + bh, floor(U * max(1.0, floor(p_blink + 0.5)) * 2.0 + bh * 9.0)));
  float bright = mix(1.0, tw, fl);

  // Body: a translucent film in soft themes, solid painted bars in flat ones.
  // c0 main body, c1 deep shade rising to the crest, c2 accent bands and hot veins and rims.
  vec3 bodyCol = mix(c1, c0, clamp(0.10 + 0.58 * wy + 0.20 * band + crest, 0.0, 1.0));
  bodyCol = mix(bodyCol, c2, band * 0.28);
  bodyCol *= bright;
  float filmA = (1.0 - S) * inBar * clamp(0.20 + 0.24 * band + 0.30 * crest + 0.16 * (1.0 - smoothstep(0.0, 0.10, dCut)), 0.0, 0.78);
  vec3 fillBody = mix(bodyCol, inked(bodyCol, dBar), S);
  vec4 col = vec4(fillBody, max(inBar * S, filmA));

  // Hot core vein down the middle of each bar.
  float dVein = abs(fr - 0.5) * cw;
  float vw = max(0.018, ew * 0.72);
  float veinSoft = (1.0 - S) * EDGE * (0.28 + 0.24 * band) * halo(dVein, vw * 4.5) + fillw(dVein - vw, vw * 2.4) * (0.52 + 0.34 * band);
  float veinFlat = fillw(dVein - vw * 0.9, vw * 2.0) * 0.85;
  float veinA = inBar * mix(veinSoft, veinFlat, S) * bright;
  col = curtainOver(vec4(mix(c0, c2, 0.62 + 0.38 * band), clamp(veinA, 0.0, 0.95)), col);

  // Bright rim along every gap cut and the outer wall ends.
  float rimW = max(0.024, ew * 1.15);
  float rimSoft = (1.0 - S) * EDGE * 0.55 * halo(dCut, rimW * 3.4) + fillw(dCut - rimW, rimW * 1.6) * 0.9 * (0.6 + 0.4 * band);
  float rimFlat = fillw(dCut - rimW * 0.85, rimW * 1.6) * 0.95;
  float rimA = inBar * mix(rimSoft, rimFlat, S);
  col = curtainOver(vec4(mix(c0, c2, 0.72), clamp(rimA, 0.0, 0.98)), col);

  // Top crest riding the rising edge and the floor rail, broken where a gap is open.
  float railW = max(ew * mix(0.9, 1.5, S), PIXEL * 1.1 * S);
  float dTop = abs(uv.y - y1) - railW * 0.5;
  float dBot = abs(uv.y - y0) - railW * 0.55;
  float dRails = min(max(dTop, abs(q.x) - halfW), max(dBot, abs(q.x) - halfW));
  float railsIn = fillw(dRails, max(0.05, railW * 1.5)) * alive * inBarX;
  float railsHalo = (1.0 - S) * EDGE * 0.7 * halo(max(dRails, 0.0), min(0.13, railW * 2.2)) * alive * inBarX;
  float railsA = max(railsIn, railsHalo);
  float railCore = clamp(1.0 - min(abs(uv.y - y1) - railW * 0.5, abs(uv.y - y0) - railW * 0.55) / max(railW, 0.01), 0.0, 1.0);
  vec3 railCol = mix(c0, c2, 0.42 + 0.58 * railCore);
  vec3 railBody = mix(railCol, inked(railCol, dRails), smoothstep(0.06, 0.14, railW) * S);
  col = curtainOver(vec4(mix(c0, railBody, railsIn), railsA), col);

  // Soft glow spilling above the crest in soft themes (only above it, never below).
  float above = uv.y - y1;
  float crestGlow = (1.0 - S) * EDGE * 0.42 * halo(max(above, 0.0), 0.11) * smoothstep(0.0, 0.012, above) * inBarX * alive;
  col = curtainOver(vec4(mix(c0, c2, 0.55), crestGlow), col);

  // Stay clean outside the wall box.
  return vec4(col.rgb, col.a * step(0.001, inBox + crestGlow + railsHalo));
}`,
});

/**
 * The glowing floor emitter rail at the barrier's foot, with small emitter nubs at the foot of each bar.
 * `span` stretches the rail across the lane, `thick` its half-thickness, and `pulse` breathes it while the wall holds.
 */
export const floorSeam = defineShape({
  name: 'gap-floor-seam',
  about: 'A glowing floor emitter line with small emitter nubs at the foot of each bar that expands across the lane and shrinks shut on stop.',
  params: {
    span: 0.86,
    thick: 0.16,
    aspect: 6,
    solid: 0,
    pulse: 1,
    ticks: 7,
  },
  glsl: `float sdRect(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float span = max(0.02, p_span);
  float w = p_thick;
  float alive = step(mix(0.004, 0.022, S), w) * step(0.04, span);
  float pxW = PIXEL > 0.0 ? max(w, PIXEL * 0.65 * alive) : w;
  float ax = clamp(abs(uv.x) / span, 0.0, 1.0);
  float hw = pxW * mix(1.0, 0.5, pow(ax, 5.0));
  float d = sdRect(vec2(uv.x * p_aspect, uv.y), vec2(span * p_aspect, hw));
  float breath = 1.0 - 0.14 * p_pulse * (0.5 + 0.5 * cos(TURN * U)) * (1.0 - S);
  float inside = fillw(d, max(0.06, hw * 1.8)) * alive;
  float glowR = min(0.28, 0.08 + hw * 1.8);
  float g = (1.0 - S) * EDGE * 0.72 * halo(max(d, 0.0), glowR) * alive * breath;
  float spine = clamp(1.0 - abs(uv.y) / max(hw, 0.012), 0.0, 1.0);
  vec3 fillCol = mix(c0, c1, spine * spine * (0.7 + 0.3 * breath));
  // Short emitter nubs rising along the rail at the foot of each bar.
  float nt = max(1.0, floor(p_ticks + 0.5));
  float dt = abs(fract(uv.x / span * nt + 0.5) - 0.5) * (span / nt) * p_aspect;
  float tickH = hw * (1.15 + 0.5 * breath);
  float dTick = max(max(dt - hw * 0.5, -uv.y - hw), uv.y - tickH);
  float tick = fillw(dTick, max(0.05, hw * 2.2)) * alive * step(abs(uv.x), span * 0.96);
  fillCol = mix(fillCol, c1, tick * 0.85);
  vec3 body = mix(fillCol, inked(fillCol, d), smoothstep(0.05, 0.12, hw) * S);
  vec3 col = mix(mix(c2, c0, 0.5), body, inside);
  col = mix(col, c1, tick * (1.0 - inside) * 0.8);
  return vec4(col, max(max(inside, g), tick));
}`,
});

/**
 * 2D-host fallback for the flanking 3D column meshes: a rounded shaded energy pylon with rising ripple bands,
 * accent caps at crest and foot, and a glowing centre slot. `aspect` is the quad's width over height.
 */
export const postColumn = defineShape({
  name: 'gap-post-column',
  about: 'An upright energy pylon fallback for 2D hosts: a shaded rounded pillar with accent caps, a centre slot and rising bands.',
  params: {
    aspect: 0.47,
    solid: 0,
    flow: 4,
  },
  glsl: `float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  const float SX = 0.84;
  const float SY = 0.90;
  float S = clamp(p_solid, 0.0, 1.0);
  float wy = clamp((uv.y + SY) / (2.0 * SY), 0.0, 1.0);
  float d = sdRound(uv, vec2(SX, SY), 0.22);
  float inside = fillw(d, 0.5);
  float flowTurns = max(0.0, floor(p_flow + 0.5));
  float band = pow(0.5 + 0.5 * cos(TURN * (wy * 2.5 - U * flowTurns)), 4.0);
  float cyl = 1.0 - 0.30 * pow(clamp(abs(uv.x) / SX, 0.0, 1.0), 1.7);
  vec3 body = mix(c1, c0, clamp(0.22 + 0.55 * wy + 0.3 * band, 0.0, 1.0)) * (0.82 + 0.18 * cyl);
  body = mix(body, c0, 0.22 * band);
  // Accent caps at the crest and the foot, and a glowing centre slot.
  float capTop = smoothstep(SY - 0.24, SY - 0.13, uv.y);
  float capBot = 1.0 - smoothstep(-SY + 0.11, -SY + 0.22, uv.y);
  float cap = clamp(max(capTop, capBot), 0.0, 1.0);
  body = mix(body, c2, cap * (0.72 + 0.28 * band));
  float slot = 1.0 - smoothstep(0.035, 0.075, abs(uv.x));
  body = mix(body, c2, slot * (0.45 + 0.35 * band));
  // Sharp highlight stripe on the lit side of the cylinder.
  float hl = 1.0 - smoothstep(0.02, 0.13, abs(uv.x + SX * 0.36));
  body = mix(body, c0, hl * 0.45 * (1.0 - S));
  vec3 col = mix(body, inked(body, d * 1.6 * SIZE.y), S);
  float glow = (1.0 - S) * EDGE * 0.45 * halo(max(d, 0.0), 0.14);
  return vec4(col, max(inside, glow));
}`,
});
