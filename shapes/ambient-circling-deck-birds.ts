// Shapes for seabirds circling above a wet wooden deck: the perspective planked deck, wet puddle ripples with
// mirrored circling bird reflections, and a wheeling 3D-banked flock of flapping gulls.
import { defineShape } from '../core/define.ts';

/** Shared GLSL helpers: tapered capsules, rounded boxes, and the circling orbit shared by birds and deck reflections. */
const COMMON = `
float cbSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float cbMin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float cbCount() { return clamp(floor(p_count + 0.5), 1.0, 8.0); }
float cbAngle(float k, float n, float pace) {
  float jitter = (hash21(vec2(k, 1.7 + fract(PLAY * 5.3))) - 0.5) * (1.5 / n);
  float lap = mix(0.18 + 0.04 * sin(6.2831853 * U + k), U, pace);
  return 6.2831853 * (k / n + PLAY + lap) + jitter;
}
float cbRadMul(float k) {
  return 0.76 + 0.24 * hash21(vec2(k, 4.1 + fract(PLAY * 3.7)));
}
float cbHeightOff(float k) {
  return (hash21(vec2(k, 7.3 + fract(PLAY * 6.1))) - 0.5) * 0.34;
}
`;

/** Wet planked wooden deck in perspective, with damp grooves, sheen pools and a bright wet far rail. */
export const wetDeck = defineShape({
  name: 'wet-deck',
  about:
    'A perspective planked wooden deck glistened by rain or sea spray: c0 planks, c1 damp seams and pooled sheen, ' +
    'c2 bright wet catch-lights and far rail edge. vis closes it cleanly.',
  params: {
    /** How strongly wet sheen pools cover the planks (0.3..1.8). */
    wetness: 1,
    /** Motion pace: 1 animated shimmer, 0 calm for reduced motion. */
    pace: 1,
    /** Visibility 1..0 for clean closing without ghosting. */
    vis: 1,
  },
  glsl: `
float wdBox(vec2 p, vec2 h) {
  vec2 q = abs(p) - h;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float life = smoothstep(0.04, 0.85, p_vis);
  float soft = smoothstep(0.1, 0.5, EDGE);

  // Perspective trapezoid representing the wet deck slab, with clean margin inside its quad so the halo never clips.
  float y0 = -0.74 * SIZE.y * life;
  float y1 = 0.56 * SIZE.y * life;
  float spanY = max(y1 - y0, 0.001);
  float v = clamp((w.y - y0) / spanY, 0.0, 1.0);
  float halfW = mix(0.84, 0.58, v) * SIZE.x * life;
  float dy = max(y0 - w.y, w.y - y1);
  float dx = abs(w.x) - halfW;
  float dDeck = (max(dx, dy) - 0.04 * life) + 10.0 * step(life, 0.1);

  // Perspective-converging deck planks (8 boards across) + staggered plank butt seams.
  float px = w.x / max(halfW, 0.001);
  float plankPos = (px + 1.0) * 4.0;
  float plankIdx = floor(plankPos);
  float plankFrac = fract(plankPos);
  float seamW = mix(0.055, 0.09, 1.0 - soft);
  float seamLine = 1.0 - smoothstep(seamW * 0.35, seamW, min(plankFrac, 1.0 - plankFrac));
  float joinY = fract(v * 2.4 + hash21(vec2(plankIdx, 2.3 + fract(PLAY * 4.1))));
  float buttLine = (1.0 - smoothstep(0.016, 0.038, min(joinY, 1.0 - joinY))) * 0.65;
  float grooves = clamp(max(seamLine, buttLine), 0.0, 1.0);

  // Subtle per-plank timber variation so each board reads cleanly.
  float plankTone = hash21(vec2(plankIdx, 6.1 + fract(PLAY * 3.3))) * 0.18;

  // Sleek directional wet sheen bands gliding across the damp timber (no blotchy patches).
  float shimmer = sin(6.2831853 * U * p_pace + px * 3.2 - v * 5.0) * 0.5 + 0.5;
  float band1 = exp(-pow(abs((px - 0.22 * sin(v * 2.8 + 6.2831853 * U * p_pace)) * 1.55), 2.0));
  float band2 = exp(-pow(abs((px + 0.58 - 0.15 * cos(v * 3.2 - 6.2831853 * U * p_pace)) * 2.4), 2.0));
  float sheenRaw = clamp((0.68 * band1 + 0.45 * band2) * (0.72 + 0.28 * shimmer) * (0.45 + 0.55 * v), 0.0, 1.0);
  float wetCut = clamp(0.56 - 0.18 * p_wetness, 0.18, 0.62);
  float sheenPool = smoothstep(wetCut, wetCut + mix(0.04, 0.26, soft), sheenRaw);
  float glintBand = smoothstep(wetCut + 0.22, wetCut + mix(0.26, 0.42, soft), sheenRaw + 0.12 * shimmer);

  // Far deck rail / gunwale trim and near lip bevel.
  float railMask = smoothstep(0.87, 0.96, v);
  float lipMask = 1.0 - smoothstep(0.0, 0.11, v);

  // Stronger plank-seam and sheen contrast so wet timber reads crisply on both dark and light backdrops.
  vec3 plankCol = mix(c0, c1, clamp(0.10 + plankTone * 1.15 + 0.62 * grooves, 0.0, 1.0));
  vec3 body = mix(plankCol, c1, clamp(0.54 * sheenPool, 0.0, 0.72));
  body = mix(body, c2, clamp(0.55 * glintBand * clamp(p_wetness * 0.8, 0.25, 1.0) + 0.78 * railMask, 0.0, 1.0));
  body = mix(body, c0, 0.42 * lipMask);

  float cov = fillw(dDeck / SIZE.y, 0.45);
  float haloA = EDGE * 0.20 * p_wetness * life * halo(max(dDeck, 0.0) / SIZE.y, 0.12);
  vec3 outCol = inked(body, dDeck / SIZE.y * 1.25);
  return vec4(outCol, max(cov, haloA));
}`,
});

/** Wet puddle ripples and mirrored circling bird reflections gliding across the wet deck plane. */
export const deckRipples = defineShape({
  name: 'deck-ripples',
  about:
    'Expanding perspective puddle rings and moving wet-surface reflections under each circling bird: c0 reflections, ' +
    'c1 bright wet glints, c2 ripple rings. Works with or without the deck object.',
  params: {
    /** Birds circling overhead (3..8), driving their moving wet reflections. */
    count: 5,
    /** Horizontal radius of the circling path, in units. */
    rx: 2,
    /** Perspective vertical radius of the circling path, in units. */
    ry: 0.6,
    /** Bird scale, scaling the reflected silhouette streaks. */
    birdSize: 1,
    /** Wetness strength scaling ripple size and sheen visibility (0.3..1.8). */
    wetness: 1,
    /** Motion pace: 1 normal circling/ripples, 0 calm for reduced motion. */
    pace: 1,
    /** Visibility 1..0 for clean closing. */
    vis: 1,
  },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float life = smoothstep(0.04, 0.85, p_vis);
  float soft = smoothstep(0.1, 0.5, EDGE);
  float n = cbCount();
  float minPx = PIXEL * SIZE.y;

  vec3 col = c0;
  float a = 0.0;

  // 1) Mirrored circling bird reflection streaks gliding on the wet deck plane.
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float on = step(fk + 0.5, n);
    float ang = cbAngle(fk, n, p_pace);
    float rMul = cbRadMul(fk);
    float oz = sin(ang);
    // Project bird XZ position onto the deck trapezoid.
    float rx = cos(ang) * p_rx * rMul * 0.82;
    float ry = -0.10 * SIZE.y + oz * 0.42 * SIZE.y * rMul;
    float persp = mix(1.15, 0.72, 0.5 + 0.5 * oz);
    float wetScale = (0.55 + 0.45 * clamp(p_wetness, 0.3, 1.8));
    float hw = max(0.38 * p_birdSize * persp * wetScale * life, minPx * 1.4);
    float hh = max(0.075 * p_birdSize * persp * wetScale * life, minPx * 0.75);
    vec2 q = (w - vec2(rx, ry)) / vec2(max(hw, 0.001), max(hh, 0.001));
    // Subtle shimmering horizontal ripple distortion on the reflection.
    q.x += 0.14 * sin(q.y * 5.0 + 6.2831853 * 2.0 * U * p_pace + fk * 2.1);
    float dRef = (length(q) - 1.0) * hh + 10.0 * (1.0 - on) + 10.0 * step(life, 0.1);
    float cov = fillw(dRef / SIZE.y, 2.2 * hh / SIZE.y) * mix(0.95, 0.68, soft);
    // Inner bright wet glint along the centre of each moving reflection.
    float glint = fillw((dRef + 0.45 * hh) / SIZE.y, 1.4 * hh / SIZE.y);
    vec3 rCol = mix(c0, c1, 0.28 + 0.55 * glint);
    col = mix(col, rCol, cov);
    a = a + cov * (1.0 - a);
  }

  // 2) Expanding perspective puddle ripple rings stratified across 4 deck zones so they never clump in pixel art.
  for (int j = 0; j < 4; j++) {
    float fj = float(j);
    float ph = fract(fj * 0.27 + hash21(vec2(fj, 8.4 + fract(PLAY * 6.7))) * 0.22);
    float cyc = mix(0.42 + 0.10 * sin(6.2831853 * U + fj * 1.9), fract(2.0 * U + ph), p_pace);
    float zoneX = (mod(fj, 2.0) * 2.0 - 1.0) * (0.42 - 0.10 * floor(fj * 0.5));
    float zoneY = (floor(fj * 0.5) * 2.0 - 1.0) * 0.20 - 0.09;
    float jx = (hash21(vec2(fj, 2.9 + fract(PLAY * 4.3))) - 0.5) * 0.18;
    float jy = (hash21(vec2(fj, 5.7 + fract(PLAY * 3.1))) - 0.5) * 0.12;
    float px = (zoneX + jx) * SIZE.x;
    float py = (zoneY + jy) * SIZE.y;
    float rad = (0.11 + 0.36 * cyc) * (0.65 + 0.32 * p_wetness) * life;
    float fadeR = sin(3.1415926 * cyc);
    float thick = max(0.025 * (0.55 + 0.45 * p_wetness) * fadeR * life, minPx * 0.70 * step(0.18, fadeR));
    vec2 rp = (w - vec2(px, py)) * vec2(1.0, 2.9);
    float dRing = abs(length(rp) - rad) - thick + 10.0 * step(fadeR * life, 0.12);
    float covR = fillw(dRing / SIZE.y, 1.8 * max(thick, 0.02) / SIZE.y) * mix(1.0, 0.82 * fadeR, soft);
    vec3 ringCol = mix(c2, c1, 0.42 * (1.0 - cyc));
    col = mix(col, ringCol, covR);
    a = a + covR * (1.0 - a);
  }

  return vec4(col, a);
}`,
});

/** Wheeling 3D-banked flock of flapping seabirds circling overhead. */
export const circlingBirds = defineShape({
  name: 'circling-birds',
  about:
    'Up to eight 3D-banked flapping seabirds circling in a perspective ellipse: c0 main body and inner wings, ' +
    'c1 sunlit chest and upper wing highlight, c2 swept wingtips and forked tail.',
  params: {
    /** Number of circling birds (3..8). */
    count: 5,
    /** Horizontal orbit radius, in units. */
    rx: 2,
    /** Vertical perspective orbit radius, in units. */
    ry: 0.6,
    /** Wingspan scale of the birds. */
    birdSize: 1,
    /** Wingbeats per orbit lap (integer 1..5). */
    flaps: 3,
    /** Motion pace: 1 circling and flapping, 0 gentle hover for reduced motion. */
    pace: 1,
    /** Visibility 1..0 for clean closing. */
    vis: 1,
  },
  glsl: `${COMMON}
// Project 3D bird-local point (bx forward, by0 up, bz0 right-wing) with inward bank roll into 2D screen space.
vec2 cbProj(float bx, float by0, float bz0, float fx, float fz, float cr, float sr) {
  float by = by0 * cr - bz0 * sr;
  float bz = by0 * sr + bz0 * cr;
  return vec2(bx * fx - bz * fz, by + (bx * fz + bz * fx) * 0.44);
}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float n = cbCount();
  float life = smoothstep(0.04, 0.84, p_vis);
  float soft = smoothstep(0.1, 0.5, EDGE);
  float flaps = max(1.0, floor(p_flaps + 0.5));
  float minThick = max(0.0, PIXEL * SIZE.y * 0.65);

  vec3 col = c0;
  float a = 0.0;
  float bestZ = -9.0;

  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float on = step(fk + 0.5, n);
    float ang = cbAngle(fk, n, p_pace);
    float rMul = cbRadMul(fk);
    float oz = sin(ang); // -1 near foreground, +1 far background

    // Orbit position in quad units; gently rises and shrinks as p_vis closes.
    float pull = mix(0.4, 1.0, life);
    vec2 pos = vec2(
      cos(ang) * p_rx * rMul * pull,
      oz * p_ry * rMul * pull + cbHeightOff(fk) * max(p_ry, 0.35) + (1.0 - life) * 0.45
    );

    float persp = mix(1.22, 0.76, 0.5 + 0.5 * oz);
    float sc = 0.82 * p_birdSize * persp * life * on;
    float big = max(sc, 0.0001);
    vec2 q = (w - pos) / big;

    // Wingbeat phase: integer cycles per loop so U = 0 and U = 1 match identically.
    float ph0 = hash21(vec2(fk, 9.2 + fract(PLAY * 4.7)));
    float ph = 6.2831853 * (flaps * U * p_pace + ph0) + (1.0 - p_pace) * 0.4 * sin(6.2831853 * U + fk);
    float amp = mix(0.28, 0.46, clamp((flaps - 1.0) / 4.0, 0.0, 1.0)) * mix(0.28, 1.0, p_pace);
    float lift1 = sin(ph) * amp + 0.14;
    float lift2 = sin(ph - 0.62) * amp * 1.25 - 0.02;

    // Forward tangent in world XZ and graceful inward bank angle so both swept gull wings stay dramatic.
    float fx = -sin(ang);
    float fz = cos(ang);
    float roll = 0.28 + 0.14 * abs(fz);
    float cr = cos(roll);
    float sr = sin(roll);

    // Iconic swept gull landmarks projected to 2D local space (broad curved M-wings, compact beak & fanned tail).
    vec2 pHead = cbProj(0.38, 0.05, 0.0, fx, fz, cr, sr);
    vec2 pChest = cbProj(0.06, 0.01, 0.0, fx, fz, cr, sr);
    vec2 pTail = cbProj(-0.34, -0.02, 0.0, fx, fz, cr, sr);
    vec2 pTailL = cbProj(-0.44, -0.03, -0.15, fx, fz, cr, sr);
    vec2 pTailR = cbProj(-0.44, -0.03, 0.15, fx, fz, cr, sr);

    vec2 pSh = cbProj(0.04, 0.03, 0.0, fx, fz, cr, sr);
    vec2 pWL = cbProj(0.09, 0.11 + lift1, -0.46, fx, fz, cr, sr);
    vec2 pTL = cbProj(-0.30, 0.05 + lift2, -0.94, fx, fz, cr, sr);
    vec2 pWR = cbProj(0.09, 0.11 + lift1, 0.46, fx, fz, cr, sr);
    vec2 pTR = cbProj(-0.30, 0.05 + lift2, 0.94, fx, fz, cr, sr);

    // Bold readable proportions with pixel-art thickness floor so every gull reads at 96 px and in pixel mode.
    float pxF = minThick / big;
    float rBody = max(0.12, pxF);
    float rHead = max(0.068, pxF * 0.85);
    float rInner = max(0.11, pxF);
    float rMid = max(0.086, pxF * 0.9);
    float rTip = max(0.042, pxF * 0.72);

    float dBody = cbMin(
      cbSeg(q, pTail, pChest, rHead, rBody),
      cbSeg(q, pChest, pHead, rBody * 0.92, rHead * 0.75),
      0.06
    );
    float dTail = min(
      cbSeg(q, pTail, pTailL, rHead * 0.75, rTip),
      cbSeg(q, pTail, pTailR, rHead * 0.75, rTip)
    );
    float dInL = cbSeg(q, pSh, pWL, rInner, rMid);
    float dInR = cbSeg(q, pSh, pWR, rInner, rMid);
    float dOutL = cbSeg(q, pWL, pTL, rMid, rTip);
    float dOutR = cbSeg(q, pWR, pTR, rMid, rTip);

    float dMain = cbMin(dBody, min(dInL, dInR), 0.06);
    float dAccent = min(dTail, min(dOutL, dOutR));
    float dBird = min(dMain, dAccent);

    float away = 10.0 * step(life, 0.1) + 10.0 * step(sc, 0.02);
    float dWorld = dBird * big + away;
    float detail = 0.55 * sc / SIZE.y;
    float cov = fillw(dWorld / SIZE.y, detail);
    float haloA = EDGE * 0.38 * halo(max(dWorld, 0.0) / SIZE.y, 0.10 * sc / SIZE.y) * on * life;

    // Three-role bird colouring: c0 body/inner wings, c2 swept wingtips & tail, c1 sunlit upper edge & chest.
    float accentMask = (1.0 - smoothstep(-0.025, 0.025, dAccent - dMain));
    float sunMask = smoothstep(-0.04, 0.14, q.y - 0.15 * dBird);
    vec3 bCol = mix(c0, c2, 0.85 * accentMask);
    bCol = mix(bCol, c1, 0.55 * sunMask * (1.0 - 0.45 * accentMask));

    // Crisp cartoon ink outline in bird-local units so vivid body/wing colour fills the interior in Toon.
    vec3 shown = inked(bCol, dBird * 1.15);
    float totalCov = max(cov, haloA);
    float depthZ = -oz; // higher depthZ is closer to viewer

    // Painter-style depth priority: closer birds paint over farther ones, with clean alpha blending.
    float front = step(bestZ, depthZ);
    float blendW = mix(totalCov * (1.0 - a), totalCov, front);
    col = mix(col, shown, clamp(blendW, 0.0, 1.0));
    a = a + totalCov * (1.0 - a);
    bestZ = mix(bestZ, depthZ, step(0.35, cov) * front);
  }
  return vec4(col, a);
}`,
});
