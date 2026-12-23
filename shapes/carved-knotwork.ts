// Shapes for glowing carved knotwork in dark stone: chiselled relief slab, interlaced over-under knotwork,
// recessed glowing carved pits, and atmospheric dark-scene halo / flat-theme rim rays.
import { defineShape } from '../core/define.ts';

/** Weathered dark carved stone relief medallion behind the glowing grooves (the effect's `stone` object part). */
export const carvedStone = defineShape({
  name: 'carved-stone',
  about: 'A chiselled, hand-hewn stone relief medallion shaded from c0 (base), c1 (rim catch-light) and c2 (crevice tint).',
  params: {
    radius: 0.90,
    lobes: 4,
    bevel: 0.085,
    seed: 0,
    solid: 0,
    recol: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_radius < 0.01) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.65, 0.002);
  float N = clamp(floor(p_lobes + 0.5), 3.0, 6.0);
  float s1 = fract(p_seed * 13.7) * 8.0;
  float s2 = fract(p_seed * 29.3) * 8.0;
  float ang = atan(uv.y, uv.x);
  float r = length(uv);

  // Subtle hand-hewn polygonal scallop and organic stone edge roughness.
  float edgeNoise = vnoise(uv * 3.6 + vec2(s1, s2)) - 0.5;
  float rRim = p_radius * (0.965 + 0.024 * cos(N * ang) + 0.028 * edgeNoise);
  float d = r - rRim;

  // Chiselled stone surface texture, concentric inlaid carved border groove, and recessed trough behind the knotwork.
  float grain = vnoise(uv * 8.5 + vec2(s1, s2));
  float chisel = vnoise(uv * vec2(15.0, 5.5) + vec2(s2, s1));
  float stoneTex = 0.6 * grain + 0.4 * chisel;
  float bevelBand = smoothstep(p_bevel * 1.55, 0.0, max(-d, 0.0));
  float grooveRing = 1.0 - smoothstep(0.012, 0.044, abs(r - rRim * 0.88));
  float innerRecess = (1.0 - smoothstep(0.55, 0.84, r / max(rRim, 0.01))) * 0.22;
  float topLight = clamp(dot(normalize(uv + vec2(1e-4)), vec2(-0.55, 0.83)) * 0.5 + 0.5, 0.0, 1.0);

  // Deep shadowed stone in soft dark themes; richer mid-dark stone in flat themes and when recoloured so colours read clearly over light.
  float baseLift = mix(mix(0.22, 0.38, S), mix(0.42, 0.52, S), clamp(p_recol, 0.0, 1.0));
  vec3 baseCol = c0 * (baseLift + 0.16 * stoneTex - 0.06 * innerRecess);
  vec3 bevelCol = mix(c0 * (baseLift + 0.20), c1 * 0.74, 0.35 + 0.48 * topLight);
  vec3 col = mix(baseCol, bevelCol, bevelBand * 0.82);
  col = mix(col, c2 * mix(0.65, 0.85, S), grooveRing * 0.72);

  if (S > 0.5) {
    float a = PIXEL > 0.0 ? step(d, 0.0) : (1.0 - smoothstep(-uvPx, uvPx, d));
    return vec4(inked(col, d * 1.5), a);
  }

  float bodyA = fill(d);
  float rimShadow = halo(max(d, 0.0), 0.042) * 0.32;
  float a = max(bodyA, rimShadow);
  vec3 outCol = mix(c0 * 0.14, col, bodyA);
  return vec4(outCol, a);
}`,
});

/** Interlaced over-and-under carved Celtic knotwork grooves, and (mode = 1) travelling luminous energy veins. */
export const knotWeave = defineShape({
  name: 'knot-weave',
  about:
    'Interlaced over-and-under carved knotwork channels glowing from c2 (carved bevel) through c0 (channel) to c1 (hot core). mode 0 draws the carved weave, mode 1 draws the travelling glow veins.',
  thin: 'width',
  params: {
    radius: 0.62,
    inner: 0.29,
    weave: 1.0,
    width: 0.044,
    lobes: 4,
    phase: 0,
    pulse: 0.9,
    bloom: 1.0,
    reveal: 1.0,
    mode: 0,
    solid: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  const float HALF_PI = 1.5707963;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_width < 0.0015 || p_reveal < 0.005) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.6, 0.0018);
  float pxFloor = PIXEL > 0.0 ? 0.55 * PIXEL : 0.0;
  float w = max(p_width, pxFloor);

  float N = clamp(floor(p_lobes + 0.5), 3.0, 6.0);
  float spinOff = fract(p_seed * 7.3) * (TURN / N);
  vec2 q = rot2(-spinOff) * uv;
  float r = length(q);
  float ang = atan(q.y, q.x);

  // Outer braided knotwork ring: two counter-weaving strands with true over/under crossings.
  float A0 = 0.125 * clamp(p_weave, 0.45, 1.45);
  float s0 = sin(N * ang);
  float c0n = cos(N * ang);
  float g0 = sqrt(1.0 + pow(abs((A0 * N * c0n) / max(r, 0.18)), 2.0));
  float dA = abs(r - (p_radius + A0 * s0)) / g0;
  float dB = abs(r - (p_radius - A0 * s0)) / g0;
  float aOver = step(0.0, c0n);
  float dOver0 = mix(dB, dA, aOver);
  float dUnder0 = mix(dA, dB, aOver);

  // Inner braided rosette knot, shifted by half a crossing so its arches nest cleanly inside the outer ring.
  float A1 = 0.058 * clamp(p_weave, 0.45, 1.45);
  float s1 = sin(N * ang + HALF_PI);
  float c1n = cos(N * ang + HALF_PI);
  float g1 = sqrt(1.0 + pow(abs((A1 * N * c1n) / max(r, 0.12)), 2.0));
  float dC = abs(r - (p_inner + A1 * s1)) / g1;
  float dD = abs(r - (p_inner - A1 * s1)) / g1;
  float cOver = step(0.0, c1n);
  float dOver1 = mix(dD, dC, cOver);
  float dUnder1 = mix(dC, dD, cOver);

  // Crisp carved bridge gap where the under-strand ducks beneath the over-strand.
  float gap = w * 1.95;
  float underCut0 = S > 0.5 ? step(gap, dOver0) : smoothstep(w * 1.12, gap, dOver0);
  float underCut1 = S > 0.5 ? step(gap, dOver1) : smoothstep(w * 1.12, gap, dOver1);
  float shade0 = 0.58 + 0.42 * smoothstep(gap, gap + w * 1.6, dOver0);
  float shade1 = 0.58 + 0.42 * smoothstep(gap, gap + w * 1.6, dOver1);

  // Radial reveal from the inner knot outward during opening.
  float revLim = p_reveal * 0.98;
  float revMask = p_reveal >= 0.995
    ? 1.0
    : (S > 0.5 ? step(r, revLim) : smoothstep(revLim + 0.08, revLim - 0.04, r));

  // Mode 1: travelling luminous pulse veins gliding around the outer and inner carved braids.
  if (p_mode > 0.5) {
    float ph = p_phase * TURN;
    float wOut = pow(0.5 + 0.5 * cos(2.0 * ang - ph), 2.8);
    float wIn = pow(0.5 + 0.5 * cos(2.0 * ang + ph + HALF_PI), 2.8);
    float pw = max(w * 0.78, pxFloor);

    float mOver0 = PIXEL > 0.0 ? step(dOver0, pw) : (S > 0.5 ? 1.0 - smoothstep(pw - uvPx, pw + uvPx, dOver0) : fillw(dOver0 - pw, pw * 2.0));
    float mUnder0 = (PIXEL > 0.0 ? step(dUnder0, pw) : (S > 0.5 ? 1.0 - smoothstep(pw - uvPx, pw + uvPx, dUnder0) : fillw(dUnder0 - pw, pw * 2.0))) * underCut0;
    float mOver1 = PIXEL > 0.0 ? step(dOver1, pw) : (S > 0.5 ? 1.0 - smoothstep(pw - uvPx, pw + uvPx, dOver1) : fillw(dOver1 - pw, pw * 2.0));
    float mUnder1 = (PIXEL > 0.0 ? step(dUnder1, pw) : (S > 0.5 ? 1.0 - smoothstep(pw - uvPx, pw + uvPx, dUnder1) : fillw(dUnder1 - pw, pw * 2.0))) * underCut1;

    float dOut = min(dOver0, mix(10.0, dUnder0, step(0.15, underCut0)));
    float dIn = min(dOver1, mix(10.0, dUnder1, step(0.15, underCut1)));

    if (S > 0.5) {
      float gateOut = step(0.32 - 0.12 * clamp(p_pulse, 0.2, 1.5), wOut);
      float gateIn = step(0.32 - 0.12 * clamp(p_pulse, 0.2, 1.5), wIn);
      float body = max(max(mOver0, mUnder0) * gateOut, max(mOver1, mUnder1) * gateIn) * revMask;
      float hot = max(step(dOut, pw * 0.45) * gateOut, step(dIn, pw * 0.45) * gateIn);
      return vec4(mix(c0, c1, hot * 0.65), body);
    }

    float outGlow = max(max(mOver0, mUnder0 * shade0), halo(max(dOut - pw, 0.0), pw * 2.5 * p_bloom) * 0.65) * wOut;
    float inGlow = max(max(mOver1, mUnder1 * shade1), halo(max(dIn - pw, 0.0), pw * 2.5 * p_bloom) * 0.65) * wIn;
    float strength = clamp(max(outGlow, inGlow) * p_pulse, 0.0, 1.0) * revMask;
    float coreHot = clamp(max(fillw(dOut - pw * 0.4, pw) * wOut, fillw(dIn - pw * 0.4, pw) * wIn), 0.0, 1.0);
    return vec4(mix(c0, c1, coreHot * 0.85), strength);
  }

  // Mode 0: main carved knotwork channels with bevel lip (c2), luminous groove (c0) and hot centerline (c1).
  float breathe = 0.84 + 0.16 * sin(p_phase * TURN);
  float bevelW = w * 1.38;

  if (S > 0.5) {
    float bOver0 = PIXEL > 0.0 ? step(dOver0, bevelW) : 1.0 - smoothstep(bevelW - uvPx, bevelW + uvPx, dOver0);
    float bUnder0 = (PIXEL > 0.0 ? step(dUnder0, bevelW) : 1.0 - smoothstep(bevelW - uvPx, bevelW + uvPx, dUnder0)) * underCut0;
    float bOver1 = PIXEL > 0.0 ? step(dOver1, bevelW) : 1.0 - smoothstep(bevelW - uvPx, bevelW + uvPx, dOver1);
    float bUnder1 = (PIXEL > 0.0 ? step(dUnder1, bevelW) : 1.0 - smoothstep(bevelW - uvPx, bevelW + uvPx, dUnder1)) * underCut1;

    float gOver0 = PIXEL > 0.0 ? step(dOver0, w) : 1.0 - smoothstep(w - uvPx, w + uvPx, dOver0);
    float gUnder0 = (PIXEL > 0.0 ? step(dUnder0, w) : 1.0 - smoothstep(w - uvPx, w + uvPx, dUnder0)) * underCut0;
    float gOver1 = PIXEL > 0.0 ? step(dOver1, w) : 1.0 - smoothstep(w - uvPx, w + uvPx, dOver1);
    float gUnder1 = (PIXEL > 0.0 ? step(dUnder1, w) : 1.0 - smoothstep(w - uvPx, w + uvPx, dUnder1)) * underCut1;

    float cW = max(w * 0.40, pxFloor * 0.65);
    float coreMask = max(
      max(step(dOver0, cW), step(dUnder0, cW) * underCut0),
      max(step(dOver1, cW), step(dUnder1, cW) * underCut1)
    );

    float bevelMask = max(max(bOver0, bUnder0), max(bOver1, bUnder1));
    float grooveMask = max(max(gOver0, gUnder0), max(gOver1, gUnder1));
    float underDim = max(gOver0, gOver1) > 0.5 ? 1.0 : min(shade0, shade1);

    vec3 col = mix(c2, c0, grooveMask);
    col = mix(col, c1, coreMask * 0.85);
    col *= mix(0.76, 1.0, underDim);

    float dBand = min(min(dOver0, mix(10.0, dUnder0, underCut0)), min(dOver1, mix(10.0, dUnder1, underCut1))) - bevelW;
    float inkD = dBand * max(1.8, 0.20 / max(bevelW * 2.0, 1e-4));
    return vec4(inked(col, inkD), bevelMask * revMask);
  }

  // Soft glowing theme: carved bevel wall + incandescent channel + atmospheric glow bloom.
  float bOver0 = fillw(dOver0 - bevelW, bevelW * 2.0);
  float bUnder0 = fillw(dUnder0 - bevelW, bevelW * 2.0) * underCut0;
  float bOver1 = fillw(dOver1 - bevelW, bevelW * 2.0);
  float bUnder1 = fillw(dUnder1 - bevelW, bevelW * 2.0) * underCut1;

  float gOver0 = fillw(dOver0 - w, w * 2.0);
  float gUnder0 = fillw(dUnder0 - w, w * 2.0) * underCut0;
  float gOver1 = fillw(dOver1 - w, w * 2.0);
  float gUnder1 = fillw(dUnder1 - w, w * 2.0) * underCut1;

  float core0 = max(fillw(dOver0 - w * 0.50, w), fillw(dUnder0 - w * 0.50, w) * underCut0 * shade0);
  float core1 = max(fillw(dOver1 - w * 0.50, w), fillw(dUnder1 - w * 0.50, w) * underCut1 * shade1);

  float dNearest = min(min(dOver0, mix(10.0, dUnder0, step(0.15, underCut0))),
                       min(dOver1, mix(10.0, dUnder1, step(0.15, underCut1))));
  float glowAura = halo(max(dNearest - w, 0.0), w * (2.6 * p_bloom) + 0.025) * 0.68 * breathe;

  float bodyBevel = max(max(bOver0, bUnder0 * shade0), max(bOver1, bUnder1 * shade1));
  float bodyGroove = max(max(gOver0, gUnder0 * shade0), max(gOver1, gUnder1 * shade1));
  float bodyCore = max(core0, core1);

  float a = max(bodyBevel, glowAura) * revMask;
  vec3 col = mix(c2, c0, clamp(bodyGroove + 0.25 * glowAura, 0.0, 1.0));
  col = mix(col, c1, bodyCore * (0.72 + 0.22 * breathe));
  return vec4(col, a);
}`,
});

/** Recessed glowing carved pits nestled inside the knotwork loop eyes and outer stone face. */
export const carvedPits = defineShape({
  name: 'carved-pits',
  about: 'Recessed carved stone hollows glowing brightly from deep inside, using c2 (carved rim), c0 (pit wall) and c1 (incandescent core).',
  params: {
    radius: 0.62,
    lobes: 4,
    pitSize: 0.65,
    phase: 0,
    bloom: 1.0,
    reveal: 1.0,
    solid: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_pitSize < 0.05 || p_reveal < 0.005) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.6, 0.0018);
  float pxFloor = PIXEL > 0.0 ? 0.58 * PIXEL : 0.0;
  float N = clamp(floor(p_lobes + 0.5), 3.0, 6.0);
  float spinOff = fract(p_seed * 7.3) * (TURN / N);
  float s1 = fract(p_seed * 19.1) * 11.0;

  vec2 q = rot2(-spinOff) * uv;
  float r = length(q);
  float ang = atan(q.y, q.x);

  // 1. Central carved pit eye at the origin.
  float windScour = smoothstep(0.85, 1.35, p_pitSize);
  float pr0 = max(0.072 * p_pitSize, pxFloor * 1.3);
  float d0 = length(q * vec2(mix(0.92, 0.72, windScour), mix(1.08, 1.24, windScour))) - pr0;

  // 2. Ring of 2*N carved pits sitting inside the open loop-eyes of the outer braided knotwork (tucked inside stone rim when wind-scoured).
  float K1 = 2.0 * N;
  float seg1 = TURN / K1;
  float k1 = floor(ang / seg1);
  float ca1 = (k1 + 0.5) * seg1;
  float h1 = hash21(vec2(mod(k1 + 24.0, K1) + 0.5, s1));
  vec2 rad1 = vec2(cos(ca1), sin(ca1));
  vec2 tan1 = vec2(-rad1.y, rad1.x);
  float rLoop = p_radius * mix(1.0, 0.88, windScour);
  vec2 lp1 = vec2(dot(q, rad1) - rLoop, dot(q, tan1));
  float pr1 = max(0.044 * p_pitSize * (0.86 + 0.28 * h1), pxFloor * 1.15);
  float d1 = length(vec2(lp1.x * mix(1.16, 0.85, windScour), lp1.y * mix(0.88, 1.15, windScour))) - pr1;

  // 3. Weathered wind-carved hollows: subtle outer margin dimples at default, bold mid-slab wind-scoured pits at high pitSize.
  float seg2 = TURN / N;
  float k2 = floor(ang / seg2 + 0.5);
  float ca2 = k2 * seg2;
  float h2 = hash21(vec2(mod(k2 + 16.0, N) + 3.5, s1));
  vec2 rad2 = vec2(cos(ca2), sin(ca2));
  vec2 tan2 = vec2(-rad2.y, rad2.x);
  float rMid = mix(p_radius + 0.14, 0.31 + 0.08 * h2, windScour);
  vec2 lp2 = vec2(dot(q, rad2) - rMid, dot(q, tan2));
  float pr2 = max(0.036 * p_pitSize * (0.84 + 0.34 * h2) * (0.72 + 0.72 * windScour), pxFloor * 1.05);
  float d2 = length(vec2(lp2.x * mix(1.18, 0.78, windScour), lp2.y * mix(0.84, 1.16, windScour))) - pr2;

  float d = min(d0, min(d1, d2));
  float prNear = d0 <= min(d1, d2) ? pr0 : (d1 <= d2 ? pr1 : pr2);
  float throb = 0.84 + 0.16 * sin(p_phase * TURN + (d0 <= min(d1, d2) ? 0.0 : (k1 * 1.25)));

  float revLim = p_reveal * 1.05;
  float revMask = p_reveal >= 0.995
    ? 1.0
    : (S > 0.5 ? step(r, revLim) : smoothstep(revLim + 0.08, revLim - 0.04, r));

  float rimW = max(0.022 * p_pitSize, pxFloor);
  float dRim = d - rimW;

  if (S > 0.5) {
    float rimMask = PIXEL > 0.0 ? step(dRim, 0.0) : 1.0 - smoothstep(-uvPx, uvPx, dRim);
    float bowlMask = PIXEL > 0.0 ? step(d, 0.0) : 1.0 - smoothstep(-uvPx, uvPx, d);
    float coreMask = PIXEL > 0.0 ? step(d, -prNear * 0.42) : 1.0 - smoothstep(-prNear * 0.42 - uvPx, -prNear * 0.42 + uvPx, d);
    vec3 col = mix(c2, c0, bowlMask);
    col = mix(col, c1, coreMask * 0.75);
    return vec4(inked(col, dRim * 2.0), rimMask * revMask);
  }

  float rimMask = fillw(dRim, rimW * 2.0);
  float bowlMask = fillw(d, prNear * 0.5);
  float coreMask = smoothstep(0.0, -prNear * 0.62, d);
  float glowPool = halo(max(d, 0.0), prNear * 2.4 * p_bloom + 0.03) * 0.78 * throb;

  float a = max(rimMask, glowPool) * revMask;
  vec3 col = mix(c2, c0, clamp(bowlMask + 0.3 * glowPool, 0.0, 1.0));
  col = mix(col, c1, coreMask * (0.82 + 0.18 * throb));
  return vec4(col, a);
}`,
});

/** Soft dark-scene ambient luminescence in soft themes, and crisp radial rim light ticks in flat themes. */
export const carvedHalo = defineShape({
  name: 'carved-halo',
  about: 'Ambient luminescence radiating from carved stonework in soft themes, and crisp radial light rays in flat themes.',
  params: {
    lobes: 4,
    phase: 0,
    bloom: 1.0,
    solid: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float breathe = 0.85 + 0.15 * sin(p_phase * TURN);

  if (S > 0.5) {
    float uvPx = max(length(fwidth(uv)) * 0.65, 0.002);
    float pxFloor = PIXEL > 0.0 ? 0.58 * PIXEL : 0.0;
    float N = clamp(floor(p_lobes + 0.5), 3.0, 6.0);
    float spinOff = fract(p_seed * 7.3) * (TURN / N);
    vec2 q = rot2(-spinOff) * uv;
    float ang = atan(q.y, q.x);
    // Crisp glowing outer aura rim hugging the carved stone edge, with subtle scalloped crests at each lobe.
    float rimR = 0.78 + 0.045 * clamp(p_bloom, 0.4, 1.6) * breathe + 0.022 * cos(N * ang);
    float bandW = max(0.036 + 0.018 * clamp(p_bloom, 0.4, 1.6), pxFloor * 1.2);
    float dRing = abs(r - rimR) - bandW;
    float a = PIXEL > 0.0 ? step(dRing, 0.0) : (1.0 - smoothstep(-uvPx, uvPx, dRing));
    vec3 col = mix(c2, c1, smoothstep(rimR + bandW, rimR - bandW, r));
    return vec4(inked(col, dRing * 2.2), a);
  }

  float x = clamp(1.0 - r / clamp(0.82 + 0.14 * p_bloom, 0.75, 1.0), 0.0, 1.0);
  float a = pow(x, 1.85) * 0.62 * clamp(p_bloom, 0.4, 1.6) * breathe;
  vec3 col = mix(c0, c1, smoothstep(0.2, 0.85, x));
  col = mix(col, c2, x * x * 0.35);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
