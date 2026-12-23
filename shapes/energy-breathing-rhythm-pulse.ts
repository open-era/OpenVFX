// Shapes for Breathing Rhythm Pulse:
// 1. hempTrainingMat: rounded-square woven hemp tatami mat with basket-weave fibre texture.
// 2. hempMatBorder: stitched cloth/rope border trim framing the mat and warming as rings arrive.
// 3. breathRhythmRings: concentric luminous breath rings rising from centre and fading at the border.
// 4. matCenterMedallion: subtle stitched centre focus mark breathing in time with each new ring.
import { defineShape } from '../core/define.ts';

/** Woven hemp training mat with criss-cross basket-weave fibres subtly lit by expanding breath rings. */
export const hempTrainingMat = defineShape({
  name: 'hemp-training-mat',
  about: 'A rounded-square woven hemp training mat with basket-weave fibre texture and subtle corner stitches.',
  params: {
    weave: 1,
    ringCount: 2,
    phase: 0,
    open: 1,
    solid: 0,
  },
  glsl: `
float brpRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.04) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 p = uv / max(op, 0.1);
  float halfS = 0.74;
  float d = brpRoundBox(p, vec2(halfS, halfS), 0.09);
  float on = step(mix(1e-4, 0.65 * px, S), halfS * op);
  float a = max(fillw(d, 0.22), (1.0 - S) * EDGE * 0.24 * halo(max(d, 0.0), 0.07)) * on;
  if (a < 0.002) return vec4(c0, 0.0);

  // Bold criss-cross woven hemp tatami basket-weave texture (alternating horizontal & vertical strand tiles).
  float freq = mix(4.5, 7.5, clamp(p_weave * 0.5, 0.0, 1.0));
  vec2 cell = floor(p * freq);
  vec2 f = fract(p * freq);
  float parity = mod(cell.x + cell.y, 2.0);
  // Crisp twin woven fibre ribs inside each alternating basket-weave square.
  float across = parity < 0.5 ? f.y : f.x;
  float along = parity < 0.5 ? f.x : f.y;
  float rib = 0.5 + 0.5 * sin(across * 6.2831853 * 2.0 - 1.5707963);
  float pillow = sin(along * 3.14159265);
  float strand = mix(rib * pillow, step(0.32, rib * pillow), S * 0.65);
  float weaveContrast = clamp(0.24 + 0.34 * clamp(p_weave, 0.3, 1.85), 0.0, 0.78);
  vec3 matC = mix(c0, mix(c0, c1, 0.52), strand * weaveContrast);

  // Subtle tatami seam lines dividing the mat into calm architectural panels.
  float seamW = max(0.015, 0.75 * PIXEL * S);
  float dSeam = min(abs(p.x - 0.36), abs(p.x + 0.36));
  float seamMask = stroke(dSeam, seamW) * step(abs(p.y), halfS - 0.06);
  matC = mix(matC, c2, seamMask * 0.32);

  // Gentle warm catchlight on the hemp weave right beneath the passing breath rings!
  float r = length(p);
  float rn = clamp((r - 0.06) / 0.66, 0.0, 1.0);
  float nRings = max(1.0, floor(p_ringCount + 0.5));
  float wPhase = fract(rn * nRings - p_phase * nRings);
  float waveLit = exp(-pow(min(wPhase, 1.0 - wPhase) * 6.0, 2.0)) * (1.0 - smoothstep(0.75, 1.0, rn));
  matC = mix(matC, c1, clamp(waveLit * 0.30, 0.0, 0.5));

  // Soft edge shading near the mat perimeter so the stitched border frames it crisply.
  float edgeShade = smoothstep(0.45, 0.74, max(abs(p.x), abs(p.y)));
  matC = mix(matC, mix(c0, c2, 0.35), edgeShade * 0.24);

  float inkD = d * max(1.0, 0.14 / max(halfS * op, 1e-4));
  return vec4(inked(matC, inkD), clamp(a * mix(0.74, 1.0, S), 0.0, 1.0));
}`,
});

/** Stitched cloth/rope border framing all four edges of the hemp training mat. */
export const hempMatBorder = defineShape({
  name: 'hemp-mat-border',
  about: 'Woven cloth border trim around the hemp training mat that warms softly as each breath ring reaches the edge.',
  params: {
    width: 0.056,
    edgeGlow: 0.5,
    open: 1,
    solid: 0,
  },
  thin: 'width',
  glsl: `
float brpBorderBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.04) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 p = uv / max(op, 0.1);
  float w = p_width * mix(1.0, op, S);
  float wDraw = max(w, 0.95 * PIXEL * S);
  float on = step(mix(1e-4, 0.65 * px, S), w);

  float halfS = 0.75;
  float dBox = brpBorderBox(p, vec2(halfS, halfS), 0.095);
  float dRim = abs(dBox) - wDraw * 0.5;
  // Four stitched corner binding tabs framing the dojo hemp mat corners!
  vec2 ap = abs(p);
  float dCorner = max(brpBorderBox(p, vec2(halfS + wDraw * 0.52, halfS + wDraw * 0.52), 0.1), 0.52 - min(ap.x, ap.y));
  float dAll = min(dRim, dCorner);
  float a = max(fillw(dAll, 0.22), (1.0 - S) * EDGE * 0.48 * halo(max(dAll, 0.0), w * 1.45 + 0.02)) * on;
  if (a < 0.002) return vec4(c0, 0.0);

  // Stitched rope binding notches along the border perimeter.
  float perim = (abs(p.x) > abs(p.y)) ? p.y : p.x;
  float stitch = (1.0 - smoothstep(0.05, 0.18, abs(fract(perim * 8.0) - 0.5)));
  vec3 col = mix(c0, c2, stitch * 0.36);

  // Subtle warm catch-glow along the inner border edge as each expanding breath ring arrives!
  float innerLip = smoothstep(wDraw * 0.35, -wDraw * 0.45, dBox);
  col = mix(col, c1, clamp(innerLip * (0.24 + 0.58 * clamp(p_edgeGlow, 0.0, 1.0)), 0.0, 0.88));

  float inkD = dAll * max(1.0, 0.24 / max(wDraw * op, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/** Concentric luminous breath rings expanding from centre toward the mat border and fading cleanly there. */
export const breathRhythmRings = defineShape({
  name: 'breath-rhythm-rings',
  about: 'Concentric pale rings of light rising from the mat centre, swelling outward and fading at the border.',
  params: {
    rings: 2,
    phase: 0,
    swell: 1,
    soft: 1,
    open: 1,
    solid: 0,
  },
  glsl: `
vec4 brpROver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.04) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 p = uv / max(op, 0.1);
  float r = length(p);
  float nRings = clamp(floor(p_rings + 0.5), 1.0, 5.0);
  float swell = clamp(p_swell, 0.3, 1.85);
  float soft = clamp(p_soft, 0.35, 1.9);

  vec4 col = vec4(c0, 0.0);
  // Keep multi-ring stacks delicate and serene (never blowing out into a bright white sheet).
  float crowd = 1.0 / sqrt(max(1.0, nRings * 0.55));
  // Bounded fixed loop (at most 5 rings -> WGSL portable & fast!).
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < nRings) {
      // Staggered progress 0..1 from centre (r = 0.07) to mat border (r = 0.70), offset +0.25 so ring 1 is visible at u=0.
      float prog = fract(p_phase + 0.25 + fi / nRings);
      // Smooth ease-out expansion so the ring rises briskly from centre and slows gently near the border.
      float eProg = 1.0 - (1.0 - prog) * (1.0 - prog);
      float ringR = mix(0.07, 0.71, eProg);

      // Breath envelope: swells cleanly in the middle, fades/thins smoothly to 0 as it reaches the border!
      float rise = smoothstep(0.0, 0.22, prog);
      float fadeOut = 1.0 - smoothstep(0.54, 0.98, prog);
      float env = rise * fadeOut;

      float baseW = (0.030 + 0.036 * swell) * crowd * (0.42 + 0.78 * env) * mix(1.0, op, S);
      float wDraw = max(baseW, 1.0 * PIXEL * S);
      float on = step(mix(1e-4, max(0.015, 0.65 * px), S), baseW) * step(0.03, env);

      float d = abs(r - ringR) - wDraw * 0.5;
      float coreCov = fillw(d, 0.22);
      float haloR = min(0.19, (0.044 + 0.064 * soft) * crowd * (0.55 + 0.45 * swell));
      float glowCov = (1.0 - S) * EDGE * 0.65 * crowd * halo(max(d, 0.0), haloR) * env;

      float a = max(coreCov * mix(0.52 + 0.44 * env, 1.0, S), glowCov) * on;
      // Pale luminous c1 heart framed by c0 primary and c2 outer halo shoulder for crisp contrast on light & dark!
      float hot = smoothstep(wDraw * 0.58, 0.0, abs(r - ringR));
      vec3 ringC = mix(mix(c2, c0, 0.7), c1, clamp(hot * (0.52 + 0.34 * env), 0.0, 0.88));
      float inkD = d * max(1.0, 0.26 / max(wDraw * op, 1e-4));
      vec4 layer = vec4(inked(ringC, inkD), clamp(a, 0.0, 1.0));
      col = brpROver(layer, col);
    }
  }
  return col;
}`,
});

/** Calm stitched centre focus medallion that pulses gently on each breath count. */
export const matCenterMedallion = defineShape({
  name: 'mat-center-medallion',
  about: 'A small stitched centre focus medallion on the hemp mat that breathes gently as each new ring starts.',
  params: {
    pulse: 0.5,
    open: 1,
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.04) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 p = uv / max(op, 0.1);
  float r = length(p);
  float beat = clamp(p_pulse, 0.0, 1.0);
  float rad = (0.095 + 0.032 * beat);
  float on = step(mix(1e-4, 0.65 * px, S), rad * op);

  // Inner luminous focus disc & thin concentric outer compass ring with 4 cardinal ticks.
  float dDisc = r - rad * 0.58;
  float dRing = abs(r - rad) - max(0.016, 0.85 * PIXEL * S);
  float tickA = max(abs(p.y) - max(0.012, 0.7 * PIXEL * S), max(rad * 1.05 - abs(p.x), abs(p.x) - rad * 1.48));
  float tickB = max(abs(p.x) - max(0.012, 0.7 * PIXEL * S), max(rad * 1.05 - abs(p.y), abs(p.y) - rad * 1.48));
  float dAll = min(min(dDisc, dRing), min(tickA, tickB));

  float a = max(fillw(dAll, 0.18), (1.0 - S) * EDGE * 0.65 * halo(max(dAll, 0.0), 0.085)) * on;
  vec3 col = mix(c1, c0, clamp(0.45 + 0.55 * fillw(dDisc, 0.16) * (0.5 + 0.5 * beat), 0.0, 1.0));
  col = mix(col, c2, fillw(min(tickA, tickB), 0.14) * 0.65);

  float inkD = dAll * max(1.0, 0.22 / max(rad * op, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
