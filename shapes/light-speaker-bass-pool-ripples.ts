// Shapes for light.speaker-bass-pool-ripples: a row of squat subwoofer cabinets standing along a pool's
// stone coping, pulsing sequentially with beat-synced pale rim light and sending bass ripples across the pool.
// All time animation reads U in integer cycles so looping layers join seamlessly.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 overPremul(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float beatWave(float fracPos, float chase, float u, float phase) {
  // Smooth periodic beat pulse running from end to end along the cabinet row (or in unison when chase == 0).
  float dir = abs(chase) < 0.5 ? 0.0 : (chase > 0.0 ? 1.0 : -1.0);
  float rate = max(1.0, abs(floor(chase + (chase >= 0.0 ? 0.5 : -0.5))));
  float t = fract(u * rate - dir * fracPos * 0.72 + phase);
  // Sharp bass attack, smooth glowing decay.
  float attack = smoothstep(0.0, 0.14, t);
  float decay = exp(-t * 4.2);
  float wrapTail = exp(-(t + 1.0) * 4.2);
  return clamp((attack * decay + wrapTail) * 1.45, 0.0, 1.0);
}`;

/**
 * Dusk turquoise pool water surface lying in front of the speaker coping (space: 'ground'):
 * rich tinted pool basin with subtle tiled caustic shimmer and a bright waterline reflection under each pulsing cabinet.
 * c0: deep dusk pool water (secondary), c1: beat-synced water reflection (primary), c2: caustic shimmer & waterline (accent).
 */
export const bassPoolSurface = defineShape({
  name: 'bass-pool-surface',
  about: 'Dusk pool water surface with tiled caustic shimmer and beat-synced speaker rim reflections.',
  params: {
    count: 4,
    spacing: 1,
    glow: 1,
    chase: 1,
    open: 1,
    calm: 0,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(0.0);

  vec2 halfPool = vec2(0.92, 0.84 * op);
  float dPool = sdRoundBox(uv, halfPool, 0.07);
  float poolMask = fill(dPool);
  if (poolMask < 0.002 && EDGE < 0.2) return vec4(0.0);

  float nx = (uv.x / max(halfPool.x, 0.05)) * 0.5 + 0.5;
  float ny = (uv.y / max(halfPool.y, 0.05)) * 0.5 + 0.5;

  // Subtle pool tile grid & periodic dusk caustic shimmer.
  float ang = 6.2831853 * U * (1.0 - p_calm);
  vec2 cUv = vec2(uv.x * 3.8 + 0.18 * cos(ang), uv.y * 4.6 + 0.18 * sin(ang)) + p_phase * 5.0;
  float caustic = vnoise(cUv) * vnoise(cUv * 1.65 - vec2(0.2 * sin(ang), 0.2 * cos(ang)));
  float tileX = abs(fract(nx * 8.0) - 0.5);
  float tileY = abs(fract(ny * 4.0) - 0.5);
  float tileLine = max(fillw(0.47 - tileX, 0.2), fillw(0.46 - tileY, 0.2)) * 0.16;

  // Base dusk water gradient: brighter near the coping edge (top, ny -> 1), deeper outward (ny -> 0).
  vec3 waterCol = mix(c0 * 0.42, c0 * 0.78, ny * 0.85 + 0.15);
  waterCol = mix(waterCol, c2 * 0.85, clamp(caustic * 0.55 + tileLine, 0.0, 0.55));

  // Beat-synced reflected glow pools beneath each subwoofer along the top waterline.
  float cnt = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float maxSpan = 0.68 * min(1.0, 0.56 + 0.11 * cnt);
  float span = min(0.74, maxSpan * clamp(p_spacing, 0.55, 1.35) / 1.35 * 1.18);

  float refSum = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float f = cnt > 1.5 ? fi / (cnt - 1.0) : 0.5;
      float xPos = (f * 2.0 - 1.0) * span;
      float beat = p_calm > 0.5 ? 0.55 : beatWave(f, p_chase, U, p_phase);
      vec2 dq = (uv - vec2(xPos, halfPool.y * 0.76)) / vec2(0.22, 0.62 * op);
      float poolGlow = exp(-dot(dq, dq) * 1.6) * (0.28 + 0.72 * beat) * p_glow;
      refSum = max(refSum, poolGlow);
    }
  }

  // Bright wet waterline highlight running along the coping edge.
  float waterline = fillw(abs(uv.y - (halfPool.y - 0.07 * op)) - 0.04 * op, 0.35) * poolMask;
  waterCol = mix(waterCol, c1, clamp(refSum * 0.78, 0.0, 0.88));
  waterCol = mix(waterCol, c2, waterline * 0.52);

  float bloom = p_flat > 0.5 ? 0.0 : EDGE * 0.22 * halo(max(dPool, 0.0), 0.1) * (1.0 - smoothstep(0.9, 1.0, max(abs(uv.x), abs(uv.y))));
  float bodyA = poolMask * (p_flat > 0.5 ? 1.0 : mix(0.74, 0.94, ny * 0.5 + clamp(refSum, 0.0, 1.0) * 0.5));
  float a = max(bodyA, bloom);

  vec3 finalRgb = mix(c0 * 0.7, inked(waterCol, dPool), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Concentric bass ripple arcs expanding across the pool surface from each subwoofer cabinet (space: 'ground'):
 * triggered sequentially by the beat chase so rings walk across the pool from end to end.
 * c0: primary ripple ring (primary), c1: hot leading wave crest (core), c2: trailing secondary wave (accent).
 */
export const bassPoolRipples = defineShape({
  name: 'bass-pool-ripples',
  about: 'Concentric semicircular bass wave ripples radiating across a pool from a row of subwoofers.',
  params: {
    count: 4,
    spacing: 1,
    reach: 1,
    glow: 1,
    chase: 1,
    open: 1,
    calm: 0,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(0.0);

  vec2 halfPool = vec2(0.89, 0.80 * op);
  float clipPool = fillw(sdRoundBox(uv, halfPool, 0.06), 0.2);
  if (clipPool < 0.002) return vec4(0.0);

  float cnt = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float maxSpan = 0.68 * min(1.0, 0.56 + 0.11 * cnt);
  float span = min(0.74, maxSpan * clamp(p_spacing, 0.55, 1.35) / 1.35 * 1.18);

  float dir = abs(p_chase) < 0.5 ? 0.0 : (p_chase > 0.0 ? 1.0 : -1.0);
  float rate = max(1.0, abs(floor(p_chase + (p_chase >= 0.0 ? 0.5 : -0.5))));
  float maxR = (0.64 + 0.52 * p_reach) * op;

  vec4 acc = vec4(0.0);

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float f = cnt > 1.5 ? fi / (cnt - 1.0) : 0.5;
      float xPos = (f * 2.0 - 1.0) * span;
      vec2 origin = vec2(xPos, halfPool.y * 0.96);
      vec2 dq = uv - origin;
      // Slightly oval in ground space so rings stretch gracefully across the pool width and depth.
      float r = length(dq * vec2(0.74, 0.92));
      float inWater = (1.0 - smoothstep(-0.04, 0.05, dq.y));

      float ph = p_calm > 0.5 ? fract(0.28 + fi * 0.15) : fract(U * rate - dir * f * 0.72 + p_phase);
      float ph2 = fract(ph + 0.5);

      // Ring 1 (main beat ripple): expands cleanly across the pool depth and thins smoothly to zero.
      float r1 = (0.08 + 0.92 * ph) * maxR;
      float w1 = max(0.0, (0.048 + 0.024 * p_glow) * (1.0 - ph * 0.82)) * (p_flat > 0.5 ? 1.45 : 1.0);
      float d1 = abs(r - r1) - w1 * 0.5;
      float fade1 = p_flat > 0.5 ? step(ph, 0.86) : (1.0 - smoothstep(0.55, 0.98, ph));
      float a1 = max(fillw(d1, 0.35), p_flat > 0.5 ? 0.0 : EDGE * 0.65 * halo(max(d1, 0.0), w1 * 2.0 + 0.045)) * fade1 * inWater;

      // Ring 2 (secondary trailing echo ripple): creates overlapping bass interference arcs across the pool.
      float r2 = (0.08 + 0.92 * ph2) * maxR;
      float w2 = max(0.0, (0.032 + 0.016 * p_glow) * (1.0 - ph2 * 0.82)) * (p_flat > 0.5 ? 1.35 : 1.0);
      float d2 = abs(r - r2) - w2 * 0.5;
      float fade2 = p_flat > 0.5 ? step(ph2, 0.8) * step(0.6, p_reach) : (1.0 - smoothstep(0.45, 0.95, ph2)) * 0.76;
      float a2 = max(fillw(d2, 0.35), p_flat > 0.5 ? 0.0 : EDGE * 0.5 * halo(max(d2, 0.0), w2 * 1.8 + 0.035)) * fade2 * inWater;

      vec3 col1 = mix(c0, c1, clamp(1.0 - ph * 0.88, 0.0, 1.0) * 0.75);
      vec3 col2 = mix(c2, c0, 0.38);
      acc = overPremul(vec4(col2, clamp(a2 * (0.64 + 0.3 * p_glow), 0.0, 1.0)), acc);
      acc = overPremul(vec4(col1, clamp(a1 * (0.76 + 0.24 * p_glow), 0.0, 1.0)), acc);
    }
  }

  return vec4(acc.rgb, acc.a * clipPool);
}`,
});

/**
 * Pool coping stone ledge between the speaker cabinets and the water:
 * segmented stone coping blocks illuminated by a travelling pale rim light running end to end on the beat.
 * c0: stone coping body (accent), c1: chasing beat rim light (primary), c2: wet lower lip shadow (secondary).
 */
export const poolCopingLedge = defineShape({
  name: 'pool-coping-ledge',
  about: 'Segmented stone pool coping ledge with a travelling beat-synced pale rim glow along its edge.',
  params: {
    glow: 1,
    chase: 1,
    open: 1,
    calm: 0,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(0.0);

  vec2 halfLedge = vec2(0.93, 0.62 * op);
  float dLedge = sdRoundBox(uv, halfLedge, 0.08);
  float ledgeMask = fill(dLedge);
  if (ledgeMask < 0.002 && EDGE < 0.2) return vec4(0.0);

  float nx = clamp((uv.x / max(halfLedge.x, 0.05)) * 0.5 + 0.5, 0.0, 1.0);
  float ny = clamp((uv.y / max(halfLedge.y, 0.05)) * 0.5 + 0.5, 0.0, 1.0);

  // Coping stone joints along the pool edge.
  float jointDist = abs(fract(nx * 6.0) - 0.5);
  float jointMask = fillw(0.46 - jointDist, 0.22) * step(0.04, nx) * step(nx, 0.96);

  // Travelling pale rim wave running smoothly along the coping ledge from end to end.
  float wave = p_calm > 0.5 ? 0.6 : beatWave(nx, p_chase, U, p_phase);
  float rimStrip = (1.0 - smoothstep(0.0, 0.55, abs(ny - 0.35)));

  vec3 stoneCol = mix(c2 * 0.58, c0 * 0.92, ny * 0.75 + 0.2);
  stoneCol = mix(stoneCol, c2 * 0.42, jointMask * 0.62);
  stoneCol = mix(stoneCol, c1, clamp(rimStrip * (0.25 + 0.75 * wave) * p_glow, 0.0, 0.92));

  float bloom = p_flat > 0.5 ? 0.0 : EDGE * (0.28 + 0.32 * wave) * p_glow * halo(max(dLedge, 0.0), 0.22) * (1.0 - smoothstep(0.88, 1.0, abs(uv.x)));
  float a = max(ledgeMask, bloom);
  vec3 finalRgb = mix(c1, inked(stoneCol, dLedge), clamp(ledgeMask / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Row of squat subwoofer speaker cabinets standing along the pool coping:
 * matte-tinted housings, recessed pumping woofer cones with concentric surrounds and dust caps,
 * twin lower bass-reflex ports, and a beat-synced luminous pale rim chasing from end to end.
 * c0: pulsing pale rim glow (primary), c1: dark-tinted cabinet & cone (secondary), c2: hot beat peak (core).
 */
export const subCabinetRow = defineShape({
  name: 'sub-cabinet-row',
  about: 'Row of squat poolside subwoofer cabinets with pumping woofer cones and beat-chasing rim glow.',
  params: {
    count: 4,
    spacing: 1,
    glow: 1,
    chase: 1,
    open: 1,
    calm: 0,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(0.0);

  float cnt = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float maxSpan = 0.68 * min(1.0, 0.56 + 0.11 * cnt);
  float span = min(0.74, maxSpan * clamp(p_spacing, 0.55, 1.35) / 1.35 * 1.18);

  // Squat subwoofer cabinet proportions with generous quad padding on all four sides so glow never clips.
  float sizeScale = clamp(1.20 - 0.095 * cnt, 0.72, 1.06);
  vec2 cabHalf = vec2(0.162 * sizeScale, 0.46 * op);

  vec4 acc = vec4(0.0);

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float f = cnt > 1.5 ? fi / (cnt - 1.0) : 0.5;
      float xPos = (f * 2.0 - 1.0) * span;
      float beat = p_calm > 0.5 ? 0.55 : beatWave(f, p_chase, U, p_phase);
      // Subtle physical bass thump lift/compression on the cabinet height.
      float thump = p_calm > 0.5 ? 0.0 : 0.05 * beat;
      vec2 halfBox = cabHalf * vec2(1.0 + thump * 0.35, 1.0 + thump);
      vec2 cabCenter = vec2(xPos, -0.76 + halfBox.y);
      vec2 q = uv - cabCenter;

      // Outer cabinet box.
      float dBox = sdRoundBox(q, halfBox, 0.034);
      float boxA = fillw(dBox, 0.34);

      // Luminous outer pale rim bevel tracing the cabinet face — crisp even in chunky pixel art!
      float rimW = PIXEL > 0.0 ? max(0.022, PIXEL * 0.65) : 0.03;
      float dRim = abs(dBox + rimW * 0.72) - rimW * 0.58;
      float rimMask = fillw(dRim, 0.28) * boxA;

      // Recessed circular woofer speaker cone + clean pulsing surround ring + center dust cap.
      vec2 conePos = q - vec2(0.0, halfBox.y * 0.12);
      vec2 coneScaled = vec2(conePos.x / max(halfBox.x * 0.64, 0.02), conePos.y / max(halfBox.y * 0.54, 0.02));
      float coneR = length(coneScaled);
      float pump = 1.0 + (p_calm > 0.5 ? 0.0 : 0.12 * beat);

      float ringBand = PIXEL > 0.0 ? 0.13 : 0.16;
      float coneMask = fillw((coneR - 0.96 * pump) * halfBox.x * 0.64, 0.3) * boxA;
      float surroundRing = fillw((abs(coneR - 0.84 * pump) - ringBand) * halfBox.x * 0.64, 0.28) * boxA;
      float dustCap = fillw((coneR - 0.32 * pump) * halfBox.x * 0.64, 0.28) * boxA;

      // Twin rectangular bass-reflex ports along the bottom of the cabinet.
      vec2 portY = vec2(0.0, -halfBox.y * 0.68);
      vec2 portHalf = vec2(halfBox.x * 0.26, halfBox.y * 0.1);
      float dPortL = sdBox(q - portY + vec2(halfBox.x * 0.38, 0.0), portHalf);
      float dPortR = sdBox(q - portY - vec2(halfBox.x * 0.38, 0.0), portHalf);
      float portMask = fillw(min(dPortL, dPortR), 0.22) * boxA;

      // Cabinet paint: deep matte housing (c1 * 0.26..0.48) so the chasing pale rim & woofer pop cleanly in every theme.
      float topShade = clamp((q.y / max(halfBox.y, 0.05)) * 0.5 + 0.5, 0.0, 1.0);
      vec3 cabCol = mix(c1 * 0.26, c1 * 0.48, topShade);
      vec3 coneCol = mix(c1 * 0.18, c1 * 0.52, clamp(coneR * 0.72, 0.0, 1.0));
      float rimLevel = clamp((0.18 + 0.92 * beat) * p_glow, 0.14, 1.45);
      vec3 litRimCol = mix(c0, c2, clamp(beat * 0.82 * p_glow, 0.0, 0.95));

      cabCol = mix(cabCol, coneCol, coneMask * 0.94);
      cabCol = mix(cabCol, litRimCol, surroundRing * clamp(0.28 + 0.72 * beat * p_glow, 0.0, 1.0));
      cabCol = mix(cabCol, mix(c1 * 0.52, litRimCol, 0.18 + 0.55 * beat), dustCap);
      cabCol = mix(cabCol, c1 * 0.14, portMask * 0.88);
      cabCol = mix(cabCol, litRimCol, rimMask * clamp(0.32 + 0.68 * rimLevel, 0.0, 1.0));

      vec3 cabInked = inked(cabCol, dBox * 1.2);

      // Soft outer pale rim halo around each pulsing cabinet on soft themes, padded cleanly inside quad bounds.
      float quadPad = 1.0 - smoothstep(0.80, 0.95, max(abs(uv.x), abs(uv.y)));
      float haloA = p_flat > 0.5 ? 0.0 : EDGE * (0.18 + 0.64 * beat) * clamp(p_glow, 0.3, 1.8) * halo(max(dBox, 0.0), 0.15 + 0.09 * beat) * quadPad;

      acc = overPremul(vec4(litRimCol, haloA), acc);
      acc = overPremul(vec4(cabInked, boxA), acc);
    }
  }

  return acc;
}`,
});
