// Shapes for ambient.wrought-iron-rivet-figure:
// 1. wroughtSpine: a forged vertical wrought-iron spine bar with beveled ribs, decorative scroll brackets
//    at base and crown, and a climbing heat seam tracking the accelerating rivet pops.
// 2. rivetLadder: 4 to 8 domed wrought-iron rivets in collars along the spine that warm, flash brightly
//    as they pop in an accelerating upward chain, then cool to quiet open sockets.
// 3. crownRivetBurst: the climactic expanding shock ring and 6-ray metallic star flash at the top rivet.
import { defineShape } from '../core/define.ts';

const IRON_COMMON = `
float ironBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float ironSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 ironOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
// Accelerating climb time (0..1 of climb window) for rivet index i of N:
// gaps shrink as s approaches 1, so the chain accelerates upward to the top rivet.
float rivetPopNorm(float s, float accel) {
  return 1.0 - pow(max(0.0, 1.0 - clamp(s, 0.0, 1.0)), max(1.0, accel));
}
`;

export const wroughtSpine = defineShape({
  name: 'wrought-iron-spine',
  about:
    'A forged vertical wrought-iron spine bar with beveled side ribs, scrolled end collars and a climbing ' +
    'seam pulse: c0 main forged plate, c2 scrolled brackets and bevel trim, c1 hot seam sheen.',
  params: {
    /** Half-height of the spine bar in UV units (0.5..0.76). */
    halfH: 0.72,
    /** Half-width of the central spine plate in UV units (0.12..0.34). */
    halfW: 0.21,
    /** 0..1 current climb progress along the spine (0 base, 1 crown). */
    climb: 0.5,
    /** 0..1 heat intensity along the spine seam (fades after crown burst). */
    heat: 0.8,
    /** 0..1 open/close scale factor; 0 draws nothing. */
    open: 1.0,
    /** 1 draws wrought-iron scroll volutes and cross-lugs; 0 draws a clean backing plate only. */
    scrolls: 1.0,
  },
  glsl:
    IRON_COMMON +
    `
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.015) return vec4(0.0);
  float flatMode = 1.0 - step(0.2, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.8, 0.96, max(abs(uv.x), abs(uv.y)));

  float hh = p_halfH * op;
  float hw = p_halfW * op;
  if (flatMode > 0.5 && hw < max(0.04, 1.8 * px)) return vec4(0.0);

  // Main forged vertical spine plate (slightly tapered toward crown and base).
  float yNorm = clamp(uv.y / max(hh, 0.05), -1.0, 1.0);
  float taper = 1.0 - 0.12 * yNorm * yNorm;
  float dPlate = ironBox(uv, vec2(hw * taper, hh), hw * 0.2);

  // Forged collar bars and scrolled volute ears near top and bottom of the spine.
  vec2 pCap = vec2(abs(uv.x), abs(uv.y) - hh * 0.84);
  float dCollar = ironBox(pCap, vec2(hw * 1.48, hw * 0.26), hw * 0.11);
  vec2 pScroll = vec2(abs(uv.x) - hw * 1.46, abs(uv.y) - hh * 0.7);
  float dScrollRing = abs(length(pScroll) - hw * 0.34) - hw * 0.12;
  // Mid-spine cross-brace lugs for forged ironwork silhouette.
  vec2 pMid = vec2(abs(uv.x), abs(uv.y) - hh * 0.28);
  float dMidLug = ironBox(pMid, vec2(hw * 1.32, hw * 0.15), hw * 0.06);

  float dTrim = min(min(dCollar, dScrollRing), dMidLug);
  float dFrame = p_scrolls > 0.5 ? min(dPlate, dTrim) : dPlate;

  // Recessed central vertical seam channel running from base to crown.
  float dSeam = ironBox(uv, vec2(hw * 0.12, hh * 0.9), hw * 0.04);
  float seamY = mix(-hh * 0.82, hh * 0.82, clamp(p_climb, 0.0, 1.0));
  float belowClimb = smoothstep(seamY + hh * 0.14, seamY - hh * 0.1, uv.y);
  float climbHead = exp(-pow(abs((uv.y - seamY) / max(hh * 0.16, 0.045)), 2.0));
  float seamGlow = clamp(p_heat, 0.0, 1.35) * (0.24 * belowClimb + 0.88 * climbHead);

  // Metallic cylindrical bevel shading across X.
  float xNorm = clamp(uv.x / max(hw, 0.05), -1.0, 1.0);
  float metalLit = 0.52 + 0.48 * (1.0 - smoothstep(-0.55, 0.9, xNorm));

  if (flatMode > 0.5) {
    float frameMask = fill(dFrame);
    float plateMask = fill(dPlate);
    float seamMask = fill(dSeam) * plateMask;
    float trimOnly = clamp(frameMask - plateMask, 0.0, 1.0);

    vec3 plateCol = mix(c0 * 0.8, mix(c0, c1, 0.14), metalLit);
    vec3 trimCol = mix(c2 * 0.84, mix(c2, c1, 0.14), metalLit);
    vec3 col = mix(trimCol, plateCol, plateMask);

    // Side forged ridge line along the plate edges.
    float ridgeW = max(0.018, 0.9 * px);
    float ridge = stroke(dPlate + hw * 0.24, ridgeW) * plateMask;
    col = mix(col, mix(c2, c1, 0.4), ridge * 0.55);

    // Glowing seam channel lit by climbing stress wave.
    vec3 seamCol = mix(c2, c1, clamp(0.35 + 0.65 * seamGlow, 0.0, 1.0));
    col = mix(col, seamCol, seamMask * clamp(0.35 + 0.65 * seamGlow, 0.0, 1.0));
    col = mix(col, mix(c2, c1, 0.22), trimOnly * 0.25);

    return vec4(inked(col, dFrame), frameMask * edgeFade);
  }

  float frameA = fill(dFrame);
  float plateA = fill(dPlate);
  float seamA = fill(dSeam) * plateA;
  float outerHalo = halo(max(dFrame, 0.0), 0.075) * (0.18 + 0.36 * clamp(p_heat, 0.0, 1.0));

  vec3 plateCol = mix(c0 * 0.62, c0 * 1.05, metalLit);
  vec3 trimCol = mix(c2 * 0.68, c2 * 1.08, metalLit);
  vec3 col = mix(trimCol, plateCol, plateA);

  float bevel = stroke(dPlate + hw * 0.2, 0.016) * plateA;
  col = mix(col, mix(c0, c1, 0.52), bevel * 0.62);

  float seamHalo = halo(max(dSeam, 0.0), hw * 0.34) * plateA * seamGlow;
  vec3 hotSeam = mix(c2, c1, clamp(0.45 + 0.55 * climbHead, 0.0, 1.0));
  col = mix(col, hotSeam, clamp(seamA * (0.4 + 0.55 * seamGlow) + seamHalo * 0.5, 0.0, 0.9));

  vec3 haloCol = mix(c0, c2, 0.5);
  float finalA = clamp(max(frameA * 0.96, outerHalo * 0.55), 0.0, 1.0) * edgeFade;
  vec3 finalCol = mix(haloCol, col, clamp(frameA, 0.0, 1.0));
  return vec4(finalCol, finalA);
}
`,
});

export const rivetLadder = defineShape({
  name: 'wrought-iron-rivet-ladder',
  about:
    'A vertical ladder of 4 to 8 wrought-iron rivets along a spine that warm, pop upward with shrinking gaps ' +
    'and bright flashes, then cool as glowing open collars: c0 rivet head, c1 pop flash, c2 collar and socket.',
  params: {
    /** Number of rivets along the spine (4..8). */
    count: 6,
    /** Half-height of the rivet span in UV units (0.45..0.68). */
    spanH: 0.62,
    /** Radius of each rivet head in UV units (0.04..0.095). */
    rivetR: 0.068,
    /** Layer time U when the first (bottom) rivet pops (0.02..0.25). */
    startU: 0.08,
    /** Layer time U when the top rivet bursts (0.35..0.78). */
    endU: 0.56,
    /** Acceleration exponent for shrinking pop gaps (1.0..3.0). */
    accel: 1.85,
    /** Brightness and size multiplier for each pop flash (0.35..1.85). */
    flash: 1.0,
    /** 0..1 open/close scale factor. */
    open: 1.0,
  },
  glsl:
    IRON_COMMON +
    `
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.015) return vec4(0.0);
  float flatMode = 1.0 - step(0.2, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y)));

  float n = clamp(floor(p_count + 0.5), 4.0, 8.0);
  float rBase = p_rivetR * op;
  float fGain = clamp(p_flash, 0.3, 2.0);
  float climbDur = max(p_endU - p_startU, 0.08);
  // Global quiet cool-down after the top rivet bursts.
  float cool = 1.0 - smoothstep(p_endU + 0.06, 0.96, U);

  vec4 acc = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float activeSlot = step(fi, n - 0.5);
    float s = fi / max(n - 1.0, 1.0);
    float ry = mix(-p_spanH * op, p_spanH * op, s);
    float popU = p_startU + climbDur * rivetPopNorm(s, p_accel);
    float dt = U - popU;

    // Pre-pop warning swell, sharp pop flash, and post-pop open hot socket.
    float preWarm = smoothstep(-0.14, 0.0, dt) * step(dt, 0.0);
    float popped = step(0.0, dt);
    float flashEnv = exp(-max(dt, 0.0) * 14.0) * popped * step(dt, 0.28);
    float isTop = step(n - 1.5, fi);
    float flashScale = (1.0 + 0.45 * isTop) * (0.68 + 0.42 * fGain);

    vec2 p = uv - vec2(0.0, ry);
    float dist = length(p);

    // Forged collar ring around every rivet seat.
    float colR = rBase * 1.32;
    float dCollar = dist - colR;
    float collarMask = fill(dCollar);

    // Seated rivet dome before pop; glowing open socket pit after pop.
    float headR = rBase * (0.94 + 0.16 * preWarm);
    float dHead = dist - headR;
    float headMask = fill(dHead);

    // Crisp 4-point star + expanding pop ring flash right at popU.
    float ringR = rBase * (1.2 + 3.2 * clamp(dt / 0.16, 0.0, 1.0)) * flashScale;
    float ringW = max(rBase * 0.36 * (1.0 - clamp(dt / 0.16, 0.0, 1.0)), 0.004);
    float dPopRing = abs(dist - ringR) - ringW * 0.5;
    float starAxis = min(abs(p.x), abs(p.y));
    float starRay = (1.0 - smoothstep(0.0, rBase * 0.36 * flashScale, starAxis))
      * (1.0 - smoothstep(0.0, rBase * 3.1 * flashScale, dist));

    vec4 rCol = vec4(0.0);
    if (flatMode > 0.5) {
      float minR = max(0.025, 1.2 * px);
      float slotOn = activeSlot * step(minR, rBase);

      // Seated rivet vs popped glowing collar socket.
      float spec = fill(length(p - vec2(-headR * 0.28, headR * 0.28)) - headR * 0.34) * headMask;
      vec3 seatedCol = mix(c2, c0, headMask);
      seatedCol = mix(seatedCol, c1, clamp(spec * 0.85 + preWarm * 0.55 * headMask, 0.0, 1.0));

      float pitMask = fill(dist - rBase * 0.62);
      vec3 openCol = mix(c2, c1, clamp(pitMask * (0.35 + 0.65 * cool) + flashEnv * 0.8, 0.0, 1.0));
      vec3 seatCol = mix(seatedCol, openCol, popped);

      float ringCut = step(max(0.02, 1.15 * px), ringW) * step(0.08, flashEnv);
      float popRingA = fill(dPopRing) * ringCut;
      float starA = step(0.32, starRay * flashEnv * fGain);
      float burstMask = max(popRingA, starA);
      float bodyMask = max(collarMask, burstMask) * slotOn;
      vec3 finalCol = mix(seatCol, mix(c2, c1, clamp(starA * 0.9 + 0.55, 0.0, 1.0)), burstMask);
      float dOut = burstMask > 0.5 ? min(dCollar, dPopRing) : dCollar;
      rCol = vec4(inked(finalCol, dOut), bodyMask);
    } else {
      float spec = smoothstep(headR * 0.52, 0.0, length(p - vec2(-headR * 0.28, headR * 0.28))) * headMask;
      float colRing = stroke(dist - rBase * 1.08, rBase * 0.22);
      vec3 seatedCol = mix(c2 * 0.85, c0 * 1.02, headMask);
      seatedCol = mix(seatedCol, c1, clamp(spec * 0.72 + preWarm * 0.55 * headMask, 0.0, 1.0));

      float pitGlow = smoothstep(rBase * 0.92, 0.0, dist);
      vec3 openCol = mix(c2 * 0.95, c1, clamp(pitGlow * (0.25 + 0.52 * cool) + colRing * 0.35, 0.0, 1.0));
      vec3 seatCol = mix(seatedCol, openCol, popped);
      float seatA = clamp(max(collarMask * 0.95, halo(max(dCollar, 0.0), rBase * 0.42) * (0.16 + 0.42 * preWarm + 0.28 * cool * popped)), 0.0, 1.0);

      float popRingA = (stroke(dist - ringR, ringW * 0.6) + halo(abs(dist - ringR), ringW * 1.7) * 0.72) * flashEnv;
      float popCore = halo(dist, rBase * 1.3 * flashScale) * flashEnv * fGain;
      float burstA = clamp(max(max(popRingA, starRay * flashEnv * fGain * 1.15), popCore), 0.0, 1.0);

      vec3 burstCol = mix(c2, c1, clamp(0.48 + 0.52 * max(starRay, popCore), 0.0, 1.0));
      float totalA = clamp(max(seatA, burstA), 0.0, 1.0) * activeSlot;
      vec3 totalCol = mix(seatCol, burstCol, clamp(burstA, 0.0, 1.0));
      rCol = vec4(totalCol, totalA);
    }
    acc = ironOver(rCol, acc);
  }
  return vec4(acc.rgb, acc.a * edgeFade);
}
`,
});

export const crownRivetBurst = defineShape({
  name: 'wrought-iron-crown-burst',
  about:
    'The climactic burst ring and 6-ray forged star flash when the top spine rivet shears loose: ' +
    'c0 shock ring, c1 hot star core, c2 outer warm halo.',
  params: {
    /** Shock ring radius in UV units (0.12..0.76). */
    radius: 0.45,
    /** Shock ring thickness in UV units (0..0.18). */
    width: 0.09,
    /** 0..1 star flash intensity. */
    star: 0.8,
    /** 0.35..1.85 flash brightness multiplier. */
    flash: 1.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = clamp(p_radius, 0.02, 0.8);
  float w = max(p_width, 0.0);
  float st = clamp(p_star, 0.0, 1.4) * clamp(p_flash, 0.3, 2.0);
  if (w <= 0.002 && st <= 0.01) return vec4(0.0);

  float flatMode = 1.0 - step(0.2, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y)));

  float dist = length(uv);
  float ang = atan(uv.y, uv.x);
  // Crisp 6-ray star burst radiating from the popped crown rivet.
  float rays = pow(abs(cos(ang * 3.0)), 12.0);
  float starR = (0.11 + 0.48 * rays) * clamp(st, 0.0, 1.15);
  float dStar = dist - starR;

  if (flatMode > 0.5) {
    float cut = max(0.028, 1.25 * px);
    float ringOn = step(cut, w);
    float drawW = max(w, 1.4 * px);
    float dRing = abs(dist - r) - drawW * 0.5;
    float ringA = fill(dRing) * ringOn;
    float starOn = step(max(0.06, 2.0 * px), starR);
    float starA = fill(dStar) * starOn;
    float mask = max(ringA, starA);
    if (mask <= 0.001) return vec4(0.0);
    vec3 col = mix(c0, c1, clamp(starA * 0.92 + stroke(dist - r, drawW * 0.25) * 0.55, 0.0, 1.0));
    float dOut = starA > 0.5 ? min(dRing, dStar) : dRing;
    return vec4(inked(col, dOut), mask * edgeFade);
  }

  float ringBand = stroke(dist - r, max(w * 0.55, 0.003));
  float ringHalo = halo(abs(dist - r), max(w * 1.9, 0.01)) * 0.78;
  float starGlow = smoothstep(starR * 1.15, 0.0, dist) * clamp(st, 0.0, 1.2);
  float coreGlow = halo(dist, 0.14 * clamp(st, 0.2, 1.3)) * clamp(st, 0.0, 1.0);

  float a = clamp(max(max(ringBand, ringHalo), max(starGlow * 0.88, coreGlow)), 0.0, 1.0) * edgeFade;
  vec3 col = mix(c2, c0, clamp(max(ringBand, ringHalo), 0.0, 1.0));
  col = mix(col, c1, clamp(max(starGlow * 0.85, coreGlow) + ringBand * 0.25, 0.0, 1.0));
  return vec4(col, a);
}
`,
});
