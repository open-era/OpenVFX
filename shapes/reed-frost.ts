// Shapes for ice.reed-frost: a pond that frosts outward in feathery fans from separate reed bases at the waterline.
import { defineShape } from '../core/define.ts';

export const reedFrost = defineShape({
  name: 'reed-frost',
  about:
    'A pond on the ground that frosts outward in feathery fans from separate reed bases at the waterline. Mode 0 draws ' +
    'the water, frost and solid ice sheet (c0 water and deep ice, c1 frost body, c2 crystal veins and sheen). Mode 1 ' +
    'draws the crystalline fronts, needle fringes, seed flashes and pond rim (c0 hot tips, c1 crystal, c2 rim).',
  params: {
    mode: 0,
    count: 5,
    phase: 0,
    rim: 0.82,
    reach: 1.25,
    fringe: 0.72,
    rough: 0.85,
    clarity: 0.45,
    spread: 1.35,
    stagger: 0.3,
    solid: 0,
  },
  glsl: `
float rfSeedX(float fi, float n, float phase) {
  float f = n > 1.5 ? (fi / (n - 1.0)) * 2.0 - 1.0 : 0.0;
  return f * 0.66 + 0.06 * sin(fi * 2.3 + phase * 6.2831853);
}
float rfDelay(float fi, float stagger, float phase) {
  return 0.08 + stagger * (0.5 + 0.5 * sin(fi * 1.9 + phase * 6.2831853));
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float n = max(2.0, floor(p_count + 0.5));
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  vec2 dir = uv / max(r, 1e-4);
  vec2 offN = vec2(fract(p_phase * 7.3 + 0.17) * 23.0, fract(p_phase * 4.1 + 0.63) * 17.0);

  // Irregular pond rim.
  float lobe = 0.55 * cos(ang * 3.0 + p_phase * TURN) + 0.45 * cos(ang * 2.0 + p_phase * 11.3);
  float nA = vnoise(dir * 2.7 + offN + 5.3) - 0.5;
  float nB = vnoise(dir * 6.4 + offN * 1.4 + 11.1) - 0.5;
  float poolR = p_rim * (1.0 + 0.045 * lobe + 0.05 * nA + 0.03 * nB);
  poolR = min(poolR, 0.88);
  float dPool = r - poolR;

  // Union of feathery frost fronts from the separate reed bases on the waterline (uv.y = 0).
  float bestD = 10.0;
  float bestAng = 0.0;
  float bestI = 0.0;
  float bestProg = 0.0;
  float flash = 0.0;
  float crystal = 0.0;
  float frontRing = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      vec2 sv = vec2(rfSeedX(fi, n, p_phase), 0.0);
      vec2 d = uv - sv;
      float rr = length(d);
      float aa = atan(d.y, d.x);
      float dl = rfDelay(fi, p_stagger, p_phase);
      float prog = clamp((T - dl) / max(p_spread, 0.05), 0.0, 1.0);
      float e = 1.0 - (1.0 - prog) * (1.0 - prog);
      float arms = 5.0 + mod(fi, 3.0);
      float aOff = fi * 1.7 + p_phase * TURN;
      float armLobe = pow(0.5 + 0.5 * cos(arms * aa + aOff), 4.0);
      float fine = pow(0.5 + 0.5 * cos((arms * 3.0 + 1.0) * aa + aOff * 1.7), 8.0);
      float ragged = fbm(vec2(aa * 1.25 + fi * 2.1, fi * 3.3 + p_phase * 8.0) + d * 1.9) - 0.5;
      float rf = e * p_reach * (1.0 + p_rough * (0.16 * ragged + 0.07 * sin(aa * 3.0 + aOff)))
               + e * p_fringe * (0.32 * armLobe + 0.12 * fine);
      float dF = rr - rf;
      float inside = 1.0 - smoothstep(rf - 0.05, rf + 0.005, rr);
      float needle = pow(0.5 + 0.5 * cos((arms * 2.0) * aa + aOff * 1.3), 5.0);
      float needle2 = pow(0.5 + 0.5 * cos((arms * 3.0 + 1.0) * aa + aOff * 1.7), 6.0);
      float lobeW = pow(0.5 + 0.5 * cos(arms * aa + aOff), 2.0);
      crystal = max(crystal, (needle * 0.85 + needle2 * 0.32 + lobeW * 0.16) * inside * smoothstep(0.0, 0.12, prog));
      frontRing = max(frontRing, (1.0 - smoothstep(0.0, 0.042, abs(rr - rf))) * smoothstep(0.0, 0.1, prog));
      if (dF < bestD) {
        bestD = dF;
        bestAng = aa;
        bestI = fi;
        bestProg = prog;
      }
      float ft = T - dl;
      float fI = smoothstep(0.0, 0.05, ft) * (1.0 - smoothstep(0.08, 0.30, ft));
      float star = pow(0.5 + 0.5 * cos((arms * 2.0) * aa + aOff * 2.3), 5.0);
      float spike = 1.0 - smoothstep(0.0, 0.22, rr);
      flash = max(flash, fI * spike * (0.35 + 0.65 * star));
    }
  }

  if (p_mode < 0.5) {
    // ---- The pond surface: open water turning to frost and then clear ice from each fan outward.
    float inPool = fillw(dPool, 0.65);
    if (inPool <= 0.001) return vec4(0.0);
    float ice = fillw(bestD, 0.55);
    float waterA = mix(0.68, 1.0, S);
    float wave = 0.5 * vnoise(uv * 5.0 + offN + vec2(0.0, T * 0.5)) + 0.5 * vnoise(uv * 11.0 - offN);
    vec3 water = mix(c0, c2, 0.05 + 0.10 * wave);
    water = water * (0.80 + 0.22 * wave);

    float cloudN = fbm(uv * 4.5 + offN + vec2(0.0, T * 0.05));
    float grain = 0.5 * vnoise(uv * 13.0 + offN + bestI * 1.9) + 0.5 * vnoise(uv * 29.0 - offN + bestI * 3.1);
    float depth = clamp(-bestD / 0.30, 0.0, 1.0);
    float sheen = smoothstep(0.42, 0.80, cloudN * 0.55 + grain * 0.45) * p_clarity;
    vec3 frost = mix(c1, c2, clamp(0.05 + 0.72 * crystal + 0.52 * sheen + 0.12 * depth, 0.0, 0.95));
    // Crystal arms and the bright rim of every fan, even where the fans overlap.
    float edgeLine = 1.0 - smoothstep(0.0, 0.06, abs(bestD));
    frost = mix(frost, c2, clamp(0.55 * frontRing + 0.32 * edgeLine + 0.15 * depth * (1.0 - S), 0.0, 0.8));

    float a = inPool * mix(waterA, mix(0.9, 1.0, S), ice);
    vec3 rgb = mix(water, frost, ice);
    float rim = stroke(dPool, 0.016 + 0.006 * S) * inPool;
    rgb = mix(rgb, mix(c2, c1, 0.4), clamp(rim * 0.85, 0.0, 0.85));
    return vec4(inked(rgb, dPool), clamp(a, 0.0, 1.0));
  }

  // ---- Mode 1: crystalline fronts, needle fringes, seed flashes and the pond rim.
  float inPool = fillw(dPool, 0.65);
  if (inPool <= 0.001) return vec4(0.0);
  float toothN = 22.0 + 7.0 * mod(bestI, 3.0);
  float sec = bestAng / TURN * toothN;
  float cell = floor(sec);
  float ua = fract(sec) - 0.5;
  float rnd = hash21(vec2(mod(cell, toothN) + bestI * 9.0, floor(p_phase * 37.0)));
  float toothLen = p_fringe * (0.05 + 0.17 * rnd) * smoothstep(0.0, 0.2, bestProg);
  float prof = 1.0 - min(abs(ua) * 2.0, 1.0);
  float dTooth = max(-bestD - 0.045, bestD - toothLen * pow(prof, 1.35));
  float covNeedle = fillw(dTooth, 0.5);
  float tip = clamp(bestD / max(toothLen, 0.02), 0.0, 1.0);
  vec3 needleCol = mix(c1, c0, clamp(0.15 + 0.85 * tip, 0.0, 1.0));
  float line = stroke(bestD, 0.014 + 0.010 * p_fringe);
  vec3 lineCol = mix(c1, c0, 0.65);
  float rim = stroke(dPool, 0.016);
  vec3 rimCol = mix(c2, c1, 0.45);
  float needleA = covNeedle * inPool;
  float lineA = line * inPool;
  float rimA = rim;
  float ringA = frontRing * inPool;
  vec3 ringCol = mix(c1, c0, 0.55);
  float flashA = clamp(flash, 0.0, 1.0) * inPool;
  float glowA = (1.0 - S) * EDGE * 0.55 * halo(abs(bestD), 0.09) * inPool;
  float a = max(max(max(needleA, lineA), max(ringA, rimA)), max(flashA, glowA));
  if (a <= 0.002) return vec4(0.0);
  vec3 col = vec3(0.0);
  float wsum = 0.0;
  col += needleCol * needleA; wsum += needleA;
  col += lineCol * lineA; wsum += lineA;
  col += rimCol * rimA; wsum += rimA;
  col += ringCol * ringA; wsum += ringA;
  col += c0 * flashA; wsum += flashA;
  col += c1 * glowA; wsum += glowA;
  col = col / max(wsum, 1e-4);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
