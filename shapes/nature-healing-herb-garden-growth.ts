// Healing Herb Garden Growth shapes: an organic multi-clod damp garden soil mound with curved wet sheen,
// an angled plump thyme seed whose coat splits cleanly along one seam to expose a bright fresh edge,
// and a diagonal warm overhead sunlight shaft with tapered cel rays.
import { defineShape } from '../core/define.ts';

/**
 * An organic mound of damp dark garden crumb built from clustered soil clods and side crumbs,
 * catching a glossy wet sheen along its upper crests. Reads as rich soil crumb in soft, toon and pixel.
 */
export const thymeSoilBed = defineShape({
  name: 'thyme-soil-bed',
  about:
    'A damp soil crumb mound of clustered earth clods: c0 rich soil body, c1 wet surface sheen along the upper crests, ' +
    'c2 bright specular moisture glints on the crumb.',
  params: {
    /** Strength and breadth of the wet moisture sheen along the soil crests (0.25..2). */
    sheen: 1,
    /** Open/close scale 0..1: grows and shrinks cleanly to nothing with no ghosting. */
    open: 1,
    /** 1 for flat/opaque themes (fx.look.solid > 0), 0 for soft shaded themes. */
    solid: 0,
  },
  thin: 'open',
  glsl: `
float tsSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 tsOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.002) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = mix(0.22, 1.0, open);
  vec2 q = uv;

  // Clustered organic garden crumb hillock: 4 smooth-blended earth clods + 2 small loose side pebbles.
  float cMain = (length(vec2(q.x / (0.64 * sc), (q.y + 0.14 * sc) / (0.48 * sc))) - 1.0) * 0.44 * sc;
  float cLeft = (length(vec2((q.x + 0.44 * sc) / (0.34 * sc), (q.y + 0.18 * sc) / (0.32 * sc))) - 1.0) * 0.30 * sc;
  float cRight = (length(vec2((q.x - 0.46 * sc) / (0.32 * sc), (q.y + 0.16 * sc) / (0.34 * sc))) - 1.0) * 0.30 * sc;
  float cTopL = (length(vec2((q.x + 0.24 * sc) / (0.28 * sc), (q.y - 0.06 * sc) / (0.26 * sc))) - 1.0) * 0.24 * sc;
  float cTopR = (length(vec2((q.x - 0.25 * sc) / (0.26 * sc), (q.y - 0.04 * sc) / (0.24 * sc))) - 1.0) * 0.24 * sc;

  float mound = tsSmin(cMain, tsSmin(cLeft, cRight, 0.10 * sc), 0.10 * sc);
  mound = tsSmin(mound, tsSmin(cTopL, cTopR, 0.12 * sc), 0.10 * sc);
  // Gently settle the bottom along an undulating earth base line (not a harsh flat cut).
  float baseLine = -0.44 * sc + 0.03 * sc * sin(q.x * 7.0) - q.y;
  mound = max(mound, baseLine);

  // Two small loose soil crumbs resting beside the shoulders of the bed.
  float pL = length((q - vec2(-0.74 * sc, -0.32 * sc)) / vec2(0.11 * sc, 0.085 * sc)) * 0.09 * sc - 0.09 * sc;
  float pR = length((q - vec2(0.75 * sc, -0.30 * sc)) / vec2(0.10 * sc, 0.08 * sc)) * 0.08 * sc - 0.08 * sc;
  float d = min(mound, min(pL, pR));

  float body = fill(d);
  float insideMask = mix(1.0 - smoothstep(-0.01, 0.005, d), body, S);
  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // Layered organic soil-clod shading so earth reads as dark textured damp crumb.
  float crumbTex = 0.5 + 0.5 * sin(q.x * 13.0 + sin(q.y * 10.0) * 1.1) * cos(q.y * 12.0 - q.x * 5.0);
  float depthShade = smoothstep(0.24 * sc, -0.42 * sc, q.y);
  float lowerCrest = smoothstep(-0.02 * sc, -0.26 * sc, q.y + 0.08 * sc * sin(q.x * 5.5));

  vec3 softEarth = mix(c0, c0 * 0.60, depthShade * 0.62 + (1.0 - crumbTex) * 0.24);
  vec3 flatEarth = mix(c0, c0 * 0.72, step(0.52, lowerCrest));
  vec4 col = vec4(mix(softEarth, flatEarth, S), body * step(0.10, open) * quadFade);

  // Curved glossy damp soil sheen hugging the upper clod crests, controlled by p_sheen.
  float sheenAmt = clamp(p_sheen, 0.2, 2.2);
  float crestBand = abs(mound + (0.05 + 0.03 * min(sheenAmt, 1.5)) * sc) - (0.042 + 0.032 * sheenAmt) * sc;
  float sunSlope = smoothstep(-0.18 * sc, 0.16 * sc, q.y - q.x * 0.22) * insideMask;
  float sheenW = max(0.055 * sc * sheenAmt, max(0.9 * px, 1.05 * PIXEL * S));
  float sheenA = max(fillw(crestBand, max(sheenW * 1.5, 0.06)), (1.0 - S) * EDGE * 0.65 * halo(max(crestBand, 0.0), 0.10)) * sunSlope;
  col = tsOver(vec4(c1, clamp(sheenA * mix(0.55 + 0.24 * sheenAmt, 1.0, S), 0.0, 1.0) * open * quadFade), col);

  // Crisp wet moisture glints perched on the left and right upper crumb shoulders in c2 (core).
  float g1 = (length((q - vec2(-0.34 * sc, 0.12 * sc)) / vec2(0.14 * sc, 0.055 * sc)) - 1.0) * 0.06 * sc;
  float g2 = (length((q - vec2(0.32 * sc, 0.08 * sc)) / vec2(0.11 * sc, 0.048 * sc)) - 1.0) * 0.055 * sc;
  float dGlint = min(g1, g2);
  float glintA = max(fillw(dGlint, 0.08), (1.0 - S) * EDGE * 0.6 * halo(max(dGlint, 0.0), 0.07)) * insideMask * clamp(sheenAmt * 0.75, 0.3, 1.0) * open;
  col = tsOver(vec4(c2, clamp(glintA, 0.0, 1.0) * quadFade), col);

  // Soft outer earth rim glow in soft themes.
  float outGlow = (1.0 - S) * EDGE * 0.34 * halo(max(d, 0.0), 0.11) * open * quadFade;
  col = tsOver(col, vec4(c1, outGlow));

  float inkD = d * max(1.0, 0.06 / max(0.08 * sc, 1e-4));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * A plump tilted thyme seed resting in damp crumb: takes up water and swells, then its coat cracks
 * along one curved seam into two parted husk halves, revealing a bright pale fresh edge.
 */
export const thymeSeedCoat = defineShape({
  name: 'thyme-seed-coat',
  about:
    'A swelling thyme seed that splits along one seam: c0 seed coat husk, c1 bright pale fresh split edge, ' +
    'c2 warm sunlit rim and inner coat glow.',
  params: {
    /** Swell progress 0..1: plumps the seed from compact grain to taut swollen teardrop. */
    swell: 0.5,
    /** Split progress 0..1: 0 closed coat, 1 parted husk halves exposing the fresh pale seam. */
    split: 0,
    /** Warm top-edge highlight strength (driven by beamWarmth). */
    warmth: 1,
    /** Open/close scale 0..1: scales cleanly to nothing at start/end. */
    open: 1,
    /** 1 for flat/opaque themes, 0 for soft shaded themes. */
    solid: 0,
  },
  thin: 'open',
  glsl: `
vec4 tscOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float tscSeedSdf(vec2 p, float rScale) {
  // Botanical thyme seed profile: plump rounded crown tapering slightly toward its lower radicle tip.
  float taper = 1.0 + 0.18 * clamp(p.y / max(0.55 * rScale, 0.05), -1.0, 1.0);
  vec2 s = vec2(p.x / max(0.46 * rScale * taper, 0.05), p.y / max(0.60 * rScale, 0.05));
  return (length(s) - 1.0) * 0.48 * rScale;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.002) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float swell = clamp(p_swell, 0.0, 1.0);
  float split = clamp(p_split, 0.0, 1.0);
  float rScale = mix(0.22, 0.72 + 0.28 * swell, open);

  // Rest the seed at a natural botanical tilt (~16 deg) in the damp crumb.
  vec2 q = rot2(-0.26) * uv;

  // Curved organic split seam running slightly off-centre down through the lower pointed end.
  float seamX = 0.03 * rScale + 0.065 * rScale * sin(q.y * 3.6 + 0.4);

  // As split opens 0 -> 1, the two seed coat halves hinge apart smoothly from the upper crown!
  float gap = split * 0.15 * rScale;
  float hinge = split * 0.24;

  vec2 pL = rot2(hinge) * (q - vec2(-gap, 0.02 * split * rScale));
  vec2 pR = rot2(-hinge) * (q - vec2(gap, -0.01 * split * rScale));

  float dSeedL = tscSeedSdf(pL, rScale);
  float dSeedR = tscSeedSdf(pR, rScale);

  // Part each husk cleanly along the curved seam line.
  float cutL = (q.x - (seamX - gap * 0.74));
  float cutR = -(q.x - (seamX + gap * 0.74));
  float dHalfL = max(dSeedL, cutL);
  float dHalfR = max(dSeedR, cutR);

  float dWhole = tscSeedSdf(q, rScale);
  float dHusks = split > 0.02 ? min(dHalfL, dHalfR) : dWhole;

  // Fresh luminous pale inner kernel peeking inside the parted crack!
  float dKernel = tscSeedSdf(q * vec2(1.05, 1.04), rScale * (0.94 + 0.05 * split));
  float crackMouth = abs(q.x - seamX) - (0.02 + 0.165 * split) * rScale;
  float dFresh = max(dKernel, crackMouth);

  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // Paint the fresh pale inner core inside the split crack first (c1 core + c2 accent warm edge).
  float freshA = fill(dFresh) * smoothstep(0.01, 0.12, split) * step(0.12, open);
  float kernelGrad = smoothstep(-0.35 * rScale, 0.35 * rScale, q.y);
  vec3 freshRgb = mix(c1, c2, 0.30 * (1.0 - kernelGrad));
  vec4 col = vec4(freshRgb, freshA * quadFade);

  // Paint the two parted outer seed coat halves (c0 primary with subtle botanical seed coat ribs).
  float huskA = fill(dHusks) * step(0.10, open);
  float huskInside = mix(1.0 - smoothstep(-0.01, 0.005, dHusks), huskA, S);
  float rib = 0.5 + 0.5 * cos((q.x - seamX) * 19.0 / max(rScale, 0.2));
  float topLit = smoothstep(-0.42 * rScale, 0.45 * rScale, q.y - q.x * 0.55);
  vec3 softHusk = mix(c0 * 0.70, c0, 0.42 + 0.48 * topLit + 0.14 * rib);
  softHusk = mix(softHusk, c2, 0.34 * topLit * clamp(p_warmth, 0.4, 1.6));
  vec3 flatHusk = mix(c0 * 0.78, c0, step(0.32, topLit));
  flatHusk = mix(flatHusk, c2, 0.58 * step(0.74, topLit));
  col = tscOver(vec4(mix(softHusk, flatHusk, S), huskA * quadFade), col);

  // Crisp bright pale highlight right along the freshly split seam edges!
  float seamLipW = max((0.028 + 0.024 * split) * rScale, max(0.85 * px, 1.05 * PIXEL * S));
  float dLips = min(abs(cutL), abs(cutR));
  float lipMask = smoothstep(0.02, 0.16, split) * huskInside;
  float lipA = max(stroke(dLips, seamLipW), (1.0 - S) * EDGE * 0.75 * halo(dLips, seamLipW * 2.2)) * lipMask;
  col = tscOver(vec4(c1, clamp(lipA * mix(0.95, 1.0, S), 0.0, 1.0) * quadFade), col);

  // Warm overhead sunlight rim picking out the upper-left edge of the seed coat.
  float rimW = max(0.038 * rScale, max(0.85 * px, 1.05 * PIXEL * S));
  float dOuterRim = abs(dHusks + rimW * 0.5) - rimW * 0.5;
  float sunArc = smoothstep(-0.12, 0.55, q.y - q.x * 0.60);
  float rimA = max(fillw(dOuterRim, 0.12), (1.0 - S) * EDGE * 0.72 * halo(max(dOuterRim, 0.0), 0.09)) * sunArc * clamp(p_warmth * 0.85, 0.35, 1.25) * open;
  col = tscOver(vec4(mix(c2, c1, 0.65), clamp(rimA, 0.0, 1.0) * quadFade), col);

  // Soft outer luminous halo around the freshly split seed in soft themes.
  float dEnv = min(dHusks, dFresh);
  float outHalo = (1.0 - S) * EDGE * (0.36 + 0.34 * split) * halo(max(dEnv, 0.0), 0.14) * open * quadFade;
  col = tscOver(col, vec4(mix(c2, c1, 0.45), outHalo));

  float inkD = dEnv * max(1.0, 0.06 / max(0.08 * rScale, 1e-4));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * Warm diagonal shaft of overhead garden sunlight slanting down from upper-left across the fresh
 * split seed edge. Soft themes draw a glowing fanned light cone with dappled rays; flat themes draw
 * gracefully tapered diagonal sunbeams (never blunt vertical bars).
 */
export const thymeSunShaft = defineShape({
  name: 'thyme-sun-shaft',
  about:
    'A warm slanted shaft of overhead garden sunlight: c0 warm sunbeam cone, c1 bright core sunray, ' +
    'c2 secondary edge shimmer.',
  params: {
    /** Breadth of the diagonal sunbeam cone in uv units (0.30..0.88). */
    width: 0.58,
    /** Open/close visibility 0..1. */
    open: 1,
    /** 1 for flat/opaque themes, 0 for soft volumetric shafts. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 tssOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  float w = p_width * open;
  if (w <= 0.004) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Diagonal shaft slanting cleanly at ~32 deg from upper-left down-right (\ \ \) onto the split seed edge.
  vec2 q = rot2(0.55) * uv;
  float v = clamp((q.y + 0.80) / 1.60, 0.0, 1.0); // 0 bottom near seed, 1 top-left sky source

  // Taper smoothly to a soft point near both ends so flat/pixel rays read as elegant slanted light streaks!
  float env = sin(v * 3.14159265);
  float softConeW = w * mix(0.40, 0.78, v);
  float endCap = abs(q.y) - 0.76;
  float dBeam = max(abs(q.x) - softConeW, endCap);

  float quadFade = 1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y)));
  float vertFade = smoothstep(-0.82, -0.30, q.y) * (1.0 - smoothstep(0.25, 0.84, q.y));

  // Three gracefully tapered diagonal light streaks (staggered lengths & widths, widest in middle, pointed tips).
  float r1W = max(w * 0.16 * env, max(0.8 * px, 0.95 * PIXEL * S));
  float r2W = max(w * 0.11 * env, max(0.75 * px, 0.90 * PIXEL * S));
  float r3W = max(w * 0.09 * env, max(0.75 * px, 0.90 * PIXEL * S));

  float dR1 = max(abs(q.x + 0.02 * w) - r1W, abs(q.y - 0.04) - 0.68);
  float dR2 = max(abs(q.x - 0.34 * w) - r2W, abs(q.y - 0.12) - 0.52);
  float dR3 = max(abs(q.x + 0.36 * w) - r3W, abs(q.y + 0.04) - 0.48);

  // Soft themes: glowing warm volumetric cone + bright core sun streaks.
  float softConeA = max(fill(dBeam), EDGE * 0.55 * halo(max(dBeam, 0.0), 0.16)) * 0.40 * vertFade * open;
  float dAllRays = min(dR1, min(dR2, dR3));
  float softRaysA = max(fillw(dAllRays, max(w * 0.26, 0.08)), EDGE * 0.65 * halo(max(dAllRays, 0.0), 0.10)) * 0.68 * vertFade * open;

  // Flat themes: crisp floating tapered cel sunbeams (only drawn where taper exceeds ~1 pixel).
  float flat1 = fillw(dR1, 0.08) * step(max(0.85 * px, 0.95 * PIXEL), w * 0.16 * env) * step(0.14, open);
  float flat2 = fillw(dR2, 0.08) * step(max(0.85 * px, 0.95 * PIXEL), w * 0.11 * env) * step(0.14, open);
  float flat3 = fillw(dR3, 0.08) * step(max(0.85 * px, 0.95 * PIXEL), w * 0.09 * env) * step(0.14, open);

  vec4 col = vec4(0.0);
  col = tssOver(vec4(mix(c0, c2, 0.25), mix(softConeA, max(flat2, flat3), S) * quadFade), col);
  col = tssOver(vec4(mix(c0, c1, 0.72), mix(softRaysA, flat1, S) * quadFade), col);

  return vec4(col.rgb, clamp(col.a, 0.0, 1.0));
}`,
});
