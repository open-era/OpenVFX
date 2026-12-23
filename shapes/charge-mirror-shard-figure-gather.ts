// Shapes for charge.mirror-shard-figure-gather: robed lantern bearers along an ascending salt road tipping shallow
// bowls of silver glass whose shards arc into a carved dark-stone gate and lock into a mirrored silhouette.
import { defineShape } from '../core/define.ts';

const TITHE = {
  /** Quad half-width in world units. */
  hx: 2.75,
  /** Quad half-height in world units. */
  hy: 2.85,
  /** Carved stone gate height in world units. */
  gateH: 2.15,
  /** Half-width across the salt-road procession of offering bowls. */
  span: 2.1,
  /** Number of offering bowls flanking the gate (2..6, rounded). */
  bowls: 4,
  /** Trail streak length factor (0.4..1.8). */
  trail: 1.0,
  /** Lantern & gate mirror glow gain (0.35..1.8). */
  glow: 1.0,
  /** Faceted shard visual scale (0.55..1.65). */
  shardSz: 1.0,
  /** 1 for flat themes (fx.look.solid > 0); 0 for soft-light themes. */
  solid: 0,
  /** 1 in calm reduced-motion mode; 0 for full motion. */
  calm: 0,
  /** Thinning handle for flat themes. */
  width: 0.08,
};

const TITHE_GLSL = `
const float TAU = 6.2831853;
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float sdDiamond(vec2 p, vec2 r) {
  vec2 q = abs(p) / max(r, vec2(1e-4));
  return (q.x + q.y - 1.0) * min(r.x, r.y) * 0.7071;
}
// Position of offering bowl i (out of nB total) arranged symmetrically along the rising salt-road arc below the gate.
vec2 bowlPos(float fi, float nB) {
  float frac = (fi + 0.5) / max(nB, 1.0);
  // Split left/right clear of the stone gate pillars so every lantern bearer & dish reads cleanly.
  float side = frac < 0.5 ? -1.0 : 1.0;
  float rank = abs(frac - 0.5) * 2.0; // 0.15..1.0 outward from centre
  float x = side * p_span * (0.44 + 0.52 * rank);
  float y = -p_gateH * 0.48 - 0.24 * rank;
  return vec2(x, y);
}
vec2 gateHeart() {
  return vec2(0.0, p_gateH * 0.12);
}
// Quadratic Bezier point along the shard arc lifting from bowlPos(i) up and over into the stone gate threshold.
vec2 arcPoint(vec2 p0, vec2 p2, float s) {
  float side = p0.x < 0.0 ? -1.0 : 1.0;
  vec2 ctrl = vec2(p0.x * 0.58 + side * 0.28, max(p0.y, p2.y) + p_gateH * 0.36);
  float u1 = 1.0 - s;
  return u1 * u1 * p0 + 2.0 * u1 * s * ctrl + s * s * p2;
}`;

export const titheStoneGate = defineShape({
  name: 'tithe-stone-gate',
  about:
    'Pointed dark-stone ritual gate archway whose inner mirror threshold fills with gathering silver glass into a standing silhouette: ' +
    'c0 carved stone gate pillars, c1 silver mirror-glass figure silhouette, c2 blazing threshold keystone flash.',
  params: TITHE,
  thin: 'width',
  glsl: `${TITHE_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float t = clamp(U, 0.0, 1.0);
  float g = clamp(p_glow, 0.35, 1.8);
  // Gate opens briskly, stands steady while receiving the glass tithe, peaks at lock-in, then thins/fades cleanly to 0!
  float fadeEnv = smoothstep(0.02, 0.12, t) * (1.0 - smoothstep(0.76, 0.96, t));
  float thinEnv = smoothstep(0.02, 0.10, t) * (1.0 - smoothstep(0.74, 0.92, t));
  float shapeEnv = mix(fadeEnv, step(0.12, thinEnv), S);

  float yBase = -p_gateH * 0.42;
  float yTop = yBase + p_gateH;
  float halfW = p_gateH * 0.42;
  float pillarW = p_gateH * 0.135 * mix(1.0, thinEnv, S * 0.88);
  float archR = halfW;

  // Pointed gothic/ritual outer stone frame minus inner doorway opening (true signed distance everywhere!).
  vec2 gc = vec2(0.0, yBase + p_gateH * 0.52);
  float dOuterRect = sdBox(w - vec2(0.0, yBase + p_gateH * 0.36), vec2(halfW + pillarW, p_gateH * 0.36));
  float dOuterArch = length(vec2(abs(w.x) + archR * 0.16, w.y - (yBase + p_gateH * 0.56))) - (archR + pillarW) * 1.12;
  float dOuter = min(dOuterRect, max(dOuterArch, yBase - w.y));
  // Subtle carved stone base plinth under the gate.
  float dPlinth = sdBox(w - vec2(0.0, yBase - 0.04), vec2(halfW + pillarW * 1.45, 0.075 * mix(1.0, thinEnv, S * 0.85)));
  dOuter = min(dOuter, dPlinth);

  float dInnerRect = sdBox(w - vec2(0.0, yBase + p_gateH * 0.34), vec2(max(halfW - 0.02, 0.08), p_gateH * 0.35));
  float dInnerArch = length(vec2(abs(w.x) + archR * 0.16, w.y - (yBase + p_gateH * 0.56))) - max(archR - 0.02, 0.1) * 1.12;
  float dInner = min(dInnerRect, max(dInnerArch, yBase - w.y));

  // Stone gate frame = inside dOuter AND outside dInner.
  float dStone = max(dOuter, -dInner);

  // Awakening mirrored figure silhouette fastening together inside the gate threshold as the shards arrive!
  float gather = smoothstep(0.14, 0.72, t);
  float lockFlash = exp(-pow(abs((t - 0.68) / 0.13), 2.0));
  float figScale = (0.35 + 0.65 * gather) * mix(1.0, thinEnv, S * 0.85);
  float figH = p_gateH * 0.62 * figScale;
  float fy0 = yBase + 0.08;
  float dHead = length(w - vec2(0.0, fy0 + figH * 0.86)) - figH * 0.145;
  float dBody = sdSeg(w, vec2(0.0, fy0 + figH * 0.08), vec2(0.0, fy0 + figH * 0.66)) - figH * 0.21;
  float dShould = sdSeg(w, vec2(-figH * 0.26, fy0 + figH * 0.62), vec2(figH * 0.26, fy0 + figH * 0.62)) - figH * 0.11;
  float dFig = min(min(dHead, dBody), dShould);
  // Clip silhouette cleanly inside the archway threshold.
  float dSil = max(dFig, dInner + 0.03);

  float dAll = min(dStone, dSil);
  float dUv = dAll / max(p_hy, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));

  float stoneA = fillw(dStone / max(p_hy, 0.1), 0.28) * shapeEnv;
  float silA = fillw(dSil / max(p_hy, 0.1), 0.26) * shapeEnv * smoothstep(0.12, 0.26, t);
  // Luminous mirror aura hugging the gathered figure silhouette + subtle reflective glass sheen inside the doorway!
  float inDoor = fillw(dInner / max(p_hy, 0.1), 0.25);
  float figHalo = (1.0 - S) * halo(max(dSil, 0.0), 0.34 * clamp(0.6 + 0.4 * g, 0.4, 1.3)) * fadeEnv * smoothstep(0.12, 0.32, t) * clamp(0.50 + 0.42 * g, 0.3, 1.12);
  float glassPane = (1.0 - S) * inDoor * fadeEnv * (0.16 + 0.22 * gather) * clamp(0.55 + 0.30 * g, 0.35, 1.0);

  float a = clamp(max(max(stoneA, silA), max(figHalo, glassPane)), 0.0, 1.0) * edgeGuard;

  // Faceted mirror seams shimmering across the doorway glass & gathered silhouette!
  float facet = 0.5 + 0.5 * sin((w.x * 16.0 + w.y * 12.0) / max(p_shardSz, 0.45) - (p_calm > 0.5 ? 0.0 : t * TAU * 2.0));
  float facetS = mix(facet, step(0.54, facet), S * 0.8);

  // Carved stone frame (c0 = secondary), translucent mirrored glass doorway & figure (c1 = primary), bright core lock (c2 = core).
  float innerRim = 1.0 - smoothstep(0.0, 0.14, abs(dInner));
  vec3 stoneCol = mix(c0, c1, clamp(innerRim * (0.28 + 0.52 * gather) * clamp(0.55 + 0.35 * g, 0.35, 1.15), 0.0, 0.82));
  vec3 paneCol = mix(c0, c1, 0.58 + 0.32 * facetS);
  vec3 silCol = mix(c1, c2, clamp(0.45 + 0.35 * facetS + 0.45 * lockFlash * clamp(0.6 + 0.4 * g, 0.4, 1.25), 0.0, 1.0));
  vec3 doorCol = mix(paneCol, silCol, clamp(max(silA, figHalo * 0.85), 0.0, 1.0));
  vec3 col = mix(stoneCol, doorCol, clamp(max(silA, max(figHalo, glassPane * 0.9)) * (1.0 - stoneA * 0.85), 0.0, 1.0));

  float on = step(mix(1e-4, 0.5 * px, S), p_width) * step(0.10, thinEnv);
  return vec4(inked(col, S > 0.5 ? dUv * 2.5 : -1.0), a * on);
}`,
});

export const titheLanternBowls = defineShape({
  name: 'tithe-lantern-bowls',
  about:
    'Robed lantern bearers flanking the ascending salt road carrying shallow tipping bowls of silver glass: ' +
    'c0 warm lantern glow & rim, c1 silver glass bowl dish, c2 robed bearer cloak & salt road.',
  params: TITHE,
  thin: 'width',
  glsl: `${TITHE_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float t = clamp(U, 0.0, 1.0);
  float g = clamp(p_glow, 0.35, 1.8);
  float nB = floor(clamp(p_bowls, 2.0, 6.0) + 0.5);

  float fadeEnv = smoothstep(0.02, 0.10, t) * (1.0 - smoothstep(0.62, 0.92, t));
  float thinEnv = smoothstep(0.02, 0.08, t) * (1.0 - smoothstep(0.58, 0.88, t));
  float shapeEnv = mix(fadeEnv, step(0.12, thinEnv), S);

  // Curved salt-road step line connecting the flanking bearers beneath the stone gate.
  float roadY = -p_gateH * 0.56 - 0.14 * (w.x * w.x) / max(p_span * p_span, 0.4);
  float dRoad = max(abs(w.y - roadY) - 0.072 * mix(1.0, thinEnv, S * 0.88), abs(w.x) - p_span * 1.04);

  float dBowls = 1e4;
  float dLanterns = 1e4;
  float dBearers = 1e4;

  // Up to 6 flanking offering bowls & robed lantern silhouettes (<= 8 loop iterations, zero break/continue).
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float activeB = step(fi, nB - 0.5);
    vec2 bp = bowlPos(fi, nB);
    float side = bp.x < 0.0 ? -1.0 : 1.0;

    // Bowl tilts gently inward toward the stone gate as the shards spill out!
    float tipAng = side * (p_calm > 0.5 ? 0.25 : 0.44 * smoothstep(0.06, 0.44, t));
    vec2 q = rot2(tipAng) * (w - bp);

    // Shallow crescent silver dish.
    float bW = 0.24 * mix(1.0, thinEnv, S * 0.88);
    float bH = 0.092 * mix(1.0, thinEnv, S * 0.88);
    float dDish = sdSeg(q, vec2(-bW, 0.03), vec2(bW, 0.03)) - bH;
    dDish = max(dDish, q.y - 0.055);

    // Warm lantern orb perched beside each bowl.
    float lR = (0.135 + 0.035 * clamp(g * 0.6, 0.2, 1.0)) * mix(1.0, thinEnv, S * 0.88);
    float dLan = length(w - (bp + vec2(side * 0.18, 0.15))) - lR;

    // Stylized robed bearer mantle underneath the bowl.
    float dCloak = sdSeg(w - bp, vec2(0.0, -0.06), vec2(0.0, -0.28)) - 0.145 * mix(1.0, thinEnv, S * 0.88);

    dBowls = min(dBowls, mix(1e4, dDish, activeB));
    dLanterns = min(dLanterns, mix(1e4, dLan, activeB));
    dBearers = min(dBearers, mix(1e4, dCloak, activeB));
  }

  float dGeom = min(min(dBowls, dLanterns), min(dBearers, dRoad));
  float dUv = dGeom / max(p_hy, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));

  float geomA = fillw(dUv, 0.26) * shapeEnv;
  // Soft warm lantern aura pools around every bearer lantern on non-solid themes!
  float lanHalo = (1.0 - S) * halo(max(dLanterns, 0.0), 0.34 * clamp(0.55 + 0.45 * g, 0.35, 1.35)) * fadeEnv * clamp(0.52 + 0.42 * g, 0.3, 1.2);
  float a = clamp(max(geomA, lanHalo), 0.0, 1.0) * edgeGuard;

  // Robes & salt road (c2 = secondary), silver bowls (c1 = primary), bright warm lantern orbs & lantern-lit dish glow (c0 = accent).
  float isBowl = (1.0 - smoothstep(-0.02, 0.03, dBowls - min(dBearers, dRoad)));
  float isLan = (1.0 - smoothstep(-0.02, 0.04, dLanterns - min(dBowls, dBearers)));
  float lanNear = 1.0 - smoothstep(0.0, 0.34, max(dLanterns, 0.0));
  vec3 col = mix(c2, c1, clamp(isBowl * 0.88, 0.0, 0.92));
  col = mix(col, c0, clamp(max(max(isLan, lanHalo * 0.92), lanNear * 0.72) * clamp(0.68 + 0.32 * g, 0.50, 1.0), 0.0, 1.0));

  float on = step(mix(1e-4, 0.5 * px, S), p_width) * step(0.10, thinEnv);
  return vec4(inked(col, S > 0.5 ? dUv * 2.5 : -1.0), a * on);
}`,
});

export const titheShardStreams = defineShape({
  name: 'tithe-shard-streams',
  about:
    'Thin silver-glass lines and faceted diamond shards lifting from each tipped offering bowl and converging into the stone gate: ' +
    'c0 bright mirror-shard core, c1 silver stream beam, c2 warm lantern reflection glint.',
  params: TITHE,
  thin: 'width',
  glsl: `${TITHE_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float t = clamp(U, 0.0, 1.0);
  float g = clamp(p_glow, 0.35, 1.8);
  float tr = clamp(p_trail, 0.4, 1.8);
  float sz = clamp(p_shardSz, 0.55, 1.65);
  float nB = floor(clamp(p_bowls, 2.0, 6.0) + 0.5);

  float fadeEnv = smoothstep(0.04, 0.14, t) * (1.0 - smoothstep(0.68, 0.94, t));
  float thinEnv = smoothstep(0.04, 0.12, t) * (1.0 - smoothstep(0.66, 0.90, t));
  float shapeEnv = mix(fadeEnv, step(0.05, thinEnv), S);

  vec2 target = gateHeart();
  float dStream = 1e4;
  float dFacets = 1e4;

  // Evaluate each bowl's converging arc with a crisp leading diamond shard + trailing silver line!
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float activeB = step(fi, nB - 0.5);
    vec2 p0 = bowlPos(fi, nB) + vec2(0.0, 0.05);

    // Slight stagger between outer and inner bowls so shards stream in an organic procession!
    float stag = 0.05 * mod(fi, 3.0);
    float headS = clamp((t - 0.05 - stag) / 0.62, 0.0, 1.0);
    float tailLen = clamp(0.32 * tr, 0.14, 0.72);
    float tailS = max(0.0, headS - tailLen);
    float midS = 0.5 * (headS + tailS);

    vec2 a0 = arcPoint(p0, target, tailS);
    vec2 a1 = arcPoint(p0, target, midS);
    vec2 a2 = arcPoint(p0, target, headS);

    // Crisp silver line formed by two smooth chord segments along the curved Bezier path.
    float lineW = (0.045 + 0.022 * tr) * mix(1.0, thinEnv, S * 0.9);
    float dArc = min(sdSeg(w, a0, a1), sdSeg(w, a1, a2)) - lineW;

    // Two crisp faceted diamond mirror shards gliding along the head and midpoint of the tithe stream!
    vec2 tang = normalize(a2 - a1 + vec2(1e-4, 0.0));
    float ang = atan(tang.y, tang.x);
    vec2 qHead = rot2(-ang) * (w - a2);
    vec2 qMid = rot2(-ang) * (w - a1);
    float dDia1 = sdDiamond(qHead, vec2(0.175, 0.088) * sz * mix(1.0, thinEnv, S * 0.85));
    float dDia2 = sdDiamond(qMid, vec2(0.135, 0.068) * sz * mix(1.0, thinEnv, S * 0.85));
    float hasRun = step(0.02, headS) * activeB;

    dStream = min(dStream, mix(1e4, dArc, hasRun));
    dFacets = min(dFacets, mix(1e4, min(dDia1, dDia2), hasRun));
  }

  float dAll = min(dStream, dFacets);
  float dUv = dAll / max(p_hy, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));

  float fillA = fillw(dUv, 0.26) * shapeEnv;
  float streamHalo = (1.0 - S) * halo(max(dAll, 0.0), 0.18 * clamp(0.6 + 0.4 * tr, 0.4, 1.3)) * fadeEnv * clamp(0.45 + 0.38 * g, 0.28, 1.15);
  float a = clamp(max(fillA, streamHalo * 0.72), 0.0, 1.0) * edgeGuard;

  // Bright mirror core on the diamond facets (c0 = core), warm lantern-reflected streams (c2 = accent) & silver glass (c1 = primary).
  float isFacet = (1.0 - smoothstep(-0.02, 0.03, dFacets - dStream));
  vec3 col = mix(c1, c2, clamp(0.55 + 0.32 * g * (1.0 - isFacet), 0.0, 0.90));
  col = mix(col, c0, clamp(0.28 + 0.72 * isFacet, 0.0, 1.0));

  float on = step(mix(1e-4, 0.5 * px, S), p_width) * step(0.06, thinEnv);
  return vec4(inked(col, S > 0.5 ? dUv * 2.8 : -1.0), a * on);
}`,
});
