// Custom shapes for ui.pager-message-scroll: a 1990s belt-clipped grey pocket pager body, a backlit LCD screen with
// scrolling segmented digits, thin expanding chirp rings, and directional speaker chirp wave arcs.
import { defineShape } from '../core/define.ts';

const BOX_GLSL = `
float sdPagerBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
`;

export const pagerBody = defineShape({
  name: 'pager-body',
  about:
    'A compact 1990s grey pocket pager clipped to a belt: rounded rectangular shell, metallic top belt clip clasp, ' +
    'front LCD bezel, speaker grille dots and three bottom rubber keys. Painted with c0 shell, c1 bezel/backlight spill, c2 clip & trim.',
  thin: '',
  params: {
    /** Overall pager scale in uv units. */
    scale: 0.78,
    /** Screen backlight spill onto the front bezel (0..1.6). */
    spill: 1,
    /** Speaker chirp pulse 0..1 (highlights the speaker grille when a chirp fires). */
    chirp: 0,
  },
  glsl: `${BOX_GLSL}
vec4 shape(vec2 uv) {
  float s = max(p_scale, 0.1);
  vec2 p = uv / s;

  // Classic horizontal pocket pager shell (slightly wider than tall) + steel belt clip peeking over top edge.
  float dCase = sdPagerBox(p - vec2(0.0, -0.04), vec2(0.92, 0.64), 0.16);
  float dClip = sdPagerBox(p - vec2(-0.18, 0.62), vec2(0.42, 0.16), 0.06);
  float dClipNotch = sdPagerBox(p - vec2(-0.18, 0.64), vec2(0.24, 0.06), 0.02);
  float dOuter = min(dCase, dClip) * s;
  float bodyA = fill(dOuter);

  // Recessed front bezel frame around the LCD window.
  float dBezel = sdPagerBox(p - vec2(-0.08, 0.08), vec2(0.68, 0.34), 0.07) * s;
  float dWin = sdPagerBox(p - vec2(-0.08, 0.08), vec2(0.58, 0.25), 0.04) * s;
  float bezelMask = fillw(dBezel, 0.22) * (1.0 - fillw(dWin, 0.18));
  float winMask = fillw(dWin, 0.18);

  // Three classic bottom rubber control keys (read / select / light).
  float k1 = sdPagerBox(p - vec2(-0.44, -0.44), vec2(0.14, 0.075), 0.03);
  float k2 = sdPagerBox(p - vec2(-0.08, -0.44), vec2(0.14, 0.075), 0.03);
  float k3 = sdPagerBox(p - vec2(0.28, -0.44), vec2(0.14, 0.075), 0.03);
  float keysMask = fillw(min(k1, min(k2, k3)) * s, 0.16);

  // Speaker grille cluster on the right face (2x3 tidy dots).
  float spkMask = 0.0;
  for (int i = 0; i < 6; i++) {
    float colIdx = mod(float(i), 2.0);
    float rowIdx = floor(float(i) / 2.0);
    vec2 dp = p - vec2(0.67 + colIdx * 0.11, 0.22 - rowIdx * 0.14);
    spkMask = max(spkMask, fillw((length(dp) - 0.036) * s, 0.12));
  }

  // Subtle top bevel sheen and green/primary backlight spill around the screen bezel.
  float bevelGrad = clamp(0.5 + 0.5 * (p.y + 0.3), 0.0, 1.0);
  float spillField = exp(-max(dWin, 0.0) * 6.0) * clamp(p_spill, 0.0, 1.5);
  float clipMask = fillw(dClip * s, 0.18) * (1.0 - fillw(dCase * s, 0.16));

  vec3 shellCol = mix(c0 * 0.72, c0 * 1.12, bevelGrad);
  shellCol = mix(shellCol, c1, clamp(spillField * 0.32, 0.0, 0.55));
  vec3 clipCol = mix(c2 * 0.85, c2 * 1.15, 0.5 + 0.5 * p.x);
  clipCol = mix(clipCol, c0 * 0.45, fillw(dClipNotch * s, 0.14) * 0.65);

  vec3 col = shellCol;
  col = mix(col, clipCol, clipMask);
  col = mix(col, mix(c0 * 0.52, c1, 0.38 + 0.32 * min(p_spill, 1.3)), bezelMask);
  col = mix(col, c0 * 0.28, winMask);
  col = mix(col, mix(c0 * 0.48, c2, 0.55), keysMask);
  col = mix(col, mix(c0 * 0.25, c2, 0.35 + 0.65 * clamp(p_chirp, 0.0, 1.0)), spkMask);

  if (EDGE < 0.2) {
    vec3 flatCol = c0;
    flatCol = mix(flatCol, c2, step(0.5, clipMask));
    flatCol = mix(flatCol, mix(c0 * 0.62, c1, 0.45), step(0.5, bezelMask));
    flatCol = mix(flatCol, c0 * 0.32, step(0.5, winMask));
    flatCol = mix(flatCol, c2, step(0.5, keysMask));
    flatCol = mix(flatCol, mix(c0 * 0.25, c2, step(0.35, p_chirp)), step(0.5, spkMask));
    col = flatCol;
  }

  float edgeGuard = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float softHalo = EDGE * 0.20 * halo(max(dOuter, 0.0), 0.11) * clamp(p_spill * 0.6, 0.2, 1.0) * edgeGuard;
  return vec4(inked(col, dOuter), max(bodyA, softHalo));
}`,
});

export const pagerLcdScreen = defineShape({
  name: 'pager-lcd-screen',
  about:
    'The pale glowing backlit LCD display inside a belt pager, showing crisp scrolling segmented message digits ' +
    'and a top-left signal bar icon. Painted with c0 LCD backlight, c1 wake-up flash core, c2 dark segmented digits.',
  thin: '',
  params: {
    /** Overall scale matching pagerBody so the LCD aligns inside the bezel. */
    scale: 0.78,
    /** Wake-up flash & backlight glow brightness 0..1.6. */
    glow: 1,
    /** Initial wake-up flash spike 0..1 (flashes bright on chirp, then settles steady). */
    flash: 0.5,
    /** Horizontal digit scroll progress (scrolls right-to-left then locks into place). */
    scroll: 0,
  },
  glsl: `${BOX_GLSL}
// Crisp procedural 7-segment style digit glyph inside a local [0..1]x[0..1] cell.
float pagerDigit(vec2 q, float id) {
  float h = hash21(vec2(id, floor(PLAY * 43.0) * 0.37 + 1.3));
  float g = 0.0;
  // Horizontal bars: top, middle, bottom.
  float barX = step(0.18, q.x) * step(q.x, 0.82);
  float topBar = barX * step(0.78, q.y) * step(q.y, 0.92);
  float midBar = barX * step(0.43, q.y) * step(q.y, 0.57);
  float botBar = barX * step(0.08, q.y) * step(q.y, 0.22);
  // Vertical bars: left/right upper & lower.
  float leftX = step(0.14, q.x) * step(q.x, 0.30);
  float rightX = step(0.70, q.x) * step(q.x, 0.86);
  float upY = step(0.50, q.y) * step(q.y, 0.88);
  float loY = step(0.12, q.y) * step(q.y, 0.50);

  // Pick classic 90s numeric patterns deterministically per digit slot.
  float k = floor(h * 6.0);
  g = max(g, topBar * step(0.5, k));
  g = max(g, midBar * step(1.5, mod(k + 2.0, 6.0)));
  g = max(g, botBar * step(0.5, mod(k + 1.0, 5.0)));
  g = max(g, rightX * upY);
  g = max(g, rightX * loY * step(0.5, mod(k + 3.0, 5.0)));
  g = max(g, leftX * upY * step(1.5, k));
  g = max(g, leftX * loY * step(2.5, k));
  return g;
}
vec4 shape(vec2 uv) {
  float s = max(p_scale, 0.1);
  vec2 p = uv / s;
  // Aligned exactly with pagerBody's recessed LCD window (-0.08, 0.08), half-size (0.56, 0.23).
  vec2 wp = p - vec2(-0.08, 0.08);
  float dWin = sdPagerBox(wp, vec2(0.56, 0.23), 0.035) * s;
  float winA = fill(dWin);

  // Normalised screen coords [0..1] inside the LCD window.
  vec2 su = clamp((wp / vec2(0.56, 0.23)) * 0.5 + 0.5, 0.0, 1.0);

  // Scrolling row of 7-segment message digits in the lower 70% of the screen.
  float digitBand = step(0.10, su.y) * step(su.y, 0.74) * step(0.05, su.x) * step(su.x, 0.95);
  float colF = su.x * 7.0 + p_scroll;
  float colIdx = floor(colF);
  vec2 cellQ = vec2(fract(colF), clamp((su.y - 0.10) / 0.64, 0.0, 1.0));
  // Leave a tiny gap between digit slots and show a classic hyphen every 4th slot.
  float isDash = step(3.5, mod(colIdx, 4.0));
  float dash = step(0.22, cellQ.x) * step(cellQ.x, 0.78) * step(0.42, cellQ.y) * step(cellQ.y, 0.58);
  float glyph = mix(pagerDigit(cellQ, mod(colIdx, 19.0)), dash, isDash) * digitBand;

  // Tiny top-left reception signal bars + top-right unread envelope pip.
  float headerY = step(0.80, su.y) * step(su.y, 0.92);
  float barSlot = floor(su.x * 24.0);
  float barMask = headerY * step(su.x, 0.22) * step(0.04, su.x) * step(0.35, fract(su.x * 24.0)) *
                  step(0.88 - barSlot * 0.02, su.y);
  float envMask = headerY * step(0.82, su.x) * step(su.x, 0.93);
  float lcdInk = max(glyph, max(barMask, envMask));

  // Backlit screen gradient: brighter in centre, surging toward c1 core during wake-up flash, with a subtle
  // diagonal glass sheen across the upper-left corner once the display settles into a steady glow.
  float ctr = 1.0 - clamp(length((su - 0.5) * vec2(1.4, 1.2)), 0.0, 1.0);
  float bright = clamp(p_glow, 0.25, 1.6);
  float glassDiag = (1.0 - smoothstep(0.0, 0.14, abs((su.x * 0.65 - su.y) + 0.42))) * 0.24;
  vec3 bgCol = mix(c0 * (0.72 + 0.22 * bright), c1, clamp(ctr * 0.35 + p_flash * 0.68 + glassDiag, 0.0, 0.94));
  vec3 col = mix(bgCol, c2 * 0.32, lcdInk * 0.88);

  if (EDGE < 0.2) {
    vec3 flatBg = mix(c0, c1, step(0.45, p_flash + ctr * 0.28 + glassDiag * 0.8));
    col = mix(flatBg, c2 * 0.30, step(0.5, lcdInk));
  }

  float edgeGuard = 1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y)));
  float softBloom = EDGE * 0.42 * halo(max(dWin, 0.0), 0.18 * clamp(bright, 0.4, 1.4)) * clamp(bright * 0.65, 0.2, 1.0) * edgeGuard;
  return vec4(col, max(winA, softBloom));
}`,
});

export const pagerChirpRing = defineShape({
  name: 'pager-chirp-ring',
  about:
    'A thin crisp ring of light spreading past the pager belt clip on each wake-up chirp and thinning smoothly ' +
    'to nothing. Painted with c0 ring colour, c1 hot centre line, c2 outer halo accent.',
  thin: 'width',
  params: {
    /** Ring radius in quad uv units (kept <= 0.72 so bloom never clips the quad edge). */
    radius: 0.45,
    /** Ring width in quad uv units (animates smoothly to 0). */
    width: 0.055,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float w = max(p_width, 0.0);
  float alive = smoothstep(0.003, 0.016, w);
  float d = abs(rad - p_radius) - w * 0.5;

  float edgeGuard = 1.0 - smoothstep(0.78, 0.97, max(abs(uv.x), abs(uv.y)));
  float coreBand = fillw(d, 0.26);
  float softHalo = EDGE * 0.65 * halo(max(d, 0.0), max(w * 2.4 + 0.02, 0.035));
  float a = max(coreBand, softHalo) * alive * edgeGuard;

  float innerHot = 1.0 - clamp(abs(rad - p_radius) / max(w * 0.5, 0.018), 0.0, 1.0);
  vec3 col = mix(c2, c0, 0.45 + 0.55 * coreBand);
  col = mix(col, c1, innerHot * innerHot * 0.78);

  if (EDGE < 0.2) {
    float flatW = max(w, 0.5 * PIXEL);
    float dFlat = abs(rad - p_radius) - flatW * 0.5;
    float flatBand = fillw(dFlat, 0.20) * smoothstep(0.015, 0.032, w);
    return vec4(mix(c0, c1, step(0.48, innerHot)), flatBand);
  }

  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

export const pagerSpeakerWaves = defineShape({
  name: 'pager-speaker-waves',
  about:
    'Directional curved sound-wave arcs radiating out from the pager speaker grille on each chirp. ' +
    'Painted with c0 wave accent, c1 bright inner arc core, c2 trailing tint.',
  thin: 'width',
  params: {
    /** Outer wave expansion progress 0..1. */
    progress: 0.4,
    /** Arc stroke half-width in uv units (animates to 0 cleanly). */
    width: 0.055,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Waves radiate cleanly toward upper-right (+x, +y around angle 0.52 rad) from the speaker grille.
  vec2 p = uv - vec2(-0.48, -0.26);
  float rad = length(p);
  float ang = atan(p.y, p.x);
  float da = atan(sin(ang - 0.52), cos(ang - 0.52));
  float w = max(p_width, 0.0);
  float alive = smoothstep(0.004, 0.018, w);

  // Two nested crisp sound-wave parentheses travelling cleanly outward from the speaker grille.
  float r1 = 0.26 + 0.66 * p_progress;
  float r2 = 0.08 + 0.56 * p_progress;
  float halfSpan = 0.68;
  float arcFade = smoothstep(halfSpan + 0.14, halfSpan - 0.08, abs(da));
  float localW = w * (0.42 + 0.58 * clamp(1.0 - abs(da) / halfSpan, 0.0, 1.0));

  float d1 = abs(rad - r1) - localW;
  float d2 = abs(rad - r2) - localW * 0.85;
  float d = min(d1, d2);

  float edgeGuard = 1.0 - smoothstep(0.78, 0.97, max(abs(uv.x), abs(uv.y)));
  float a = max(fillw(d, 0.22), EDGE * 0.68 * halo(max(d, 0.0), max(w * 2.1, 0.055))) * arcFade * alive * edgeGuard;
  vec3 col = mix(c2, c0, 0.5 + 0.5 * arcFade);
  col = mix(col, c1, fillw(d + localW * 0.45, 0.16) * 0.72);

  if (EDGE < 0.2) {
    float flatW = max(localW, 0.55 * PIXEL);
    float dFlat = min(abs(rad - r1) - flatW, abs(rad - r2) - flatW * 0.88);
    float flatA = fillw(dFlat, 0.18) * step(abs(da), halfSpan) * smoothstep(0.016, 0.032, w);
    return vec4(mix(c0, c1, step(0.5, fillw(d1, 0.16))), flatA);
  }

  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
