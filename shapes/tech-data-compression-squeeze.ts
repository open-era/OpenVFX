// Shapes for tech.data-compression-squeeze (Platen drop on the squash tile):
// 1. compressionTileSlab: wide striped data slab on a machined anvil bed that squashes & folds inward into a dense square tile.
// 2. hydraulicPlaten: heavy beveled flat compression platen with bolted hydraulic rams & hot contact face.
//
// Both shapes keep generous inner margin inside [-1, 1] so halos never clip against quad edges.
import { defineShape } from '../core/define.ts';

/**
 * Striped data slab that compresses from a wide loose block into a dense folded square tile.
 * c0 = striped data blocks & compressed tile face (primary), c1 = structural troughs & anvil bed (secondary), c2 = inward fold creases & knock sheen (accent).
 */
export const compressionTileSlab = defineShape({
  name: 'compression-tile-slab',
  about:
    'A wide striped data slab resting on a press bed that squashes and folds its edge lines inward into a dense, gleaming square tile.',
  params: {
    /** Current half-width inside uv space (0.12..0.76). */
    halfW: 0.72,
    /** Current half-height inside uv space (0.12..0.64). */
    halfH: 0.34,
    /** Compression progress 0 (wide loose slab) .. 1 (dense square tile). */
    squeeze: 0,
    /** Number of striped fold bands across the slab (2..6). Rounded to integer. */
    folds: 4,
    /** Contrast & brightness of the stripes and fold seam creases. */
    contrast: 1,
    /** Flash/sheen pulse on impact & settle knock (0..1). */
    knock: 0,
    /** Reveal/exit scale envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
  },
  thin: '',
  glsl: `
float dcRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 dcOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float sq = clamp(p_squeeze, 0.0, 1.0);
  float nFolds = clamp(floor(p_folds + 0.5), 2.0, 6.0);
  float contrast = clamp(p_contrast, 0.2, 2.0);
  float knock = clamp(p_knock, 0.0, 1.0);

  // Anchor the slab bottom cleanly on the machined press anvil bed at y = -0.56.
  float hw = max(0.05, p_halfW * open);
  float hh = max(0.05, p_halfH * open);
  float baseY = -0.56;
  vec2 p = vec2(uv.x, uv.y - (baseY + hh));

  // Subtle machined press anvil base plate welded cleanly beneath the slab (recedes cleanly with open).
  float bedHW = max(hw + 0.08 * open, 0.36 * open);
  float bedHH = 0.052 * open;
  float dBed = dcRoundBox(vec2(uv.x, uv.y - (baseY - bedHH + 0.016 * open)), vec2(bedHW, bedHH), 0.014 * open);
  float bedFill = fillw(dBed, 0.14) * smoothstep(0.02, 0.14, open);
  float bedTopRim = (1.0 - smoothstep(0.0, 0.04, abs(uv.y - baseY))) * step(abs(uv.x), bedHW);
  vec3 bedCol = mix(c1, c2, clamp(bedTopRim * (0.45 + 0.45 * knock), 0.0, 0.90));
  vec4 outCol = vec4(inked(bedCol, dBed), bedFill);

  // Corner radius tightens subtly as the loose slab packs into a crisp dense square tile.
  float rad = mix(0.055, 0.032, sq) * open;
  float dBox = dcRoundBox(p, vec2(hw, hh), rad);
  float body = fill(dBox) * smoothstep(0.02, 0.12, open);

  // Normalised local coordinates inside the slab/tile: lx in [-1, 1], ly in [-1, 1].
  float lx = p.x / max(hw, 0.01);
  float ly = p.y / max(hh, 0.01);

  // Alternating vertical data-block stripes that compress tightly together as squeeze -> 1!
  float stripePhase = abs(lx) * nFolds;
  float stripeCell = fract(stripePhase);
  float stripeFill = smoothstep(0.46, 0.54, stripeCell);
  // Crisp vertical fold seam lines between each fold panel.
  float seamDist = min(stripeCell, 1.0 - stripeCell) * (hw / max(nFolds, 1.0));
  float seamLine = (1.0 - smoothstep(0.005, 0.024, seamDist)) * step(abs(lx), 0.96) * step(abs(ly), 0.90);

  // Horizontal compression rib lines that intensify as the platen presses down.
  float hRibDist = abs(fract((ly * 0.5 + 0.5) * (2.0 + 2.0 * sq)) - 0.5) * hh;
  float hRib = (1.0 - smoothstep(0.006, 0.026, hRibDist)) * (0.28 + 0.72 * sq) * step(abs(lx), 0.92);

  // Corner fold brackets & dense centre stamp seal that lock in cleanly as the tile packs square.
  float cornerDist = max(abs(lx), abs(ly));
  float innerBevel = smoothstep(0.74, 0.86, cornerDist) * step(cornerDist, 0.96);
  float centerSeal = fillw(dcRoundBox(p, vec2(hw * 0.34, hh * 0.34), 0.018 * open), 0.12) * smoothstep(0.45, 0.95, sq);

  float topSheen = smoothstep(0.45, 0.95, ly) * 0.45;
  float sweepSheen = exp(-pow(abs((lx - (1.0 - 2.0 * knock)) * 2.8), 2.0)) * knock * 0.75;

  // ---- Colour composition using c0 (primary), c1 (secondary), c2 (accent)
  float stripeMix = mix(0.32, 0.92, clamp(stripeFill * (0.55 + 0.45 * contrast), 0.0, 1.0));
  vec3 col = mix(c1, c0, stripeMix);
  col = mix(col, c0, clamp(centerSeal * 0.55 + topSheen * 0.35, 0.0, 0.75));
  float accentAmt = clamp(
    seamLine * (0.48 + 0.44 * contrast)
    + hRib * 0.42 * contrast
    + innerBevel * (0.36 + 0.46 * sq)
    + sweepSheen
    + knock * 0.38,
    0.0,
    0.96
  );
  col = mix(col, c2, accentAmt);

  float rim = stroke(dBox, 0.022);
  col = mix(col, c2, rim * 0.65);

  float edgeGuard = (1.0 - smoothstep(0.72, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.96, abs(uv.y)));
  float softHalo = (1.0 - S) * EDGE * (0.42 + 0.48 * knock + 0.25 * sq) * halo(max(dBox, 0.0), 0.14) * edgeGuard;

  vec3 flatCol = inked(col, dBox);
  vec3 slabRgb = mix(mix(c2, col, clamp(body * 1.1, 0.0, 1.0)), flatCol, S);
  float slabAlpha = mix(max(body, softHalo), body, S);

  outCol = dcOver(vec4(slabRgb, slabAlpha), outCol);
  return vec4(outCol.rgb, clamp(outCol.a, 0.0, 1.0));
}
`,
});

/**
 * Heavy flat compression platen with twin hydraulic guide pistons bolted solidly to the platen plate.
 * c0 = heavy platen chassis (secondary), c1 = beveled shoulder & guide pistons (primary), c2 = glowing bottom contact face (core / accent).
 */
export const hydraulicPlaten = defineShape({
  name: 'hydraulic-platen',
  about:
    'A heavy flat compression press platen with bolted twin hydraulic rams and a bright glowing underside contact face.',
  params: {
    /** Platen half-width inside uv space (0.35..0.72). */
    halfW: 0.66,
    /** Contact glow pulse at impact (0..1). */
    heat: 0,
    /** Reveal/retract envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
  },
  thin: '',
  glsl: `
float plRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.025) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float heat = clamp(p_heat, 0.0, 1.0);
  float hw = max(0.18, p_halfW);

  // Uniformly scale the whole platen+ram assembly toward its bottom contact face (uv.y = -0.33) as open -> 0
  // so pistons and manifold cap stay 100% bolted to the plate with zero detached stubs!
  float invOpen = 1.0 / max(open, 0.05);
  vec2 q = vec2(uv.x / mix(0.42, 1.0, open), (uv.y + 0.33) * invOpen - 0.33);

  // Flat heavy press plate: bottom at q.y = -0.33, top at q.y = +0.05.
  float dPlate = plRoundBox(vec2(q.x, q.y + 0.14), vec2(hw, 0.19), 0.032);
  // Upper beveled manifold block bolted directly onto q.y = +0.05..+0.25.
  float dCap = plRoundBox(vec2(q.x, q.y - 0.13), vec2(hw * 0.72, 0.12), 0.028);
  // Twin vertical hydraulic pistons bolted solidly into the manifold (q.y = +0.20..+0.64).
  float pistonX = hw * 0.44;
  float dPistons = plRoundBox(vec2(abs(q.x) - pistonX, q.y - 0.42), vec2(0.072, 0.22), 0.018);

  float dAll = min(min(dPlate, dCap), dPistons);
  // Scale distance back into uv units for clean anti-aliasing & ink outlines.
  float dUv = dAll * open;
  if (dUv > 0.24) return vec4(0.0);

  float body = fill(dUv) * smoothstep(0.025, 0.14, open);

  // Hot underside contact lip right along the bottom edge of the platen (q.y = -0.33).
  float contactLip = (1.0 - smoothstep(0.0, 0.11, abs(q.y + 0.33))) * step(abs(q.x), hw * 0.98);
  float capArea = fillw(dCap * open, 0.12);
  float pistonArea = fillw(dPistons * open, 0.12);
  float notch = (1.0 - smoothstep(0.006, 0.026, abs(q.y - 0.13))) * capArea * step(abs(q.x), hw * 0.56);

  // Colouring: c0 (secondary heavy body), c1 (primary pistons & beveled manifold), c2 (hot contact underside).
  vec3 col = c0;
  col = mix(col, c1, clamp(capArea * 0.58 + pistonArea * 0.80, 0.0, 0.85));
  col = mix(col, c2, clamp(contactLip * (0.55 + 0.45 * heat) + notch * 0.65, 0.0, 0.96));

  float edgeGuard = (1.0 - smoothstep(0.72, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.96, abs(uv.y)));
  float dLip = plRoundBox(vec2(q.x, q.y + 0.33), vec2(hw * 0.92, 0.028), 0.01) * open;
  float softHalo = (1.0 - S) * EDGE * (0.45 + 0.55 * heat) * halo(max(dLip, 0.0), 0.16) * edgeGuard;

  vec3 flatCol = inked(col, dUv);
  vec3 finalRgb = mix(mix(c2, col, clamp(body * 1.1, 0.0, 1.0)), flatCol, S);
  float finalAlpha = mix(max(body, softHalo), body, S);

  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});
