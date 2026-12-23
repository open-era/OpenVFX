// Shapes for tech.adding-machine-dials: beveled desk plate with lever slots & dial pips,
// deepening cast lever shadows, coiled return spring, and ivory-topped key levers.
import { defineShape } from '../core/define.ts';

const SDF_HELPERS = `
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdTrap(vec2 p, float r1, float r2, float he) {
  vec2 k1 = vec2(r2, he);
  vec2 k2 = vec2(r2 - r1, 2.0 * he);
  p.x = abs(p.x);
  vec2 ca = vec2(p.x - min(p.x, (p.y < 0.0) ? r1 : r2), abs(p.y) - he);
  vec2 cb = p - k1 + k2 * clamp(dot(k1 - p, k2) / max(dot(k2, k2), 1e-5), 0.0, 1.0);
  float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
  return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
}
float sdEll(vec2 p, vec2 r) {
  vec2 rr = max(r, vec2(1e-4));
  float k0 = length(p / rr);
  float k1 = length(p / (rr * rr));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/**
 * Beveled dark desk plate with recessed lever slots and a front register dial strip.
 * c0: plate surface (secondary), c1: machined bevel & slot rims (primary), c2: dial strip & active pip (accent).
 */
export const addingDeskPlate = defineShape({
  name: 'adding-desk-plate',
  about: 'A beveled mechanical desk plate with slotted keyways and a front tally dial strip.',
  thin: '',
  params: {
    keys: 5,
    active: 2,
    rowSpan: 0.96,
    plateW: 1.24,
    dip: 0,
    pulse: 0,
  },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float px = max(PIXEL, 0.004);
  float halfW = p_plateW;

  // Top deck (3/4 perspective trapezoid) and front beveled mechanical apron.
  float dDeck = sdTrap(p - vec2(0.0, -0.15), halfW, halfW * 0.90, 0.31) - 0.035;
  float dApron = sdBox(p - vec2(0.0, -0.57), vec2(halfW - 0.01, 0.15)) - 0.028;
  float dPlate = min(dDeck, dApron);

  float a = fillw(dPlate, 0.35);

  // Rich mid-dark enameled deck with overhead desk-lamp sheen so cast lever shadows contrast sharply.
  float deckGrad = clamp((p.y + 0.46) / 0.64, 0.0, 1.0);
  float lampPool = clamp(1.0 - 0.36 * length(vec2((p.x + 0.25) / max(halfW, 0.4), (p.y + 0.05) * 1.4)), 0.62, 1.0);
  vec3 deckRgb = c0 * mix(0.60, 0.80, deckGrad) * lampPool;
  vec3 apronRgb = c0 * mix(0.42, 0.54, clamp((p.y + 0.74) / 0.30, 0.0, 1.0));

  float isApron = fillw(p.y + 0.45, 0.08);
  vec3 rgb = mix(deckRgb, apronRgb, isApron);

  // Machined outer bevel rim and front horizontal metal lip in c1 (primary).
  float bevel = fillw(abs(dDeck + 0.030) - max(0.016, px * 0.72), 0.14) * fill(dDeck);
  float frontLip = fillw(sdBox(p - vec2(0.0, -0.45), vec2(halfW - 0.025, max(0.020, px * 0.78))), 0.12);
  rgb = mix(rgb, c1 * 0.94, clamp(bevel * 0.72 + frontLip * 0.95, 0.0, 1.0));

  // Rear carriage trim rail along the back of the desk deck in c2 (accent).
  float rearRail = fillw(sdBox(p - vec2(0.0, 0.125), vec2(halfW * 0.88, max(0.032, px * 1.0))), 0.12) * fill(dDeck);
  rgb = mix(rgb, c2 * 0.88, rearRail * 0.92);

  // Front tally dial window strip along the apron with enameled c2 (accent) escutcheon.
  float dDialWin = sdBox(p - vec2(0.0, -0.595), vec2(p_rowSpan + 0.16, 0.078)) - 0.014;
  float inDial = fillw(dDialWin, 0.12);
  float dialRim = fillw(abs(dDialWin) - max(0.014, px * 0.70), 0.1);
  rgb = mix(rgb, c2 * 0.42, inDial * 0.92);
  rgb = mix(rgb, c2 * 0.92, dialRim * 0.88);

  // Lever keyway slots on the deck and column register pips in the front dial strip.
  float n = max(1.0, floor(p_keys + 0.5));
  float denom = max(1.0, n - 1.0);
  float slotHalfW = min(0.056, (p_rowSpan * 2.0 / max(n, 2.0)) * 0.17);
  slotHalfW = max(slotHalfW, px * 0.9);

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < n - 0.2) {
      float kx = n > 1.5 ? (-p_rowSpan + 2.0 * p_rowSpan * (fi / denom)) : 0.0;
      float isAct = 1.0 - step(0.5, abs(fi - p_active));

      // Recessed lever keyway slot.
      float dSlot = sdBox(p - vec2(kx, -0.10), vec2(slotHalfW, 0.145)) - 0.012;
      float inSlot = fillw(dSlot, 0.12);
      float slotEdge = fillw(abs(dSlot) - max(0.014, px * 0.75), 0.12) * (1.0 - inSlot);
      rgb = mix(rgb, c1 * mix(0.80, 1.0, isAct * (0.4 + 0.6 * p_pulse)), slotEdge * 0.85);
      rgb = mix(rgb, c0 * 0.14, inSlot * 0.95);

      // Front dial indicator pip in c2 (accent), flaring bright for the active column.
      float pipW = max(slotHalfW * 1.45, px * 1.25);
      float pipH = mix(0.040, 0.054, isAct * max(p_dip, p_pulse));
      float dPip = sdBox(p - vec2(kx, -0.595), vec2(pipW, pipH)) - 0.008;
      float inPip = fillw(dPip, 0.1);
      vec3 pipCol = mix(c2 * 0.92, mix(c2, c1, 0.35), isAct * clamp(0.35 + p_dip * 0.65 + p_pulse * 0.5, 0.0, 1.0));
      rgb = mix(rgb, pipCol, inPip);
    }
  }

  return vec4(inked(rgb, dPlate), a);
}`,
});

/**
 * Cast lever shadows sweeping diagonally along the desk plate, visibly deepening and lengthening
 * beneath the pressed key lever as it dips and pulling back on spring rebound.
 * c0: shadow umbra (secondary), c1: pressed shadow edge accent (accent), c2: plate graze highlight (primary).
 */
export const addingLeverShadow = defineShape({
  name: 'adding-lever-shadow',
  about: 'Cast shadows along the desk plate that deepen and lengthen beneath the pressed key lever.',
  thin: '',
  params: {
    keys: 5,
    active: 2,
    rowSpan: 0.96,
    plateW: 1.24,
    capR: 0.2,
    dip: 0,
    shadowDepth: 0.78,
  },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float px = max(PIXEL, 0.004);
  float dDeck = sdTrap(p - vec2(0.0, -0.15), p_plateW - 0.02, (p_plateW - 0.02) * 0.90, 0.295) - 0.02;
  float onDeck = fillw(dDeck, 0.12);

  float n = max(1.0, floor(p_keys + 0.5));
  float denom = max(1.0, n - 1.0);
  float flatMode = step(EDGE, 0.2);
  float depthK = clamp(p_shadowDepth, 0.25, 1.3);

  float bestUmbra = 0.0;
  float bestPen = 0.0;
  float bestAct = 0.0;
  float bestRim = 0.0;

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < n - 0.2) {
      float kx = n > 1.5 ? (-p_rowSpan + 2.0 * p_rowSpan * (fi / denom)) : 0.0;
      float isAct = 1.0 - step(0.5, abs(fi - p_active));
      float isNbr = 1.0 - step(0.5, abs(abs(fi - p_active) - 1.0));
      float localDip = isAct * p_dip + isNbr * max(0.0, p_dip) * 0.08;

      // Cast shadow projects diagonally forward-right from the lever base across the desk plate.
      // When the key dips, the shadow stretches much further forward and broadens beneath the cap;
      // when the spring rebounds upward (localDip < 0), it contracts tightly.
      float reach = clamp(0.11 + max(localDip, -0.22) * 0.24 * depthK, 0.05, 0.42);
      vec2 shStart = vec2(kx + 0.02, -0.14);
      vec2 shEnd = vec2(kx + 0.06 + reach * 0.78, -0.22 - reach * 0.54);
      float barR = max(p_capR * (0.28 + 0.26 * max(localDip, 0.0) * depthK), px * 1.6);
      float dStemSh = sdSeg(p, shStart, shEnd) - barR;

      // Cap cast shadow pool at the tip of the diagonal shadow.
      vec2 capRad = vec2(
        max(p_capR * (0.64 + 0.46 * max(localDip, 0.0) * depthK), px * 2.2),
        max(p_capR * (0.34 + 0.34 * max(localDip, 0.0) * depthK), px * 1.5)
      );
      float dCapSh = sdEll(p - shEnd, capRad);
      float dSh = min(dStemSh, dCapSh);

      float uCov = fillw(dSh, 0.20);
      float pCov = flatMode > 0.5
        ? fillw(dSh - 0.030 * depthK * (0.35 + 0.65 * isAct), 0.16) * 0.65
        : halo(max(dSh, 0.0), 0.10 * depthK + 0.04) * 0.68;

      // Subtle grazed rim along the deepened active shadow so per-part accent recolours show clearly.
      float rimCov = fillw(abs(dSh - 0.010) - max(0.011, px * 0.65), 0.12)
        * (0.25 + 0.75 * isAct * clamp(localDip + 0.25, 0.0, 1.0));

      float strength = clamp(0.62 + 0.38 * max(localDip, 0.0) * depthK, 0.42, 1.0);
      if (uCov * strength > bestUmbra) {
        bestUmbra = uCov * strength;
        bestAct = isAct;
      }
      bestPen = max(bestPen, pCov * strength);
      bestRim = max(bestRim, rimCov);
    }
  }

  float rawA = max(bestUmbra, max(bestPen * 0.74, bestRim * 0.72)) * onDeck;
  float a = flatMode > 0.5 ? step(0.32, rawA) : clamp(rawA * (0.76 + 0.24 * depthK), 0.0, 0.96);

  // Deep umbra in hue-pure darkened c0 (secondary) — visibly much darker under the pressed key.
  float darkK = mix(0.22, 0.10, clamp(depthK * 0.65 + bestAct * max(p_dip, 0.0) * 0.45, 0.0, 1.0));
  vec3 umbraCol = c0 * darkK;
  vec3 penCol = mix(c0 * 0.30, c2 * 0.36, 0.30);
  vec3 rgb = mix(penCol, umbraCol, clamp(bestUmbra * 1.3, 0.0, 1.0));
  rgb = mix(rgb, mix(c1 * 0.78, c2 * 0.85, 0.30), bestRim * 0.62 * (1.0 - bestUmbra * 0.6));
  return vec4(rgb, a);
}`,
});

/**
 * Sleek coiled metallic return spring wrapped around the active lever stem inside its slot.
 * c0: main coil wire (accent), c1: compressed tension highlight (core), c2: spring seat base (primary).
 */
export const addingSpringCoil = defineShape({
  name: 'adding-spring-coil',
  about: 'A coiled mechanical return spring that compresses under the pressed key and stretches on rebound.',
  thin: '',
  params: {
    dip: 0,
    travel: 0.38,
    tension: 0,
  },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float px = max(PIXEL, 0.008);
  float wireR = max(0.046, px * 0.92);

  float yBot = -0.52;
  // Top of the spring stays tucked cleanly below the key cap collar and well inside the quad.
  float yTop = clamp(0.54 - p_dip * p_travel * 1.45, -0.18, 0.72);
  float halfSpan = mix(0.22, 0.28, clamp(p_dip, 0.0, 1.0));

  float dCoil = 1e4;
  for (int i = 0; i < 6; i++) {
    float t0 = float(i) / 6.0;
    float t1 = float(i + 1) / 6.0;
    float s0 = (i == 0) ? 0.0 : (mod(float(i), 2.0) < 0.5 ? -1.0 : 1.0);
    float s1 = (i == 5) ? 0.0 : (mod(float(i + 1), 2.0) < 0.5 ? -1.0 : 1.0);
    vec2 aPt = vec2(s0 * halfSpan, mix(yBot, yTop, t0));
    vec2 bPt = vec2(s1 * halfSpan, mix(yBot, yTop, t1));
    dCoil = min(dCoil, sdSeg(p, aPt, bPt) - wireR);
  }

  // Spring collar seat in the desk-plate slot.
  float dSeat = sdBox(p - vec2(0.0, yBot - 0.03), vec2(halfSpan * 0.9, 0.055)) - 0.016;
  float dAll = min(dCoil, dSeat);

  float aFill = fillw(dAll, 0.26);
  float aGlow = EDGE > 0.2 ? EDGE * 0.32 * halo(max(dAll, 0.0), 0.12) : 0.0;
  float a = max(aFill, aGlow);

  float bendHi = smoothstep(0.16, 0.36, abs(p.x));
  vec3 coilCol = mix(c0, c1, clamp(bendHi * 0.42 + p_tension * 0.52, 0.0, 0.88));
  float inSeat = fillw(dSeat, 0.22);
  vec3 rgb = mix(coilCol, c2 * 0.92, inSeat * 0.85);
  rgb = mix(c0, inked(rgb, dAll), aFill);
  return vec4(rgb, a);
}`,
});

/**
 * Row of ivory-topped mechanical key levers standing level above the desk plate.
 * One active lever dips downward on press and rebounds upward via its spring.
 * c0: ivory key cap top (core), c1: lever stem & outer bezel (primary), c2: inner engraved dial ring & pip (accent).
 */
export const addingKeyLevers = defineShape({
  name: 'adding-key-levers',
  about: 'A row of ivory-topped adding-machine key levers where one lever dips and rebounds.',
  thin: '',
  params: {
    keys: 5,
    active: 2,
    rowSpan: 0.96,
    capR: 0.2,
    dip: 0,
    travel: 0.38,
    flash: 0,
  },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float px = max(PIXEL, 0.004);
  float n = max(1.0, floor(p_keys + 0.5));
  float denom = max(1.0, n - 1.0);
  float stemW = max(p_capR * 0.22, px * 1.1);

  float bestCov = 0.0;
  float bestD = 1e4;
  vec3 bestRgb = c1;

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < n - 0.2) {
      float kx = n > 1.5 ? (-p_rowSpan + 2.0 * p_rowSpan * (fi / denom)) : 0.0;
      float isAct = 1.0 - step(0.5, abs(fi - p_active));
      float isNbr = 1.0 - step(0.5, abs(abs(fi - p_active) - 1.0));

      float localDip = isAct * p_dip + isNbr * max(0.0, p_dip) * 0.07;
      float capY = 0.38 - localDip * p_travel;
      float slotBaseY = -0.17;

      // 1. Mechanical lever stem descending into the desk-plate slot.
      float stemTopY = capY - p_capR * 0.22;
      float stemMidY = 0.5 * (slotBaseY + stemTopY);
      float stemHalfH = max(0.035, 0.5 * (stemTopY - slotBaseY));
      float dStem = sdBox(p - vec2(kx, stemMidY), vec2(stemW, stemHalfH)) - 0.01;

      // 2. Cylindrical metal cap bezel / collar (3D thickness beneath the ivory top).
      vec2 bezelRad = vec2(p_capR, p_capR * 0.78);
      float dBezel = sdEll(p - vec2(kx, capY - p_capR * 0.18), bezelRad);

      // 3. Ivory key cap top face (tactile circular-elliptical dish).
      vec2 topRad = vec2(p_capR * 0.90, p_capR * 0.72);
      float dTop = sdEll(p - vec2(kx, capY), topRad);

      float dKey = min(dStem, min(dBezel, dTop));
      float cov = fillw(dKey, 0.24);

      if (cov > 0.001 || dKey < bestD) {
        // Vertical machined sheen along the lever stem.
        float stemHi = smoothstep(stemW, -stemW * 0.35, p.x - kx);
        vec3 keyRgb = mix(c1 * 0.60, c1, stemHi);

        // 3D cylindrical metal cap collar in c2 (accent) so every key carries the accent trim.
        float inBezel = fillw(dBezel, 0.18);
        float bezelShade = clamp((p.y - (capY - p_capR)) / max(p_capR * 1.4, 0.05), 0.0, 1.0);
        vec3 bezelCol = mix(c2 * 0.64, c2 * 0.98, bezelShade);
        keyRgb = mix(keyRgb, bezelCol, inBezel);

        // Ivory top face in c0 (core) with subtle concave dish lighting.
        float inTop = fillw(dTop, 0.18);
        vec2 qTop = (p - vec2(kx, capY)) / max(topRad, vec2(0.01));
        float dome = clamp(1.0 - 0.22 * dot(qTop - vec2(-0.18, 0.24), qTop - vec2(-0.18, 0.24)), 0.78, 1.0);
        vec3 ivoryCol = c0 * dome;

        // Engraved dial bezel ring and center numeral pip in c2 (accent) / c1 (primary).
        float dInnerRing = abs(sdEll(p - vec2(kx, capY), topRad * 0.66)) - max(0.016, px * 0.80);
        float ringCov = fillw(dInnerRing, 0.12) * inTop;
        float dCenterPip = sdEll(p - vec2(kx, capY), topRad * 0.27);
        float pipCov = fillw(dCenterPip, 0.12) * inTop;

        ivoryCol = mix(ivoryCol, c2, ringCov * 0.92);
        ivoryCol = mix(ivoryCol, mix(c2, c1, 0.35), pipCov * 0.85);

        // Crisp specular sweep across the active cap on impact & rebound.
        float glintBand = (1.0 - smoothstep(0.0, 0.30, abs(qTop.x + qTop.y * 0.65 - (0.55 - 1.15 * p_flash))));
        ivoryCol = mix(ivoryCol, c0, isAct * p_flash * glintBand * 0.65);

        keyRgb = mix(keyRgb, ivoryCol, inTop);
        keyRgb = inked(keyRgb, dKey);

        if (cov > bestCov || (isAct > 0.5 && cov > 0.05)) {
          bestRgb = mix(bestRgb, keyRgb, clamp(cov, 0.0, 1.0));
          bestCov = max(bestCov, cov);
        }
        bestD = min(bestD, dKey);
      }
    }
  }

  float aGlow = EDGE > 0.2 ? EDGE * 0.20 * halo(max(bestD, 0.0), 0.07) : 0.0;
  float a = max(bestCov, aGlow);
  vec3 outRgb = mix(c1 * 0.85, bestRgb, bestCov);
  return vec4(outRgb, a);
}`,
});
