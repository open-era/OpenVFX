// Shapes for a floor power strip whose indicator LEDs relight one after another and stay lit.
// Each shape trades a soft neon glow for a crisp solid shape on flat themes (read from EDGE, never a theme id).
import { defineShape } from '../core/define.ts';

// Shared layout in strip-quad space: p = uv * vec2(ASPECT, 1.0). ASPECT is about 4.2 for the strip's own quad.
// Sockets fill the strip from a little right of the rocker switch at the left end to near the right cap.
const LAYOUT = `
#define STRIP_HX (ASPECT * 0.965)
#define STRIP_HY 0.94
float sdRBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float socketN() { return max(1.0, floor(p_sockets + 0.5)); }
float socketL() { return -STRIP_HX + 0.98; }
float socketR() { return STRIP_HX - 0.36; }
float socketCX(float i) { return socketL() + (i + 0.5) * (socketR() - socketL()) / socketN(); }
`;

/** The power strip housing lying on the floor: beveled plastic body, rocker switch and outlets that energize. */
export const powerStripBody = defineShape({
  name: 'power-strip-body',
  about: 'A floor power strip housing with a rocker switch and a row of sockets that energize one by one.',
  params: { sockets: 5, lit: 0, energy: 1 },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float hx = STRIP_HX;
  float hy = STRIP_HY;
  float bodyD = sdRBox(p, vec2(hx, hy), 0.34);
  float faceD = sdRBox(p, vec2(hx - 0.085, hy - 0.085), 0.28);
  // Deep role-derived shade for the plastic housing, a touch lighter on its top face.
  vec3 col = mix(c0, c1, 0.10) * 0.55;
  col = mix(col, mix(c1, c0, 0.3), fillw(faceD, 0.4) * 0.30);
  // Soft themes get a light bevel along the housing edge.
  float bevel = abs(faceD + 0.045);
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.055, bevel)) * step(0.2, EDGE) * 0.45);
  // Rocker switch on the left end, its bar glowing once power returns.
  float swX = -hx + 0.50;
  float swOn = smoothstep(0.0, 0.7, p_lit);
  float rockerD = sdRBox(p - vec2(swX, -0.03), vec2(0.25, 0.47), 0.10);
  float rockerIn = sdRBox(p - vec2(swX, -0.03), vec2(0.17, 0.38), 0.06);
  col = mix(col, mix(c1, c0, 0.3) * 0.8, fillw(rockerD, 0.22) * 0.9);
  col = mix(col, mix(c0, c1, 0.2) * 0.5, fillw(rockerIn, 0.15) * 0.85);
  float barY = -0.03 - 0.16 + 0.32 * swOn;
  float barD = sdRBox(p - vec2(swX, barY), vec2(0.032, 0.14), 0.025);
  col = mix(col, mix(c2, c1, 0.12), fillw(barD, 0.06) * (0.22 + 0.78 * swOn) * min(1.0, p_energy));
  // Sockets: one recessed outlet below each LED, picked by the nearest column so any count works.
  float n = socketN();
  float pitch = (socketR() - socketL()) / n;
  float swW = min(0.46, pitch * 0.42);
  float fi = clamp(floor((p.x - socketL()) / pitch), 0.0, n - 1.0);
  vec2 rel = p - vec2(socketCX(fi), -0.27);
  float sockD = sdRBox(rel, vec2(swW, 0.39), 0.14);
  float faceIn = sdRBox(rel, vec2(swW - 0.065, 0.33), 0.10);
  float on = smoothstep(0.0, 1.0, clamp(p_lit - fi, 0.0, 1.0));
  float slotD = sdRBox(rel - vec2(-swW * 0.40, 0.03), vec2(0.072, 0.145), 0.03);
  slotD = min(slotD, sdRBox(rel - vec2(swW * 0.40, 0.03), vec2(0.072, 0.145), 0.03));
  float holeD = length(rel - vec2(0.0, -0.15)) - 0.075;
  float openD = min(slotD, holeD);
  float eLit = min(1.0, p_energy);
  // Raised lip in c1, deep recess shade inside it.
  col = mix(col, mix(c1, c0, 0.25), fillw(sockD, 0.3) * 0.95);
  col = mix(col, mix(c0, c1, 0.08) * 0.40, fillw(faceIn, 0.25));
  // The energized outlet face and its slots glow in c2.
  col = mix(col, mix(c2, c0, 0.30), fillw(faceIn, 0.25) * on * 0.34 * eLit);
  float openMask = fillw(openD, 0.08);
  vec3 openCol = mix(mix(c0, c1, 0.04) * 0.22, mix(c2, c1, 0.06), on * eLit);
  col = mix(col, openCol, openMask);
  // Warm spill inside the housing around each energized socket in soft themes.
  float spill = (1.0 - smoothstep(0.0, 1.15, length(rel * vec2(0.62, 1.0)))) * on * eLit;
  col = mix(col, c2, clamp(spill * 0.55, 0.0, 0.6) * step(0.2, EDGE));
  float litFrac = clamp(p_lit / max(n, 1.0), 0.0, 1.0);
  float rim = smoothstep(-0.14, 0.0, bodyD) * fillw(bodyD, 1.0);
  col = mix(col, c2, rim * litFrac * 0.5);
  return vec4(inked(col, bodyD), fill(bodyD));
}`,
});

/** The indicator LED lenses along the strip's far edge: each latches on in turn, pops, and stays lit. */
export const powerStripLeds = defineShape({
  name: 'power-strip-leds',
  about: 'A row of indicator LEDs that relight one after another, each flaring once and then staying lit.',
  params: { sockets: 5, start: 0.08, step: 0.12, lens: 0.24, bloom: 1, flicker: 0.5, seed: 0.5 },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float n = socketN();
  float lens = max(p_lens, PIXEL * 0.55);
  float ledY = 0.47;
  float best = 1e9;
  float bestR = 0.0;
  float bestOn = 0.0;
  float bestPop = 0.0;
  float bestTint = 1.0;
  float glowAcc = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float live = step(fi, n - 0.5);
    vec2 q = p - vec2(socketCX(fi), ledY);
    float r = length(q);
    float raw = (U - p_start) / max(p_step, 1e-4) - fi;
    float on = smoothstep(0.0, 0.38, raw);
    float pop = raw > 0.0 ? max(0.0, 1.0 - raw * 1.7) : 0.0;
    float tint = 0.88 + 0.12 * hash21(vec2(fi + p_seed * 31.0, 5.0));
    // Unsteady flicker while the LED is coming on, seeded per play.
    if (live > 0.5 && raw > 0.0 && raw < 0.38 && p_flicker > 0.0) {
      float cell = floor(U * 150.0 + fi * 0.7);
      float h = hash21(vec2(fi * 1.7 + p_seed * 41.0, cell));
      on = clamp(on + (h - 0.45) * p_flicker * (1.0 - raw / 0.38) * 1.9, 0.0, 1.0);
    }
    on *= live;
    pop *= live;
    float d = r - lens;
    float cand = live > 0.5 ? d : 1e9;
    if (cand < best) { best = cand; bestR = r; bestOn = on; bestPop = pop; bestTint = tint; }
    float hr = lens * (2.6 + 2.4 * pop) * (0.65 + 0.55 * p_bloom);
    glowAcc += on * (0.5 + 1.1 * pop) * halo(max(r - lens, 0.0), max(hr, 1e-3)) * tint;
  }
  vec3 offCol = mix(c1, c0, 0.14) * 0.52;
  vec3 hotCol = mix(c0, c2, 1.0 - smoothstep(0.0, lens * 0.9, bestR)) * (0.6 + 0.4 * bestTint);
  vec3 lensCol = mix(offCol, hotCol, bestOn);
  lensCol = mix(lensCol, c2, bestPop * 0.5);
  // Fade the halo and flare out before the quad border so no glow is cut off at the edge.
  float border = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float fillA = fillw(best, p_lens);
  float softGlow = EDGE * p_bloom * min(1.4, glowAcc * border) * 0.9;
  vec3 haloCol = mix(c0, c2, 0.28);
  vec3 outCol = mix(haloCol, lensCol, fillA);
  float outA = max(fillA, softGlow);
  if (EDGE <= 0.2) {
    // Flat themes: a brief hard flare ring around the LED that just latched, kept inside the quad.
    float ringR = min(lens * (1.25 + 0.5 * bestPop) * (0.85 + 0.2 * min(p_bloom, 1.4)), 0.94 - ledY - lens * 0.25);
    float ringD = abs(bestR - ringR) - max(lens * 0.2, PIXEL * 0.7);
    float ringA = fillw(ringD, p_lens) * step(0.02, bestPop) * step(0.35, bestOn) * border;
    outCol = mix(outCol, mix(c0, c2, 0.35), ringA * (1.0 - fillA));
    outA = max(outA, ringA);
  }
  return vec4(outCol, outA);
}`,
});

/** Soft pool of light on the floor under the strip, growing under each outlet as it energizes. */
export const powerStripPool = defineShape({
  name: 'power-strip-pool',
  about: 'A pool of light on the ground under the strip that spreads under every socket as it powers up.',
  params: { sockets: 5, lit: 0, x0: -0.4, dx: 0.2, bloom: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float acc = 0.0;
  float bestQ = 10.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float live = step(fi, p_sockets - 0.5);
    float on = smoothstep(0.0, 0.8, clamp(p_lit - fi, 0.0, 1.0)) * live;
    float cx = p_x0 + fi * p_dx;
    vec2 q = (uv - vec2(cx, 0.0)) * vec2(1.0, 1.65);
    float r = length(q);
    acc += on * max(0.0, 1.0 - r / 0.52);
    if (on > 0.5 && r < bestQ) bestQ = r;
  }
  if (soft > 0.5) {
    float fall = clamp(acc * 0.78, 0.0, 1.0);
    vec3 pc = mix(c1, c0, smoothstep(0.0, 0.55, fall));
    pc = mix(pc, c2, smoothstep(0.55, 1.0, fall) * 0.45);
    float edge = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
    float a = clamp(pow(fall, 1.3) * p_bloom * 0.85, 0.0, 1.0) * edge;
    return vec4(pc, a);
  }
  // Flat themes: a solid banded pool under the sockets that are already energized.
  float d = bestQ - 0.44;
  float band = clamp(1.0 - bestQ / 0.48, 0.0, 1.0);
  vec3 fc = mix(c1, c0, step(0.28, band));
  fc = mix(fc, c2, step(0.68, band) * 0.55);
  fc *= 0.78 * min(1.2, p_bloom);
  return vec4(inked(fc, d), fillw(d, 0.6));
}`,
});
