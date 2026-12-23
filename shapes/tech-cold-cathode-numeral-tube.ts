// Custom shapes for tech.cold-cathode-numeral-tube (Cold-Cathode Bulb Warm-Up):
//  - tubeSocket: circuit-board mounting pad with angled copper PCB traces, solder vias,
//    ceramic socket collar and metallic contact pins directly under the glass bulb.
//  - tubeBulb: tall cylindrical smoked-glass vacuum envelope with an unmistakable pinched
//    top exhaust pip; ionized gas blooms smoothly from the central cathode until the whole
//    bulb glows evenly, finished with curved glass reflection streaks.
//  - tubeCathode: fine diagonal wire anode mesh cage, support posts, and crisp glowing
//    cold-cathode wire numeral (0..9) whose luminous skin ignites ahead of the gas fill.
//
// All colours come strictly from c0, c1, c2; all GLSL is WGSL-portable (no discard, loops <= 8).
import { defineShape } from '../core/define.ts';

/** Circuit-board pad, angled copper PCB traces, solder vias, pin headers and ceramic socket collar. */
export const tubeSocket = defineShape({
  name: 'tube-socket',
  about:
    'Circuit-board mounting socket beneath a cold-cathode tube: c0 ceramic collar and PCB board, ' +
    'c1 angled copper circuit traces and warm glow spill, c2 metallic pins and solder pads.',
  params: {
    /** Warm-up progress 0..1 (lights up copper traces and spills warm tube glow onto the PCB). */
    warm: 0,
    /** Strength of the warm glow spill on the circuit board (0.3..2.0). */
    glow: 1,
  },
  glsl: `float sdSockBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  // Wide perspective circuit-board slab with chamfered corners sitting under the tube.
  vec2 padUv = uv - vec2(0.0, -0.18);
  float dPad = sdSockBox(padUv, vec2(0.84, 0.36), 0.12);
  // Cylindrical ceramic/Bakelite socket collar rising cleanly out of the board.
  vec2 colUv = uv - vec2(0.0, 0.22);
  float dCollar = sdSockBox(colUv, vec2(0.36, 0.24), 0.07);
  // Rounded seating rim lip at the top of the ceramic socket collar.
  float dLip = sdSockBox(uv - vec2(0.0, 0.42), vec2(0.39, 0.075), 0.032);

  float dAll = min(dPad, min(dCollar, dLip));
  float cover = fillw(dAll, 0.22);
  if (cover < 0.002) return vec4(0.0);

  float inCollar = fillw(min(dCollar, dLip), 0.18);

  // Circuit board slab in deep c0, warming gently toward c1 beneath the glowing bulb.
  float padDist = length(padUv * vec2(1.0, 1.8));
  float boardSpill = exp(-padDist * padDist * 2.3) * clamp(p_warm * p_glow * 0.72, 0.0, 0.85);
  vec3 boardCol = c0 * (0.64 + 0.20 * (1.0 - smoothstep(0.0, 0.85, padDist)));
  // Subtle PCB board edge bevel.
  float boardEdge = smoothstep(-0.08, -0.01, dPad);
  boardCol *= 1.0 - 0.18 * boardEdge;
  boardCol = mix(boardCol, c1, boardSpill);

  // Crisp copper PCB traces fanning left and right from the tube socket to gold solder vias!
  float ax = abs(padUv.x);
  float tr1 = (1.0 - smoothstep(0.022, 0.044, abs(padUv.y + 0.10))) * step(0.28, ax) * step(ax, 0.72);
  float tr2 = (1.0 - smoothstep(0.022, 0.044, abs(padUv.y - 0.07))) * step(0.30, ax) * step(ax, 0.66);
  float tr3 = (1.0 - smoothstep(0.020, 0.040, abs(padUv.y + 0.22))) * step(0.20, ax) * step(ax, 0.54);
  float via1 = 1.0 - smoothstep(0.048, 0.076, length(vec2(ax - 0.72, padUv.y + 0.10)));
  float via2 = 1.0 - smoothstep(0.044, 0.070, length(vec2(ax - 0.66, padUv.y - 0.07)));
  float via3 = 1.0 - smoothstep(0.040, 0.064, length(vec2(ax - 0.54, padUv.y + 0.22)));
  float traceMask = clamp(max(max(tr1, tr2), tr3), 0.0, 1.0);
  float viaMask = clamp(max(max(via1, via2), via3), 0.0, 1.0);

  vec3 traceCol = mix(c1, c2, 0.28 + 0.42 * clamp(p_warm, 0.0, 1.0));
  boardCol = mix(boardCol, traceCol, traceMask * (0.76 + 0.20 * p_warm));
  boardCol = mix(boardCol, c2, viaMask * 0.88);

  // Ceramic socket collar with five crisp vertical metallic contact pins.
  float cylShade = 0.62 + 0.38 * cos(clamp(colUv.x / 0.38, -1.0, 1.0) * 1.45);
  vec3 collarCol = c0 * (0.80 + 0.26 * cylShade);
  float pinStep = (colUv.x + 0.26) / 0.13;
  float pinDist = abs(fract(pinStep + 0.5) - 0.5) * 0.13;
  float onPin = (1.0 - smoothstep(0.016, 0.030, pinDist)) * step(abs(colUv.x), 0.29) * step(abs(colUv.y + 0.01), 0.16);
  collarCol = mix(collarCol, c2, onPin * (0.76 + 0.20 * p_warm));
  float topLip = fillw(dLip, 0.18);
  collarCol = mix(collarCol, mix(c1, c2, 0.35), topLip * clamp(0.24 + 0.56 * p_warm * min(p_glow, 1.5), 0.0, 0.80));

  vec3 col = mix(boardCol, collarCol, inCollar);
  float keepFlat = flatMode * 0.0;
  col += keepFlat;
  return vec4(inked(col, dAll), cover);
}`,
});

/** Tall cylindrical sealed glass envelope with prominent pinched top exhaust pip and spreading gas glow. */
export const tubeBulb = defineShape({
  name: 'tube-bulb',
  about:
    'Tall sealed domed glass bulb with pinched exhaust tip: c0 glowing fill gas spreading outward during warm-up, ' +
    'c1 dark unlit glass envelope body, c2 curved glass wall specular reflections.',
  params: {
    /** Warm-up fill spread 0..1 (0 = dark glass bulb, 0.3 = faint glow near cathode, 1 = whole bulb glowing evenly). */
    warm: 0,
    /** Intensity of the glowing fill gas (0.35..2.0). */
    glow: 1,
    /** Crispness of the curved glass wall reflection streaks (0.3..2.0). */
    sheen: 1,
    /** 0 on dark backdrop, 1 on light backdrop (keeps specular glass streaks bright on light backdrops). */
    lightBg: 0,
  },
  glsl: `float sdBulbShape(vec2 p) {
  // Tall cylindrical vacuum-tube envelope sitting cleanly on the socket, crowned by a distinct pinched exhaust pip.
  vec2 bodyP = p - vec2(0.0, -0.06);
  float rTube = 0.54;
  float hTube = 0.22;
  float dy = max(bodyP.y - hTube, 0.0);
  float dTop = length(vec2(bodyP.x, dy)) - rTube;
  float dBot = -0.74 - bodyP.y;
  float dBody = max(dTop, dBot);

  // Iconic pinched glass exhaust tip rising cleanly above the hemispherical dome (reaches uv.y ~ +0.86).
  vec2 tipP = p - vec2(0.0, 0.64);
  float tipR = mix(0.13, 0.04, clamp((tipP.y + 0.06) / 0.26, 0.0, 1.0));
  float dTip = max(abs(tipP.x) - tipR, max(tipP.y - 0.21, -tipP.y - 0.08));
  float k = 0.075;
  float h = clamp(0.5 + 0.5 * (dTip - dBody) / k, 0.0, 1.0);
  return mix(dTip, dBody, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float dGlass = sdBulbShape(uv);
  float inside = fillw(dGlass, 0.20);
  if (inside < 0.002 && EDGE <= 0.2) return vec4(0.0);

  // Radial distance from the cathode numeral centre inside the tall glass cavity.
  vec2 coreVec = (uv - vec2(0.0, -0.14)) * vec2(1.25, 0.82);
  float rCore = length(coreVec);
  // Organic ionized gas front expanding smoothly from the cathode outward across the inside of the glass!
  float ionNoise = vnoise(vec2(uv.x * 5.0 + PLAY * 6.0, uv.y * 5.0 - U * 2.2)) - 0.5;
  float frontR = mix(0.05, 1.18, clamp(p_warm, 0.0, 1.0));
  float spreadMask = 1.0 - smoothstep(frontR - 0.28, frontR + 0.16, rCore + ionNoise * 0.12 * (1.0 - p_warm * 0.7));
  float flatSpread = step(rCore + ionNoise * 0.07, frontR);
  float fillMask = mix(spreadMask, flatSpread, flatMode * 0.65) * smoothstep(0.0, 0.14, p_warm);

  // Unlit dark smoked-glass bulb body (c1) with subtle cylindrical thickness near the glass wall.
  float wallRim = smoothstep(-0.15, -0.015, dGlass);
  vec3 darkGlass = c1 * (0.38 + 0.34 * wallRim);

  // Warm even fill gas inside the bulb (c0), leaving room for the hot cathode numeral to pop crisply on top!
  float evenCenter = 0.74 + 0.26 * exp(-rCore * rCore * 1.5);
  vec3 gasCol = c0 * evenCenter * (0.76 + 0.26 * clamp(p_glow * 0.62, 0.2, 1.15));
  float innerRimGlow = wallRim * fillMask * (0.34 + 0.22 * min(p_glow, 1.6));

  vec3 col = mix(darkGlass, gasCol, clamp(fillMask * (0.64 + 0.34 * clamp(p_glow * 0.58, 0.2, 1.0)), 0.0, 0.94));
  col = mix(col, mix(c0, c2, 0.32), clamp(innerRimGlow, 0.0, 0.52));

  // Crisp curved vertical glass reflection streaks + shoulder dome glint + exhaust pip highlight.
  vec3 sheenCol = mix(c2, clamp(col * 1.55 + (c0 + c1) * 0.35, 0.0, 1.0), p_lightBg);
  float leftStreak = exp(-pow(abs((uv.x + 0.38) / 0.048), 2.0)) * smoothstep(-0.68, -0.48, uv.y) * (1.0 - smoothstep(0.14, 0.36, uv.y));
  float rightStreak = exp(-pow(abs((uv.x - 0.42) / 0.028), 2.0)) * smoothstep(-0.60, -0.40, uv.y) * (1.0 - smoothstep(0.08, 0.28, uv.y)) * 0.55;
  float domeGlint = exp(-pow(length((uv - vec2(-0.24, 0.34)) * vec2(1.0, 1.3)) / 0.11, 2.0)) * 0.68;
  float tipGlint = exp(-pow(length(uv - vec2(-0.04, 0.74)) / 0.065, 2.0)) * 0.62;
  float sheenRaw = clamp((leftStreak + rightStreak + domeGlint + tipGlint) * clamp(p_sheen * 0.74, 0.2, 1.2), 0.0, 0.92);
  float sheenStyled = mix(sheenRaw, step(0.36, sheenRaw) * 0.80, flatMode);
  col = mix(col, sheenCol, sheenStyled * inside);

  // Soft external gas-discharge bloom outside the glass wall on soft themes only.
  float outerHalo = EDGE * 0.38 * p_warm * min(p_glow, 1.6) * halo(max(dGlass, 0.0), 0.18);
  float alpha = mix(max(inside * (0.86 + 0.14 * p_warm), outerHalo), inside, flatMode);
  vec3 finalCol = mix(c0, inked(col, dGlass), clamp(inside / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(finalCol, clamp(alpha, 0.0, 1.0));
}`,
});

/** Internal fine wire anode mesh grid and crisp glowing cold-cathode wire numeral (0..9). */
export const tubeCathode = defineShape({
  name: 'tube-cathode',
  about:
    'Wire-mesh anode cage and glowing cold-cathode wire numeral (0..9): c0 hot cathode numeral skin, ' +
    'c1 luminous gas envelope hugging the wire, c2 internal wire anode mesh and support rods.',
  params: {
    /** Cathode skin ignition progress 0..1 (ignites first before the full bulb fill). */
    skin: 0,
    /** Size scale of the wire numeral (0.6..1.4). */
    numSize: 1,
    /** Density and prominence of the diamond wire anode mesh (0.35..2.0). */
    mesh: 1,
    /** Intensity of the glowing skin around the wire numeral (0.35..2.0). */
    glow: 1,
  },
  glsl: `float sdWireH(vec2 p, vec2 c, float hl, float th) {
  vec2 q = abs(p - c) - vec2(hl, 0.0);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - th;
}
float sdWireV(vec2 p, vec2 c, float hl, float th) {
  vec2 q = abs(p - c) - vec2(0.0, hl);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - th;
}

int tubeDigitBits(int d) {
  if (d == 0) return 119;
  if (d == 1) return 36;
  if (d == 2) return 93;
  if (d == 3) return 109;
  if (d == 4) return 46;
  if (d == 5) return 107;
  if (d == 6) return 123;
  if (d == 7) return 37;
  if (d == 8) return 127;
  return 111;
}

float sdTubeDigit(vec2 p, int d, float th) {
  int m = tubeDigitBits(d);
  // Tall classic vintage glow-tube numeral proportions!
  float hw = 0.17;
  float hh = 0.24;
  float dist = 10.0;
  if ((m & 1) != 0) dist = min(dist, sdWireH(p, vec2(0.0, hh * 2.0), hw, th));
  if ((m & 2) != 0) dist = min(dist, sdWireV(p, vec2(-hw, hh), hh * 0.85, th));
  if ((m & 4) != 0) dist = min(dist, sdWireV(p, vec2(hw, hh), hh * 0.85, th));
  if ((m & 8) != 0) dist = min(dist, sdWireH(p, vec2(0.0, 0.0), hw * 0.90, th));
  if ((m & 16) != 0) dist = min(dist, sdWireV(p, vec2(-hw, -hh), hh * 0.85, th));
  if ((m & 32) != 0) dist = min(dist, sdWireV(p, vec2(hw, -hh), hh * 0.85, th));
  if ((m & 64) != 0) dist = min(dist, sdWireH(p, vec2(0.0, -hh * 2.0), hw, th));
  return dist;
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float px = max(PIXEL, 0.005);

  // Mask strictly inside the tall glass cavity.
  vec2 bodyP = uv - vec2(0.0, -0.06);
  float dCav = max(length(vec2(bodyP.x, max(bodyP.y - 0.20, 0.0))) - 0.43, -0.66 - bodyP.y);
  float inCav = fillw(dCav, 0.18);
  if (inCav < 0.002) return vec4(0.0);

  // Fine diagonal wire anode mesh cage + twin vertical support rods inside the glass.
  // On pixel themes, cap mesh frequency so open gas pockets stay visible between the wire lines.
  float meshFreq = PIXEL > 0.0 ? min(3.4 + 1.6 * clamp(p_mesh, 0.35, 2.0), 5.2) : (5.5 + 4.5 * clamp(p_mesh, 0.35, 2.0));
  vec2 mUv = rot2(0.785398) * (uv - vec2(0.0, -0.14)) * meshFreq;
  float gridLine = min(abs(fract(mUv.x + 0.5) - 0.5), abs(fract(mUv.y + 0.5) - 0.5));
  float meshW = PIXEL > 0.0 ? max(0.07, 0.45 * px * meshFreq) : max(0.052 * (0.7 + 0.3 * p_mesh), 0.72 * px * meshFreq);
  float meshMask = (1.0 - smoothstep(meshW * 0.6, meshW * 1.4, gridLine)) * inCav;
  float rodMask = (1.0 - smoothstep(0.016, 0.030, abs(abs(uv.x) - 0.34))) * smoothstep(-0.68, -0.58, uv.y) * (1.0 - smoothstep(0.24, 0.34, uv.y));
  float cageAlpha = clamp(max(meshMask * (0.28 + 0.24 * clamp(p_mesh * 0.65, 0.2, 1.0)), rodMask * 0.72), 0.0, 0.88);
  cageAlpha = mix(cageAlpha, step(0.36, cageAlpha) * 0.72, flatMode);

  // Pick a distinct iconic numeral per play seed (avoiding plain '0' dominating by mapping across 2,3,5,6,7,8,9,4,0,1).
  int idx = int(mod(floor(PLAY * 83.0 + 1.0), 8.0));
  int digit = idx == 0 ? 5 : (idx == 1 ? 3 : (idx == 2 ? 8 : (idx == 3 ? 2 : (idx == 4 ? 9 : (idx == 5 ? 6 : (idx == 6 ? 4 : 7))))));
  vec2 nUv = (uv - vec2(0.0, -0.14)) / max(p_numSize, 0.4);
  float wireTh = max(0.044, 1.15 * px / max(p_numSize, 0.4));
  float dNum = sdTubeDigit(nUv, digit, wireTh);

  // Crisp glowing cathode wire + subtle ionized skin halo hugging the wire!
  float wireCore = fillw(dNum, 0.14);
  float skinHalo = halo(max(dNum, 0.0), 0.12 + 0.10 * clamp(p_glow * 0.55, 0.2, 1.1)) * p_skin;
  float skinBand = mix(skinHalo * (0.62 + 0.32 * EDGE), fillw(dNum - 0.036 * p_skin, 0.14) * step(0.12, p_skin), flatMode);

  vec3 cageCol = c2 * (0.65 + 0.35 * p_skin);
  vec3 wireCol = mix(c2 * 0.72, c0, clamp(0.22 + 0.78 * p_skin, 0.0, 1.0));
  vec3 skinCol = mix(c1, c0, 0.35 * p_skin);

  float numTotal = clamp(max(wireCore, skinBand), 0.0, 1.0);
  float alpha = clamp(max(cageAlpha, numTotal), 0.0, 1.0);
  vec3 col = cageCol;
  col = mix(col, skinCol, clamp(skinBand / max(alpha, 1e-4), 0.0, 1.0));
  col = mix(col, wireCol, clamp(wireCore / max(alpha, 1e-4), 0.0, 1.0));

  return vec4(col, alpha);
}`,
});
