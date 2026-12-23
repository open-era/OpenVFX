// Shapes for nature.goose-call-brushstrokes: a V-skein of flapping geese, broad dry-brush sky strokes, and a small
// call ripple that rings out from the calling goose's beak.
import { defineShape } from '../core/define.ts';

/**
 * A passing V-skein of geese seen from below, drawn as calligraphic bird silhouettes.
 * c0 is the body and near wing, c1 the shaded far wing, tail and wingtips, c2 the sunlit neck and breast.
 * p_count limits how many of the seven geese are drawn, p_spread sets the spacing of the V arms, p_flap is the
 * wingbeat phase, and p_wing is the wing stroke amplitude.
 */
export const skyGooseFlock = defineShape({
  name: 'sky-goose-flock',
  about:
    'A V formation of up to seven flying geese with long necks, plump bodies and broad beating wings. ' +
    'c0 is the body and near wing, c1 the far wing and shaded tips, c2 the sunlit neck and breast.',
  params: { count: 5, spread: 0.46, flap: 0, wing: 1 },
  thin: '',
  glsl: `
float gkSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float gkSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float A = max(ASPECT, 0.6);
  vec2 Q = vec2(uv.x * A, uv.y);
  float gs = 0.72;
  float minR = max(0.02, PIXEL * 0.6) / gs;
  float best = 1e3;
  vec3 chosen = c0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float rank = ceil(fi * 0.5);
      float side = (i == 0) ? 0.0 : (((i == 1) || (i == 3) || (i == 5)) ? 1.0 : -1.0);
      vec2 home = vec2((0.75 - rank) * p_spread, side * rank * p_spread * 0.40);
      float ph = fi * 1.73 + SEED * 6.283;
      float beat = p_flap + ph + rank * 0.42;
      float f = sin(beat) * p_wing;
      float lag = sin(beat - 0.72) * p_wing;
      vec2 q = (Q - home - vec2(0.0, 0.03 * cos(beat) * p_wing)) / gs;
      q.y -= q.x * side * 0.05;
      // Plump body, long outstretched neck, small round head, short bill and wedge tail.
      float dTorso = gkSeg(q, vec2(-0.17, -0.01), vec2(0.14, 0.01), max(0.062, minR), max(0.088, minR));
      float dNeck = gkSeg(q, vec2(0.12, 0.02), vec2(0.32, 0.085), max(0.055, minR), max(0.036, minR));
      float dHead = length(q - vec2(0.36, 0.095)) - max(0.044, minR);
      float dBill = gkSeg(q, vec2(0.38, 0.09), vec2(0.52, 0.068), max(0.024, minR), max(0.008, minR * 0.8));
      float dTail = gkSeg(q, vec2(-0.15, 0.0), vec2(-0.33, 0.015), max(0.052, minR), max(0.012, minR));
      float dBody = gkSmin(dTorso, dNeck, 0.045);
      dBody = gkSmin(dBody, dHead, 0.028);
      dBody = gkSmin(dBody, dBill, 0.016);
      dBody = gkSmin(dBody, dTail, 0.028);
      // Near (foreground) wing, a broad blade sweeping back and beating up and down.
      vec2 sh = vec2(0.01, 0.045);
      vec2 wr = sh + vec2(0.05 - abs(f) * 0.03, 0.05 + f * 0.24);
      vec2 tp = wr + vec2(-0.36 - (1.0 - abs(lag)) * 0.05, 0.02 + lag * 0.22);
      float dWi = gkSeg(q, sh, wr, max(0.078, minR), max(0.060, minR));
      float dWo = gkSeg(q, wr, tp, max(0.060, minR), max(0.012, minR * 0.7));
      float dWeb = gkSeg(q, sh + vec2(-0.12, -0.01), mix(sh, wr, 0.45) + vec2(-0.14, -0.02), max(0.060, minR), max(0.048, minR));
      float dNear = gkSmin(gkSmin(dWi, dWo, 0.05), dWeb, 0.045);
      // Far (background) wing, shorter and higher.
      vec2 fh = vec2(0.07, 0.055);
      vec2 fw = fh + vec2(0.03, 0.08 + f * 0.19);
      vec2 ft = fw + vec2(-0.26, 0.04 + lag * 0.16);
      float dFi = gkSeg(q, fh, fw, max(0.062, minR), max(0.048, minR));
      float dFo = gkSeg(q, fw, ft, max(0.048, minR), max(0.010, minR * 0.7));
      float dFar = gkSmin(dFi, dFo, 0.04);
      float dFront = gkSmin(dBody, dNear, 0.032);
      float dGoose = min(dFront, dFar);
      if (dGoose < best) {
        best = dGoose;
        float isFront = smoothstep(-0.02, 0.02, dFar - dFront);
        float tipShade = (1.0 - smoothstep(-0.5, 0.08, q.x)) * (1.0 - 0.35 * isFront);
        float bellyShade = 1.0 - smoothstep(-0.16, 0.01, q.y);
        float warm = 1.0 - smoothstep(0.0, 0.12, gkSeg(q, vec2(0.12, 0.03), vec2(0.40, 0.095), 0.062, 0.05));
        vec3 frontC = mix(c0, c1, clamp(tipShade * 0.72 + bellyShade * 0.34, 0.0, 0.88));
        frontC = mix(frontC, c2, clamp(warm * 0.88 + 0.25 * smoothstep(0.02, 0.16, q.y), 0.0, 0.95));
        vec3 farC = mix(c1, c0, 0.22);
        farC = mix(farC, c2, 0.25 * (1.0 - smoothstep(0.0, 0.07, abs(dFo))));
        chosen = mix(farC, frontC, isFront);
      }
    }
  }
  vec3 rgb = inked(chosen, best);
  return vec4(rgb, fillw(best, 0.32));
}`,
});

/**
 * A broad calligraphic sky brushstroke. It paints on from left to right as p_draw rises, with a loaded wet head,
 * a full belly, tapered pressure and a dry, bristle-streaked tail. p_dissolve breaks it apart into nothing.
 * c0 is the loaded ink, c1 the dry lighter tail and edge, c2 the wet highlight at the moving head.
 */
export const skyBrushstroke = defineShape({
  name: 'sky-brushstroke',
  about:
    'A wide calligraphic dry-brush stroke drawn across the sky, with a loaded wet head, tapered pressure and a ' +
    'bristle-streaked tail. c0 is the ink, c1 the dry tail, c2 the wet head highlight.',
  params: { draw: 1, width: 0.34, bend: 0.5, bristles: 9, dry: 0.55, dissolve: 0 },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  if (p_dissolve > 0.995) return vec4(c0, 0.0);
  float A = max(ASPECT, 0.6);
  float s = clamp(uv.x * 0.5 + 0.5, 0.0, 1.0);
  float sd = SEED * 19.0;
  // Bowed centreline inside the quad.
  float arch = 4.0 * s * (1.0 - s) - 0.45;
  float yc = p_bend * arch;
  float slope = p_bend * 4.0 * (1.0 - 2.0 * s) / (2.0 * A);
  float dC = (uv.y - yc) / sqrt(1.0 + slope * slope);
  // Brush pressure along the stroke: loaded bulb at the heel, full belly, thinning tail, wet bulge at the head.
  float head = exp(-pow(abs((s - p_draw) * 13.0), 2.0)) * (1.0 - smoothstep(0.94, 1.0, p_draw));
  float heel = exp(-pow(abs((s - 0.05) * 11.0), 2.0));
  float prof = (0.24 + 0.76 * pow(max(0.0, 1.0 - s), 0.58)) * (0.52 + 0.48 * smoothstep(0.0, 0.08, s));
  float w = p_width * prof * (1.0 + 0.34 * head + 0.18 * heel);
  // Ragged, wobbling edge of a brush loaded with ink.
  float e1 = vnoise(vec2(s * 5.0 + sd, 1.7 + sd * 0.3));
  float e2 = vnoise(vec2(s * 14.0 - sd, 4.1));
  float edgeW = w * (0.78 + 0.22 * e1) * (0.88 + 0.12 * e2);
  float n = dC / max(edgeW, 1e-4);
  float dBand = abs(dC) - edgeW;
  // Coarse bristle streaks running along the stroke, opening into dry gaps toward the tail and as it dissolves.
  float st1 = vnoise(vec2(n * p_bristles * 0.55 + sd, s * 1.9 + sd * 0.4));
  float st2 = vnoise(vec2(n * p_bristles * 1.35 - sd, s * 4.2));
  float streak = smoothstep(0.20, 0.80, 0.62 * st1 + 0.38 * st2);
  float tail = smoothstep(0.24, 1.0, s);
  float dryness = clamp(p_dry * (0.04 + 0.96 * pow(tail, 1.7)) + p_dissolve * 1.3, 0.0, 1.0);
  float dGap = (dryness - streak) * w * 1.55;
  float d = max(dBand, dGap);
  // Paint-on cutoff at the moving brush head.
  float dCut = (s - p_draw) * 2.0 * A;
  d = max(d, dCut);
  // Keep the ink clear of the quad border.
  d = max(d, max((abs(uv.x) - 0.95) * A, abs(uv.y) - 0.93));
  float edgeMix = smoothstep(0.0, 1.0, abs(n));
  vec3 ink = mix(c0, c1, clamp(edgeMix * 0.6 + tail * 0.32, 0.0, 0.9));
  ink = mix(ink, c2, clamp(head * 0.6 + 0.20 * smoothstep(0.55, 1.0, streak) * (1.0 - tail), 0.0, 0.85));
  vec3 rgb = inked(ink, dBand);
  return vec4(rgb, fillw(d, 0.45));
}`,
});

/**
 * A small call ripple of three tapered arcs ringing out from the calling goose's beak toward the right.
 * c0 colours the outer arc, c1 the middle one and c2 the inner one.
 */
export const gooseCallWave = defineShape({
  name: 'goose-call-wave',
  about: 'Three tapered ringing arcs that widen out from a point on the left: a goose call sounding in the air.',
  params: { radius: 0.8, width: 0.075, angle: 0.6, arcs: 3 },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(-0.78, 0.0);
  float r = length(q);
  float ang = atan(abs(q.y), max(q.x, 1e-4));
  float wrap = 1.0 - smoothstep(p_angle * 0.72, p_angle, ang);
  float cut = (ang - p_angle) * r;
  float d = 1e3;
  float sel = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < p_arcs - 0.01) {
      float k = fi / max(p_arcs - 1.0, 1.0);
      float ri = p_radius * (1.0 - 0.58 * k);
      float wi = p_width * (1.0 - 0.42 * k);
      float di = max(abs(r - ri) - wi * (0.18 + 0.82 * wrap), cut);
      if (di < d) {
        d = di;
        sel = k;
      }
    }
  }
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.5, sel));
  col = mix(col, c2, smoothstep(0.5, 1.0, sel));
  return vec4(col, fillw(d, 0.3));
}`,
});
