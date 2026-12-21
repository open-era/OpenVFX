// Custom shapes for fire.burning-ruins-grid: a top-down ruined city district (ashen block slabs on a plate),
// the fire tracing its street grid, and the flame licks that rise off that trace. All three share the grid
// layout and the ignition/outage timeline so the parts stay locked together.
import { defineShape } from '../core/define.ts';

const SHARED = {
  blocks: 5,
  road: 0.085,
  spread: 1,
  flicker: 1,
  flames: 1,
  phase: 0.37,
  calm: 0,
};

// The district spans uv +/- MAP; grid lines sit at gc = 0..blocks and cell centres at k + 0.5.
const GRID = `
const float MAP = 0.80;
float easeOut3(float x) { float f = 1.0 - clamp(x, 0.0, 1.0); return 1.0 - f * f * f; }
float fHash(float a, float b, float k) { return hash21(vec2(a * 1.73 + k * 7.13, b * 2.31 + k * 3.71)); }
float cellIgniteAt(float cx, float cy, float tSec) {
  if (p_calm > 0.5) return 1.0;
  float n = clamp(p_blocks, 1.0, 12.0);
  float x = clamp(cx, 0.0, n - 1.0);
  float y = clamp(cy, 0.0, n - 1.0);
  float diag = (x + y) / max(2.0 * (n - 1.0), 1.0);
  float jit = (fHash(x, y, p_phase) - 0.5) * 0.14;
  float sweep = 1.30 / max(p_spread, 0.2);
  float front = easeOut3((tSec - 0.10) / sweep) * 1.26 - 0.12;
  return clamp((front - diag - jit + 0.06) / 0.12, 0.0, 1.0);
}
float cellAliveAt(float cx, float cy, float tSec) {
  float n = clamp(p_blocks, 1.0, 12.0);
  float x = clamp(cx, 0.0, n - 1.0);
  float y = clamp(cy, 0.0, n - 1.0);
  float h = fHash(x + 13.0, y + 7.0, p_phase);
  float outAt = 2.30 + 0.42 * h;
  return 1.0 - clamp((tSec - outAt) / 0.32, 0.0, 1.0);
}
float cellFireAt(float cx, float cy, float tSec) { return cellIgniteAt(cx, cy, tSec) * cellAliveAt(cx, cy, tSec); }
float flickAmp() {
  if (p_calm > 0.5) return 0.30;
  return 0.42 + 0.34 * p_flicker;
}
float flickSpeed() {
  if (p_calm > 0.5) return 0.35;
  return 0.70 + 0.65 * p_flicker;
}
float flameNoise(vec2 q, float t) {
  return 0.62 * vnoise(q + vec2(t * 0.55, -t * 0.80)) + 0.38 * vnoise(q * 2.17 - vec2(t * 0.95, t * 0.45) + 4.3);
}
float edgeFade(float e) { return 1.0 - smoothstep(0.83, 0.985, e); }
`;

/** The ruined city blocks: cracked, broken-footprint ashen slabs on an ashy district plate with street channels. */
export const ruinBlocks = defineShape({
  name: 'burning-ruins-blocks',
  about: 'Ruined city blocks on an ashen district plate, broken at the corners and sides, cracked, roofless in places and crumbling as the fire dies.',
  params: SHARED,
  glsl: `${GRID}
vec4 shape(vec2 uv) {
  vec2 gp = uv / MAP;
  if (max(abs(gp.x), abs(gp.y)) > 1.0) return vec4(0.0);
  float n = clamp(p_blocks, 1.0, 12.0);
  float cellUv = 1.60 / n;
  vec2 gc = (gp * 0.5 + 0.5) * n;
  vec2 cell = floor(gc);
  vec2 cc = clamp(cell, vec2(0.0), vec2(n - 1.0));
  vec2 f = fract(gc);
  float road = clamp(p_road, 0.02, 0.30);
  vec2 df = min(f, 1.0 - f);
  float dLine = min(df.x, df.y);
  float ignite = cellIgniteAt(cc.x, cc.y, T);
  float alive = cellAliveAt(cc.x, cc.y, T);
  // The whole district plate crumbles in from its rim near the end.
  float district = 1.0 - smoothstep(2.55, 3.10, T);
  float dPlate = (max(abs(gp.x), abs(gp.y)) - 1.0) * MAP + (1.0 - district) * 0.95;
  float plateCov = fillw(dPlate, 0.18);
  if (plateCov <= 0.001) return vec4(0.0);
  // Ashen district plate, seen in the street channels and broken yards.
  float pn = vnoise(gp * 7.0 + vec2(p_phase * 5.0, 1.3));
  vec3 plate = c0 * (0.42 + 0.14 * pn);
  float rimMap = 1.0 - smoothstep(0.0, 0.045, -dPlate);
  plate = mix(plate, c1 * 0.34, rimMap * 0.40);
  // Block footprint: the cell interior inset by the street channel. Ruined blocks differ from each other: some
  // cells are razed to the plate, the rest lose big broken corners, a diagonal chip and irregular eroded bites,
  // and some have an off-centre collapsed courtyard pit.
  float bed = dLine - road;
  vec2 p = f - 0.5;
  float razed = step(fHash(cc.x, cc.y, p_phase + 6.1), 0.13);
  vec2 cA = vec2(step(0.5, fHash(cc.x, cc.y, p_phase + 1.7)), step(0.5, fHash(cc.x, cc.y, p_phase + 5.3)));
  float rA = 0.12 + 0.42 * fHash(cc.x, cc.y, p_phase + 9.1);
  bed = min(bed, length(f - cA) - rA);
  vec2 cB = vec2(1.0 - cA.x, 1.0 - cA.y);
  float rB = (0.04 + 0.28 * fHash(cc.x, cc.y, p_phase + 12.3)) * step(0.45, fHash(cc.x, cc.y, p_phase + 6.7));
  bed = min(bed, length(f - cB) - rB);
  vec2 cC = vec2(1.0 - cA.x, cA.y);
  vec2 qc = abs(f - cC);
  float cutD = (0.10 + 0.36 * fHash(cc.x, cc.y, p_phase + 2.9)) * step(0.30, fHash(cc.x, cc.y, p_phase + 7.7));
  bed = min(bed, qc.x + qc.y - cutD);
  float pitOn = step(0.42, fHash(cc.x, cc.y, p_phase + 8.1));
  vec2 pc = vec2(0.20 + 0.60 * fHash(cc.x, cc.y, p_phase + 4.9), 0.20 + 0.60 * fHash(cc.x, cc.y, p_phase + 3.3)) - 0.5;
  vec2 ph = vec2(0.08 + 0.09 * fHash(cc.x, cc.y, p_phase + 7.4), 0.07 + 0.08 * fHash(cc.x, cc.y, p_phase + 5.9));
  vec2 pd = abs(p - pc) - ph;
  float pitD = max(pd.x, pd.y) + 0.025 * (vnoise(gp * 18.0 + p_phase * 9.0) - 0.5);
  bed = min(bed, mix(1.0, pitD, pitOn));
  bed -= 0.060 * pow(vnoise(gp * 8.5 + vec2(p_phase * 11.0, 3.2)), 1.3);
  bed -= 0.020 * vnoise(gp * 21.0 + vec2(4.7, p_phase * 3.1));
  bed = mix(bed, -0.12, razed);
  float ero = (1.0 - alive) * (0.50 + 0.45 * vnoise(gp * 9.0 + vec2(7.3, p_phase * 5.0)));
  bed -= ero * 0.62;
  float duv = bed * cellUv;
  float sDet = clamp(cellUv * 0.55, 0.03, 0.22);
  float blockCov = fillw(duv, sDet);
  // Block face: ashen secondary slab (some blocks primary-tinted), recessed panel, bevel rim and cracking fissures.
  // Cold, the ruins are dark and quiet with shadow cracks; as the fire front ignites a cell its cracks glow and
  // its rim and face heat up.
  float hMat = fHash(cc.x, cc.y, p_phase + 4.4);
  float nFace = vnoise(gp * 6.5 + vec2(p_phase * 7.0, 1.9));
  vec3 face = c0 * mix(0.54, 0.80, nFace);
  face = mix(face, c1 * (0.54 + 0.18 * nFace), step(0.68, hMat) * 0.55);
  float panel = smoothstep(0.10, 0.14, bed);
  face *= mix(1.0, 0.86, panel);
  float ft = T * flickSpeed();
  float fAmp = flickAmp();
  float fnoise = flameNoise(gp * 5.5 + vec2(p_phase * 5.0, 1.3), ft);
  float heat = clamp(ignite * alive * (0.55 + fAmp * (fnoise - 0.35)), 0.0, 1.35);
  float hot = clamp(heat, 0.0, 1.0);
  face = mix(face, c1 * 0.65, hot * 0.22);
  float rim = 1.0 - smoothstep(0.0, 0.065, bed);
  vec3 rimCol = mix(c1 * 0.32, mix(c1, c2, 0.78), hot);
  face = mix(face, rimCol, rim * (0.55 + 0.28 * hot));
  float cf = fbm(gp * 13.0 + vec2(p_phase * 13.0, 2.7));
  float crack1 = 1.0 - smoothstep(0.0, 0.090, abs(cf - 0.50));
  float crack2 = 1.0 - smoothstep(0.0, 0.060, abs(fbm(gp * 25.0 + vec2(3.1, p_phase * 7.0)) - 0.50));
  float cracks = max(crack1, 0.80 * crack2) * smoothstep(0.0, 0.04, bed);
  vec3 crackCol = mix(c0 * 0.10, mix(c1, c2, 0.82), clamp(heat * 1.25, 0.0, 1.0));
  face = mix(face, crackCol, cracks * (0.75 + 0.25 * hot));
  vec3 blockCol = inked(face, duv * 3.0);
  vec3 col = clamp(mix(plate, blockCol, blockCov), 0.0, 1.0);
  return vec4(col, plateCov);
}`,
});

/** The burning street trace: an ember band with a white-hot core, flaring intersections and a racing fire front. */
export const ruinStreets = defineShape({
  name: 'burning-ruins-streets',
  about: 'Fire tracing the streets of the grid: a glowing ember band with a white-hot core, flaring intersections and a racing ignition front.',
  params: SHARED,
  glsl: `${GRID}
vec4 shape(vec2 uv) {
  float edgeUv = max(abs(uv.x), abs(uv.y));
  if (edgeUv > 0.995) return vec4(0.0);
  float n = clamp(p_blocks, 1.0, 12.0);
  float cellUv = 1.60 / n;
  vec2 gpR = uv / MAP;
  vec2 gp = clamp(gpR, vec2(-1.0), vec2(1.0));
  vec2 gc = (gp * 0.5 + 0.5) * n;
  vec2 lc = clamp(floor(gc + 0.5), vec2(0.0), vec2(n));
  vec2 off = gc - lc;
  float dx = abs(off.x);
  float dy = abs(off.y);
  float outX = max(abs(gpR.x) - 1.0, 0.0) * MAP;
  float outY = max(abs(gpR.y) - 1.0, 0.0) * MAP;
  float outside = step(0.0001, max(outX, outY));
  float vertical = 0.0;
  if (outside > 0.5) {
    if (outX > outY) vertical = 1.0;
  } else {
    if (dx < dy) vertical = 1.0;
  }
  float dOff = 0.0;
  float along = 0.0;
  float caX = 0.0; float caY = 0.0; float cbX = 0.0; float cbY = 0.0;
  if (outside > 0.5) {
    if (vertical > 0.5) {
      float side = 0.0;
      if (gpR.x > 0.0) side = 1.0;
      dOff = outX / cellUv;
      along = gc.y;
      caX = mix(0.0, n - 1.0, side);
      cbX = caX;
      caY = floor(gc.y);
      cbY = caY;
    } else {
      float side = 0.0;
      if (gpR.y > 0.0) side = 1.0;
      dOff = outY / cellUv;
      along = gc.x;
      caY = mix(0.0, n - 1.0, side);
      cbY = caY;
      caX = floor(gc.x);
      cbX = caX;
    }
  } else {
    if (vertical > 0.5) {
      dOff = dx;
      along = gc.y;
      caX = lc.x - 1.0;
      cbX = lc.x;
      caY = floor(gc.y);
      cbY = caY;
    } else {
      dOff = dy;
      along = gc.x;
      caY = lc.y - 1.0;
      cbY = lc.y;
      caX = floor(gc.x);
      cbX = caX;
    }
  }
  float fire = max(cellFireAt(caX, caY, T), cellFireAt(cbX, cbY, T));
  if (fire < 0.012) return vec4(0.0);
  float ia = cellIgniteAt(caX, caY, T);
  float ib = cellIgniteAt(cbX, cbY, T);
  float flash = max(4.0 * ia * (1.0 - ia), 4.0 * ib * (1.0 - ib));
  float dLine = dOff * cellUv;
  float roadUv = clamp(p_road, 0.02, 0.30) * cellUv;
  float dNode = mix(length(off) * cellUv, 1.0, step(0.5, outside));
  float node = 1.0 - smoothstep(roadUv * 0.7, roadUv * 2.6, dNode);
  float ft = T * flickSpeed();
  float fAmp = flickAmp();
  float seedLine = lc.x * 1.37 + lc.y * 0.91;
  float alongN = along * (0.55 + 0.10 * n) + seedLine;
  float fn = flameNoise(vec2(alongN * 1.9, alongN * 0.63 + (1.0 - vertical) * 5.3), ft * 1.35);
  float fl = clamp(1.0 - 0.62 * fAmp + 1.15 * fAmp * fn, 0.25, 1.65);
  float liveW = smoothstep(0.012, 0.30, fire);
  float wBand = roadUv * (0.54 + 0.16 * node + 0.46 * flash) * liveW * clamp(0.72 + 0.36 * fl, 0.50, 1.35);
  float wCore = wBand * (0.48 + 0.22 * node + 0.45 * flash);
  float band = fillw(dLine - wBand, clamp(roadUv * 1.2, 0.025, 0.16));
  float coreCov = fillw(dLine - wCore, clamp(roadUv * 0.9, 0.02, 0.12));
  vec3 bandCol = mix(c1, c0, clamp(0.45 + 0.35 * fl, 0.0, 1.0));
  bandCol = mix(bandCol, c2, clamp(0.22 * flash + 0.28 * node, 0.0, 0.80));
  float hotK = clamp(0.50 + 0.30 * (fl - 0.8) + 0.45 * flash + 0.30 * node, 0.0, 1.0);
  vec3 coreCol = mix(c0, c2, hotK);
  vec3 col = clamp(mix(bandCol, coreCol, coreCov), 0.0, 1.0);
  float cov = max(band, coreCov);
  float glowA = 0.0;
  if (EDGE > 0.2) {
    float ec = edgeFade(edgeUv);
    glowA = EDGE * 0.50 * fire * ec * halo(max(dLine - wBand * 0.35, 0.0), roadUv * 2.6 + 0.015);
  }
  return vec4(col, max(cov, glowA));
}`,
});

/** The flame licks: ragged tongues of fire rising off the burning street trace and licking the block edges. */
export const ruinFlames = defineShape({
  name: 'burning-ruins-flames',
  about: 'Ragged flame licks rising off the burning street trace in broken tongues, flickering and reaching over the edges of the ruined blocks.',
  params: SHARED,
  glsl: `${GRID}
vec4 shape(vec2 uv) {
  float edgeUv = max(abs(uv.x), abs(uv.y));
  if (edgeUv > 0.995) return vec4(0.0);
  float n = clamp(p_blocks, 1.0, 12.0);
  float cellUv = 1.60 / n;
  vec2 gpR = uv / MAP;
  vec2 gp = clamp(gpR, vec2(-1.0), vec2(1.0));
  vec2 gc = (gp * 0.5 + 0.5) * n;
  vec2 lc = clamp(floor(gc + 0.5), vec2(0.0), vec2(n));
  vec2 off = gc - lc;
  float dx = abs(off.x);
  float dy = abs(off.y);
  float outX = max(abs(gpR.x) - 1.0, 0.0) * MAP;
  float outY = max(abs(gpR.y) - 1.0, 0.0) * MAP;
  float outside = step(0.0001, max(outX, outY));
  float vertical = 0.0;
  if (outside > 0.5) {
    if (outX > outY) vertical = 1.0;
  } else {
    if (dx < dy) vertical = 1.0;
  }
  float dOff = 0.0;
  float along = 0.0;
  float caX = 0.0; float caY = 0.0; float cbX = 0.0; float cbY = 0.0;
  if (outside > 0.5) {
    if (vertical > 0.5) {
      float side = 0.0;
      if (gpR.x > 0.0) side = 1.0;
      dOff = outX / cellUv;
      along = gc.y;
      caX = mix(0.0, n - 1.0, side);
      cbX = caX;
      caY = floor(gc.y);
      cbY = caY;
    } else {
      float side = 0.0;
      if (gpR.y > 0.0) side = 1.0;
      dOff = outY / cellUv;
      along = gc.x;
      caY = mix(0.0, n - 1.0, side);
      cbY = caY;
      caX = floor(gc.x);
      cbX = caX;
    }
  } else {
    if (vertical > 0.5) {
      dOff = dx;
      along = gc.y;
      caX = lc.x - 1.0;
      cbX = lc.x;
      caY = floor(gc.y);
      cbY = caY;
    } else {
      dOff = dy;
      along = gc.x;
      caY = lc.y - 1.0;
      cbY = lc.y;
      caX = floor(gc.x);
      cbX = caX;
    }
  }
  float fire = max(cellFireAt(caX, caY, T), cellFireAt(cbX, cbY, T));
  if (fire < 0.012) return vec4(0.0);
  float vis = smoothstep(0.02, 0.45, fire);
  if (vis <= 0.002) return vec4(0.0);
  float ia = cellIgniteAt(caX, caY, T);
  float ib = cellIgniteAt(cbX, cbY, T);
  float flash = max(4.0 * ia * (1.0 - ia), 4.0 * ib * (1.0 - ib));
  float dLine = dOff * cellUv;
  float roadUv = clamp(p_road, 0.02, 0.30) * cellUv;
  float ft = T * flickSpeed();
  float fAmp = flickAmp();
  float seedLine = lc.x * 1.91 + lc.y * 1.33;
  float alongN = along * (0.55 + 0.10 * n) + seedLine;
  float sideS = 0.0;
  if (vertical > 0.5) { sideS = sign(off.x); } else { sideS = sign(off.y); }
  float n1 = flameNoise(vec2(alongN * 1.75 + sideS * 1.7, alongN * 0.55 + (1.0 - vertical) * 5.3), ft * 1.35);
  float n2 = flameNoise(vec2(alongN * 5.2 + sideS * 2.9 + 2.1, alongN * 1.25 + 7.7), ft * 2.40);
  float wall = n1 * 1.60 - 0.66;
  if (wall <= 0.0) return vec4(0.0);
  float reach = p_flames * (0.015 + 0.16 * wall * clamp(0.55 + 0.65 * n2, 0.20, 1.40)) * cellUv;
  reach *= vis * edgeFade(edgeUv);
  float fw = roadUv * 0.22 * vis + reach;
  float dFlame = dLine - fw;
  float sFl = clamp(0.04 + 0.055 * p_flames, 0.03, 0.15);
  float cov = fillw(dFlame, sFl);
  float foot = 1.0 - clamp(dLine / max(fw + 0.002, 0.004), 0.0, 1.0);
  float hot = clamp(foot * (0.85 + 0.30 * fAmp * (n2 - 0.5)) + 0.18 * flash, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.02, 0.36, hot));
  col = mix(col, c2, smoothstep(0.48, 0.92, hot) * clamp(0.60 + 0.40 * fAmp, 0.0, 1.0));
  col = clamp(col, 0.0, 1.0);
  float glowA = 0.0;
  if (EDGE > 0.2) {
    glowA = EDGE * 0.42 * vis * edgeFade(edgeUv) * halo(max(dFlame, 0.0), max(reach + roadUv * 0.6, 0.025));
  }
  return vec4(col, max(cov, glowA));
}`,
});
