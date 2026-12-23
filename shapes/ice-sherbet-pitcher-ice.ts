// Custom WGSL-portable shapes for ice.sherbet-pitcher-ice ("Sherbet Pitcher Ice"):
// 1) sherbetPitcherVessel: bulbous glass sherbet pitcher with spout, curved handle, liquid fill, ice cubes & frost veil
// 2) pitcherSweatBeads: blooming, heavy sliding condensation beads with glistening clear tracks down the glass belly
// 3) pitcherDripPool: perspective elliptical counter condensation ring hugging the pitcher foot
// All animated terms read integer harmonics of TAU * U so every 2 s sustained cycle is 100% seamless.
import { defineShape } from '../core/define.ts';

const PITCHER_HELPERS_GLSL = `
// Half-width of the glass sherbet pitcher silhouette at normalised height h in [0..1] (0 foot, 1 lip).
float pitcherProfileW(float h) {
  // Foot plinth (0..0.10) -> full bulbous belly (0.10..0.60) -> tapered neck (0.60..0.88) -> flared pouring lip (0.88..1.0).
  float belly = 0.42 + 0.14 * sin(clamp((h - 0.06) / 0.58, 0.0, 1.0) * 3.14159265);
  float neck = mix(belly, 0.28, smoothstep(0.46, 0.80, h));
  float lip = neck + 0.085 * pow(smoothstep(0.76, 1.0, h), 1.6);
  float foot = mix(0.34, lip, smoothstep(0.0, 0.10, h));
  return foot;
}

float sdBoxPi(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 piOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/**
 * Bulbous chilled glass sherbet pitcher with left pouring spout, curved right handle,
 * glowing sherbet interior, bobbing ice cubes, and a condensation frost veil controlled by glassClarity.
 * c0 is the main chilled sherbet body (primary), c1 the deeper glass contour & foot shadow (secondary),
 * and c2 the bright glass specular highlight, ice-cube rims & frost mist sheen (core).
 */
export const sherbetPitcherVessel = defineShape({
  name: 'sherbet-pitcher-vessel',
  about:
    'A chilled glass sherbet pitcher with spout, curved handle, glowing liquid fill, floating ice cubes and condensation frost: ' +
    'c0 sherbet fill, c1 shaded glass contour and handle, c2 glass highlight and ice rims.',
  params: {
    /** Glass clarity (0.2..1.0): lower values veil the glass in cool condensation frost. */
    clarity: 0.65,
    /** Ice-cube prominence near the liquid meniscus (0.35..1.8). */
    ice: 1,
    /** Constant per-play phase (0..1). */
    phase: 0,
    /** Opening/closing vertical reveal (0..1). */
    progress: 1,
    /** 1 for opaque flat-theme rendering, 0 for soft-lit rendering. */
    solid: 0,
  },
  glsl:
    PITCHER_HELPERS_GLSL +
    `
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  if (prog <= 0.04) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float clarity = clamp(p_clarity, 0.15, 1.0);
  float iceStr = clamp(p_ice, 0.2, 2.0);

  // Pitcher sits cleanly inside uv.y in [-0.74, +0.72] and uv.x in [-0.66, +0.72] (ample quad margin).
  float yBot = -0.74;
  float yTop = yBot + 1.46 * prog;
  float H = max(0.12, yTop - yBot);
  float h = clamp((uv.y - yBot) / H, 0.0, 1.0);

  // Slight leftward pouring-spout beak near the top-left rim.
  float spout = -0.10 * smoothstep(0.84, 0.98, h) * step(uv.x, 0.0);
  float hw = pitcherProfileW(h);
  float dSide = (abs(uv.x - spout * 0.5) - (hw + abs(spout) * 0.5)) * 0.92;
  float dBot = yBot - uv.y;
  float dTop = uv.y - yTop;
  float dV = max(dBot, dTop);
  vec2 qBody = vec2(max(dSide, 0.0), max(dV, 0.0));
  float dBody = length(qBody) + min(max(dSide, dV), 0.0) - 0.025;

  // Graceful curved C-handle arching off the right shoulder down to the belly.
  vec2 hCenter = vec2(0.36, yBot + H * 0.58);
  vec2 hp = (uv - hCenter) / vec2(0.30, max(0.24, H * 0.24));
  float dHandleRing = (abs(length(hp) - 0.88) - 0.18) * 0.24;
  // Keep only the outward right arc of the handle so it welds cleanly into the vessel wall.
  float dHandle = max(dHandleRing, hCenter.x - 0.04 - uv.x);

  float d = min(dBody, dHandle);
  float a = fill(d);

  // Interior chilled sherbet liquid rising up to 74% of the pitcher height with gentle meniscus wave.
  float wave = sin(uv.x * 7.5 + U * TAU + p_phase * TAU) * 0.016;
  float liqLevel = 0.74 + wave;
  float inLiquid = smoothstep(liqLevel + 0.02, liqLevel - 0.02, h) * (1.0 - smoothstep(-0.05, -0.02, dBody));

  // Curved cylindrical glass shading: lit left-center, deeper c1 (secondary) right edge and foot.
  float xNorm = uv.x / max(hw, 0.05);
  float sideShade = smoothstep(-0.45, 0.88, xNorm);
  float handleMask = 1.0 - smoothstep(-0.008, max(0.015, px), dHandle) * step(0.0, dBody);

  // Base glass colour: vibrant chilled sherbet c0 inside liquid, cooler glass rim above liquid.
  vec3 liquidCol = mix(c0, c1, clamp(0.14 + 0.44 * sideShade + 0.22 * (1.0 - h), 0.0, 0.90));
  vec3 upperGlass = mix(c1, c2, clamp(0.28 + 0.35 * (1.0 - sideShade), 0.0, 0.85));
  vec3 colRgb = mix(upperGlass, liquidCol, inLiquid);

  // Three bobbing translucent ice cubes floating right beneath the liquid meniscus.
  float bob1 = sin(U * TAU + p_phase * TAU) * 0.024;
  float bob2 = cos(U * TAU + p_phase * TAU + 1.8) * 0.022;
  float bob3 = sin(U * TAU + p_phase * TAU + 3.7) * 0.020;
  float cubeSz = (0.085 + 0.025 * iceStr) * prog;
  float dC1 = sdBoxPi(rot2(0.24) * (uv - vec2(-0.16, yBot + H * 0.66 + bob1)), vec2(cubeSz), 0.018);
  float dC2 = sdBoxPi(rot2(-0.32) * (uv - vec2(0.05, yBot + H * 0.68 + bob2)), vec2(cubeSz * 1.05), 0.018);
  float dC3 = sdBoxPi(rot2(0.15) * (uv - vec2(0.21, yBot + H * 0.62 + bob3)), vec2(cubeSz * 0.92), 0.018);
  float dCubes = min(min(dC1, dC2), dC3);
  float cubeBody = (1.0 - smoothstep(-0.005, max(0.014, px), dCubes)) * inLiquid;
  float cubeRim = (1.0 - smoothstep(0.0, max(0.022, 1.15 * px), abs(dCubes))) * inLiquid;
  colRgb = mix(colRgb, c2, clamp((cubeBody * 0.38 + cubeRim * 0.65) * clamp(iceStr * 0.75, 0.25, 1.0), 0.0, 0.88));

  // Cool condensation frost veil across the middle belly (inversely driven by glassClarity!).
  float frostAmt = clamp((1.0 - clarity) * 0.85, 0.0, 0.75);
  float frostZone = smoothstep(0.06, 0.22, h) * (1.0 - smoothstep(0.64, 0.86, h)) * (1.0 - step(0.0, dBody));
  float frostGrain = 0.82 + 0.18 * sin(uv.x * 24.0 + uv.y * 19.0 + p_phase * TAU);
  colRgb = mix(colRgb, mix(c0, c2, 0.68), frostAmt * frostZone * frostGrain * mix(0.82, 0.65, S));

  // Meniscus bright liquid rim line + crisp curved vertical glass specular highlight on left shoulder.
  float meniscus = (1.0 - smoothstep(0.0, max(0.028, 1.2 * px), abs(h - liqLevel))) * (1.0 - step(0.0, dBody));
  float specX = -hw * 0.54;
  float specBand = (1.0 - smoothstep(0.0, max(0.052, 1.4 * px), abs(uv.x - specX))) *
                   smoothstep(0.14, 0.28, h) * (1.0 - smoothstep(0.70, 0.86, h)) * (1.0 - step(0.0, dBody));
  float lipRim = (1.0 - smoothstep(0.0, max(0.036, 1.3 * px), abs(uv.y - (yTop - 0.02)))) * (1.0 - step(0.0, dBody));

  colRgb = mix(colRgb, c2, clamp(specBand * 0.76 + meniscus * 0.58 + lipRim * 0.65, 0.0, 0.94));
  // Glass handle uses clean secondary body with subtle core rim.
  colRgb = mix(colRgb, mix(c1, c2, 0.32), handleMask * 0.85);

  vec4 outCol = vec4(inked(colRgb, d), a);
  if (S < 0.5) {
    float g = EDGE * (0.24 + 0.22 * (1.0 - clarity)) * halo(max(dBody, 0.0), 0.11);
    outCol = piOver(outCol, vec4(mix(c0, c2, 0.45), g));
  }
  return outCol;
}`,
});

/**
 * Condensation droplets blooming on the outer wall of the chilled pitcher, growing heavy,
 * catching the light, and sliding down in thin glistening streaks that leave clear tracks behind.
 * c0 is the vivid refractive bead colour (accent), c1 the bright specular glint (core),
 * and c2 the clear wet trail tint (primary).
 */
export const pitcherSweatBeads = defineShape({
  name: 'pitcher-sweat-beads',
  about:
    'Glistening condensation beads blooming on the pitcher wall and sliding downward in thin clear streaks: ' +
    'c0 droplet rim and body, c1 crisp specular highlight, c2 thin trailing streak.',
  params: {
    /** Number of active condensation beads across the glass belly (3..8, rounded integer). */
    beads: 6,
    /** Sliding drip cycles per 2 s period (1..4, rounded integer). */
    cycles: 2,
    /** Scale of the droplets and width of their sliding tracks (0.55..1.75). */
    beadScale: 1,
    /** Constant per-play phase (0..1). */
    phase: 0,
    /** Opening/closing reveal multiplier (0..1). */
    progress: 1,
    /** 1 for reduced-motion gentle beading. */
    calm: 0,
    /** 1 for opaque flat-theme rendering, 0 for soft-lit rendering. */
    solid: 0,
  },
  glsl:
    PITCHER_HELPERS_GLSL +
    `
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  if (prog <= 0.05) return vec4(0.0);

  float N = clamp(floor(p_beads + 0.5), 3.0, 8.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float bScale = clamp(p_beadScale, 0.4, 2.0);
  float calm = clamp(p_calm, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float yBot = -0.74;
  float H = 1.46;
  vec4 acc = vec4(0.0);

  // Bounded 8-step branchless loop (WGSL-portable, zero break/continue) for clean per-bead growth & slide.
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float beadOn = step(fi, N - 0.5);
    float laneFrac = (fi + 0.5) / max(N, 1.0);
    // Horizontal lane spread evenly across the curved front belly of the pitcher (-0.72..+0.72 of belly width).
    float xSlot = mix(-0.72, 0.72, laneFrac) + sin(fi * 3.1 + p_phase * TAU) * 0.07;
    // Staggered phase per bead so some are blooming while others slide smoothly down the wall.
    float t = fract(U * mix(cyc, 1.0, calm) + fi * 0.37 + p_phase);

    // 0.00..0.34: bloom & swell on upper belly; 0.34..0.90: accelerate downward; 0.90..1.00: detach at foot.
    float bloom = smoothstep(0.0, 0.34, t);
    float slideRaw = clamp((t - 0.34) / 0.56, 0.0, 1.0);
    float slide = slideRaw * slideRaw;
    float detach = 1.0 - smoothstep(0.88, 1.0, t);

    float hStart = 0.74 - 0.14 * fract(fi * 0.618 + p_phase);
    float hEnd = 0.10;
    float hCur = mix(hStart, hEnd, mix(slide, slide * 0.35, calm));

    float hwAt = pitcherProfileW(hCur);
    float bx = xSlot * hwAt;
    float by = yBot + H * hCur;

    // Teardrop bead SDF: slightly elongated vertically as it slides downward.
    float rBase = (0.052 + 0.012 * S) * bScale * (0.35 + 0.65 * bloom) * detach * prog;
    float stretchY = 1.0 + 0.58 * slideRaw;
    vec2 dp = (uv - vec2(bx, by)) / vec2(max(rBase, 0.005), max(rBase * stretchY, 0.005));
    float dBead = (length(dp) - 1.0) * rBase;

    // Thin glistening wet streak / clear track trailing upward behind the sliding bead!
    float trackTopY = yBot + H * mix(hStart, hCur, 0.15);
    float trackMidY = 0.5 * (by + trackTopY);
    float trackHalfH = max(0.001, 0.5 * (trackTopY - by));
    float trackW = max(rBase * 0.44, 1.0 * px);
    float dTrack = sdBoxPi(uv - vec2(bx, trackMidY), vec2(trackW, trackHalfH), trackW * 0.45);
    float trackOn = smoothstep(0.04, 0.15, slideRaw) * detach * prog;

    float beadA = fillw(dBead, max(rBase * 2.4, 0.07)) * beadOn;
    float trackA = fillw(dTrack, max(trackW * 2.4, 0.07)) * trackOn * beadOn * mix(0.76, 0.96, S);

    // Crisp upper-left specular glint inside every droplet while keeping c0 (accent) rich and readable.
    float glint = 1.0 - smoothstep(0.0, max(rBase * 0.48, 0.01), length(uv - (vec2(bx, by) + vec2(-rBase * 0.28, rBase * 0.30))));
    vec3 beadCol = mix(c0, c1, clamp(0.14 + 0.78 * glint, 0.0, 0.92));
    vec3 trackCol = mix(c0, c2, 0.30);

    float inkD = dBead * max(1.0, 0.15 / max(rBase, 0.025));
    vec4 tLayer = vec4(trackCol, trackA);
    vec4 bLayer = vec4(inked(beadCol, inkD), beadA);
    vec4 combined = piOver(bLayer, tLayer);

    if (S < 0.5) {
      float g = EDGE * 0.45 * halo(max(dBead, 0.0), 0.075) * beadOn * detach;
      combined = piOver(combined, vec4(mix(c0, c1, 0.5), g));
    }
    acc = piOver(combined, acc);
  }

  return acc;
}`,
});

/**
 * Shallow perspective elliptical condensation drip ring pooled on the market counter under the pitcher base.
 * c0 is the chilled wet rim (accent), c1 the deeper counter shadow pool (secondary),
 * and c2 the bright ripple glint (core).
 */
export const pitcherDripPool = defineShape({
  name: 'pitcher-drip-pool',
  about:
    'A shallow perspective condensation pool and drip ring beneath the chilled pitcher foot: ' +
    'c0 bright wet rim, c1 shaded pool edge, c2 ripple glint.',
  params: {
    /** Drip ripple pulse cycles per 2 s period (1..4, rounded integer). */
    cycles: 2,
    /** Constant per-play phase (0..1). */
    phase: 0,
    /** 1 for opaque flat-theme rendering, 0 for soft-lit rendering. */
    solid: 0,
  },
  glsl:
    PITCHER_HELPERS_GLSL +
    `
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float t = fract(U * cyc + p_phase);
  // Subtle expanding condensation ripple ring inside the shallow pool.
  float ripR = mix(0.46, 0.74, 1.0 - pow(1.0 - t, 2.5));
  float ripFade = sin(t * 3.14159265);

  // Outer pool disc stays well inside uv radius <= 0.74 so quad border never clips.
  float r = length(uv);
  float dPool = r - 0.70;
  float dRing = abs(r - ripR) - min(0.070, max(0.036, 1.2 * px)) * (0.45 + 0.55 * ripFade);
  float dRim = abs(r - 0.65) - min(0.090, max(0.048 + 0.020 * S, 1.3 * px));

  float poolA = fill(dPool) * mix(0.48, 0.92, S);
  float rimA = fillw(dRim, 0.12);
  float ringA = fillw(dRing, 0.10) * mix(ripFade * 0.85, step(0.18, ripFade), S);

  vec3 poolCol = mix(c1, c0, smoothstep(0.18, 0.66, r) * 0.84);
  vec3 rimCol = mix(c0, c2, 0.18 + 0.28 * smoothstep(-0.6, 0.6, -uv.x));
  vec3 ringCol = mix(c0, c2, 0.62);

  vec4 outCol = vec4(inked(poolCol, dPool), poolA);
  outCol = piOver(vec4(inked(rimCol, dRim * 1.4), rimA), outCol);
  outCol = piOver(vec4(ringCol, ringA), outCol);

  if (S < 0.5) {
    float g = EDGE * 0.32 * halo(max(dPool, 0.0), 0.13);
    outCol = piOver(outCol, vec4(mix(c0, c2, 0.4), g));
  }
  return outCol;
}`,
});
