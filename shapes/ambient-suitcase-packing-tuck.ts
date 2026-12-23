// Custom shapes for ambient.suitcase-packing-tuck: an animated flat-to-folded cotton shirt silhouette
// whose left/right sleeves tuck inward and body folds into thirds, plus a neat multi-layer garment stack.
import { defineShape } from '../core/define.ts';

const BOX_GLSL = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}`;

/** A cotton shirt that starts flat with wide sleeves, tucks each sleeve across the back, then folds in panels. */
export const shirtFold = defineShape({
  name: 'shirt-fold',
  about: 'A cotton shirt folding flat: c0 shirt cloth, c1 tucked sleeves and fold seams, c2 collar and crease highlight.',
  params: {
    /** Left sleeve tuck progress, 0 (spread wide) to 1 (folded neatly across the back). */
    leftTuck: 0,
    /** Right sleeve tuck progress, 0 (spread wide) to 1 (folded neatly across the back). */
    rightTuck: 0,
    /** Body panel fold progress, 0 (full length) to 1 (compact folded rectangle). */
    bodyFold: 0,
    /** Number of body fold panels (2..4). */
    folds: 3,
    /** Pressed fabric crease highlight strength, 0..1.5. */
    gleam: 0.9,
  },
  glsl: `${BOX_GLSL}
vec4 shape(vec2 uv) {
  // Generous margin inside quad so soft halos and spread sleeves never clip the border.
  vec2 q = uv * 1.38;
  float lt = clamp(p_leftTuck, 0.0, 1.0);
  float rt = clamp(p_rightTuck, 0.0, 1.0);
  float bf = clamp(p_bodyFold, 0.0, 1.0);
  float folds = clamp(floor(p_folds + 0.5), 2.0, 4.0);

  // Torso folds cleanly down to match the folded garment layer proportions of shirtStack.
  float targetH = mix(0.21, 0.135, (folds - 2.0) / 2.0);
  float bodyHalfH = mix(0.56, targetH, bf);
  float bodyHalfW = mix(0.38, 0.49, bf);
  float bodyY = mix(0.0, -0.05, bf);
  vec2 qb = q - vec2(0.0, bodyY);

  float dTorso = sdRoundBox(qb, vec2(bodyHalfW, bodyHalfH), 0.055);

  // Soft crew neckline notch at the top of the shirt (closes cleanly when folded flat into a neat rectangle).
  float neckDepth = mix(0.115, 0.025, bf);
  float dNeck = length((qb - vec2(0.0, bodyHalfH + 0.02)) * vec2(0.72, 1.0)) - neckDepth;
  float dBody = -smin(-dTorso, dNeck, 0.03);

  // Left sleeve: swings inward from spread-wide (-0.58) across the back (-0.12) as leftTuck goes 0 -> 1.
  float lAngle = mix(0.46, -0.18, lt);
  float lSpan = mix(0.33, 0.26, lt);
  float lCx = mix(-0.58, -0.12, lt);
  float lCy = bodyY + bodyHalfH - 0.17 - 0.07 * lt;
  vec2 ql = rot2(lAngle) * (q - vec2(lCx, lCy));
  float dLeftOuter = sdRoundBox(ql, vec2(lSpan, 0.14 * (1.0 - 0.12 * bf)), 0.045);

  // Right sleeve: swings inward from spread-wide (+0.58) across the back (+0.12) as rightTuck goes 0 -> 1.
  float rAngle = mix(-0.46, 0.18, rt);
  float rSpan = mix(0.33, 0.26, rt);
  float rCx = mix(0.58, 0.12, rt);
  float rCy = bodyY + bodyHalfH - 0.17 - 0.09 * rt;
  vec2 qr = rot2(rAngle) * (q - vec2(rCx, rCy));
  float dRightOuter = sdRoundBox(qr, vec2(rSpan, 0.14 * (1.0 - 0.12 * bf)), 0.045);

  // Once folded, sleeves tuck neatly inside the torso silhouette.
  float sleeveVis = 1.0 - smoothstep(0.35, 0.85, bf);
  float dSleeves = min(dLeftOuter, dRightOuter);
  float dShape = (sleeveVis > 0.02) ? smin(dBody, dSleeves + (1.0 - sleeveVis) * 0.25, 0.045) : dBody;
  float dUv = dShape / 1.38;

  // Two-tone cloth shading: c0 main cotton, c1 folded sleeve flaps & yoke/crease shadows, c2 crisp crease highlights.
  vec3 col = c0;
  // Subtle collar yoke trim around the neckline.
  float collarRing = (1.0 - smoothstep(0.0, 0.068, abs(dNeck - 0.025))) * step(dBody, 0.01) * (1.0 - 0.7 * bf);
  col = mix(col, c1, collarRing * 0.85);

  // Tucked sleeve flaps crossing over the back of the shirt show in c1 so the tuck reads unmistakably!
  float flapL = fillw(dLeftOuter / 1.38, 0.12) * smoothstep(0.25, 0.85, lt) * (1.0 - 0.72 * bf);
  float flapR = fillw(dRightOuter / 1.38, 0.12) * smoothstep(0.25, 0.85, rt) * (1.0 - 0.72 * bf);
  float flaps = clamp(max(flapL, flapR), 0.0, 1.0);
  col = mix(col, c1, flaps * 0.8);

  // Folded-flap edge seam highlight in c2.
  float seamL = stroke(dLeftOuter / 1.38, 0.018) * smoothstep(0.3, 0.9, lt) * (1.0 - 0.72 * bf);
  float seamR = stroke(dRightOuter / 1.38, 0.018) * smoothstep(0.3, 0.9, rt) * (1.0 - 0.72 * bf);
  col = mix(col, c2, clamp(max(seamL, seamR) * 0.75 * p_gleam, 0.0, 1.0));

  // Crisp horizontal panel fold creases across the shirt body as it folds in halves/thirds/quarters.
  float creaseBand = 0.0;
  float creaseHot = 0.0;
  for (int i = 1; i < 4; i++) {
    float fi = float(i);
    if (fi < folds) {
      float frac = fi / folds;
      float cy = mix(-bodyHalfH, bodyHalfH, frac);
      float dc = abs(qb.y - cy);
      creaseBand = max(creaseBand, (1.0 - smoothstep(0.012, 0.055, dc)));
      creaseHot = max(creaseHot, (1.0 - smoothstep(0.0, 0.024, dc)));
    }
  }
  float foldShow = smoothstep(0.08, 0.65, bf);
  col = mix(col, c1, creaseBand * foldShow * 0.5);
  col = mix(col, c2, clamp(creaseHot * foldShow * 0.85 * p_gleam, 0.0, 1.0));

  // Soft pressed fabric sheen across the upper folded edge.
  float topEdge = smoothstep(bodyHalfH - 0.12, bodyHalfH - 0.01, qb.y) * step(qb.y, bodyHalfH + 0.02);
  col = mix(col, c2, clamp(topEdge * 0.45 * p_gleam, 0.0, 1.0));

  float a = max(fill(dUv), EDGE * 0.32 * halo(max(dUv, 0.0), 0.10));
  return vec4(inked(col, dUv), a);
}`,
});

/** A neat stack of folded shirts sitting on the bed/suitcase floor, compressing softly when a new layer lands. */
export const shirtStack = defineShape({
  name: 'shirt-stack',
  about: 'A neat stack of folded shirts: c0 base cloth layers, c1 alternating accent shirt layers, c2 crisp fold seams.',
  params: {
    /** Number of visible folded layers in the stack (1..6). */
    layers: 3,
    /** Pillow squash compression when a newly folded shirt lands on top, 0..0.7. */
    press: 0,
  },
  glsl: `${BOX_GLSL}
vec4 shape(vec2 uv) {
  // Generous quad margin so halos never touch the border.
  vec2 q = uv * 1.36;
  float count = clamp(floor(p_layers + 0.5), 1.0, 6.0);
  float press = clamp(p_press, 0.0, 0.7);

  // Subtle horizontal widening and vertical settling during pillow compression.
  q.x /= 1.0 + 0.14 * press;
  float layerH = 0.195 * (1.0 - 0.28 * press);
  float halfW = 0.58;
  float baseY = -0.54;

  float dMin = 10.0;
  float hitLayer = 0.0;
  float hitLocalY = 0.0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < count) {
      float cy = baseY + (fi + 0.5) * layerH;
      // Subtle organic stagger so the stack reads as hand-folded garments rather than rigid bricks.
      float jitterX = sin(fi * 2.3 + PLAY * 6.2831853) * 0.024;
      float w = halfW * (1.0 - 0.025 * fi);
      float di = sdRoundBox(q - vec2(jitterX, cy), vec2(w, layerH * 0.52), 0.048);
      if (di < dMin) {
        dMin = di;
        hitLayer = fi;
        hitLocalY = (q.y - cy) / max(layerH * 0.5, 0.01);
      }
    }
  }

  float dUv = dMin / 1.36;
  // Alternate c0 (secondary) and c1 (accent) neatly across layers so each folded garment reads distinctly!
  float isAccent = mod(hitLayer, 2.0);
  vec3 col = mix(c0, c1, isAccent);
  // Subtle rounded-cloth shading from bottom seam to folded top crease of each garment.
  col *= 0.84 + 0.22 * smoothstep(-0.85, 0.65, hitLocalY);
  // Crisp highlight along the upper folded lip of each garment layer.
  float topCrease = smoothstep(0.42, 0.88, hitLocalY);
  col = mix(col, c2, topCrease * 0.36);

  float a = max(fill(dUv), EDGE * 0.30 * halo(max(dUv, 0.0), 0.10));
  return vec4(inked(col, dUv), a);
}`,
});
