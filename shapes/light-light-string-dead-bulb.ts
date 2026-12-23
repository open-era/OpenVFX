// Shapes for light.light-string-dead-bulb: a draped porch string of glowing pearl mini bulbs broken by one dark,
// cracked centre bulb whose neighbouring glow stops short of the gap, plus a crisp fractured-glass specular glint.
import { defineShape } from '../core/define.ts';

/**
 * A draped catenary cord with an odd row of mini bulbs (5, 7 or 9): the centre bulb flares, cracks and goes dark,
 * leaving a clean dark gap where the warm glow of its neighbours stops short.
 * c0 is primary (lit pearl bulbs & glow), c1 secondary (cord, sockets & dark dead bulb), c2 accent (hot filament cores & glass crack glint).
 */
export const bulbStrand = defineShape({
  name: 'light-light-string-dead-bulb-strand',
  about: 'A catenary light string of glowing mini bulbs with one dark, cracked centre bulb breaking the glow.',
  thin: '',
  params: {
    /** Total bulbs along the string (5, 7 or 9; snapped to an odd integer so one bulb sits dead-centre). */
    bulbs: 7,
    /** How wide the dark gap opens around the dead centre bulb (0.12..0.72). */
    gap: 0.34,
    /** Catenary cord sag depth toward the centre (0.06..0.52). */
    sag: 0.26,
    /** Size multiplier for the mini bulbs and sockets (0.65..1.45). */
    bulbScale: 1,
    /** Filament overload flash before blow-out (0..1). */
    flare: 0,
    /** Dead-bulb state (0 still lit .. 1 cracked and dark). */
    blown: 1,
    /** Specular glass glint intensity across the cracked centre bulb (0.25..2). */
    glint: 1,
    /** Clean scale-out near the end so flat themes leave zero ghost (1 standing .. 0 gone). */
    vis: 1,
  },
  glsl: `float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float cordHeight(float x, float halfW, float sag) {
  float nx = clamp(x / max(halfW, 0.1), -1.0, 1.0);
  return 0.24 - sag * (1.0 - nx * nx);
}

vec4 shape(vec2 uv) {
  float minVis = mix(0.32, 0.24, smoothstep(0.05, 0.3, EDGE));
  float sc = max(p_vis, 0.001);
  if (p_vis <= minVis) return vec4(0.0);

  // Scale coordinates around origin for clean solid shrink-out at end.
  vec2 p = uv / sc;
  if (max(abs(p.x), abs(p.y)) > 0.98) return vec4(0.0);

  // Snap bulb count to odd 5, 7 or 9 so there is always one exact centre bulb.
  float rawN = clamp(floor(p_bulbs + 0.5), 5.0, 9.0);
  float n = floor(rawN * 0.5) * 2.0 + 1.0;
  float midIdx = (n - 1.0) * 0.5;
  float halfW = 0.78;

  // ---- 1. Draped catenary wire cord spanning [-halfW, +halfW].
  float cx = clamp(p.x, -halfW, halfW);
  float cy = cordHeight(cx, halfW, p_sag);
  float slope = (2.0 * p_sag * cx) / max(halfW * halfW, 0.05);
  float cordW = mix(0.024, 0.019, smoothstep(0.05, 0.35, EDGE));
  float dCord = (length(p - vec2(cx, cy)) / sqrt(1.0 + slope * slope)) - cordW;

  // ---- 2. Evaluate the 5 nearest bulb slots along the row (5 loop iterations, <= 8 for WGSL/gate) for seamless halos.
  float spacing = (2.0 * halfW) / max(n - 1.0, 2.0);
  float approxIdx = floor((p.x + halfW) / max(spacing, 0.05) + 0.5);
  float bR = 0.086 * p_bulbScale * mix(1.0, 0.78, smoothstep(5.0, 9.0, n));

  float minLitD = 1e5;
  float minLitRingD = 1e5;
  float minSockD = 1e5;
  float deadBulbD = 1e5;
  vec2 deadLoc = vec2(0.0);
  float litGlowSum = 0.0;

  for (int k = -2; k <= 2; k++) {
    float idx = clamp(approxIdx + float(k), 0.0, n - 1.0);
    float offset = idx - midIdx;
    float signO = offset < -0.1 ? -1.0 : (offset > 0.1 ? 1.0 : 0.0);
    // Push neighbouring bulbs outward by gapWidth so the dark gap around the dead bulb widens unmistakably.
    float baseX = (offset / max(midIdx, 1.0)) * halfW;
    float gapPush = signO * p_gap * 0.28 * (1.0 - abs(offset) / (midIdx + 1.4));
    float bx = clamp(baseX + gapPush, -halfW, halfW);
    float by = cordHeight(bx, halfW, p_sag);

    // Small socket collar hanging from the cord.
    vec2 sPos = vec2(bx, by - bR * 0.52);
    vec2 sq = abs(p - sPos) - vec2(bR * 0.42, bR * 0.44);
    float dSock = length(max(sq, 0.0)) + min(max(sq.x, sq.y), 0.0);
    minSockD = min(minSockD, dSock);

    // Bold pearl teardrop mini bulb hanging beneath its socket.
    vec2 bPos = vec2(bx, by - bR * 1.48);
    vec2 bp = p - bPos;
    float teardrop = 1.0 - 0.22 * clamp(bp.y / max(bR, 0.01), -1.0, 1.0);
    float dBulb = length(vec2(bp.x / max(teardrop, 0.6), bp.y * 0.86)) - bR;

    if (abs(offset) < 0.25) {
      deadBulbD = dBulb;
      deadLoc = bp / max(bR, 0.01);
    } else {
      minLitD = min(minLitD, dBulb);
      // Crisp bright aura ring around ONLY the lit bulbs on flat themes so the dark gap jumps out immediately.
      float dRing = abs(length(bp) - bR * 1.38) - 0.015;
      minLitRingD = min(minLitRingD, dRing);
      // Velvety circular warm glow around each lit neighbour — stops cleanly short of the dead centre gap!
      float gapMask = smoothstep(0.09 + p_gap * 0.34, 0.24 + p_gap * 0.54, abs(p.x));
      float h = halo(max(length(bp) - bR, 0.0), 0.20 + 0.06 * p_bulbScale) * gapMask;
      litGlowSum = max(litGlowSum, h);
    }
  }

  // ---- 3. Jagged cracked-glass hairline across the dead centre bulb + crisp specular glint.
  float dCrack1 = segD(deadLoc, vec2(-0.58, 0.48), vec2(0.08, 0.04)) - 0.11;
  float dCrack2 = segD(deadLoc, vec2(0.08, 0.04), vec2(-0.24, -0.62)) - 0.11;
  float dCrack3 = segD(deadLoc, vec2(0.08, 0.04), vec2(0.62, -0.26)) - 0.09;
  float dCrack = min(min(dCrack1, dCrack2), dCrack3) * bR;

  float edgeFade = 1.0 - smoothstep(0.80, 0.96, max(abs(p.x), abs(p.y)));
  float cordA = fillw(dCord * sc, 0.09);
  float sockA = fillw(minSockD * sc, 0.11);
  float litA = fillw(minLitD * sc, 0.14);
  float deadA = fillw(deadBulbD * sc, 0.14);
  float flatLitRingA = (1.0 - smoothstep(0.05, 0.3, EDGE)) * fillw(minLitRingD * sc, 0.08);

  // Glowing halo on lit neighbours (and brief overload flare on centre bulb before it blows).
  float flareHalo = EDGE * p_flare * 0.95 * halo(max(deadBulbD, 0.0), 0.26) * edgeFade;
  float litHalo = EDGE * 0.72 * litGlowSum * edgeFade;

  float solidParts = max(max(max(cordA, sockA), max(litA, deadA)), flatLitRingA);
  float a = max(solidParts, max(litHalo, flareHalo));
  if (a <= 0.001) return vec4(0.0);

  // Colouring strictly from c0 (primary), c1 (secondary), c2 (accent).
  vec3 cordCol = c1;
  vec3 sockCol = mix(c1, c0, 0.25);

  // Lit pearl bulbs: bright warm c0 pearl shell with radiant c2 centre heart.
  float litHot = smoothstep(0.0, -bR * 0.85, minLitD);
  vec3 litCol = mix(c0, c2, 0.42 + 0.54 * litHot);

  // Centre bulb: flares bright c2 before blow-out, then drops into dark shadowed c1 glass with bright c2 crack glint.
  float crackLine = (1.0 - smoothstep(0.0, 0.014, dCrack)) * p_blown;
  float glassRim = smoothstep(-bR * 0.38, 0.0, deadBulbD) * p_blown;
  float specDot = (1.0 - smoothstep(0.14, 0.46, length(deadLoc - vec2(-0.34, 0.26)))) * p_blown;
  float glintBoost = clamp(0.45 + 0.55 * p_glint, 0.2, 1.5);
  vec3 darkGlass = mix(c1 * 0.55, c1, glassRim * 0.85);
  darkGlass = mix(darkGlass, c2, clamp((crackLine * 0.82 + specDot * 0.72) * glintBoost, 0.0, 1.0));
  vec3 centerCol = mix(mix(c0, c2, 0.55 + 0.45 * p_flare), darkGlass, p_blown);

  // Composite cleanly back-to-front: outer bulb corona shades smoothly from c1 (secondary) to c0 (primary).
  vec3 litHaloCol = mix(c1, c0, smoothstep(0.15, 0.78, litGlowSum));
  vec3 haloCol = mix(litHaloCol, c2, clamp(flareHalo / max(litHalo + flareHalo, 0.001), 0.0, 1.0));
  vec3 col = mix(haloCol, cordCol, cordA);
  col = mix(col, c2, flatLitRingA);
  col = mix(col, sockCol, sockA);
  col = mix(col, litCol, litA);
  col = mix(col, centerCol, deadA);

  // Scale ink distance so toon outlines stay crisp and thin around bold bright mini bulbs.
  float dOuter = min(min(minLitD, deadBulbD), minSockD) * sc;
  float inkD = dOuter * max(1.0, 0.075 / max(bR * sc, 0.015));
  vec3 inkedCol = mix(col, inked(col, inkD), clamp(max(max(litA, deadA), sockA), 0.0, 1.0));
  return vec4(inkedCol, a);
}`,
});

/**
 * Crisp 4-point specular glint flashing across the cracked glass of the dead centre bulb.
 * c0 is core (star centre), c1 accent (glint rays), c2 primary (soft flare halo).
 */
export const deadCrackGlint = defineShape({
  name: 'light-light-string-dead-bulb-glint',
  about: 'A sharp 4-point fractured-glass glint flashing on a cracked dead bulb.',
  thin: '',
  params: {
    /** Glint reach inside the quad (0..0.72), shrinks to 0 at end so flat themes leave no ghost. */
    reach: 0.55,
    /** Rotation angle of the star glint in radians. */
    rot: 0.35,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_reach <= 0.08) return vec4(0.0);

  vec2 p = rot2(p_rot) * uv;
  float r = length(p);
  float L = p_reach;

  // Sharp 4-point star glint + small tilted fracture facet cross.
  float s1 = max(abs(p.x) * 4.4 + abs(p.y), abs(p.y) * 4.4 + abs(p.x)) - L;
  vec2 p2 = rot2(0.785398) * p;
  float s2 = max(abs(p2.x) * 4.0 + abs(p2.y), abs(p2.y) * 4.0 + abs(p2.x)) - L * 0.58;
  float d = min(s1, s2) * 0.32;

  float edgeFade = 1.0 - smoothstep(0.74, 0.95, r);
  float starA = fillw(d, max(L * 0.5, 0.10));
  float haloA = EDGE * 0.58 * halo(max(d, 0.0), 0.16 * L + 0.04) * edgeFade;
  float a = max(starA, haloA);
  if (a <= 0.001) return vec4(0.0);

  vec3 starCol = mix(c1, c0, smoothstep(L * 0.45, 0.0, r));
  vec3 col = mix(c2, starCol, clamp(starA / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});
