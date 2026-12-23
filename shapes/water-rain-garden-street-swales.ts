// Custom WGSL-portable fragment shapes for water.rain-garden-street-swales:
//   - swaleKerbBasin: 3/4 oblique tarmac lip, beveled street kerb with inlet cut, and terraced shallow swale bowl
//   - swalePool: row-by-row filling stormwater surface with concentric inlet ripples and glossy meniscus
//   - swaleReeds: rain-garden sedge and reed tussocks rooted on the damp shoulders of the swale
//
// All periodic terms read U (0..1 per layer period) with integer cycle counts so the 2 s sustained loop
// closes without a seam. Colours come only from c0, c1, c2 and inked().
import { defineShape } from '../core/define.ts';

/** Shared elongated stadium-bowl SDF and straight-alpha over helper in GLSL. */
const SWALE_HELPERS = `
float swaleBowlDist(vec2 uv) {
  vec2 q = uv - vec2(0.0, -0.18);
  vec2 b = vec2(0.44, 0.10);
  vec2 d = abs(q) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.36;
}
float swaleBoxDist(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 swaleOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Street kerbstone slab, tarmac inlet apron, recessed kerb-cut notch, and terraced gravel swale depression. */
export const swaleKerbBasin = defineShape({
  name: 'swale-kerb-basin',
  about:
    'A 3/4 street kerb with a tarmac runoff cut and a terraced shallow swale bowl below it: ' +
    'c0 stone kerb and rim, c1 terraced gravel rows and damp shoulder, c2 wet kerb bevel highlight.',
  params: {
    /** Number of stepped gravel terrace rows visible inside the dip (3..8). */
    rows: 5,
    /** Relief strength of the terraced basin depression (0.45..1.75). */
    depth: 1,
    /** Per-play random seed 0..1 for subtle stone grain. */
    phase: 0,
    /** 1 for flat/solid themes (no translucent tint), 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${SWALE_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rows = max(2.0, floor(p_rows + 0.5));
  float dep = clamp(p_depth, 0.3, 2.0);

  // Outer gravel/stone collar around the elongated swale bowl (spans y ~ -0.73..0.37)
  float dBowl = swaleBowlDist(uv);
  float rimW = 0.095;
  float dCollar = dBowl - rimW;

  // Narrow wet tarmac road apron strip behind the kerb so runoff slides off real road edge
  float dRoad = swaleBoxDist(uv - vec2(0.0, 0.59), vec2(0.84, 0.095), 0.03);
  // Upper beveled kerbstone running along the back of the swale
  float dKerb = swaleBoxDist(uv - vec2(0.0, 0.42), vec2(0.86, 0.155), 0.045);
  // Recessed kerb-cut inlet channel left of centre where tarmac runoff enters
  float dNotch = swaleBoxDist(uv - vec2(-0.14, 0.38), vec2(0.20, 0.16), 0.035);
  float dKerbSolid = max(dKerb, -dNotch);

  // Combined outer silhouette distance for clean ink outline
  float dAll = min(dCollar, min(dKerb, dRoad));

  // 1. Tarmac road apron strip behind kerb
  float roadMask = fill(dRoad);
  float roadSheen = smoothstep(0.52, 0.67, uv.y) * (1.0 - smoothstep(0.0, 0.45, abs(uv.x + 0.14)));
  vec3 roadCol = mix(c0 * 0.58, mix(c1, c2, 0.35), 0.28 + 0.35 * roadSheen);
  vec4 col = vec4(roadCol, roadMask * mix(0.84, 1.0, S));

  // 2. Outer collar shoulder (c0 stone edging mixed with c1 damp gravel lip)
  float collarMask = fill(dCollar);
  float lipBand = smoothstep(0.0, 0.085, dBowl + 0.01);
  vec3 collarCol = mix(c1, c0, 0.52 + 0.28 * lipBand);
  col = swaleOver(vec4(collarCol, collarMask * mix(0.88, 1.0, S)), col);

  // 3. Recessed swale bowl floor + stepped gravel terrace contour rows
  float bowlMask = fill(dBowl);
  float normD = clamp(-dBowl / 0.46, 0.0, 1.0);
  float rowCoord = normD * rows;
  float rowIdx = floor(rowCoord);
  float rowFrac = fract(rowCoord);

  // Stepped terrace shading: deeper rows shade richer, each ledge gets a crisp contour step
  float stepTone = clamp(rowIdx / max(rows, 1.0), 0.0, 1.0);
  float ridgeDist = abs(rowFrac - 0.14) / max(rows, 1.0) * 0.46;
  float ridgeW = max(0.013, 0.78 * PIXEL);
  float ridge = stroke(ridgeDist, ridgeW) * step(0.04, normD) * (1.0 - smoothstep(0.72, 0.86, normD));

  // Subtle gravel pebble texture (gentle in soft themes, crisp minimal in flat themes)
  vec2 gUv = uv * vec2(15.0, 10.0) + vec2(fract(p_phase) * 7.3, fract(p_phase * 2.7) * 5.1);
  float grain = vnoise(gUv);
  float speck = mix(grain * 0.20, step(0.68, grain) * 0.22, S);

  float shade = mix(0.90, 0.44, stepTone * clamp(0.62 + 0.34 * dep, 0.55, 1.0));
  vec3 floorCol = mix(c0, c1, 0.42 + 0.24 * (1.0 - stepTone) + speck) * shade;
  vec3 ridgeCol = mix(c1, c2, 0.42 + 0.20 * (1.0 - stepTone));
  floorCol = mix(floorCol, ridgeCol, ridge * 0.88);
  col = swaleOver(vec4(floorCol, bowlMask * mix(0.94, 1.0, S)), col);

  // Crisp inner lip highlight where rising water will stop
  float dLip = abs(dBowl) - max(0.015, 0.78 * PIXEL);
  float lipLine = fillw(dLip, 0.25);
  col = swaleOver(vec4(mix(c1, c2, 0.50), lipLine * mix(0.80, 1.0, S)), col);

  // 4. Kerb-cut inlet chute (wet sloped stone ramp inside the notch)
  float notchMask = fill(max(dKerb, dNotch));
  float chuteGrad = clamp((uv.y - 0.25) / 0.32, 0.0, 1.0);
  vec3 chuteCol = mix(c1, c2, 0.34 + 0.38 * chuteGrad);
  col = swaleOver(vec4(chuteCol, notchMask * mix(0.92, 1.0, S)), col);

  // 5. Beveled street kerbstone slab
  float kerbMask = fill(dKerbSolid);
  float bevelTop = smoothstep(0.43, 0.55, uv.y);
  float frontFace = 1.0 - smoothstep(0.27, 0.39, uv.y);
  float j1 = abs(uv.x + 0.50);
  float j2 = abs(uv.x - 0.44);
  float jointW = max(0.013, 0.78 * PIXEL);
  float joints = max(stroke(j1, jointW), stroke(j2, jointW)) * step(0.28, uv.y) * step(uv.y, 0.56);

  vec3 kerbCol = mix(c0, c2, 0.48 * bevelTop);
  kerbCol = mix(kerbCol, c0 * 0.66, 0.56 * frontFace);
  kerbCol = mix(kerbCol, c1 * 0.52, joints * 0.78);
  float crestLine = stroke(uv.y - 0.48, max(0.015, 0.78 * PIXEL)) * kerbMask;
  kerbCol = mix(kerbCol, c2, crestLine * 0.76);
  col = swaleOver(vec4(kerbCol, kerbMask * mix(0.96, 1.0, S)), col);

  // Soft outer rim glow only in soft themes
  float outerHalo = (1.0 - S) * EDGE * 0.22 * halo(max(dAll, 0.0), 0.14);
  if (col.a < 0.01 && outerHalo > 0.005) {
    col = vec4(c0, outerHalo);
  } else {
    col.a = max(col.a, outerHalo);
  }

  vec3 finalRgb = inked(col.rgb, dAll);
  // Crisp internal kerb step outline in outlined themes
  float kerbInk = stroke(dKerbSolid, max(0.011, 0.65 * PIXEL)) * step(0.01, uStyle.z);
  finalRgb = mix(finalRgb, INK, kerbInk * 0.68 * clamp(uStyle.z * 5.0, 0.0, 1.0));
  return vec4(finalRgb, col.a);
}`,
});

/** Pooled stormwater filling the kerbside swale bowl row by row, with ripples and glossy sheen. */
export const swalePool = defineShape({
  name: 'swale-pool',
  about:
    'Water filling the kerbside swale dip row by row up to the lip, with concentric inlet ripples and specular sheen: ' +
    'c0 main water body, c1 bright meniscus lip and ripples, c2 deepest water trough.',
  params: {
    /** Current fill fraction 0..1 (0 empty, 1 brimming right to the kerb lip). */
    fill: 0.85,
    /** Number of terraced depth rows matched to the swale basin (3..8). */
    rows: 5,
    /** Integer ripple wave cycles per 2 s period (1..4). */
    waves: 2,
    /** Motion multiplier for ripples and sheen (0 in reduced motion). */
    shimmer: 1,
    /** Per-play random phase 0..1. */
    phase: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${SWALE_HELPERS}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float fillLvl = clamp(p_fill, 0.0, 1.0);
  if (fillLvl < 0.025) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float rows = max(2.0, floor(p_rows + 0.5));
  float waves = max(1.0, floor(p_waves + 0.5));
  float shim = clamp(p_shimmer, 0.0, 1.0);

  float dBowl = swaleBowlDist(uv);
  float bowlDepth = clamp(-dBowl / 0.46, 0.0, 1.0);

  // Subtle organic shoreline micro-wobble (periodic in U)
  float edgeWave = 0.011 * sin(uv.x * 10.5 + U * TURN * shim + p_phase * TURN) * fillLvl;
  // Signed distance to the rising waterline: expands row by row from bottom trench to lip
  float waterThreshold = (1.0 - fillLvl) * 0.445;
  float dWater = (dBowl + waterThreshold) + edgeWave;
  // Clamp strictly inside the basin lip so water stops cleanly right at the lip
  dWater = max(dWater, dBowl + 0.012);

  float poolMask = fill(dWater);
  float softHalo = (1.0 - S) * EDGE * 0.34 * halo(max(dWater, 0.0), 0.11);
  if (poolMask < 0.002 && softHalo < 0.002) return vec4(0.0);

  float localDepth = clamp(-dWater / max(fillLvl * 0.44, 0.06), 0.0, 1.0);

  // Row-by-row stepped depth terraces clearly visible through the water surface
  float rowCoord = bowlDepth * rows;
  float rowStep = floor(rowCoord) / max(rows, 1.0);
  float rowBand = mix(localDepth, rowStep, 0.58);

  // Main water body in c0 transitioning to richer c2 in the deepest trough
  vec3 waterCol = mix(c0, c2, clamp(rowBand * 0.72, 0.0, 0.76));

  // Crisp submerged terrace contour lines showing each filled depth row (smoothly rounded, fading before center seam)
  float subEdge = abs(fract(rowCoord) - 0.14) / max(rows, 1.0) * 0.46;
  float subLine = stroke(subEdge, max(0.011, 0.72 * PIXEL)) * smoothstep(0.05, 0.22, localDepth) * (1.0 - smoothstep(0.70, 0.86, bowlDepth));
  waterCol = mix(waterCol, mix(c0, c1, 0.65), subLine * mix(0.55, 0.70, S));

  // Concentric stormwater ripples expanding outward from the kerb-cut inlet splash (-0.14, 0.18)
  vec2 fromInlet = (uv - vec2(-0.14, 0.18)) * vec2(0.70, 1.35);
  float inletR = length(fromInlet);
  float ripFreq = 8.0 + waves * 4.4;
  float ripPhase = inletR * ripFreq - U * waves * TURN * shim;
  float ripCrest = smoothstep(0.50, 0.90, cos(ripPhase));
  float ripFade = (1.0 - smoothstep(0.06, 1.20, inletR)) * smoothstep(0.02, 0.10, inletR);
  float ripStrength = ripCrest * ripFade * (0.62 + 0.35 * (waves / 4.0));
  float ripMask = mix(ripStrength, step(0.38, ripStrength), S);
  waterCol = mix(waterCol, c1, ripMask * mix(0.76, 0.90, S));

  // Bright splash foam ring right where the tarmac sheet plunges into the swale
  float plungeD = length((uv - vec2(-0.14, 0.16)) * vec2(0.82, 1.65)) - (0.11 + 0.02 * sin(U * waves * TURN * shim));
  float plungeFoam = fillw(plungeD, 0.28) * poolMask;
  waterCol = mix(waterCol, c1, plungeFoam * mix(0.55, 0.72, S));

  // Travelling diagonal streetlamp reflection sheen (1 seamless pass per 2 s period)
  float diag = uv.x * 0.74 + uv.y * 0.66;
  float sheenPos = mix(-1.25, 1.25, fract(U * shim + p_phase));
  float sheenBand = (1.0 - smoothstep(0.0, 0.24, abs(diag - sheenPos))) * smoothstep(0.05, 0.32, localDepth);
  float sheenMask = mix(sheenBand * 0.56, step(0.46, sheenBand) * 0.60, S);
  waterCol = mix(waterCol, c1, sheenMask);

  // Crisp bright meniscus rim tracing the advancing waterline / lip stop
  float menW = max(0.024, 0.90 * PIXEL);
  float dMen = abs(dWater + menW * 0.85) - menW * 0.6;
  float menMask = fillw(dMen, 0.35) * poolMask;
  waterCol = mix(waterCol, c1, menMask * mix(0.90, 0.96, S));

  float a = max(poolMask * mix(0.90, 1.0, S), softHalo);
  vec3 finalRgb = inked(waterCol, dWater);
  return vec4(finalRgb, a);
}`,
});

/** Swaying rain-garden sedge/reed tufts rooted along the left and right damp shoulders of the swale. */
export const swaleReeds = defineShape({
  name: 'swale-reeds',
  about:
    'Rain-garden sedge and reed blades rooted along the swale shoulders, swaying smoothly per loop: ' +
    'c0 lush blade body, c1 wet wicking base, c2 dew-tip highlight.',
  params: {
    /** Lushness and height multiplier (0..1.8). */
    lush: 1,
    /** Sway amplitude multiplier (0 in reduced motion). */
    sway: 1,
    /** Per-play phase offset 0..1. */
    phase: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float lush = clamp(p_lush, 0.0, 2.0);
  if (lush < 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float swayAmp = 0.065 * clamp(p_sway, 0.0, 1.5);
  float minW = max(0.017, 0.82 * PIXEL);
  // Scaled lookup gives generous quad-border room for outward-leaning tips and soft neon halos
  vec2 p = uv * 1.14;

  float bestD = 10.0;
  float bestT = 0.0;
  float bestW = 0.03;

  // 8 arching rain-garden sedge blades across left & right damp shoulders (8-step loop <= 8)
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float side = i < 4 ? -1.0 : 1.0;
    float idx = i < 4 ? fi : fi - 4.0;

    // Anchor along the outer damp shoulder corners so reeds frame the swale without hiding the inlet
    float bx = side * (0.62 + 0.045 * idx - 0.025 * mod(idx, 2.0));
    float by = -0.18 + 0.10 * (idx - 1.2);
    float h = (0.43 + 0.085 * sin(fi * 2.1 + 0.6)) * (0.56 + 0.44 * lush);
    // Outward fan arc + gentle integer-cycle breeze sway
    float baseLean = side * (0.08 + 0.04 * (idx - 1.3));
    float sway = swayAmp * sin(TURN * U + fi * 0.85 + p_phase * TURN);
    float lean = baseLean + sway;

    float t = clamp((p.y - by) / max(h, 0.05), 0.0, 1.0);
    float cx = bx + lean * t * t;
    float w = max(mix(0.048, 0.012, t) * (0.72 + 0.28 * lush), minW);
    float dx = abs(p.x - cx) - w;
    float dy = max(by - p.y, p.y - (by + h));
    float dBlade = max(dx, dy) / 1.14;

    if (dBlade < bestD) {
      bestD = dBlade;
      bestT = t;
      bestW = w / 1.14;
    }
  }

  float mask = fillw(bestD, 0.3);
  float softGlow = (1.0 - S) * EDGE * 0.26 * halo(max(bestD, 0.0), 0.08);
  if (mask < 0.002 && softGlow < 0.002) return vec4(0.0);

  // Base wicks water in c1, lush stem in c0, dew-lit tip in c2
  vec3 bladeCol = mix(c1, c0, smoothstep(0.06, 0.36, bestT));
  bladeCol = mix(bladeCol, c2, smoothstep(0.68, 0.98, bestT) * 0.72);

  // Keep ink outline proportional to blade width so thin reeds stay richly coloured in toon themes
  float inkD = bestD * max(1.0, 0.085 / max(bestW, 1e-4));
  float a = max(mask * mix(0.95, 1.0, S), softGlow);
  return vec4(inked(bladeCol, inkD), a);
}`,
});
