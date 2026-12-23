import { defineShape } from '../core/define.ts';

/**
 * Eroded earthen/rocky gully interfluve spur: a sculpted tapered ridge wedge sitting inside a V-fork
 * between two branching water channels, with stepped contour strata and wet gully walls.
 * Purely role-coloured (c0 = secondary, c1 = accent, c2 = primary).
 */
export const gullyBankMound = defineShape({
  name: 'gully-bank-mound',
  about: 'Tapered eroded earth and rock spur dividing branching gullies, with stepped contour strata.',
  params: { relief: 0.5, seed: 0.3, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_tilt) * uv;
  float s0 = fract(p_seed) * 13.7;
  // Tapered triangular spur: pointed nose uphill (+y) where the stream splits, wider base downhill (-y).
  float wedgeWidth = mix(1.45, 0.78, smoothstep(-0.75, 0.75, q.y));
  vec2 p = vec2(q.x * wedgeWidth, q.y * 0.95);
  float r = length(p);
  float ang = atan(p.y, p.x);
  float carve = 0.11 * sin(ang * 3.0 + s0) + 0.06 * cos(ang * 5.0 - s0 * 1.4)
    + 0.08 * (vnoise(p * 3.2 + vec2(s0, -s0 * 0.6)) - 0.5);
  float d = r - (0.74 + carve);

  // Eroded terrain contour ledges & wet lower bank rim.
  float n = fbm(vec2(q.x * 3.0 + s0, q.y * 3.6 - s0 * 0.5));
  float contour = sin((q.y * 4.8 + n * 1.4) * 3.14159) * 0.5 + 0.5;
  float crest = 1.0 - smoothstep(0.05, 0.7, r);
  float rim = smoothstep(-0.22, -0.02, d);
  float rel = clamp(p_relief, 0.15, 1.0);

  if (EDGE < 0.2) {
    float stepBand = step(0.48, contour * (0.65 + 0.35 * rel));
    float wetRim = step(0.55, rim);
    vec3 col = mix(c0, c1, 0.42 * stepBand + 0.24 * crest);
    col = mix(col, c2, 0.2 * wetRim);
    return vec4(inked(col, d), fill(d));
  }

  vec3 col = mix(c0, c1, 0.22 + 0.42 * rel * smoothstep(0.24, 0.8, contour));
  col = mix(col, c2, 0.2 * rim);
  float body = fill(d);
  float a = body * mix(0.45, 0.78, (1.0 - smoothstep(-0.22, 0.04, d)));
  return vec4(col, a);
}`,
});

/**
 * Churning whitewater eddy & expanding concentric water ripples at a gully fork or confluence.
 * Loops seamlessly over U (0..1) when p_cycles is a whole integer.
 */
export const confluenceRipple = defineShape({
  name: 'confluence-ripple',
  about: 'Expanding concentric water ripples and churning foam crown at a stream fork or confluence.',
  params: { cycles: 2, phase: 0, foam: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float t1 = fract(U * cyc + p_phase);
  float t2 = fract(U * cyc + p_phase + 0.5);

  float rad1 = mix(0.18, 0.88, t1);
  float rad2 = mix(0.18, 0.88, t2);
  float w1 = max(PIXEL * 1.2, mix(0.18, 0.05, t1));
  float w2 = max(PIXEL * 1.2, mix(0.18, 0.05, t2));

  float d1 = abs(r - rad1) - w1 * 0.5;
  float d2 = abs(r - rad2) - w2 * 0.5;
  float fade1 = sin(t1 * 3.14159);
  float fade2 = sin(t2 * 3.14159);

  float ang = atan(uv.y, uv.x);
  float pulse = 0.05 * sin(U * 6.2831853 * cyc + p_phase * 6.2831853);
  float wobble = 0.06 * sin(ang * 4.0 + U * 6.2831853 * cyc);
  float coreR = clamp(0.26 + 0.16 * p_foam + pulse, 0.15, 0.46);
  float dCore = r - (coreR + wobble);

  if (EDGE < 0.2) {
    float w1f = w1 * step(0.14, fade1) * smoothstep(0.1, 0.36, fade1);
    float w2f = w2 * step(0.14, fade2) * smoothstep(0.1, 0.36, fade2);
    float r1a = w1f > 0.01 ? fillw(abs(r - rad1) - w1f * 0.5, 0.28) : 0.0;
    float r2a = w2f > 0.01 ? fillw(abs(r - rad2) - w2f * 0.5, 0.28) : 0.0;
    float ca = fillw(dCore, 0.36);
    float ringA = max(r1a, r2a);
    float a = max(ca, ringA);
    vec3 col = ca > 0.5 ? inked(mix(c0, c1, smoothstep(0.0, coreR, r)), dCore) : mix(c1, c2, 0.4);
    return vec4(col, a);
  }

  float r1 = fillw(d1, 0.24) * fade1;
  float r2 = fillw(d2, 0.24) * fade2;
  float ca = fillw(dCore, 0.32);
  float ringA = max(r1, r2) * 0.9;
  float glowA = EDGE * 0.42 * halo(max(dCore, 0.0), 0.32);
  float a = clamp(max(max(ca, ringA), glowA), 0.0, 1.0);
  vec3 col = mix(c2, c1, clamp(ringA * 1.15, 0.0, 1.0));
  col = mix(col, c0, clamp(ca, 0.0, 1.0));
  return vec4(col, a);
}`,
});
