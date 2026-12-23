// Shapes for the Dart Foam Dent (`impact.foam-dart-dent`):
// 1. `foamSlab`: a foam cushion block whose top surface presses into a small tight dent under a dart tip, with
//    a raised compressed lip either side and a damped overall squish.
// 2. `foamRipple`: a flattened pressure ripple spreading over the foam's top face from the puncture.
// 3. `dartNeedle`: a slim dart pointing down its own -y, with a bright conical tip, a barrel, a rod and swept
//    flights; the effect positions and tilts it so its tip stays pinned in the dent.
import { defineShape } from '../core/define.ts';

/** Foam block with a tight dent pressed into its top edge and a raised compressed lip. */
export const foamSlab = defineShape({
  name: 'foam-slab',
  about: 'A soft foam cushion block whose top face dips into a small narrow dent with a raised lip while the whole block squishes under a hit.',
  params: {
    /** Depth of the central dent in uv units (0 flat .. 1.8 deep). */
    dent: 0,
    /** Half-width of the dent in uv x units (0.06 .. 0.5). */
    dentW: 0.28,
    /** Overall compression: positive squashes the block shorter and wider, negative stretches it back. */
    squish: 0,
    /** Height of the compressed lip raised on either side of the dent (0 .. 1.4). */
    lip: 0.5,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float sq = clamp(p_squish, -0.7, 1.5);
  float halfW = 0.88 * (1.0 + 0.075 * sq);
  float baseTop = 0.90 - 0.10 * sq;
  float bottomY = -0.90 + 0.07 * sq;
  float dw = max(p_dentW, 0.06);
  float dx = uv.x / dw;
  float dipMask = exp(-dx * dx);
  float lipMask = exp(-pow(abs((abs(dx) - 1.22) / 0.44), 2.0));
  float feel = clamp(p_dent, 0.0, 2.0);
  float yTop = baseTop - 0.30 * feel * dipMask + 0.16 * clamp(p_lip, 0.0, 1.5) * feel * lipMask;

  float midY = 0.5 * (yTop + bottomY);
  float halfH = max(0.5 * (yTop - bottomY), 0.02);
  float d = sdRoundBox(vec2(uv.x, uv.y - midY), vec2(halfW, halfH), 0.11);

  // Foam pores: a soft mottle across the body plus a sprinkle of dark pin-holes lower down.
  vec2 fp = uv * vec2(16.0, 14.0) + vec2(PLAY * 29.0, PLAY * 13.0);
  float pores = vnoise(fp) * 0.62 + vnoise(fp * 2.6 + 4.0) * 0.38;
  float grain = hash21(floor(fp * 1.7));
  float t = clamp((uv.y - bottomY) / max(yTop - bottomY, 0.04), 0.0, 1.0);

  // Body: primary at the lit top face easing into secondary toward the base, accent on the top rim.
  vec3 body = mix(c1, c0, 0.30 + 0.42 * t);
  body = mix(body, c2, 0.20 * t * t);
  body = mix(body, c1 * 0.82, 0.28 * (1.0 - t));
  body *= 0.86 + 0.22 * pores;
  body = mix(body, body * 0.80, 0.55 * grain * (1.0 - t));

  // Bright top surface band.
  float topHi = 1.0 - smoothstep(0.0, 0.10, yTop - uv.y);
  body = mix(body, mix(c2, c0, 0.22), 0.46 * topHi);

  // Recessed dent: the pressed hollow sits darker, the compressed shoulders catch accent.
  float below = baseTop - uv.y;
  float recess = clamp(below / max(0.30 * feel, 0.02), 0.0, 1.0) * exp(-pow(abs(uv.x / (dw * 1.16)), 2.0));
  recess *= step(0.002, feel);
  body = mix(body, mix(c1, c0, 0.16) * 0.76, 0.76 * recess);

  float shoulder = exp(-pow(abs((abs(dx) - 1.04) / 0.24), 2.0));
  float within = smoothstep(baseTop + 0.02, baseTop - 0.04, uv.y) * smoothstep(bottomY + 0.35, baseTop - 0.10, uv.y);
  body = mix(body, mix(c2, c0, 0.22), 0.78 * shoulder * within * clamp(feel, 0.0, 1.4));

  float a = fill(d);
  return vec4(inked(body, d), a);
}`,
});

/** Flattened pressure ripple ring spreading across the foam's top face from the dart tip. */
export const foamRipple = defineShape({
  name: 'foam-ripple',
  about: 'A flattened elliptical pressure ripple with a fading inner echo, spreading across a foam surface from a puncture.',
  params: {
    /** Current ring radius in uv units (0.1 .. 0.9). */
    radius: 0.5,
    /** Ring thickness in uv units (0.02 .. 0.16). */
    width: 0.1,
    /** Vertical flattening of the ellipse (0.05 .. 0.6): small reads as a top face in perspective. */
    squash: 0.26,
    /** Strength of the trailing inner echo ring (0 .. 1). */
    echo: 0.55,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sq = max(p_squash, 0.05);
  vec2 q = vec2(uv.x, uv.y / sq);
  float r = length(q);
  float w = max(p_width, 0.008);
  float d = abs(r - p_radius) - w * 0.5;
  float d2 = abs(r - p_radius * 0.64) - w * 0.36;
  float a = max(fill(d), fill(d2) * clamp(p_echo, 0.0, 1.0));
  float crest = 1.0 - smoothstep(0.0, w * 0.85, abs(r - p_radius));
  vec3 col = mix(mix(c0, c2, 0.45), c1, clamp(crest * 0.9 + 0.1, 0.0, 1.0));
  float inkD = d * max(1.0, 0.12 / w);
  return vec4(inked(col, inkD), a);
}`,
});

/** A slim dart lying along y, its bright conical tip pointing down toward -y. */
export const dartNeedle = defineShape({
  name: 'dart-needle',
  about: 'A slim dart with a bright conical point at the bottom, a metal barrel, a thin rod and swept flights at the top.',
  params: {
    /** Spread of the flights (0.4 .. 1.4). */
    fin: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  // Conical tip from y -0.94 up to the barrel shoulder at -0.24, widening to half-width 0.115.
  float wt = clamp((y + 0.94) / 0.70, 0.0, 1.0) * 0.13;
  float dTip = max(abs(x) - wt, max(-0.94 - y, y + 0.24));
  // Barrel from -0.24 to 0.50.
  float dBar = max(abs(x) - 0.125, abs(y - 0.13) - 0.37);
  // Thin rod from 0.50 to 0.94.
  float dRod = max(abs(x) - 0.05, abs(y - 0.72) - 0.22);
  // Swept flights: a symmetric wedge widening from the rod toward the tail.
  float wf = 0.07 + clamp((y - 0.50) / 0.44, 0.0, 1.0) * 0.34 * p_fin;
  float dFin = max(abs(x) - wf, abs(y - 0.72) - 0.22);
  float d = min(min(dTip, dBar), min(dRod, dFin));

  // Flights in accent, deepening toward primary at the rim.
  float f = clamp(abs(x) / max(wf, 0.001), 0.0, 1.0);
  vec3 finCol = mix(c2, c0, 0.18 + 0.52 * f);
  finCol = mix(finCol, c2, 0.35 * (1.0 - smoothstep(0.1, 0.45, f)));
  // Barrel in primary with a bright core highlight down its lit side.
  float hl = 1.0 - smoothstep(0.0, 0.055, abs(x + 0.036));
  vec3 barCol = mix(mix(c0, c2, 0.22), c1, 0.55 * hl);
  barCol = mix(barCol, c0 * 0.72, smoothstep(0.02, 0.11, x) * 0.6);
  // Rod in primary, slightly darker.
  vec3 rodCol = mix(c0, c2, 0.18);
  // Point in core fading to primary at its shoulder.
  float tipT = clamp((y + 0.94) / 0.70, 0.0, 1.0);
  vec3 tipCol = mix(c1, c0, 0.16 * tipT + 0.28 * smoothstep(0.0, 0.10, abs(x)));

  vec3 col = finCol;
  col = mix(col, rodCol, step(dRod, dFin));
  col = mix(col, barCol, step(dBar, min(dRod, dFin)));
  col = mix(col, tipCol, step(dTip, min(dBar, min(dRod, dFin))));

  float a = fill(d);
  return vec4(inked(col, d * 2.6), a);
}`,
});
