// Shapes for footstep.creeping-ice-prints: a wind-sculpted snow ground drift, an indented ice-glazed
// footprint (left or right), and crisp dendritic creeping frost veins radiating outward from each print.
import { defineShape } from '../core/define.ts';

export const snowDriftBed = defineShape({
  name: 'snow-drift-bed',
  about:
    'A wind-sculpted snowdrift ground patch in ground space (c0 clean snow body, c1 drift shadows, c2 sunlit snow crests). ' +
    'Animate life 0..1 to dissolve cleanly from outer edges inward without leaving flat-theme ghosts.',
  params: {
    /** Presence 0..1: melts organically inward from the snowbank edges so flat themes never leave a ghost or tiny dot. */
    life: 1,
    /** 1 for flat/stepped themes with no translucent paint; 0 for soft themes. */
    solid: 0,
    /** Per-play drift phase offset 0..1. */
    phase: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float L = clamp(p_life, 0.0, 1.0);
  if (L <= 0.04 && S > 0.5) return vec4(0.0);
  if (L <= 0.008) return vec4(0.0);

  float sSeed = fract(PLAY * 11.37 + p_phase * 5.91);
  vec2 nOff = vec2(sSeed * 17.3, fract(sSeed * 4.3) * 19.7);
  float nBroad = vnoise(uv * 2.8 + nOff);
  float nMed = vnoise(uv * 5.6 - nOff * 1.1);
  float nFine = vnoise(uv * 11.0 + nOff * 0.7);

  // Scalloped natural snowdrift contour along +x, melting inward cleanly as L -> 0.
  vec2 q = uv / vec2(0.88, 0.74);
  float scalloped = (nBroad - 0.5) * 0.24 + (nMed - 0.5) * 0.11;
  float meltPush = (1.0 - L) * (1.02 + 0.26 * nBroad);
  float d = (length(q) - 0.84 + scalloped + meltPush) * 0.72;

  float guard = 1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y)));
  float bodyA = fillw(d, 0.65) * guard;
  if (bodyA <= 0.002) return vec4(0.0);

  // Gentle wind-swept snow ripples (sastrugi) and soft banked contour shading.
  float wave = sin((uv.x * 5.6 + uv.y * 3.4) + nBroad * 3.6) * 0.5 + 0.5;
  float ridge = smoothstep(0.28, 0.82, wave * 0.68 + nFine * 0.32);
  float edgeBank = smoothstep(-0.24, 0.0, d);

  // Bright, airy snow surface (c2 sunlit crests & c0 snow body) with sculpted c1 shadow hollows on outer drift banks
  // so deeply pressed ice footprints stand out with high contrast on top in every theme.
  vec3 col = mix(c0, c2, clamp(0.42 + 0.38 * ridge * (1.0 - 0.55 * edgeBank), 0.0, 0.82));
  float shade = clamp(0.08 + 0.2 * (1.0 - ridge) + 0.26 * edgeBank, 0.0, 0.48);
  col = mix(col, c1, shade);

  // Crisp toon outline only on the sculpted snowbank edge.
  if (S > 0.5) {
    col = inked(col, d * 1.18);
  }

  // Soft themes get an airy matte snowfield that frames the footprints; flat themes stay crisp solid snow.
  float softFeather = (1.0 - smoothstep(-0.22, 0.02, d));
  float a = bodyA * mix(pow(L, 0.75) * (0.24 + 0.34 * softFeather), 1.0, S);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

export const iceFootprint = defineShape({
  name: 'ice-footprint',
  about:
    'A bold, deeply pressed left/right footprint in snow that glazes over with crystalline ice from heel to toe ' +
    '(c0 deep cavity shadow, c1 creeping ice glaze, c2 bright ice facets and compressed snow lip).',
  params: {
    /** +1 for left foot, -1 for right foot (mirrors the medial arch and toe fan). */
    side: 1,
    /** Stamp press-in 0..1. */
    stamp: 1,
    /** Crystalline ice glaze creeping forward from heel to toe, 0..1. */
    freeze: 1,
    /** Overall presence 0..1; shrinks cleanly in flat themes as it melts away. */
    life: 1,
    /** 1 for flat/stepped themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `
float cipSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float cipEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float L = clamp(p_life, 0.0, 1.0);
  float st = clamp(p_stamp, 0.0, 1.0);
  if (L <= 0.005 || st <= 0.005) return vec4(0.0);

  float shrink = mix(1.0, pow(L, 0.65), S);
  float scale = shrink * (0.78 + 0.22 * st);
  // Drop cleanly before tiny 1-pixel ink specks linger in flat themes.
  if (scale <= mix(0.06, 0.2, S)) return vec4(0.0);

  float sideSign = p_side >= 0.0 ? 1.0 : -1.0;
  vec2 p = vec2(uv.x, uv.y * sideSign) / scale;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Large, crisp footprint filling the quad cleanly: rounded heel, sculpted medial arch, broad forefoot ball.
  float dHeel = cipEll(p, vec2(-0.46, -0.02), vec2(0.26, 0.23));
  float dBridge = cipEll(p, vec2(-0.16, -0.06), vec2(0.24, 0.16));
  float dBall = cipEll(p, vec2(0.14, 0.02), vec2(0.275, 0.275));
  float dSole = cipSmin(cipSmin(dHeel, dBridge, 0.13), dBall, 0.13);
  // Distinct inner arch curve on +y so alternating left/right steps read immediately.
  float dArch = length(p - vec2(-0.16, 0.295)) - 0.19;
  dSole = max(dSole, -dArch);

  // Four bold toe impressions arced cleanly ahead of the forefoot ball along +x.
  float dToes = 9.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float frac = fi / 3.0;
    float ty = mix(0.28, -0.255, frac);
    float tx = 0.63 - 0.125 * frac * frac;
    float tr = mix(0.12, 0.084, frac);
    float minR = max(tr, 1.18 * PIXEL * S / max(scale, 0.2));
    float dt = cipEll(p, vec2(tx, ty), vec2(minR * 1.08, minR * 0.94));
    dToes = min(dToes, dt);
  }

  float dPrint = min(dSole, dToes);
  float guard = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));

  // Soft snow-lip rim ONLY in soft themes; in flat themes draw the clean bold footprint silhouette.
  float lipW = mix(0.09, 0.0, S);
  float dOuter = dPrint - lipW;
  float outerCov = fillw(dOuter * scale, 0.45) * guard;
  float printCov = fillw(dPrint * scale, 0.42) * guard;
  if (outerCov <= 0.002) return vec4(0.0);

  // Creeping crystalline ice glaze sweeping from heel (-0.7) toward toes (+0.72) as p_freeze animates 0..1.
  float nIce = vnoise(p * 8.5 + vec2(PLAY * 13.1, sideSign * 4.7));
  float nFacet = vnoise(p * 17.5 - vec2(PLAY * 7.3, 3.1));
  float along = clamp((p.x + 0.70) / 1.42, 0.0, 1.0);
  float glazeFront = p_freeze * 1.16 - 0.12 * nIce;
  float frozen = smoothstep(along - 0.14, along + 0.04, glazeFront);

  // Sharp angular ice fracture veins etched inside the frozen sole.
  float crackField = abs(vnoise(p * 11.5 + vec2(3.7, PLAY * 9.2)) - 0.5);
  float crackLine = 1.0 - smoothstep(max(0.025, 0.75 * px), max(0.072, 1.8 * px), crackField);

  // Deep depressed footprint cavity: rich c0 (secondary) interior darkened for cast shadow depth inside snow
  // so every footprint reads with unmistakable bold contrast against the brighter snowbed in toon, pixel, and neon.
  float innerDepth = (1.0 - smoothstep(-0.18, -0.01, dPrint));
  float bevelRim = smoothstep(-0.12, -0.01, dPrint) * (1.0 - smoothstep(-0.01, 0.02, dPrint));
  vec3 deepBase = c0 * mix(0.74, 0.56, S * (0.45 + 0.55 * innerDepth));
  vec3 cavityCol = mix(deepBase, c1, clamp(0.14 + 0.34 * frozen * (0.45 + 0.55 * nFacet) + 0.36 * bevelRim, 0.0, 0.78));
  // Bright crystalline fracture vein + crisp advancing freeze glint.
  float frontSpark = (1.0 - smoothstep(0.0, 0.16, abs(along - glazeFront))) * step(p_freeze, 0.96);
  cavityCol = mix(cavityCol, c2, clamp(frozen * (0.46 * crackLine + 0.24 * bevelRim) + 0.45 * frontSpark, 0.0, 0.88));

  // Compressed snow lip just outside the depressed sole (soft themes).
  float lipPos = 1.0 - smoothstep(0.0, max(lipW, 0.001), max(dPrint, 0.0));
  vec3 lipCol = mix(c1, c2, clamp(0.45 + 0.48 * lipPos, 0.0, 0.92));

  vec3 col = mix(lipCol, cavityCol, printCov);
  // Crisp ink outline on the footprint silhouette in toon, scaled gently on toes so toes stay coloured.
  float inkD = min(dSole * scale, dToes * scale * 1.4);
  col = inked(col, inkD);

  float bodyA = mix(outerCov * (0.5 + 0.5 * printCov) * pow(L, 0.82), printCov, S);
  return vec4(col, clamp(bodyA, 0.0, 1.0));
}`,
});

export const printFrostRime = defineShape({
  name: 'print-frost-rime',
  about:
    'Crisp dendritic creeping frost needles radiating outward from around a footprint ' +
    '(c0 vivid creeping frost veins, c1 crystal needle sheen, c2 bright advancing freeze tips).',
  params: {
    /** How far the frost veins have crept outward, 0..1. */
    spread: 1,
    /** How far the frost has melted back inward from the tips, 0..1. */
    melt: 0,
    /** Branching density and line weight scale, 0.4..1.8. */
    density: 1,
    /** Per-print angular phase offset in turns, 0..1. */
    phase: 0,
    /** 1 for flat/stepped themes; 0 for soft glowing themes. */
    solid: 0,
    /** Advancing freeze-front sparkle strength, 0..1. */
    crackle: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float isPix = step(0.001, PIXEL);
  if (p_melt >= 0.99 || p_spread <= 0.005) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 p = vec2(uv.x * 0.92, uv.y * 1.08);
  float r = length(p);

  float sSeed = fract(PLAY * 15.17 + p_phase * 9.31);
  vec2 nOff = vec2(sSeed * 21.1, fract(sSeed * 6.1) * 17.9);
  float nCoarse = vnoise(p * 4.2 + nOff);
  float nFine = vnoise(p * 11.0 - nOff * 1.3);

  // Integer sector count: fewer crisp spokes in pixel art so tendrils never merge into chunky blocks.
  float rawN = mix(5.0 + 3.2 * p_density, 4.0 + 2.0 * p_density, isPix);
  float N = clamp(floor(rawN + 0.5), 4.0, 11.0);
  float ang = atan(p.y, p.x);
  float secF = (ang / TURN + 0.5 + p_phase) * N;
  float sec = mod(floor(secF), N);
  float secRand = hash21(vec2(sec * 3.17 + 0.5, sSeed * 12.7));
  float uAng = (fract(secF) - 0.5) * (TURN / N);
  float xPerp = r * uAng;

  // Crystalline zig-zag kink along each creeping tendril.
  float kink = (vnoise(p * 8.2 + nOff + 2.3) - 0.5) * 0.068 * smoothstep(0.18, 0.45, r);
  float stemX = xPerp + kink;
  float dMain = abs(stemX);

  float tipLead = 0.14 * (1.0 - smoothstep(0.0, 0.16, dMain));
  float maxR = 0.64 + 0.12 * secRand + 0.09 * nCoarse + tipLead;

  float growR = p_spread * maxR;
  float meltWobble = 0.14 * (nCoarse - 0.5) * p_melt * (1.0 - p_melt);
  float liveR = max(0.0, growR * (1.0 - p_melt) + meltWobble) * step(p_melt, 0.99);
  if (liveR <= max(0.025, 0.9 * px)) return vec4(0.0);

  // Keep the footprint interior clear (especially in pixel art) so frost visibly radiates OUTWARD from each print.
  float innerStart = mix(0.24, 0.34, isPix);
  float innerEnd = mix(0.36, 0.46, isPix);
  float innerMask = smoothstep(innerStart, innerEnd, r);
  float inFront = smoothstep(liveR + 0.015, liveR - 0.04, r);
  float tipTaper = clamp(0.32 + 0.68 * smoothstep(liveR, max(0.0, liveR - 0.24), r), 0.0, 1.0);

  // Crisp toon veins (smooth flat) get slightly bolder weight so they pop on light snow; pixel stays razor-thin 1px.
  float toonBoost = S * (1.0 - isPix);
  float weight = (0.76 + 0.34 * p_density) * (1.0 + 0.65 * toonBoost);

  // Main creeping ice spears.
  float mainW = max(0.017 * weight * (1.16 - 0.42 * r) * tipTaper, mix(0.0035, mix(0.85 * px, 0.56 * px, isPix), S));
  float mainLine = stroke(dMain, mainW) * innerMask;
  float mainHalo = (1.0 - S) * EDGE * 0.42 * halo(max(dMain - mainW * 0.5, 0.0), mainW * 2.4) * innerMask;

  // 50-degree fern-like frost side needles branching off each spear.
  float twigFreq = mix(5.4 + 5.2 * p_density, 3.8 + 3.2 * p_density, isPix);
  float sTwig = r * 0.86 - abs(stemX) * 0.9;
  float twigIdx = floor(sTwig * twigFreq);
  float twigFrac = fract(sTwig * twigFreq) - 0.5;
  float dTwig = abs(twigFrac) / (twigFreq * 1.24);
  float twigSeed = hash21(vec2(mod(twigIdx, 29.0) + sec * 4.1, sSeed * 11.9));
  float sectorHalf = r * (TURN / (N * 2.0));
  float twigReach = min(sectorHalf * 0.9, (0.12 + 0.17 * twigSeed) * (0.45 + 0.68 * r));
  float onTwig = smoothstep(twigReach + 0.012, twigReach - 0.04, abs(stemX)) * smoothstep(innerEnd - 0.04, innerEnd + 0.06, r);
  float twigTaper = 1.0 - 0.52 * clamp(abs(stemX) / max(twigReach, 0.02), 0.0, 1.0);
  float twigW = max(0.012 * weight * twigTaper * tipTaper, mix(0.0028, mix(0.74 * px, 0.48 * px, isPix), S));
  float twigLine = stroke(dTwig, twigW) * onTwig;
  float twigHalo = (1.0 - S) * EDGE * 0.3 * halo(max(dTwig - twigW * 0.5, 0.0), twigW * 2.1) * onTwig;

  float lineSolid = max(mainLine, twigLine);
  float lineGlow = max(mainHalo, twigHalo);
  float guard = 1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y)));

  float cov = clamp(max(lineSolid, lineGlow) * inFront * guard, 0.0, 1.0);
  if (S > 0.5) cov = step(mix(0.34, 0.44, isPix), lineSolid * inFront * guard);
  if (cov <= 0.002) return vec4(0.0);

  // Colour: c0 (accent) crisp creeping frost veins, c1 (primary) side twigs, c2 (core) advancing freeze tips.
  float frontBand = (1.0 - smoothstep(0.0, 0.11, abs(r - liveR + 0.02))) * p_crackle;
  vec3 col = mix(c1, c0, clamp(0.55 + 0.45 * mainLine, 0.0, 1.0));
  float hot = clamp(0.18 * mainLine + 0.62 * frontBand * lineSolid + 0.14 * nFine * mainLine, 0.0, 0.78);
  col = mix(col, c2, hot);
  return vec4(col, cov);
}`,
});
