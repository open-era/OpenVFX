// Custom shapes for vehicle.tyre-stack-storage:
// 1. bayFloorMark: perspective-flattened concrete storage bay pad with overhead light pool & plumb target crosshairs.
// 2. tyreColumn: a tall snugly stacked column of 3..7 grooved rubber tyre rings with a hollow top rim & cantilevered lean.
// 3. plumbLine: a taut pale vertical plumb line dropping from the top tyre rim to the concrete floor with a
//    pointed plumb bob weight and horizontal lean-deviation gauge bar.
// 4. overheadLamp: a garage bay overhead lamp fixture casting a downward cone of light onto the top tyre rim.
import { defineShape } from '../core/define.ts';

/**
 * Storage bay concrete floor pad, overhead lamp pool, and painted plumb-alignment target crosshairs.
 * Placed in a perspective-flattened quad [w, w * 0.44] so it sits flat beneath the stacked tyres.
 * c0 = concrete bay shadow pad (secondary), c1 = overhead lamp pool & bay ring (primary), c2 = painted floor target lines (accent).
 */
export const bayFloorMark = defineShape({
  name: 'bay-floor-mark',
  about: 'A concrete storage-bay floor pad with a lit bay ring and painted plumb-line target ticks.',
  params: {
    /** Horizontal plumb landing offset in uv units (-0.52..0.52) so the floor target tracks the lean. */
    offset: 0,
    /** Pulse brightness of the floor lamp pool, 0..1. */
    glow: 0.85,
  },
  thin: '',
  glsl: `float sdBoxF(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float r = length(uv);
  float dPad = r - 0.68;
  float dRing = abs(r - 0.74) - max(0.055, PIXEL * 1.2);

  // Painted concrete bay crosshair ticks at the base centre
  vec2 ap = abs(uv);
  float dCrossH = sdBoxF(uv, vec2(0.78, max(0.042, PIXEL * 1.0)));
  float dCrossV = sdBoxF(uv, vec2(max(0.042, PIXEL * 1.0), 0.78));
  float dCross = max(min(dCrossH, dCrossV), 0.28 - r);

  // Painted target ring right where the plumb bob lands on the concrete floor
  vec2 bobPt = vec2(clamp(p_offset, -0.58, 0.58), 0.0);
  float dTarget = abs(length(uv - bobPt) - 0.16) - max(0.04, PIXEL * 1.0);

  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.78, 0.96, max(ap.x, ap.y)));

  float padA = fillw(dPad, 0.24);
  float ringA = fillw(dRing, 0.22);
  float markA = max(fillw(dCross, 0.2), fillw(dTarget, 0.2));

  // Colouring: c0 (secondary) concrete pad under c1 (primary) lamp pool rim under c2 (accent) painted floor guides
  vec3 padCol = mix(c0 * 0.72, c1, (1.0 - smoothstep(0.0, 0.68, r)) * 0.42 * p_glow);
  vec3 col = mix(padCol, c1, clamp(ringA * 0.88, 0.0, 1.0));
  col = mix(col, c2, clamp(markA * 0.95, 0.0, 1.0));

  float bodyA = clamp(max(max(padA, ringA), markA), 0.0, 1.0);
  float glowA = softMode * EDGE * 0.36 * p_glow * halo(max(min(dRing, dTarget), 0.0), 0.1);
  float a = clamp(max(bodyA, glowA) * quadMask, 0.0, 1.0);
  a = mix(step(0.45, bodyA) * step(0.1, quadMask), a, softMode);

  float dAll = min(min(dPad, dRing), min(dCross, dTarget));
  return vec4(inked(col, dAll * 1.25), a);
}`,
});

/**
 * Tall column of 3..7 snugly stacked racing tyres with grooved sidewalls, hollow top rim, and cantilevered lean.
 * Loop runs exactly 7 iterations (strictly <= 8 for OpenVFX source rules & WGSL portability).
 * c0 = rubber tyre body (secondary), c1 = sidewall compound band & chevron highlights (accent), c2 = overhead lamp rim light (primary).
 */
export const tyreColumn = defineShape({
  name: 'tyre-column',
  about: 'A stacked column of grooved rubber tyre rings with a hollow top rim that leans slightly under overhead lighting.',
  params: {
    /** Number of stacked tyres (3..7). */
    count: 5,
    /** Top sideways lean offset in uv units (-0.38..0.38). */
    lean: 0.14,
    /** Half-width of each tyre in uv units (0.28..0.52). */
    tyreW: 0.42,
  },
  thin: '',
  glsl: `float sdRoundBoxT(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float cnt = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float w = clamp(p_tyreW, 0.24, 0.54);
  float stackSpan = 1.46;
  float yBot = -0.74;
  float stepH = stackSpan / cnt;
  float halfH = stepH * 0.5;

  float dBest = 10.0;
  float bestIdx = 0.0;
  vec2 bestLocal = vec2(0.0);

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float t = (fi + 0.5) / cnt;
      // Cantilevered lean: anchored at the concrete floor, leaning quadratically toward the top rim
      float cx = p_lean * (t * t);
      float cy = yBot + (fi + 0.5) * stepH;
      vec2 lp = uv - vec2(cx, cy);
      float dTyre = sdRoundBoxT(lp, vec2(w, halfH), min(halfH * 0.58, 0.08));
      if (dTyre < dBest) {
        dBest = dTyre;
        bestIdx = fi;
        bestLocal = lp;
      }
    }
  }

  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.82, 0.97, max(abs(uv.x), abs(uv.y))));

  // Cylindrical sidewall shading + crisp vertical-chevron tread grooves along outer tread faces
  float xNorm = clamp(bestLocal.x / max(w, 0.05), -1.0, 1.0);
  float yNorm = clamp(bestLocal.y / max(halfH, 0.02), -1.0, 1.0);
  float cylShade = 0.62 + 0.4 * sqrt(max(0.0, 1.0 - xNorm * xNorm * 0.78));
  float chevron = 0.5 + 0.5 * sin(abs(bestLocal.x) * 28.0 - abs(bestLocal.y) * 14.0 + bestIdx * 1.1);
  float treadRidge = smoothstep(0.55, 0.88, chevron) * smoothstep(0.15, 0.7, abs(xNorm));

  // Snug seam crease shadow between stacked tyres so each individual ring separates clearly
  float seamShadow = smoothstep(0.76, 1.0, abs(yNorm));

  // Perspective hollow centre opening on the topmost tyre rim
  float isTop = step(cnt - 1.5, bestIdx);
  vec2 holeP = vec2(bestLocal.x / max(w * 0.54, 0.05), (bestLocal.y - halfH * 0.42) / max(halfH * 0.46, 0.02));
  float inTopHole = isTop * (1.0 - smoothstep(0.75, 1.0, length(holeP)));

  // Colouring: c0 (secondary) matte rubber cylinder, c1 (accent) sidewall compound band & tread chevrons, c2 (primary) overhead rim light
  vec3 rubber = c0 * (cylShade * (0.86 + 0.18 * treadRidge) * (1.0 - 0.32 * seamShadow));
  // Crisp sidewall compound band along outer tread flanks
  float sideStripe = (1.0 - smoothstep(0.05, 0.24, abs(yNorm))) * smoothstep(0.28, 0.78, abs(xNorm));
  vec3 col = mix(rubber, c1, clamp(sideStripe * 0.85 + treadRidge * 0.25, 0.0, 1.0));
  // Overhead bay lamp highlights the upper shoulder of every tyre, brightest around the top rim lip
  float topLight = smoothstep(0.25, 0.94, yNorm) * (0.45 + 0.45 * isTop);
  col = mix(col, c2, clamp(topLight, 0.0, 1.0));
  // Deep recessed hollow inside the topmost tyre opening (derived from c0 so recolours govern it)
  col = mix(col, c0 * 0.26, inTopHole * 0.82);

  float bodyA = fillw(dBest, 0.16);
  float glowA = softMode * EDGE * 0.26 * halo(max(dBest, 0.0), 0.08);
  float a = clamp(max(bodyA, glowA) * quadMask, 0.0, 1.0);
  a = mix(step(0.45, bodyA) * step(0.1, quadMask), a, softMode);

  float inkD = dBest * 1.15;
  vec3 finalCol = mix(c2, inked(col, inkD), bodyA);
  return vec4(finalCol, a);
}`,
});

/**
 * Taut vertical pale plumb line dropping from the top rim of the tyre column straight down to the floor,
 * with a pointed plumb bob weight and a horizontal lean-deviation gauge bar at the base.
 * c0 = taut pale plumb string (core), c1 = pointed plumb bob & lean gauge (accent), c2 = top rim clamp (primary).
 */
export const plumbLine = defineShape({
  name: 'plumb-line',
  about: 'A taut vertical plumb line dropping from the top tyre rim to the floor with a pointed bob and lean gauge.',
  params: {
    /** Horizontal position of the top rim anchor where the plumb line drops from, in uv units. */
    topX: 0.45,
    /** Horizontal position of the floor base rim (0 = stack edge) to visualize lean offset. */
    baseX: 0.35,
    /** Drop reveal 0 (retracted at top) to 1 (fully dropped to concrete floor). */
    drop: 1,
  },
  thin: '',
  glsl: `float sdSegP(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  float dr = clamp(p_drop, 0.0, 1.0);
  if (dr <= 0.04) {
    return vec4(c0, 0.0);
  }
  float yTop = 0.72;
  float yBot = mix(yTop - 0.06, -0.64, dr);
  float xLine = clamp(p_topX, -0.78, 0.78);
  float xBase = clamp(p_baseX, -0.78, 0.78);

  // Taut vertical plumb string dropping straight down from the top rim edge
  float lineR = max(0.022, PIXEL * 0.9);
  float dString = sdSegP(uv, vec2(xLine, yTop), vec2(xLine, yBot + 0.08), lineR);

  // Crisp pointed diamond plumb bob hanging at the bottom end of the string
  vec2 bp = uv - vec2(xLine, yBot + 0.02);
  float dBob = (abs(bp.x) * 1.35 + abs(bp.y) * 0.78) - 0.11;

  // Top rim anchor bracket clamping onto the topmost tyre lip
  float dClamp = length(uv - vec2(xLine, yTop)) - 0.064;

  // Horizontal lean-deviation gauge bar at floor level between base edge and plumb bob
  float dGauge = sdSegP(uv, vec2(xBase, -0.72), vec2(xLine, -0.72), max(0.024, PIXEL * 0.9)) + (1.0 - step(0.82, dr)) * 2.0;

  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.82, 0.97, max(abs(uv.x), abs(uv.y))));

  float strA = fillw(dString, 0.16);
  float bobA = fillw(dBob, 0.18);
  float clampA = fillw(dClamp, 0.18);
  float gaugeA = fillw(dGauge, 0.16);

  vec3 col = c0;
  col = mix(col, c1, clamp(max(bobA, gaugeA), 0.0, 1.0));
  col = mix(col, c2, clamp(clampA * 0.95, 0.0, 1.0));

  float bodyA = clamp(max(max(strA, bobA), max(clampA, gaugeA)), 0.0, 1.0);
  float dAll = min(min(dString, dBob), min(dClamp, dGauge));
  float glowA = softMode * EDGE * 0.45 * halo(max(dAll, 0.0), 0.08);
  float a = clamp(max(bodyA, glowA) * quadMask, 0.0, 1.0);
  a = mix(step(0.45, bodyA) * step(0.1, quadMask), a, softMode);

  vec3 finalCol = mix(c0, inked(col, dAll * 1.35), bodyA);
  return vec4(finalCol, a);
}`,
});

/**
 * Overhead garage bay lamp fixture and downward cone of illumination above the tyre column.
 * c0 = overhead light cone (primary), c1 = hot lamp tube (core), c2 = metal hood & brackets (accent).
 */
export const overheadLamp = defineShape({
  name: 'overhead-lamp',
  about: 'An industrial overhead garage lamp hood casting a downward pool of bay light onto the top tyre rim.',
  params: {
    /** Breathing lamp intensity 0..1. */
    glow: 0.9,
  },
  thin: '',
  glsl: `float sdBoxL(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // Metal lamp hood & glowing bulb strip near top of quad (y = +0.54)
  float dHood = sdBoxL(uv - vec2(0.0, 0.56), vec2(0.46, 0.095), 0.04);
  float dBulb = sdBoxL(uv - vec2(0.0, 0.46), vec2(0.36, 0.045), 0.02);

  // Downward trapezoidal bay light cone fanning smoothly toward the top of the tyre column
  float ySpan = clamp((0.46 - uv.y) / 1.15, 0.0, 1.0);
  float coneHalfW = mix(0.34, 0.78, ySpan);
  float dCone = max(max(abs(uv.x) - coneHalfW, uv.y - 0.45), -0.68 - uv.y);

  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.82, 0.97, max(abs(uv.x), abs(uv.y))));

  float hoodA = fillw(dHood, 0.2);
  float bulbA = fillw(dBulb, 0.18);
  float coneFill = fillw(dCone, 0.22);
  // On soft themes the cone fades smoothly downward; on flat themes draw a crisp short graphic light rim right under the bulb
  float flatCone = step(0.45, fillw(max(abs(uv.x) - mix(0.34, 0.52, clamp((0.46 - uv.y) / 0.32, 0.0, 1.0)), max(uv.y - 0.44, 0.14 - uv.y)), 0.18));
  float coneA = mix(flatCone, coneFill * (1.0 - smoothstep(0.0, 0.95, ySpan)) * 0.58 * clamp(p_glow, 0.0, 1.0), softMode);

  vec3 col = mix(c0, c1, clamp(bulbA * 0.95 + (1.0 - ySpan) * 0.35, 0.0, 1.0));
  col = mix(col, c2, clamp(hoodA * 0.95, 0.0, 1.0));

  float bodyA = clamp(max(max(hoodA, bulbA), coneA), 0.0, 1.0);
  float glowA = softMode * EDGE * 0.44 * p_glow * halo(max(dBulb, 0.0), 0.16);
  float a = clamp(max(bodyA, glowA) * quadMask, 0.0, 1.0);
  a = mix(step(0.45, max(max(hoodA, bulbA), flatCone)) * step(0.1, quadMask), a, softMode);

  float dFixture = min(dHood, dBulb);
  vec3 finalCol = mix(col, inked(col, dFixture * 1.25), max(hoodA, bulbA));
  return vec4(finalCol, a);
}`,
});
