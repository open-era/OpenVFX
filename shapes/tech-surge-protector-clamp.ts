// Shapes for tech.surge-protector-clamp: a row of wall sockets along a dim skirting board with breathing
// ground-hole indicator pinpricks and a soft idling wall glow.
//
// All animation reads U (0..1) with integer cycle counts (never T or SEED), so the loop wraps with zero seam.
import { defineShape } from '../core/define.ts';

/** Shared world-to-uv stage and strip layout inputs read by all three shapes. */
const STRIP = {
  /** Quad half-width in world units. */
  hx: 2.65,
  /** Quad half-height in world units. */
  hy: 1.7,
  /** Half-length of the surge protector strip in world units. */
  len: 2.05,
  /** Half-height of the strip faceplate in world units. */
  halfH: 0.56,
  /** Number of wall sockets along the row (2..8). */
  sockets: 6,
  /** Brightness and halo reach multiplier (0.3..1.9). */
  glow: 1.0,
  /** Integer idle breathing cycles per loop period (1..3). */
  rate: 1,
  /** Breathing depth 0.2..1.0. */
  depth: 0.78,
  /** Phase ripple lag across the row of sockets (0 = exact unison). */
  lag: 0.16,
  /** 1 for flat themes (fx.look.solid > 0); 0 for soft-light themes. */
  solid: 0,
  /** 1 in calm reduced-motion mode; 0 for full motion. */
  calm: 0,
  /** Per-play random offset in 0..1. */
  phase: 0,
};

// Shared SDF helpers & socket row coordinate helper.
const STRIP_GLSL = `
float sdRBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - max(b - vec2(r), vec2(0.01));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// Centre x of socket index fi (0..n-1), evenly centred across the outlet zone to the right of the clamp block.
float socketX(float fi, float n, float halfLen) {
  float leftEnd = -halfLen * 0.60;
  float rightEnd = halfLen * 0.90;
  float t = (fi + 0.5) / max(n, 1.0);
  return mix(leftEnd, rightEnd, t);
}
// Smooth idle breathing level in 0.08..1.0 for a point along the strip (t in 0..1).
float idleBreath(float t) {
  const float TURN = 6.2831853;
  if (p_calm > 0.5) return 0.78;
  float spd = floor(p_rate + 0.5);
  float wave = 0.5 - 0.5 * cos(TURN * (spd * U - t * p_lag + p_phase));
  return mix(1.0 - 0.88 * p_depth, 1.0, wave);
}`;

export const surgeWallHum = defineShape({
  name: 'surge-wall-hum',
  about:
    'Soft breathing wall glow spilling up the dim skirting board behind the socket strip, plus crisp idling hum arcs: ' +
    'c0 breathing wall halo, c1 warm inner rim glow, c2 skirting board trim.',
  params: {
    ...STRIP,
    /** Width scale for flat-theme thinning. */
    width: 0.065,
  },
  thin: 'width',
  glsl: `${STRIP_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float g = clamp(p_glow, 0.25, 2.0);
  float tRow = clamp((w.x / max(p_len, 0.3) + 1.0) * 0.5, 0.0, 1.0);
  float br = idleBreath(tRow);

  // Soft breathing wall dome spilling onto the dim plaster above and around the strip (in world units, safely padded inside quad).
  vec2 domeP = vec2(w.x, (w.y - p_halfH * 0.12) * 0.92);
  float dBox = sdRBox(domeP, vec2(p_len * 0.94, p_halfH * 0.90), 0.16);
  float reachW = (0.24 + 0.28 * g) * (0.48 + 0.56 * br);
  float edgeGuard = (1.0 - smoothstep(0.76, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.98, abs(uv.y)));
  float dimK = clamp(p_width / 0.045, 0.0, 1.0);
  float wallSoft = (1.0 - S) * halo(max(dBox, 0.0), reachW) * (0.26 + 0.44 * clamp(g * 0.65, 0.2, 1.35)) * (0.35 + 0.65 * br) * edgeGuard * dimK;

  // Clean skirting board moulding trim along the bottom & top of the wall panel behind the strip.
  float skirtBot = -p_halfH * 1.24;
  float skirtTop = p_halfH * 1.24;
  float dSkirtB = max(abs(w.y - skirtBot) - 0.036, abs(w.x) - p_len * 1.08);
  float dSkirtT = max(abs(w.y - skirtTop) - 0.022, abs(w.x) - p_len * 1.05);
  float skirtA = max(fillw(dSkirtB / max(p_hy, 0.1), 0.28), fillw(dSkirtT / max(p_hy, 0.1), 0.25) * 0.65) * mix(0.5, 1.0, S);

  // Flat themes (toon/pixel): crisp breathing idle-hum halo ring expanding clearly outward on inhale & pulling in on exhale.
  float dStripBox = sdRBox(w, vec2(p_len * 0.98, p_halfH * 0.96), 0.14);
  float ringOff = (0.07 + 0.24 * g * br) / max(p_hy, 0.1);
  float humW = max(p_width * (0.48 + 0.52 * br) / max(p_hy, 0.1), 0.82 * PIXEL * S);
  float dRing = abs(dStripBox / max(p_hy, 0.1) - ringOff);
  float humSolid = stroke(dRing, humW) * step(0.28, g) * step(0.02, p_width);

  float a = clamp(max(max(wallSoft, humSolid * S), skirtA), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(br * 0.65, 0.0, 1.0));
  if (skirtA > max(wallSoft, humSolid * S) * 0.8) col = mix(c2, c0, 0.35);

  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(col, a * on);
}`,
});

export const surgeStripBody = defineShape({
  name: 'surge-strip-body',
  about:
    'The horizontal surge protector strip housing with cord collar, clamp rocker block, and 2..8 recessed 3-prong wall sockets: ' +
    'c0 strip housing body, c1 bevelled faceplate & trim, c2 clamp block accent & socket wells.',
  params: {
    ...STRIP,
    /** Bevel thickness for flat-theme thinning. */
    width: 0.08,
  },
  thin: 'width',
  glsl: `${STRIP_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float n = clamp(floor(p_sockets + 0.5), 2.0, 8.0);
  float halfL = p_len;
  float halfH = p_halfH;

  // Main chamfered surge-protector chassis + left power cord strain-relief collar.
  float dBody = sdRBox(w, vec2(halfL, halfH), min(0.15, halfH * 0.32));
  float dCollar = sdRBox(w - vec2(-halfL - 0.12, 0.0), vec2(0.14, halfH * 0.32), 0.04);
  float dChassis = min(dBody, dCollar);
  float dFace = sdRBox(w, vec2(halfL - 0.08, halfH - 0.08), min(0.10, halfH * 0.24));

  // Clamp block & rocker switch on the left end of the strip.
  float clampX = -halfL * 0.79;
  float dClampBox = sdRBox(w - vec2(clampX, 0.0), vec2(min(0.17, halfL * 0.12), halfH * 0.64), 0.04);
  float dRocker = sdRBox(w - vec2(clampX, halfH * 0.16), vec2(min(0.095, halfL * 0.075), halfH * 0.24), 0.022);

  // Compute nearest socket face and its unmistakable 3-prong slots (two blade slots + lower round ground hole).
  float dWells = 1e4;
  float dSlots = 1e4;
  float sockSpan = (halfL * 1.38) / max(n, 2.0);
  float wellW = clamp(sockSpan * 0.40, 0.12, 0.28);
  float wellH = clamp(halfH * 0.64, 0.20, 0.40);

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float inRow = step(fi, n - 0.5);
    float sx = socketX(fi, n, halfL);
    vec2 sp = w - vec2(sx, 0.0);
    float dw = sdRBox(sp, vec2(wellW, wellH), min(0.045, wellW * 0.3));
    // Two upper vertical blade slots + lower circular ground hole.
    float slotX = wellW * 0.42;
    float slotY = wellH * 0.26;
    float dS1 = sdRBox(sp - vec2(-slotX, slotY), vec2(wellW * 0.14, wellH * 0.31), 0.01);
    float dS2 = sdRBox(sp - vec2(slotX, slotY), vec2(wellW * 0.14, wellH * 0.31), 0.01);
    float dGnd = length(sp - vec2(0.0, -wellH * 0.30)) - min(wellW * 0.24, wellH * 0.20);
    float ds = min(min(dS1, dS2), dGnd);
    dWells = min(dWells, mix(1e4, dw, inRow));
    dSlots = min(dSlots, mix(1e4, ds, inRow));
  }

  float dChUv = dChassis / max(p_hy, 0.1);
  float dFaceUv = dFace / max(p_hy, 0.1);
  float bodyA = fillw(dChUv, 0.36);
  float faceA = fillw(dFaceUv, 0.32);
  float clampA = fillw(dClampBox / max(p_hy, 0.1), 0.28);
  float rockA = fillw(dRocker / max(p_hy, 0.1), 0.24);
  float wellA = fillw(dWells / max(p_hy, 0.1), 0.24);
  float slotA = fillw(dSlots / max(p_hy, 0.1), 0.16);

  // Clean sculpted plastic/metal housing: deep secondary body so glowing pinpricks stand out vividly!
  float sheen = smoothstep(-halfH, halfH, w.y);
  vec3 housingCol = mix(c0 * 0.72, c0, 0.4 + 0.5 * sheen);
  vec3 faceCol = mix(c0, c1, 0.34 + 0.36 * sheen);
  vec3 col = mix(housingCol, faceCol, faceA);
  col = mix(col, mix(c0, c2, 0.32), wellA * 0.78);
  // Crisp dark-tinted recessed socket prong holes (darkening c0 keeps full recolourability).
  col = mix(col, c0 * 0.36, slotA * 0.92);
  col = mix(col, mix(c0, c2, 0.52), clampA * 0.85);
  col = mix(col, c2, rockA * 0.94);

  // Crisp bevel highlight around faceplate.
  float bevelW = max(0.018 / max(p_hy, 0.1), 0.75 * PIXEL * S);
  float bevelA = stroke(dFaceUv, bevelW) * bodyA;
  col = mix(col, c1, bevelA * 0.62);

  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(inked(col, dChUv), bodyA * on);
}`,
});

export const surgePinprickGlow = defineShape({
  name: 'surge-pinprick-glow',
  about:
    'The row of tiny steady indicator pinpricks near each socket ground hole plus the clamp status LED, breathing slowly together: ' +
    'c0 bright pinprick core, c1 vibrant indicator LED halo, c2 soft breathing wash.',
  params: {
    ...STRIP,
    /** Pinprick radius scale for flat-theme thinning. */
    width: 0.068,
  },
  thin: 'width',
  glsl: `${STRIP_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float n = clamp(floor(p_sockets + 0.5), 2.0, 8.0);
  float halfL = p_len;
  float halfH = p_halfH;
  float g = clamp(p_glow, 0.25, 2.0);
  float wellH = clamp(halfH * 0.64, 0.20, 0.40);
  float sockSpan = (halfL * 1.38) / max(n, 2.0);

  float pinR = max(p_width * (0.58 + 0.24 * min(g, 1.6)), 0.85 * PIXEL * max(p_hy, 0.1) * S);
  float haloR = (0.14 + 0.24 * g) / max(p_hy, 0.1);
  // Cap flat-theme per-socket ring radius so neighbouring socket halos never collide into noise in pixel art!
  float maxRingW = min(sockSpan * 0.34, halfH * 0.45);

  float coreSum = 0.0;
  float haloSum = 0.0;
  float ringSum = 0.0;

  // 1. Clamp block main status LED on the left end of the strip (lower half of clamp block).
  {
    float clampX = -halfL * 0.79;
    vec2 cp = w - vec2(clampX, -halfH * 0.32);
    float br = idleBreath(0.0);
    float dC = length(cp) / max(p_hy, 0.1);
    float rC = (pinR * 1.18 * (0.68 + 0.42 * br)) / max(p_hy, 0.1);
    coreSum = max(coreSum, fillw(dC - rC, 0.22) * mix(0.42 + 0.58 * br, 1.0, S));
    haloSum = max(haloSum, (1.0 - S) * halo(max(dC - rC * 0.3, 0.0), haloR * 1.15 * (0.45 + 0.65 * br)) * (0.32 + 0.68 * br));
    float ringR = min(pinR * (1.55 + 0.95 * br * clamp(g * 0.6, 0.25, 1.1)), maxRingW) / max(p_hy, 0.1);
    ringSum = max(ringSum, S * stroke(dC - ringR, max(0.015 / max(p_hy, 0.1), 0.75 * PIXEL)) * step(0.55, br * g));
  }

  // 2. Row of 2..8 ground-hole indicator pinpricks breathing slowly together along the strip.
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float inRow = step(fi, n - 0.5);
    float t = n > 1.5 ? fi / (n - 1.0) : 0.5;
    float sx = socketX(fi, n, halfL);
    // Tiny steady pinprick nestled right beside/below each socket's ground hole!
    vec2 pp = w - vec2(sx, -wellH * 0.68);
    float br = idleBreath(t);
    float dP = length(pp) / max(p_hy, 0.1);
    float rP = (pinR * (0.62 + 0.48 * br)) / max(p_hy, 0.1);

    float cA = fillw(dP - rP, 0.22) * mix(0.38 + 0.62 * br, 1.0, S) * inRow;
    float hA = (1.0 - S) * halo(max(dP - rP * 0.3, 0.0), haloR * (0.42 + 0.68 * br)) * (0.30 + 0.70 * br) * clamp(g * 0.78, 0.3, 1.38) * inRow;
    // Flat themes: crisp compact breathing ring round each pinprick (only appears near peak inhale, zero crowding).
    float ringR = min(pinR * (1.35 + 0.85 * br * clamp(g * 0.6, 0.25, 1.1)), maxRingW) / max(p_hy, 0.1);
    float rA = S * stroke(dP - ringR, max(0.014 / max(p_hy, 0.1), 0.75 * PIXEL)) * step(0.58, br * g) * inRow;

    coreSum = max(coreSum, cA);
    haloSum = max(haloSum, hA);
    ringSum = max(ringSum, rA);
  }

  float a = clamp(max(max(coreSum, haloSum), ringSum), 0.0, 1.0);
  vec3 col = mix(c2, c1, clamp(haloSum * 1.15 + ringSum, 0.0, 1.0));
  col = mix(col, c0, clamp(coreSum * 0.92, 0.0, 1.0));

  float on = step(mix(1e-4, 0.45 * px, S), p_width);
  return vec4(col, a * on);
}`,
});
