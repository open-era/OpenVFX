// Custom WGSL-portable shapes for ambient.pencil-slat-grooving:
// - cedarSlat: pale cedar slat resting on the bench with bold wood grain that turns smooth and bright behind the plane blade.
// - handPlane: classic woodworking hand plane with heavy sole, angled steel cutting iron, brass lever cap, knob, and tote.
// - slatGloss: travelling diagonal polish sheen sweeping across the freshly planed cedar surface.
import { defineShape } from '../core/define.ts';

/** Pale cedar slat with prominent bevelled top face, wood grain lines, and live planed-smooth brightness transition. */
export const cedarSlat = defineShape({
  name: 'cedar-slat-board',
  about: 'A horizontal pale cedar slat that transitions from rough grain (c0) to bright planed wood (c1/c2) behind cutX.',
  params: {
    /** Plane blade progress across the slat from left (-1) to right (+1), in 0..1. */
    cut: 0,
    /** Polish glow brightness on the freshly planed surface, 0.3..1.8. */
    sheen: 1,
    /** Per-play random grain offset in 0..1. */
    phase: 0,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 slatOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float slatRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float cutPos = mix(-0.76, 0.76, clamp(p_cut, 0.0, 1.0));
  float sh = clamp(p_sheen, 0.2, 2.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Perspective plank inset cleanly inside quad so soft-theme outer halo never touches quad edges.
  float dPlank = slatRoundBox(uv, vec2(0.76, 0.48), 0.07);
  float plankA = fill(dPlank);

  // Soft warm bounce light beneath the freshly planed slat in soft themes.
  float planedSide = smoothstep(cutPos + 0.06, cutPos - 0.06, uv.x);
  float glowA = (1.0 - S) * EDGE * 0.36 * clamp(p_cut * 1.4, 0.18, 1.0) * halo(max(dPlank, 0.0), 0.16);
  vec4 col = vec4(mix(c1, c2, 0.42 * planedSide), glowA);

  // Expressive horizontal cedar wood grain waves along the slat.
  float warp = 0.07 * sin(uv.x * 5.0 + p_phase * 6.2831853);
  float grainWave = sin((uv.y + warp) * 24.0 + 1.5 * sin(uv.x * 2.5 + p_phase * 4.1));
  float grain = 0.5 + 0.5 * grainWave;
  float grainBand = mix(grain, step(0.55, grain), S * 0.78);

  float bevelY = -0.05;
  float topMask = mix(smoothstep(bevelY - 0.03, bevelY + 0.03, uv.y), step(bevelY, uv.y), S);

  // Unplaned top face: deeper matte unplaned cedar c0 with distinct rough grain streaks.
  vec3 roughTop = mix(c0, c1, 0.16 + 0.22 * grainBand);
  // Freshly planed top face: silky smooth bright cedar c1 lifted toward radiant core c2.
  float smoothCenter = 1.0 - abs(uv.y - 0.21) * 2.6;
  vec3 brightTop = mix(c1, c2, clamp(0.32 + 0.30 * sh * clamp(smoothCenter, 0.0, 1.0) + 0.10 * grainBand, 0.0, 0.94));

  float cutMask = mix(smoothstep(cutPos + 0.04, cutPos - 0.04, uv.x), step(uv.x, cutPos), S);
  vec3 topCol = mix(roughTop, brightTop, cutMask);

  // Crisp bright freshly-cut shaving seam right under the plane iron.
  float cutSeam = (1.0 - smoothstep(0.0, max(0.048, 1.6 * px), abs(uv.x - cutPos))) * step(0.02, p_cut) * step(p_cut, 0.98);
  topCol = mix(topCol, c2, cutSeam * 0.82);

  // Front vertical edge thickness of the cedar slat: rich deep c0 wood tone with fine grain lines.
  vec3 sideCol = mix(c0, c1, 0.12 + 0.16 * grainBand + 0.10 * cutMask);
  // Chamfered bright bevel edge separating top face from front thickness face.
  float dChamfer = abs(uv.y - bevelY);
  float chamferLine = 1.0 - smoothstep(0.0, max(0.038, 1.4 * px), dChamfer);

  vec3 plankCol = mix(sideCol, topCol, topMask);
  plankCol = mix(plankCol, mix(c1, c2, 0.6 * cutMask + 0.25), chamferLine * 0.78);

  col = slatOver(vec4(inked(plankCol, dPlank), plankA), col);
  return col;
}`,
});

/** Woodworking hand plane with cast sole, angled steel cutting iron, brass lever cap, front knob, and curved rear tote. */
export const handPlane = defineShape({
  name: 'cedar-hand-plane',
  about: 'A bold woodworking hand plane facing +x: c0 wooden body & tote, c1 gleaming steel blade & brass cap, c2 cast iron sole.',
  params: {
    /** Blade gleam intensity when cutting wood, 0..1.5. */
    bite: 1,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 planeOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float planeBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float planeSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float bt = clamp(p_bite, 0.0, 1.5);

  // 1. Sturdy cast-iron sole & side cheeks riding flush along bottom (y = -0.66..-0.14).
  float dSole = planeBox(uv - vec2(0.0, -0.44), vec2(0.86, 0.21), 0.08);
  float dCheek = planeBox(uv - vec2(0.02, -0.24), vec2(0.70, 0.16), 0.09);
  float dBase = min(dSole, dCheek);

  // 2. Broad angled steel plane iron (blade) + brass lever cap emerging from the throat at ~48 deg.
  float dBlade = planeSeg(uv, vec2(0.08, -0.42), vec2(-0.24, 0.54), 0.125);
  float dCap = planeSeg(uv, vec2(0.18, -0.26), vec2(-0.06, 0.30), 0.105);

  // 3. Rounded wooden front knob (bun) at the toe (+x).
  float dKnobStem = planeSeg(uv, vec2(0.56, -0.22), vec2(0.56, 0.08), 0.085);
  float dKnobBall = (length((uv - vec2(0.56, 0.19)) / vec2(0.18, 0.17)) - 1.0) * 0.17;
  float dKnob = min(dKnobStem, dKnobBall);

  // 4. Classic curved wooden rear tote handle at the heel (-x).
  float dTote1 = planeSeg(uv, vec2(-0.56, -0.24), vec2(-0.74, 0.28), 0.12);
  float dTote2 = planeSeg(uv, vec2(-0.74, 0.28), vec2(-0.52, 0.50), 0.11);
  float dTote = min(dTote1, dTote2);

  float dWood = min(dKnob, dTote);
  float dAll = min(min(dBase, dWood), min(dBlade, dCap));

  // Soft active rim halo kept cleanly inside quad edges in soft themes.
  float haloA = (1.0 - S) * EDGE * 0.36 * halo(max(dAll, 0.0), 0.11);
  vec4 col = vec4(mix(c0, c1, 0.45), haloA);

  // Steel cutting iron behind lever cap.
  float bladeA = fillw(dBlade, 0.45);
  float bladeGleam = smoothstep(-0.2, 0.45, uv.y) * (0.45 + 0.35 * bt);
  vec3 bladeC = mix(c2, c1, clamp(0.45 + bladeGleam, 0.0, 1.0));
  col = planeOver(vec4(inked(bladeC, dBlade), bladeA), col);

  // Wooden front knob and curved rear tote handle in vibrant c0 with warm top highlight.
  float woodA = fillw(dWood, 0.45);
  vec3 woodC = mix(c0, c1, 0.28 * smoothstep(-0.1, 0.45, uv.y));
  col = planeOver(vec4(inked(woodC, dWood), woodA), col);

  // Brass lever cap over blade.
  float capA = fillw(dCap, 0.42);
  vec3 capC = mix(c0, c1, 0.56 + 0.22 * bt);
  col = planeOver(vec4(inked(capC, dCap), capA), col);

  // Solid cast-iron sole & side cheek in c2 with bright bevelled sole bottom & warm body accent.
  float baseA = fill(dBase);
  float soleBottom = (1.0 - smoothstep(-0.62, -0.48, uv.y));
  vec3 baseC = mix(c2, c0, 0.42 * smoothstep(-0.52, -0.14, uv.y));
  baseC = mix(baseC, c1, soleBottom * (0.42 + 0.24 * bt));
  col = planeOver(vec4(inked(baseC, dBase), baseA), col);

  // Bright blade-bite glint right where the iron peels the cedar at the throat sole.
  float dBite = (length((uv - vec2(0.08, -0.58)) / vec2(0.22, 0.09)) - 1.0) * 0.09;
  float biteA = max(fillw(dBite, 0.25), (1.0 - S) * EDGE * 0.65 * halo(max(dBite, 0.0), 0.14)) * step(0.1, bt);
  col = planeOver(vec4(c1, clamp(biteA * 0.88, 0.0, 1.0)), col);
  return col;
}`,
});

/** Diagonal glossy light sweep gliding across the freshly planed cedar slat face. */
export const slatGloss = defineShape({
  name: 'cedar-slat-gloss',
  about: 'A diagonal glossy highlight sweep across a newly planed slat: c0 bright core gleam, c1 cedar tint, c2 warm accent edge.',
  params: {
    /** Sweep position across the slat, 0..1. */
    sweep: 0.5,
    /** Width and intensity of the glossy sweep band, 0.3..1.8. */
    strength: 1,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
float glossBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float st = clamp(p_strength, 0.15, 2.0);
  float posX = mix(-0.86, 0.86, clamp(p_sweep, 0.0, 1.0));
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Mask strictly to the broad top planed face of the cedar slat.
  float dFace = glossBox(uv - vec2(0.0, 0.21), vec2(0.74, 0.23), 0.05);
  float faceMask = fillw(dFace, 0.35);

  // Diagonal primary gleam bar + slim trailing companion bar.
  float diag = (uv.x - posX) - (uv.y - 0.21) * 0.68;
  float bandW = max(0.11 * (0.55 + 0.45 * st), 1.6 * px);
  float dMain = abs(diag) - bandW;
  float dSub = abs(diag + bandW * 2.0) - bandW * 0.4;

  float mainA = max(fillw(dMain, 0.35), (1.0 - S) * EDGE * 0.72 * halo(max(dMain, 0.0), bandW * 2.1));
  float subA = max(fillw(dSub, 0.25), (1.0 - S) * EDGE * 0.45 * halo(max(dSub, 0.0), bandW * 1.4));
  float a = max(mainA, subA * 0.78) * faceMask;

  float endFade = (1.0 - smoothstep(0.58, 0.82, abs(posX)));
  a *= mix(endFade, step(0.12, endFade), S);

  vec3 rgb = mix(mix(c2, c1, 0.5), c0, clamp(mainA * 0.88 + 0.12, 0.0, 1.0));
  return vec4(rgb, clamp(a * mix(0.92, 0.96, S), 0.0, 1.0));
}`,
});
