// Faceted ice wall shapes: interlocking jagged ice blocks, sliding cold glint, bright collapse cracks, and floor rime.
// Every animated value reads U (0..1 per layer period) and per-play seed comes through p_seed, so loops wrap cleanly.
import { defineShape } from '../core/define.ts';

/**
 * Shared GLSL geometry for the jagged faceted ice blocks.
 * Evaluates a 3-cell neighborhood (WGSL-safe: fixed 3 iterations, no break/continue) so up to 12 blocks interlock
 * as chunky, sculptural crystal slabs and angled spires with chiseled bevels, ripple rise along x, and staggered collapse.
 */
const WALL_GEO = `
struct WallHit {
  float d;       // signed distance in effect units (negative inside)
  float facet;   // 0..1 lit-vs-shadow prism plane
  float crown;   // 0..1 proximity to upper beveled crystal crown
  float ridge;   // distance in units to internal prism ridge crease
  float heightU; // 0..1 height along winning block
  float blockId; // 0..1 per-block hash
};

WallHit evalIceWall(vec2 pos, float wallLen, float wallH, float count, float jag, float rise, float intact, float seed) {
  float nBlocks = max(2.0, floor(count + 0.5));
  float halfLen = wallLen * 0.5;
  float cellW = wallLen / nBlocks;
  float yFloor = pos.y + wallH * 0.5;
  float fCell = clamp(floor((pos.x + halfLen) / max(cellW, 0.05)), -1.0, nBlocks);

  float crackPhase = clamp((1.0 - intact) / 0.45, 0.0, 1.0);
  float colPhase = clamp((0.55 - intact) / 0.55, 0.0, 1.0);

  WallHit best;
  best.d = 10.0;
  best.facet = 0.5;
  best.crown = 0.0;
  best.ridge = 10.0;
  best.heightU = 0.0;
  best.blockId = 0.0;

  for (int k = -1; k <= 1; k++) {
    float idx = fCell + float(k);
    float ok = step(0.0, idx) * step(idx, nBlocks - 0.5);
    float sIdx = clamp(idx, 0.0, nBlocks - 1.0);
    float tNorm = (sIdx + 0.5) / nBlocks;

    float h1 = hash21(vec2(mod(sIdx * 1.37 + 0.41, 61.0), mod(seed * 37.0 + 1.1, 61.0)));
    float h2 = hash21(vec2(mod(sIdx * 2.71 + 1.13, 61.0), mod(seed * 53.0 + 4.3, 61.0)));
    float h3 = hash21(vec2(mod(sIdx * 3.19 + 0.77, 61.0), mod(seed * 29.0 + 7.9, 61.0)));

    // Keep outer blocks anchored near the wall ends so the silhouette spans [-halfLen, +halfLen].
    float endPin = 1.0 - 0.7 * step(0.42, abs(tNorm - 0.5));
    float bx = -halfLen + (sIdx + 0.5) * cellW + (h1 - 0.5) * cellW * 0.24 * endPin;

    // Left-to-right ripple rise over 0.4 s, with a crisp crystalline thrust overshoot.
    float rawR = clamp(rise * 1.6 - tNorm * 0.6, 0.0, 1.0);
    float rm1 = rawR - 1.0;
    float backR = clamp(1.0 + 2.35 * rm1 * rm1 * rm1 + 1.35 * rm1 * rm1, 0.0, 1.11);
    float riseAmt = rise >= 0.999 ? 1.0 : (rawR <= 0.001 ? 0.0 : backR);

    // Staggered collapse on stop: blocks shudder while cracking, then drop and split cleanly to 0.
    float bCol = clamp(colPhase * 1.28 - h2 * 0.28, 0.0, 1.0);
    float shudder = (h3 - 0.5) * 0.04 * crackPhase * (1.0 - bCol) * sin(intact * 42.0 + sIdx * 2.3);
    float hScale = riseAmt * (1.0 - bCol * bCol);
    float wScale = clamp(riseAmt * 1.55, 0.0, 1.0) * (1.0 - bCol * 0.88);
    float live = ok * step(0.03, hScale) * step(0.03, wScale);

    // Sculptural glacial profile: higher dramatic spires toward centre, varied slab/buttress heights.
    float arch = 0.66 + 0.34 * sin(tNorm * 3.14159265);
    float jagAmp = clamp(jag, 0.0, 1.4);
    float hVar = mix(0.95, 0.56 + 0.46 * h2, min(jagAmp, 1.0));
    float bh = max(0.04, wallH * arch * hVar * hScale);
    // Chunkier interlocking glacial blocks (wider base overlap than a fence) with natural width variety.
    float bw = max(0.03, cellW * (0.68 + 0.26 * h3) * wScale);

    // Dynamic outward crystal lean at the ends and sculptural alternating angles along the wall.
    float tilt = ((tNorm - 0.5) * 0.28 + (h1 - 0.5) * 0.18) * min(jagAmp, 1.15);
    vec2 lp = rot2(-tilt) * vec2(pos.x - bx - shudder, yFloor);

    // Varied taper per block: some taper into jagged crystal spears, others form broader beveled slabs.
    float yRatio = clamp(lp.y / bh, 0.0, 1.0);
    float topTaper = mix(0.84, 0.44 + 0.34 * h1, min(jagAmp, 1.0));
    float taper = mix(1.0, topTaper, yRatio);
    float dSide = abs(lp.x) - bw * taper;
    float dBot = -lp.y;

    // Asymmetric two-plane chiseled crystal crown + crisp shoulder bevel.
    float peakX = (h3 - 0.5) * bw * 0.88;
    float slopeBase = 0.14 + 0.68 * jagAmp;
    float slopeL = slopeBase * (0.72 + 0.58 * h1);
    float slopeR = slopeBase * (0.72 + 0.58 * h2);
    vec2 nL = normalize(vec2(-slopeL, 1.0));
    vec2 nR = normalize(vec2(slopeR, 1.0));
    float dRoofL = dot(lp - vec2(peakX, bh), nL);
    float dRoofR = dot(lp - vec2(peakX, bh), nR);
    float dRoof = max(dRoofL, dRoofR);

    float dBlock = mix(10.0, max(max(dBot, dSide), dRoof), live);

    // Multi-plane crystal faceting inside each block: vertical prism ridge + angled cleavage plane.
    float ridgeShift = peakX * (0.35 + 0.65 * yRatio);
    float ridgeD = abs(lp.x - ridgeShift);
    float litSide = step(lp.x, ridgeShift);
    float cleaveD = dot(lp - vec2(ridgeShift * 0.6, bh * (0.38 + 0.18 * h2)), normalize(vec2(0.58, 0.81)));
    float lowerBand = step(0.0, cleaveD);
    // Distinct facet brightness steps: deep shadow, mid ice, bright lit crystal, top bevel.
    float facetVal = clamp(0.14 + 0.48 * litSide + 0.26 * lowerBand + 0.12 * yRatio, 0.0, 1.0);
    float bevelW = min(bw * 0.42, bh * 0.22);
    float crownRim = smoothstep(-bevelW, 0.0, dRoof);
    float facetCrease = min(ridgeD, min(abs(cleaveD) * 1.15, abs(dRoof + bevelW * 0.55)));

    // Nearest interior crystal wins for crisp interlocked planes.
    float wins = step(dBlock, best.d);
    best.d = mix(best.d, dBlock, wins);
    best.facet = mix(best.facet, facetVal, wins);
    best.crown = mix(best.crown, crownRim, wins);
    best.ridge = mix(best.ridge, facetCrease, wins);
    best.heightU = mix(best.heightU, yRatio, wins);
    best.blockId = mix(best.blockId, h2, wins);
  }
  return best;
}
`;

export const iceWall = defineShape({
  name: 'ice-wall',
  about:
    'Interlocking jagged faceted ice blocks along x: c0 lit ice facets, c1 bright beveled crests and ridges, c2 deep glacial shadow facets. solid=1 draws opaque cel/pixel blocks.',
  params: {
    len: 3.0,
    tall: 1.75,
    blocks: 7,
    jag: 0.85,
    rise: 1,
    intact: 1,
    glint: 1,
    calm: 0,
    solid: 0,
    seed: 0.25,
  },
  glsl: `
${WALL_GEO}
vec4 shape(vec2 uv) {
  float sc = max(SIZE.y, 0.001);
  vec2 pos = uv * SIZE;
  float S = clamp(p_solid, 0.0, 1.0);
  WallHit hit = evalIceWall(pos, p_len, p_tall, p_blocks, p_jag, p_rise, p_intact, p_seed);

  float dUv = hit.d / sc;
  float body = fillw(dUv, 0.42);

  // Soft icy aura hugging the crystal edges on glowing themes; tapered cleanly inside quad border.
  vec2 bFade = 1.0 - smoothstep(0.88, 0.99, abs(uv));
  float borderMask = bFade.x * bFade.y;
  float outerGlow = (1.0 - S) * EDGE * 0.34 * halo(max(dUv, 0.0), 0.085) * borderMask;

  // Crisp facet planes: deep c2 glacial shadow, luminous c0 lit crystal, thin sharp c1 ridge & bevel lines.
  float ridgeW = mix(0.011, 0.017, S);
  float ridgeLine = stroke(hit.ridge / sc, max(ridgeW, 0.55 * PIXEL)) * body;
  float edgeRim = (1.0 - smoothstep(-0.042, -0.005, dUv)) * body;

  // Richer facet separation so neon stays translucent icy blue/cyan instead of blowing out to white.
  float shadeT = mix(smoothstep(0.18, 0.84, hit.facet), floor(hit.facet * 3.0 + 0.15) / 2.5, S);
  vec3 baseCol = mix(c2, c0, clamp(shadeT, 0.0, 1.0));
  baseCol = mix(baseCol, c1, clamp(hit.crown * 0.36 + ridgeLine * 0.46 + edgeRim * 0.26, 0.0, 0.82));
  // Subtle depth tint between neighboring blocks so interlocking slabs separate clearly.
  baseCol = mix(baseCol, c2, (0.5 - hit.blockId) * 0.22 * body * (1.0 - hit.crown));

  // Subtle brighten during the cracking phase before collapse.
  float crackGlow = clamp((1.0 - p_intact) / 0.45, 0.0, 1.0) * step(0.05, p_intact);
  baseCol = mix(baseCol, c1, crackGlow * 0.24);

  // Soft themes: genuinely translucent faceted crystal (0.48 interior .. 0.92 rim/bevel); flat themes: solid opaque (1.0).
  float softAlpha = body * clamp(0.48 + 0.24 * hit.crown + 0.20 * ridgeLine + 0.26 * edgeRim + 0.14 * hit.facet, 0.0, 0.94);
  float a = mix(max(softAlpha, outerGlow), body, S) * borderMask;

  vec3 outCol = inked(baseCol, dUv);
  return vec4(outCol, a * step(0.005, a));
}`,
});

export const iceGlint = defineShape({
  name: 'ice-glint',
  about:
    'Sliding cold specular glint and prismatic accent facet sheen clipped to the ice wall silhouette: c0 accent glint, c1 core specular flash.',
  params: {
    len: 3.0,
    tall: 1.75,
    blocks: 7,
    jag: 0.85,
    rise: 1,
    intact: 1,
    glint: 1,
    calm: 0,
    solid: 0,
    seed: 0.25,
  },
  glsl: `
${WALL_GEO}
vec4 shape(vec2 uv) {
  float sc = max(SIZE.y, 0.001);
  vec2 pos = uv * SIZE;
  float S = clamp(p_solid, 0.0, 1.0);
  float gStr = clamp(p_glint, 0.0, 2.0);
  WallHit hit = evalIceWall(pos, p_len, p_tall, p_blocks, p_jag, p_rise, p_intact, p_seed);

  float dUv = hit.d / sc;
  float inside = fillw(dUv + 0.01, 0.35);
  vec2 bFade = 1.0 - smoothstep(0.88, 0.99, abs(uv));
  float borderMask = bFade.x * bFade.y;

  // Razor-sharp diagonal cold glint sliding left-to-right across the faceted blocks once every 2 s.
  float sweep = p_calm > 0.5 ? 0.0 : mix(-1.45, 1.45, U);
  float diag = (pos.x / max(p_len * 0.5, 0.1)) - 0.52 * (hit.heightU - 0.5);
  float bandW = (0.11 + 0.09 * gStr) * (p_calm > 0.5 ? 1.15 : 1.0);
  float dBand = abs(diag - sweep);
  float dTrail = abs(diag - (sweep - bandW * 1.55));

  float bandSoft = (1.0 - smoothstep(0.0, bandW, dBand)) + 0.42 * (1.0 - smoothstep(0.0, bandW * 0.38, dTrail));
  float bandHard = max(step(dBand, bandW * 0.42), step(dTrail, bandW * 0.14));

  // Crisp persistent prismatic accent highlights along the upper beveled crowns and vertical facet creases.
  float ridgeW = max(0.016, 0.65 * PIXEL);
  float ridgeHit = stroke(hit.ridge / sc, ridgeW);
  float crownBand = smoothstep(0.36, 0.9, hit.crown);
  float rimSheen = max(crownBand * 0.76, ridgeHit * 0.85) * clamp(gStr * 0.9, 0.0, 1.0);
  float rimHard = max(step(0.58, hit.crown), ridgeHit * step(0.25, hit.heightU)) * step(0.15, gStr);

  float softA = inside * clamp(bandSoft * (0.72 + 0.28 * clamp(gStr, 0.0, 1.5)) + rimSheen * 0.76, 0.0, 0.96);
  float hardA = inside * max(bandHard * step(0.05, gStr), rimHard * 0.98);
  float a = mix(softA, hardA, S) * borderMask * step(0.01, gStr);

  // Sweeping glint flares to core c1 right along its razor spine, framed richly by accent c0 on wings and bevel crests.
  vec3 col = mix(c0, c1, clamp(bandSoft * 0.34 * (1.0 - S) + step(dBand, bandW * 0.14) * S * 0.55, 0.0, 0.72));
  return vec4(col, a);
}`,
});

export const iceCracks = defineShape({
  name: 'ice-cracks',
  about:
    'Bright jagged fracture lines spidering across the ice wall when stopped: c0 blazing crack core, c1 accent fracture glow.',
  params: {
    len: 3.0,
    tall: 1.75,
    blocks: 7,
    jag: 0.85,
    intact: 1,
    solid: 0,
    seed: 0.25,
  },
  glsl: `
${WALL_GEO}
vec4 shape(vec2 uv) {
  float sc = max(SIZE.y, 0.001);
  vec2 pos = uv * SIZE;
  float S = clamp(p_solid, 0.0, 1.0);
  WallHit hit = evalIceWall(pos, p_len, p_tall, p_blocks, p_jag, 1.0, p_intact, p_seed);

  float dUv = hit.d / sc;
  float inside = fillw(dUv + 0.008, 0.35);
  vec2 bFade = 1.0 - smoothstep(0.88, 0.99, abs(uv));
  float borderMask = bFade.x * bFade.y;

  // Sharp jagged crystalline fault web (two angular zig-zag fracture networks).
  vec2 cp = pos * vec2(1.9, 2.2) + vec2(p_seed * 4.3, 0.0);
  float zig1 = abs(fract(cp.x + 0.44 * sin(floor(cp.y * 2.2) * 1.9 + p_seed * 11.0) + cp.y * 0.58) - 0.5) * 2.0;
  float zig2 = abs(fract(cp.y * 0.92 - cp.x * 0.65 + 0.38 * sin(floor(cp.x * 2.0) * 2.3 + p_seed * 7.0)) - 0.5) * 2.0;
  float crackD = min(zig1, zig2);

  // Cracks flash open right away at U = 0..0.18, blaze brightly, then thin cleanly to 0 before U = 0.85.
  float spread = smoothstep(0.0, 0.18, U);
  float thin = 1.0 - smoothstep(0.48, 0.85, U);
  float lifeW = spread * thin;
  // Crisp bright fissures that read unmistakably in neon, toon and pixel without flooding the block white.
  float w = mix(0.072, 0.088, S) * lifeW;
  float lineCore = stroke(crackD * 0.48, max(w * 0.48, 0.65 * PIXEL)) * step(0.05, lifeW);
  float lineGlow = (1.0 - S) * EDGE * 0.9 * halo(crackD * 0.48, w * 1.9 + 0.02) * lifeW;

  float a = inside * mix(max(lineCore, lineGlow), lineCore, S) * borderMask * step(0.05, lifeW);
  vec3 col = mix(c1, c0, clamp(lineCore * 0.78 + 0.22, 0.0, 1.0));
  return vec4(col, a);
}`,
});

export const iceBase = defineShape({
  name: 'ice-base',
  about:
    'Organic jagged crystalline frost rime crust on the floor beneath the ice wall: c0 frost rim, c1 frozen contact highlight, c2 deep outer rime.',
  params: {
    rise: 1,
    solid: 0,
    seed: 0.25,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  // Wall base spans x in [-0.76, +0.76] inside the ground quad so frost crystals stay well inside the border.
  float halfX = 0.76;
  float xNorm = clamp((uv.x + halfX) / (2.0 * halfX), 0.0, 1.0);
  float reveal = smoothstep(xNorm * 0.68, xNorm * 0.68 + 0.32, p_rise);
  float live = step(0.03, reveal);

  // Organic multi-scale angular frost plates (not a uniform sawtooth comb): two incommensurate crystal frequencies + noise.
  float n1 = vnoise(vec2(uv.x * 4.2 + p_seed * 9.0, sign(uv.y) * 1.7 + 2.3));
  float n2 = vnoise(vec2(uv.x * 10.5 + p_seed * 17.0, sign(uv.y) * 3.1 + 5.1));
  float frostJag = 0.22 + 0.28 * n1 + 0.18 * abs(n2 - 0.5) * 2.0;
  // Taper organically into crystalline points at both ends of the wall.
  float endTaper = (1.0 - smoothstep(0.56, 0.84, abs(uv.x)));
  float halfY = frostJag * (0.28 + 0.72 * endTaper) * reveal;

  float dX = abs(uv.x) - halfX * min(1.0, p_rise * 1.12);
  float dY = abs(uv.y) - halfY;
  float d = mix(10.0, max(dX, dY), live);

  vec2 bFade = 1.0 - smoothstep(0.88, 0.99, abs(uv));
  float borderMask = bFade.x * bFade.y;

  float body = fillw(d, 0.52);
  float outerGlow = (1.0 - S) * EDGE * 0.38 * halo(max(d, 0.0), 0.14) * borderMask;
  float coreLine = stroke(uv.y, max(0.065 * reveal * endTaper, 0.65 * PIXEL)) * body;

  vec3 col = mix(c2, c0, (1.0 - smoothstep(-0.18, 0.0, d)));
  col = mix(col, c1, clamp(coreLine * 0.65, 0.0, 1.0));
  vec3 outCol = inked(col, d);

  float a = mix(max(body * 0.72, outerGlow), body, S) * borderMask * live;
  return vec4(outCol, a);
}`,
});
