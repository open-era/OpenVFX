// Shapes for ambient.hot-cocoa-marshmallow-melt: the steaming ceramic cocoa mug, the outward liquid displacement
// ripples, and the sagging marshmallow raft melting down to a pale foam rim. All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * A 3/4-perspective ceramic mug filled with rich swirling hot cocoa.
 * Padded inside [-0.74, 0.74] so glow and rim never clip the quad border.
 * c0: ceramic lip & handle highlight (primary), c1: mug body & deep cocoa pool (secondary), c2: glaze stripe & meniscus (accent).
 */
export const cocoaMug = defineShape({
  name: 'cocoa-mug',
  about: 'A 3/4 ceramic mug with a side handle and warm swirling cocoa pool that ripples as the marshmallow sags.',
  params: { reveal: 1, push: 0, side: 1, swirl: 0 },
  thin: '',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_reveal, 0.0, 1.0);
  float alive = step(0.05, sc);
  vec2 q = uv / max(sc, 0.05);

  // Mug dimensions padded comfortably inside the quad.
  float rx = 0.50;
  float ry = 0.21;
  vec2 rimC = vec2(0.0, 0.22);
  vec2 baseC = vec2(0.0, -0.34);

  // Ceramic handle on left or right based on p_side.
  float sgn = p_side < 0.0 ? -1.0 : 1.0;
  vec2 hC = vec2(sgn * 0.50, -0.06);
  vec2 hP = (q - hC) / vec2(0.18, 0.23);
  float dHandleOut = (length(hP) - 1.0) * 0.19;
  float dHandleIn = (length(hP) - 0.56) * 0.19;
  float dHandle = max(max(dHandleOut, -dHandleIn), -sgn * (q.x - sgn * 0.42));

  // Tapered ceramic mug body between rimC and baseC.
  float ty = clamp((q.y - baseC.y) / max(rimC.y - baseC.y, 0.01), 0.0, 1.0);
  float bodyW = mix(rx * 0.84, rx, smoothstep(0.0, 1.0, ty));
  vec2 bodyC = vec2(0.0, (rimC.y + baseC.y) * 0.5);
  float dBodyRect = sdRoundBox(vec2(q.x * (rx / max(bodyW, 0.1)), q.y - bodyC.y), vec2(rx, (rimC.y - baseC.y) * 0.5), 0.06);

  // Rounded base ellipse and top ceramic rim ellipse.
  float dBase = (length((q - baseC) / vec2(rx * 0.84, ry * 0.72)) - 1.0) * 0.24;
  float dRimOut = (length((q - rimC) / vec2(rx, ry)) - 1.0) * 0.28;
  float dCocoa = (length((q - rimC) / vec2(rx * 0.86, ry * 0.76)) - 1.0) * 0.24;

  float dMugBody = min(min(dBodyRect, dBase), dRimOut);
  float dAll = min(dMugBody, dHandle);

  // Ceramic glaze band around the lower belly of the mug.
  float bandY = abs(q.y - (-0.10 + 0.06 * (1.0 - (q.x / rx) * (q.x / rx)))) - 0.055;
  float onBody = fillw(dMugBody, 0.05) * (1.0 - fillw(dRimOut, 0.04));
  float glazeBand = fillw(bandY, 0.04) * onBody;

  // Ceramic body shading: distinct primary front + secondary depth + bold accent glaze stripe.
  float cylShade = smoothstep(-rx, rx, q.x);
  vec3 bodyCol = mix(c1, c0, 0.34 + 0.42 * (1.0 - abs(cylShade * 2.0 - 0.68)));
  bodyCol = mix(bodyCol, c2, 0.82 * glazeBand);

  // Handle colour: primary ceramic rim with accent highlight.
  vec3 handleCol = mix(c1, c0, 0.62);
  float handleMask = fillw(dHandle, 0.05) * (1.0 - fillw(dMugBody, 0.04));

  // Rolled ceramic top rim lip.
  float rimMask = fillw(dRimOut, 0.05) * (1.0 - fillw(dCocoa, 0.04));
  vec3 rimCol = mix(c0, c2, 0.32 + 0.22 * smoothstep(-0.3, 0.4, -q.x));

  // Rich swirling hot cocoa liquid pool inside the mug (deep secondary pool so bright marshmallow & accent ripples pop!).
  vec2 cUv = (q - rimC) / vec2(rx * 0.86, ry * 0.76);
  float cR = length(cUv);
  float cAng = atan(cUv.y, cUv.x);
  float swirlWave = 0.5 + 0.5 * sin(cR * 11.0 - p_push * 5.2 + cAng * 2.0 + p_swirl * 3.14159);
  float pushRing = (1.0 - smoothstep(0.0, 0.16, abs(cR - mix(0.32, 0.84, clamp(p_push, 0.0, 1.0)))));
  vec3 cocoaCol = mix(c1, c0, 0.08 + 0.16 * swirlWave * smoothstep(0.18, 0.92, cR));
  cocoaCol = mix(cocoaCol, c2, 0.52 * pushRing * clamp(p_push * 1.4, 0.0, 1.0));
  // Warm liquid meniscus against the inner ceramic wall.
  float meniscus = fillw(abs(cR - 0.93) * 0.24 - max(0.016, 0.75 * PIXEL), 0.04);
  cocoaCol = mix(cocoaCol, c0, 0.45 * meniscus);
  float cocoaMask = fillw(dCocoa, 0.04);

  vec3 col = bodyCol;
  col = mix(col, handleCol, handleMask);
  col = mix(col, rimCol, rimMask);
  col = mix(col, cocoaCol, cocoaMask);

  float body = fillw(dAll, 0.05);
  float softGlow = step(0.2, EDGE) * EDGE * 0.28 * halo(max(dAll, 0.0), 0.11);
  float a = max(body, softGlow) * alive;
  return vec4(inked(col, dAll), a);
}`,
});

/**
 * Outward elliptical cocoa displacement ripples pushed away from the sagging marshmallow.
 * c0: bright crest (accent), c1: outer wave (primary), c2: inner trough (secondary).
 */
export const cocoaRipple = defineShape({
  name: 'cocoa-ripple',
  about: 'Concentric elliptical cocoa ripples pushed outward across the mug surface by the melting marshmallow.',
  params: { radius: 0.45, width: 0.08, reveal: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float wBase = p_width * p_reveal;
  float minVis = mix(0.015, 0.005, step(0.2, EDGE));
  float alive = step(minVis, wBase);
  float w = max(wBase, 0.90 * PIXEL);

  vec2 eUv = uv / vec2(0.70, 0.29);
  float r = length(eUv);
  float d1 = abs(r - p_radius) * 0.36 - w * 0.5;
  float r2 = max(0.08, p_radius - 0.22);
  float d2 = abs(r - r2) * 0.36 - w * 0.36;
  float d = min(d1, mix(9.0, d2, step(0.28, p_radius)));

  float outerMix = step(d1, d2);
  vec3 col = mix(c1, c0, outerMix * 0.75 + 0.25 * smoothstep(w * 0.5, -w * 0.5, d1));
  col = mix(col, c2, 0.35 * (1.0 - outerMix));

  float body = fillw(d, max(w * 2.2, 0.05));
  float softGlow = step(0.2, EDGE) * EDGE * 0.42 * halo(max(d, 0.0), w * 1.4 + 0.025);
  float a = max(body, softGlow) * alive;
  float inkD = d * max(1.0, 0.13 / max(w * 1.6, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * A floating cylindrical marshmallow raft that softens from the edges inward, sags into a wide glossy dome,
 * and finally leaves only a delicate pale foam rim floating on the cocoa before dissolving cleanly.
 * c0: pale sugar body & rim (core or primary), c1: creamy melted dome & side (primary), c2: melted sugar collar & highlight (accent).
 */
export const marshmallowRaft = defineShape({
  name: 'marshmallow-raft',
  about: 'A plump marshmallow floating on cocoa that softens inward, sags into a dome, and leaves a pale melting foam rim.',
  params: {
    melt: 0,
    sag: 0.72,
    rimW: 0.14,
    reveal: 1,
    tilt: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_reveal, 0.0, 1.0);
  float alive = step(0.05, sc);
  float m = clamp(p_melt, 0.0, 1.0);
  // Slight seeded tilt for organic floating posture.
  vec2 q = rot2(p_tilt * (1.0 - m * 0.75)) * (uv / max(sc, 0.05));

  // Stage 1 (m: 0 -> 0.55): plump pillow cylinder softens and sags downward while widening into a soft dome.
  // Stage 2 (m: 0.55 -> 1.0): dome center sinks under the cocoa until only a pale melted foam rim remains inside the mug.
  float sagU = smoothstep(0.05, 0.78, m) * clamp(p_sag, 0.2, 1.0);
  float spread = mix(1.0, 1.24 + 0.14 * p_sag, smoothstep(0.06, 0.85, m));
  float rx = 0.28 * spread;
  float ry = 0.125 * spread;

  // Height of the cylindrical marshmallow wall shrinks down as it sags into a low dome.
  float wallH = mix(0.24, 0.02, smoothstep(0.05, 0.72, m) * (0.65 + 0.35 * p_sag));
  // Subtle organic softening wobble along the edges as heat works inward.
  float ang = atan(q.y, q.x);
  float softEdge = (0.014 + 0.022 * sin(m * 3.14159)) * (sin(ang * 3.0 + SEED * 6.283) * 0.55 + cos(ang * 5.0 - SEED * 4.0) * 0.45);

  vec2 botC = vec2(0.0, -0.04 - 0.03 * sagU);
  vec2 topC = botC + vec2(0.0, wallH);

  // Base footprint & melted foam spread ellipse.
  float rBot = length((q - botC) / vec2(rx, ry)) + softEdge;
  float dBot = (rBot - 1.0) * 0.24;

  // Top face / soft dome cap: starts crisp flat-topped cylinder, rounds into a dome as it sags.
  float topScale = mix(0.95, 0.82, smoothstep(0.10, 0.75, m));
  float domeBulge = mix(0.02, 0.10, smoothstep(0.10, 0.55, m)) * (1.0 - smoothstep(0.58, 0.92, m));
  vec2 domeC = topC + vec2(0.0, domeBulge * 0.45);
  float rTop = length((q - domeC) / vec2(rx * topScale, ry * topScale + domeBulge)) + softEdge * 0.8;
  float dTop = (rTop - 1.0) * 0.22;

  // Vertical cylinder wall connecting bottom and top faces (shrinks away during sag).
  float wallHalfW = rx * mix(0.96, 0.88, clamp((q.y - botC.y) / max(wallH, 0.02), 0.0, 1.0));
  float dWall = max(abs(q.x) - wallHalfW, max(q.y - topC.y, botC.y - q.y));
  float dPillow = min(min(dBot, dTop), mix(9.0, dWall, step(0.025, wallH)));

  // Hollowing center as the dome sinks beneath the cocoa (m: 0.55 -> 1.0), leaving a pale melted foam rim!
  float rimPhase = smoothstep(0.52, 0.94, m);
  float rimThick = max(p_rimW * mix(1.0, 0.48, smoothstep(0.84, 1.0, m)), 0.95 * PIXEL);
  float holeR = mix(0.0, max(0.24, 1.0 - rimThick * 1.95), rimPhase);
  float dHole = (holeR - rBot) * 0.24;

  // Blend smoothly from full sagging dome to hollow pale foam rim.
  float dShape = rimPhase > 0.02 ? max(dPillow, dHole) : dPillow;

  // Foam collar spreading slightly outside the base where warm cocoa melts the sugar edge.
  float collarW = max(p_rimW * 0.45 * smoothstep(0.12, 0.75, m), 0.85 * PIXEL);
  float dCollar = abs(rBot - 1.01) * 0.24 - collarW;
  float dAll = min(dShape, mix(9.0, dCollar, step(0.12, m)));

  // Shading: c0 bright pillow top & pale foam rim, c1 creamy side wall & softened slope, c2 warm sugar melt collar.
  float topMask = fillw(dTop, 0.05) * (1.0 - rimPhase * 0.65);
  float sideShade = smoothstep(-rx, rx, q.x);
  vec3 wallCol = mix(c1, c0, 0.35 + 0.32 * (1.0 - abs(sideShade * 1.8 - 0.55)));
  // Glossy soft dome highlight near upper-left of the sagging cap, plus strong accent sugar edge so it pops on light bg too.
  float gloss = (1.0 - smoothstep(0.0, 0.45, length((q - (domeC + vec2(-0.10 * rx, 0.22 * ry))) / vec2(rx * 0.55, ry * 0.55))));
  vec3 topCol = mix(c0, c2, 0.34 * (1.0 - gloss));
  vec3 col = mix(wallCol, topCol, topMask);

  // Emphasize the melting sugar edge collar and final pale rim with bold c2 + c0 separation.
  float collarMask = fillw(dCollar, max(collarW * 2.0, 0.05)) * step(0.12, m);
  col = mix(col, mix(c2, c0, 0.35), collarMask * 0.85);
  // As the center melts down to only the pale rim, contrast the outer foam edge (c2) against the bright rim crest (c0).
  float rimInner = smoothstep(0.2, 1.0, rBot);
  vec3 paleRimCol = mix(c2, c0, smoothstep(0.35, 0.88, rimInner));
  col = mix(col, paleRimCol, rimPhase * 0.88);

  float body = fillw(dAll, 0.05);
  float softGlow = step(0.2, EDGE) * EDGE * 0.26 * halo(max(dAll, 0.0), 0.07);
  float a = max(body, softGlow) * alive;

  float inkD = dAll * max(1.0, 0.14 / max(rimThick * 1.8, 0.08));
  return vec4(inked(col, inkD), a);
}`,
});
