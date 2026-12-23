// Shapes for summon.hydra-head-regrow: glowing wet marsh loam with subsurface roots and curved wet-mud sheen,
// plus a breathing luminous hydra-regrowth bud.
import { defineShape } from '../core/define.ts';

/**
 * Glowing wet marsh loam (`space: 'ground'`): organic wet fen soil (`c2`), luminous branching subsurface root veins
 * radiating outward from a glowing root heart (`c0`), and curved wet-mud specular sheen arcs (`c1`).
 */
export const marshLoam = defineShape({
  name: 'marsh-loam',
  about:
    'Glowing wet marsh loam on the ground: c0 luminous subsurface roots, c1 curved wet-mud specular sheen and root core, ' +
    'c2 wet organic loam bed. Pass solid: 1 on flat themes.',
  params: {
    /** Strength and breadth of the subsurface root light (0.2..1.4). */
    glow: 0.85,
    /** Size and brightness of the curved wet-mud specular sheen arcs across the loam (0.15..1.4). */
    shine: 0.8,
    /** Number of major glowing root veins radiating from the centre (rounded, 3..8). */
    roots: 6,
    /** Breathing pulse cycles per layer period (integer for seamless looping). */
    pulse: 1,
    /** Constant per-play rotation offset in turns. */
    phase: 0,
    /** 1 draws crisp opaque flat-style bands; 0 draws soft luminous marsh light. */
    solid: 0,
  },
  glsl: `
vec4 marshOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float G = clamp(p_glow, 0.15, 1.6);
  float SH = clamp(p_shine, 0.1, 1.6);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float breath = 0.5 - 0.5 * cos(U * TURN * max(1.0, floor(p_pulse + 0.5)));

  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_phase * TURN;

  // Gently organic rounded fen loam edge (fits cleanly inside r = 0.88 for outer glow room).
  float shore = 0.78 + 0.032 * sin(ang * 5.0) + 0.02 * cos(ang * 3.0 - 0.6);
  float dBed = r - shore;
  float inBed = fill(dBed);

  // 1. Wet loam bed surface in c2 (translucent glowing fen pool on soft themes, crisp opaque wet soil on flat themes).
  float bedA = inBed * mix(0.42 + 0.24 * smoothstep(shore, 0.0, r) + 0.12 * breath, 1.0, S);
  vec4 col = vec4(c2, clamp(bedA, 0.0, 1.0));

  // 2. Branching subsurface glowing root veins in c0, pulsing outward from the centre each breath.
  float nRoots = max(3.0, floor(p_roots + 0.5));
  float sector = TURN / nRoots;
  float twisted = ang + 0.24 * sin(r * 7.2 + 0.5);
  float rel = mod(twisted + sector * 0.5, sector) - sector * 0.5;
  float dRoot = abs(rel) * max(r, 0.08) - (0.028 + 0.028 * G) * (1.0 - 0.4 * smoothstep(0.16, shore, r));
  float rel2 = mod(twisted + sector * 0.5 + 0.36 * smoothstep(0.24, 0.72, r), sector) - sector * 0.5;
  float dFork = abs(rel2) * max(r, 0.12) - (0.016 + 0.018 * G) * smoothstep(0.22, 0.38, r) * (1.0 - smoothstep(0.62, shore, r));
  float dVeins = min(dRoot, dFork);
  float wave = 0.5 + 0.5 * sin((r * 2.1 - U * max(1.0, floor(p_pulse + 0.5))) * TURN);
  float veinMask = inBed * smoothstep(shore + 0.02, shore - 0.06, r);
  float veinW = max(0.02 * G, 0.8 * PIXEL);
  float veinA = max(fillw(dVeins, veinW * 3.0), (1.0 - S) * EDGE * 0.78 * halo(max(dVeins, 0.0), 0.07 + 0.045 * G));
  veinA *= veinMask * mix(0.68 + 0.32 * wave, 1.0, S);
  vec3 veinC = mix(c0, c1, 0.38 * wave * clamp(G * 0.7, 0.0, 1.0));
  col = marshOver(vec4(veinC, clamp(veinA, 0.0, 1.0)), col);

  // 3. Outer glowing fen water-edge rim in c0.
  float rimW = max(0.042 + 0.026 * G, mix(0.02, 0.9 * PIXEL, S));
  float dRim = abs(dBed + rimW * 0.5) - rimW * 0.5;
  float rimA = max(fill(dRim), (1.0 - S) * EDGE * 0.68 * halo(max(dRim, 0.0), 0.11 + 0.06 * G) * (1.0 - smoothstep(0.88, 1.0, r)));
  col = marshOver(vec4(mix(c0, c1, 0.25 * breath), clamp(rimA, 0.0, 1.0)), col);

  // 4. Curved wet-mud specular water sheen arcs following the shallow pool contour in c1 (scaled clearly by p_shine).
  float arcR1 = 0.56;
  float arcW = max(0.022 + 0.036 * SH, 0.8 * PIXEL);
  float angRel1 = mod(ang - 2.35 + 3.14159265, TURN) - 3.14159265;
  float arcLen1 = 0.45 + 0.42 * clamp(SH, 0.0, 1.4);
  float dArc1 = length(vec2(r - arcR1, max(0.0, abs(angRel1) - arcLen1) * arcR1)) - arcW;
  float arcR2 = 0.44;
  float angRel2 = mod(ang + 0.75 + 3.14159265, TURN) - 3.14159265;
  float arcLen2 = 0.35 + 0.36 * clamp(SH, 0.0, 1.4);
  float dArc2 = length(vec2(r - arcR2, max(0.0, abs(angRel2) - arcLen2) * arcR2)) - arcW * 0.82;
  float dShine = min(dArc1, dArc2);
  float shineCov = max(fillw(dShine, max(arcW * 2.2, 0.07)), (1.0 - S) * EDGE * 0.7 * halo(max(dShine, 0.0), 0.07 * SH));
  shineCov *= inBed * mix(0.55 + 0.45 * clamp(SH, 0.0, 1.0), step(0.16, SH), S);
  col = marshOver(vec4(c1, clamp(shineCov, 0.0, 1.0)), col);

  // 5. Glowing central root heart where the hydra shoots emerge.
  float heartR = 0.14 + 0.11 * G + 0.03 * breath;
  float dHeart = r - heartR;
  float heartA = max(fillw(dHeart, heartR * 1.4), (1.0 - S) * EDGE * 0.85 * halo(max(dHeart, 0.0), 0.16 + 0.10 * G));
  vec3 heartC = mix(c0, c1, smoothstep(heartR * 1.2, heartR * 0.15, r));
  col = marshOver(vec4(heartC, clamp(heartA, 0.0, 1.0)), col);

  float inkD = dBed * max(1.0, 0.06 / max(rimW, max(px, 1e-4)));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * A luminous hydra-regrowth bud: layered glowing serpent-crest petals (`c0`), outer dark-fen calyx (`c2`),
 * and a radiant glowing inner core seed (`c1`) that blooms open as each breath peaks.
 */
export const hydraBud = defineShape({
  name: 'hydra-bud',
  about:
    'A breathing glowing hydra regrowth bud: c0 main petals and serpent crest, c1 luminous inner core seed, ' +
    'c2 outer leaf calyx and stem base. Pass solid: 1 on flat themes.',
  params: {
    /** How wide the outer bud petals spread during the breath (0..1). */
    open: 0.5,
    /** Warmth and breadth of the glowing inner bud core (0.2..1.4). */
    glow: 0.85,
    /** 1 draws crisp opaque flat-style bud; 0 draws soft luminous glow. */
    solid: 0,
  },
  glsl: `
float budSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 budOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float O = clamp(p_open, 0.0, 1.0);
  float G = clamp(p_glow, 0.2, 1.5);
  // Leave generous margin around the petals inside the -1..1 quad so the soft outer halo never clips at the border.
  vec2 q = uv * 1.32;
  float edgeFade = 1.0 - smoothstep(0.82, 0.98, length(uv));

  vec2 sp = vec2(abs(q.x), q.y);

  // Central pointed serpent-crest crown petal.
  vec2 cp = (q - vec2(0.0, 0.06)) / vec2(0.30 + 0.06 * O, 0.62);
  float taperC = 1.0 + 0.48 * smoothstep(-0.15, 0.88, cp.y);
  float dCenter = (length(vec2(cp.x * taperC, cp.y)) - 1.0) * 0.28;

  // Wide sweeping outer calyx petals / crest fins that bloom open with p_open.
  float tilt = 0.34 + 0.44 * O;
  vec2 lp = rot2(-tilt) * (sp - vec2(0.18 + 0.12 * O, -0.04));
  vec2 lq = lp / vec2(0.22, 0.52);
  float taperL = 1.0 + 0.52 * smoothstep(-0.2, 0.82, lq.y);
  float dSide = (length(vec2(lq.x * taperL, lq.y)) - 1.0) * 0.22;

  // Calyx cup anchoring the bud onto the curving hydra neck.
  vec2 bp = (q - vec2(0.0, -0.46)) / vec2(0.28, 0.22);
  float dBase = (length(bp) - 1.0) * 0.22;

  float dOuter = budSmin(min(dCenter, dSide), dBase, 0.09);

  // Outer calyx silhouette in c2 (frames the bud cleanly on light & dark backgrounds).
  float calyxA = max(fill(dOuter), (1.0 - S) * EDGE * 0.78 * halo(max(dOuter, 0.0), 0.18 + 0.09 * G) * edgeFade);
  vec4 col = vec4(c2, clamp(calyxA, 0.0, 1.0));

  // Main glowing hydra petals in c0.
  float dPetals = min(dCenter, dSide + 0.035);
  float petalA = fill(dPetals);
  vec3 petalC = mix(c0, c2, (1.0 - smoothstep(-0.58, 0.12, q.y)) * 0.48);
  col = budOver(vec4(petalC, clamp(petalA, 0.0, 1.0)), col);

  // Radiant glowing inner seed-core orb in c1 (brightens & swells as the bud breathes open).
  vec2 kp = (q - vec2(0.0, 0.06)) / vec2(0.16 + 0.11 * O + 0.06 * G, 0.28 + 0.12 * G);
  float dCore = (length(kp) - 1.0) * 0.18;
  float coreA = max(fillw(dCore, 0.2), (1.0 - S) * EDGE * 0.92 * halo(max(dCore, 0.0), 0.18 + 0.10 * G) * edgeFade);
  coreA *= mix(1.0, step(dOuter, 0.01), S);
  col = budOver(vec4(c1, clamp(coreA, 0.0, 1.0)), col);

  return vec4(inked(col.rgb, dOuter), clamp(col.a, 0.0, 1.0));
}`,
});
