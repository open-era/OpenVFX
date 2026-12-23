// Shapes for shield.tortoise-shell-plate-rise:
// 1. scuteCarapace: renders up to 11 beveled pointy-top hexagonal tortoise scutes in a single draw call,
//    sorted back-to-front, lifting in a wave from the central spine outward on luminous underside rims.
// 2. seamBed: renders the matching hexagonal glowing seam sockets beneath all lifted scutes in one draw call.
// 3. seamSocket: a single pointy-top hexagonal seam ring used for the expanding ward ripple and flat dusk base.
import { defineShape } from '../core/define.ts';

/** One of the 11 scute slots of the carapace grid, in the same order as the shader's carapaceSlot table. */
export interface ScuteSlot {
  gridX: number;
  gridY: number;
  rank: number;
  slotIdx: number;
  crown: number;
  slideX: number;
  slideY: number;
}

const S3 = 1.7320508;
/** All 11 slots back to front, matching carapaceSlot() in the shaders below (i = 0 .. 10). */
export const TORTOISE_SLOTS: readonly ScuteSlot[] = [
  { gridX: -3, gridY: S3, rank: 3, slotIdx: 7, crown: 0.01, slideX: -0.92, slideY: 0.52 },
  { gridX: 3, gridY: S3, rank: 3, slotIdx: 8, crown: 0.01, slideX: 0.92, slideY: 0.52 },
  { gridX: -1, gridY: S3, rank: 2, slotIdx: 3, crown: 0.04, slideX: -0.52, slideY: 0.78 },
  { gridX: 1, gridY: S3, rank: 2, slotIdx: 4, crown: 0.04, slideX: 0.52, slideY: 0.78 },
  { gridX: -2, gridY: 0, rank: 1, slotIdx: 1, crown: 0.06, slideX: -0.95, slideY: 0.05 },
  { gridX: 2, gridY: 0, rank: 1, slotIdx: 2, crown: 0.06, slideX: 0.95, slideY: 0.05 },
  { gridX: 0, gridY: 0, rank: 0, slotIdx: 0, crown: 0.11, slideX: 0, slideY: 0.14 },
  { gridX: -3, gridY: -S3, rank: 3, slotIdx: 9, crown: -0.01, slideX: -0.92, slideY: -0.52 },
  { gridX: 3, gridY: -S3, rank: 3, slotIdx: 10, crown: -0.01, slideX: 0.92, slideY: -0.52 },
  { gridX: -1, gridY: -S3, rank: 2, slotIdx: 5, crown: 0.02, slideX: -0.54, slideY: -0.78 },
  { gridX: 1, gridY: -S3, rank: 2, slotIdx: 6, crown: 0.02, slideX: 0.54, slideY: -0.78 },
];

const CARAPACE_COMMON = `
float tortoiseHex(vec2 p, float r) {
  vec2 k = vec2(-0.8660254, 0.5);
  vec2 q = abs(vec2(p.y, p.x));
  q -= 2.0 * min(dot(k, q), 0.0) * k;
  q -= vec2(clamp(q.x, -0.57735027 * r, 0.57735027 * r), r);
  return length(q) * sign(q.y);
}
vec4 scuteOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float easeOutCubic(float t) {
  float k = 1.0 - clamp(t, 0.0, 1.0);
  return 1.0 - k * k * k;
}
float easeInOutSmooth(float t) {
  float x = clamp(t, 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}
float easeOutBack(float t) {
  float x = clamp(t, 0.0, 1.0) - 1.0;
  return 1.0 + 2.70158 * x * x * x + 1.70158 * x * x;
}
float scuteLiftCurve(float u) {
  if (u < 0.24) return easeOutCubic(u / 0.24);
  if (u < 0.56) return 1.0 + 0.045 * sin(((u - 0.24) / 0.32) * 3.14159265);
  if (u < 0.85) return 1.0 - easeInOutSmooth((u - 0.56) / 0.29);
  return 0.0;
}
float scuteOpenCurve(float u) {
  if (u < 0.13) return 0.22 + 0.78 * easeOutBack(u / 0.13);
  if (u < 0.82) return 1.0;
  if (u >= 0.95) return 0.0;
  float k = (u - 0.82) / 0.13;
  return max(0.0, 1.0 - k * k);
}
// Back-to-front slot lookup for the 11 interlocking carapace hexes.
// Sets grid coordinates, rank, slot index, crown offset and outward radial slide direction.
void carapaceSlot(int i, out vec2 gridPos, out float rank, out float slotIdx, out float crown, out vec2 slideDir) {
  const float S3 = 1.7320508;
  if (i == 0)      { gridPos = vec2(-3.0,  S3); rank = 3.0; slotIdx =  7.0; crown =  0.01; slideDir = vec2(-0.92,  0.52); }
  else if (i == 1) { gridPos = vec2( 3.0,  S3); rank = 3.0; slotIdx =  8.0; crown =  0.01; slideDir = vec2( 0.92,  0.52); }
  else if (i == 2) { gridPos = vec2(-1.0,  S3); rank = 2.0; slotIdx =  3.0; crown =  0.04; slideDir = vec2(-0.52,  0.78); }
  else if (i == 3) { gridPos = vec2( 1.0,  S3); rank = 2.0; slotIdx =  4.0; crown =  0.04; slideDir = vec2( 0.52,  0.78); }
  else if (i == 4) { gridPos = vec2(-2.0, 0.0); rank = 1.0; slotIdx =  1.0; crown =  0.06; slideDir = vec2(-0.95,  0.05); }
  else if (i == 5) { gridPos = vec2( 2.0, 0.0); rank = 1.0; slotIdx =  2.0; crown =  0.06; slideDir = vec2( 0.95,  0.05); }
  else if (i == 6) { gridPos = vec2( 0.0, 0.0); rank = 0.0; slotIdx =  0.0; crown =  0.11; slideDir = vec2( 0.00,  0.14); }
  else if (i == 7) { gridPos = vec2(-3.0, -S3); rank = 3.0; slotIdx =  9.0; crown = -0.01; slideDir = vec2(-0.92, -0.52); }
  else if (i == 8) { gridPos = vec2( 3.0, -S3); rank = 3.0; slotIdx = 10.0; crown = -0.01; slideDir = vec2( 0.92, -0.52); }
  else if (i == 9) { gridPos = vec2(-1.0, -S3); rank = 2.0; slotIdx =  5.0; crown =  0.02; slideDir = vec2(-0.54, -0.78); }
  else             { gridPos = vec2( 1.0, -S3); rank = 2.0; slotIdx =  6.0; crown =  0.02; slideDir = vec2( 0.54, -0.78); }
}
`;

export const scuteCarapace = defineShape({
  name: 'tortoise-scute-carapace',
  about:
    'A domed carapace of 3 to 11 beveled pointy-top hexagonal tortoise scutes lifting in sequence from the spine: ' +
    'c0 outer bevel slope, c2 raised inner scute plateau, c1 luminous underside lifting rim and top bevel catch.',
  params: {
    /** Number of active scute plates (3..11). */
    count: 7,
    /** Half-size of the quad in world units. */
    quad: 1.75,
    /** Scale of one scute plate in world units. */
    pSize: 0.56,
    /** Peak vertical lift height in world units. */
    liftH: 0.46,
    /** Outward radial slide distance in world units. */
    spread: 0.24,
    /** Brightness and thickness multiplier for the glowing underside rim. */
    rim: 1.0,
    /** Rank start delay as a fraction of layer duration. */
    stagger: 0.045,
    /** Outer-rank early close step as a fraction of layer duration. */
    closeStep: 0.03,
    /** 1 for reduced-motion calm sweep, 0 for full animated dusk sheen. */
    calm: 0.0,
    /** Oblique dome vertical squash (0.65..1.0). */
    squash: 0.84,
    /** Vertical offset of the rest carapace center relative to the quad center, in world units. */
    shiftY: -0.18,
    /** First back-to-front slot index drawn by this batch (0 for slots 0..5, 6 for slots 6..10). */
    startIdx: 0,
    /** First slotIdx drawn when show > 0 (-1 draws every slot in the batch). */
    first: 0,
    /** Number of contiguous slotIdx values drawn from first; 0 draws every slot in the batch. */
    show: 0,
  },
  glsl:
    CARAPACE_COMMON +
    `
vec4 shape(vec2 uv) {
  float flatMode = 1.0 - step(0.2, EDGE);
  float sq = clamp(p_squash, 0.55, 1.0);
  float rimGain = clamp(p_rim, 0.25, 2.0);
  float hexR = 0.56;
  float rWorld = hexR * p_pSize;
  float pitchX = rWorld * 1.03;
  float pitchY = rWorld * 1.03 * sq;
  vec2 world = uv * p_quad;
  float pxLocal = max(PIXEL, 0.7071 * length(fwidth(uv))) * (p_quad / max(p_pSize, 0.1));
  float edgeFade = 1.0 - smoothstep(0.8, 0.96, max(abs(uv.x), abs(uv.y)));

  int baseIdx = int(p_startIdx + 0.5);
  vec4 acc = vec4(0.0);
  for (int k = 0; k < 6; k++) {
    int i = baseIdx + k;
    float inRange = step(float(i), 10.5);
    vec2 gridPos = vec2(0.0);
    float rank = 0.0;
    float slotIdx = 0.0;
    float crown = 0.0;
    vec2 slideDir = vec2(0.0);
    carapaceSlot(min(i, 10), gridPos, rank, slotIdx, crown, slideDir);

    float atU = rank * p_stagger;
    float endU = max(atU + 0.34, 1.0 - rank * p_closeStep);
    float lu = clamp((U - atU) / max(endU - atU, 1e-4), 0.0, 1.0);
    float op = scuteOpenCurve(lu);
    float inPick = p_show < 0.5 ? 1.0 : step(p_first - 0.5, slotIdx) * step(slotIdx, p_first + p_show - 0.5);
    float on = inRange * inPick * step(slotIdx, p_count - 0.5) * step(atU, U) * step(U, endU) * step(0.015, op);

    float lift = scuteLiftCurve(lu);
    float slideDist = p_spread * (rank < 0.5 ? 0.2 : 0.7 + 0.24 * rank);
    float hBoost = rank < 0.5 ? 1.15 : (rank < 1.5 ? 1.02 : 0.9);
    vec2 center = vec2(
      gridPos.x * pitchX + slideDir.x * slideDist * lift,
      p_shiftY + gridPos.y * pitchY + crown * p_pSize + slideDir.y * slideDist * 0.62 * lift + p_liftH * hBoost * lift
    );

    vec2 lp = (world - center) / max(p_pSize, 0.1);
    float inBox = step(max(abs(lp.x), abs(lp.y)), 1.05);
    float r = hexR * max(op, 0.001);
    float extrude = (0.045 + 0.075 * lift) * (0.75 + 0.25 * rimGain) * op;
    vec2 uvTop = vec2(lp.x, (lp.y - extrude * 0.45) / sq);
    vec2 uvBot = vec2(lp.x, (lp.y + extrude * 0.85) / sq);

    float dTop = tortoiseHex(uvTop, r);
    float dBot = tortoiseHex(uvBot, r * (0.985 + 0.025 * lift));
    float dUnion = min(dTop, dBot);

    float bevW = r * 0.3;
    float dInner = dTop + bevW;
    float dGrowth = dTop + bevW * 1.72;

    float slopeLit = clamp(0.55 + 0.45 * (uvTop.y / max(r, 0.05)), 0.0, 1.0);
    float sweepStart = -1.1 + mod(slotIdx, 3.0) * 0.18;
    float sweepPos = p_calm > 0.5 ? 0.15 : mix(sweepStart, 1.15, easeInOutSmooth(lu));
    float diag = dot(uvTop / max(r, 0.05), vec2(0.58, 0.81));
    float sheen = 1.0 - smoothstep(0.0, 0.48, abs(diag - sweepPos));

    vec4 pCol = vec4(0.0);
    if (flatMode > 0.5) {
      float minR = max(0.095, 2.2 * pxLocal);
      float bodyMask = fill(dUnion) * step(minR, r) * on * inBox;
      float topMask = fill(dTop);
      float innerMask = fill(dInner);

      vec3 outerCol = mix(c0 * 0.84, mix(c0, c1, 0.14), slopeLit);
      vec3 innerCol = mix(c2 * 0.88, mix(c2, c1, 0.12), 0.35 + 0.65 * slopeLit);
      vec3 faceCol = mix(outerCol, innerCol, innerMask);

      float stepW = max(0.024, 1.15 * pxLocal);
      float bevelLine = stroke(dInner, stepW) * topMask;
      float growthLine = stroke(dGrowth, stepW * 0.72) * innerMask;
      vec3 bevelTone = mix(c0 * 0.68, c1, smoothstep(0.35, 0.78, slopeLit));
      faceCol = mix(faceCol, bevelTone, bevelLine * 0.72);
      faceCol = mix(faceCol, mix(c0, c1, 0.35), growthLine * 0.42);
      faceCol = mix(faceCol, c1, sheen * (0.28 + 0.24 * lift) * topMask);

      vec3 rimCol = mix(c0, c1, clamp(0.45 + 0.55 * lift * rimGain, 0.0, 1.0));
      vec3 col = mix(rimCol, faceCol, topMask);
      float topEdge = stroke(dTop + stepW * 0.9, stepW * 0.85) * topMask * smoothstep(0.1, 0.75, uvTop.y / max(r, 0.05));
      col = mix(col, c1, topEdge * (0.35 + 0.45 * lift));

      pCol = vec4(inked(col, dUnion), bodyMask);
    } else {
      float plateEnv = smoothstep(0.0, 0.11, lu) * (1.0 - smoothstep(0.83, 1.0, lu));
      float bodyA = fill(dUnion);
      float outerHalo = halo(max(dUnion, 0.0), 0.12 * (0.65 + 0.5 * rimGain)) * (0.22 + 0.52 * lift);
      float baseA = clamp(max(bodyA * 0.96, outerHalo * 0.62), 0.0, 1.0) * plateEnv * on * inBox;

      float topA = fill(dTop);
      float innerA = (1.0 - smoothstep(-0.035, 0.035, dInner));
      float lowerRim = clamp(bodyA - topA, 0.0, 1.0);

      vec3 outerCol = mix(c0 * 0.72, c0 * 1.08, slopeLit);
      vec3 innerCol = mix(c2 * 0.78, c2 * 1.12, 0.35 + 0.65 * slopeLit);
      vec3 faceCol = mix(outerCol, innerCol, innerA);

      float ridge = max(stroke(dInner, 0.022), halo(abs(dInner), 0.055) * 0.45) * topA;
      float growth = stroke(dGrowth, 0.015) * innerA * 0.45;
      faceCol = mix(faceCol, mix(c0, c1, 0.58), clamp(ridge * 0.58 + growth, 0.0, 0.78));
      faceCol = mix(faceCol, c1, sheen * (0.28 + 0.3 * lift) * topA);

      float rimLine = max(stroke(dBot, 0.026 * (0.7 + 0.42 * rimGain)), lowerRim);
      vec3 rimCol = mix(c0, c1, clamp(0.42 + 0.52 * lift, 0.0, 1.0));
      vec3 col = mix(rimCol, faceCol, topA);
      col = mix(col, c1, clamp(rimLine * (0.4 + 0.42 * lift), 0.0, 0.88));
      vec3 haloCol = mix(c0, c1, 0.5);
      vec3 finalCol = mix(haloCol, col, clamp(bodyA, 0.0, 1.0));
      pCol = vec4(finalCol, baseA);
    }
    acc = scuteOver(pCol, acc);
  }
  return vec4(acc.rgb, acc.a * edgeFade);
}
`,
});

export const seamBed = defineShape({
  name: 'tortoise-seam-bed',
  about:
    'The cluster of 3 to 11 glowing pointy-top hexagonal seam beds revealed underneath lifted tortoise scutes: ' +
    'c0 seam rim, c1 hot inner filament, c2 recessed dusk cavity glow.',
  params: {
    /** Number of active seam sockets (3..11). */
    count: 7,
    /** Half-size of the quad in world units. */
    quad: 1.75,
    /** Scale of one scute plate in world units. */
    pSize: 0.56,
    /** Outward radial slide distance in world units. */
    spread: 0.24,
    /** Brightness and thickness multiplier for the glowing seam rims. */
    rim: 1.0,
    /** Rank start delay as a fraction of layer duration. */
    stagger: 0.045,
    /** Outer-rank early close step as a fraction of layer duration. */
    closeStep: 0.03,
    /** Oblique dome vertical squash (0.65..1.0). */
    squash: 0.84,
    /** Vertical offset of the rest carapace center relative to the quad center, in world units. */
    shiftY: -0.18,
    /** Theme chunk multiplier so hard-edged styles keep bold unbroken seam bands. */
    chunk: 1.0,
    /** First back-to-front slot index drawn by this batch (0 for slots 0..5, 6 for slots 6..10). */
    startIdx: 0,
  },
  glsl:
    CARAPACE_COMMON +
    `
vec4 shape(vec2 uv) {
  float flatMode = 1.0 - step(0.2, EDGE);
  float sq = clamp(p_squash, 0.55, 1.0);
  float rimGain = clamp(p_rim, 0.25, 2.0);
  float hexR = 0.56;
  float rWorld = hexR * p_pSize;
  float pitchX = rWorld * 1.03;
  float pitchY = rWorld * 1.03 * sq;
  vec2 world = uv * p_quad;
  float sockScale = p_pSize * 1.08;
  float pxLocal = max(PIXEL, 0.7071 * length(fwidth(uv))) * (p_quad / max(sockScale, 0.1));
  float edgeFade = 1.0 - smoothstep(0.8, 0.96, max(abs(uv.x), abs(uv.y)));

  vec4 acc = vec4(0.0);
  for (int pass = 0; pass < 2; pass++) {
    int baseIdx = int(p_startIdx + 0.5) + pass * 6;
    for (int k = 0; k < 6; k++) {
      int i = baseIdx + k;
    float inRange = step(float(i), 10.5);
    vec2 gridPos = vec2(0.0);
    float rank = 0.0;
    float slotIdx = 0.0;
    float crown = 0.0;
    vec2 slideDir = vec2(0.0);
    carapaceSlot(min(i, 10), gridPos, rank, slotIdx, crown, slideDir);

    float atU = rank * p_stagger;
    float endU = max(atU + 0.34, 1.0 - rank * p_closeStep);
    float lu = clamp((U - atU) / max(endU - atU, 1e-4), 0.0, 1.0);
    float op = scuteOpenCurve(lu);
    float lift = scuteLiftCurve(lu);

    float slideDist = p_spread * (rank < 0.5 ? 0.16 : 0.68 + 0.22 * rank);
    vec2 center = vec2(
      gridPos.x * pitchX + slideDir.x * slideDist * 0.42 * lift,
      p_shiftY + gridPos.y * pitchY + crown * p_pSize + slideDir.y * slideDist * 0.35 * lift - 0.03 * p_pSize
    );

    vec2 lp = (world - center) / max(sockScale, 0.1);
    float inBox = step(max(abs(lp.x), abs(lp.y)), 1.02);

    float r = hexR * (0.88 + 0.12 * lift) * op;
    float scaleW = flatMode > 0.5 ? max(1.2, p_chunk * 1.15) : 1.0;
    float w = (0.055 + 0.082 * lift) * (0.72 + 0.28 * rimGain) * scaleW;
    float wFade = clamp(lu / 0.05, 0.0, 1.0) * clamp((0.84 - lu) / 0.08, 0.0, 1.0);
    w *= wFade;

    float on = inRange * step(slotIdx, p_count - 0.5) * step(atU, U) * step(U, endU)
      * step(0.02, r) * step(0.002, w) * inBox;

    vec2 q = vec2(lp.x, lp.y / sq);
    float d = tortoiseHex(q, max(r, 0.02));
    float hotGain = clamp(0.45 + 0.55 * lift, 0.0, 1.0) * min(1.35, rimGain);

    vec4 sCol = vec4(0.0);
    if (flatMode > 0.5) {
      float cut = max(0.03, 0.88 * pxLocal);
      float drawW = max(w, 1.35 * pxLocal);
      float dRing = abs(d) - drawW * 0.5;
      float ringA = fill(dRing);
      float cavAmt = 0.32 + 0.46 * lift;
      float cavMask = cavAmt > 0.25 ? fill(d + drawW * 0.5) : 0.0;
      float mask = max(ringA, cavMask) * step(cut, w) * on;
      float hotLine = stroke(d, max(drawW * 0.22, 0.65 * pxLocal)) * ringA * hotGain;
      vec3 ringCol = mix(c0, c1, hotLine * 0.72);
      vec3 col = mix(c2, ringCol, ringA);
      float dOut = cavMask > 0.5 ? (d - drawW * 0.5) : dRing;
      sCol = vec4(inked(col, dOut), mask);
    } else {
      float env = smoothstep(0.0, 0.14, lu) * (1.0 - smoothstep(0.76, 0.96, lu));
      float band = stroke(d, max(w * 0.52, 0.002));
      float glowBand = halo(abs(d), max(w * 1.65, 0.005));
      float coreFil = stroke(d, max(w * 0.2, 0.001)) * hotGain;
      float inside = fill(d) * smoothstep(-max(r, 0.02), 0.0, d);
      float cav = (0.25 + 0.44 * lift) * fill(d) * (0.28 + 0.58 * inside);
      float a = clamp(max(max(band * 0.95, glowBand * 0.72), cav * 0.56), 0.0, 1.0) * env * on;
      vec3 col = mix(c2, c0, clamp(max(band, glowBand), 0.0, 1.0));
      col = mix(col, c1, clamp(coreFil * 0.82 + band * 0.18 * hotGain, 0.0, 1.0));
      sCol = vec4(col, a);
    }
      acc = scuteOver(sCol, acc);
    }
  }
  return vec4(acc.rgb, acc.a * edgeFade);
}
`,
});

export const seamSocket = defineShape({
  name: 'tortoise-seam-socket',
  about:
    'A glowing pointy-top hexagonal ward ripple or dusk base beneath the tortoise carapace: ' +
    'c0 seam rim, c1 hot inner filament, c2 recessed dusk cavity glow.',
  params: {
    /** Pointy-top hex inradius inside the quad (0.05..0.76). */
    size: 0.60,
    /** Thickness of the glowing hexagonal seam band in UV units (0..0.24). */
    width: 0.09,
    /** 0..1 strength of the warm recessed cavity fill inside the hexagon. */
    cavity: 0.38,
    /** 0.65..1.0 vertical oblique dome squash inside the quad. */
    squash: 0.84,
    /** 0..1 brightness boost for the hot core filament. */
    hot: 0.85,
  },
  glsl: `
float socketHex(vec2 p, float r) {
  vec2 k = vec2(-0.8660254, 0.5);
  vec2 q = abs(vec2(p.y, p.x));
  q -= 2.0 * min(dot(k, q), 0.0) * k;
  q -= vec2(clamp(q.x, -0.57735027 * r, 0.57735027 * r), r);
  return length(q) * sign(q.y);
}
vec4 shape(vec2 uv) {
  float r = clamp(p_size, 0.0, 0.82);
  float w = max(p_width, 0.0);
  if (r <= 0.02 || w <= 0.002) return vec4(0.0);
  float flatMode = 1.0 - step(0.2, EDGE);
  float sq = clamp(p_squash, 0.55, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 q = vec2(uv.x, uv.y / sq);
  float d = socketHex(q, r);
  float edgeFade = 1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y)));

  if (flatMode > 0.5) {
    float cut = max(0.03, 0.88 * PIXEL);
    if (w < cut) return vec4(0.0);
    float drawW = max(w, 1.35 * px);
    float dRing = abs(d) - drawW * 0.5;
    float ringA = fill(dRing);
    float cavAmt = clamp(p_cavity, 0.0, 1.0);
    float cavMask = cavAmt > 0.25 ? fill(d + drawW * 0.5) : 0.0;
    float hotLine = stroke(d, max(drawW * 0.22, 0.65 * px)) * ringA * clamp(p_hot, 0.0, 1.0);

    vec3 ringCol = mix(c0, c1, hotLine * 0.72);
    vec3 col = mix(c2, ringCol, ringA);
    float mask = max(ringA, cavMask);
    float dOut = cavMask > 0.5 ? (d - drawW * 0.5) : dRing;
    return vec4(inked(col, dOut), mask * edgeFade);
  }

  float band = stroke(d, w * 0.52);
  float glowBand = halo(abs(d), w * 1.65);
  float coreFil = stroke(d, w * 0.2) * clamp(p_hot, 0.0, 1.0);
  float inside = fill(d) * smoothstep(-r, 0.0, d);
  float cav = clamp(p_cavity, 0.0, 1.0) * fill(d) * (0.28 + 0.58 * inside);

  float a = clamp(max(max(band * 0.95, glowBand * 0.72), cav * 0.56), 0.0, 1.0) * edgeFade;
  vec3 col = mix(c2, c0, clamp(max(band, glowBand), 0.0, 1.0));
  col = mix(col, c1, clamp(coreFil * 0.82 + band * 0.18 * p_hot, 0.0, 1.0));
  return vec4(col, a);
}
`,
});
