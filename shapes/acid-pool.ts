// A bubbling acid / toxic waste pool for ground space.
// Every animated term reads U (0..1 per layer period) with whole-integer multiples of TAU and a constant per-play
// `phase`, never T or SEED, so a 2 s loop joins with zero seam.
import { defineShape } from '../core/define.ts';

export const acidPuddle = defineShape({
  name: 'acid-puddle',
  about: 'A flat, uneven acid pool on the floor with a bright creeping rim, organic liquid ooze and swelling popping bubbles. Use with space: ground.',
  params: {
    /** Mean pool radius as a fraction of the quad half-size (leave room for lobes, creep and halo). */
    radius: 0.72,
    /** Width of the bright uneven acid rim in uv units. */
    rim: 0.075,
    /** How far the uneven edge creeps out and back over each loop (0 holds steady). */
    creep: 1,
    /** Number of surface bubbles swelling and popping per loop (0..6, rounded). */
    bubbles: 5,
    /** Constant per-play angle/pattern seed in 0..1 (never read SEED in a looping layer). */
    phase: 0,
    /** 1 for flat themes (toon/pixel), 0 for soft glowing themes. */
    solid: 0,
    /** 1 while looping normally; 0 holds surface motion still for reduced motion. */
    flow: 1,
    /** 1 deepens c1 for the un-recoloured single-hue acid body; 0 keeps c1 at full strength when a second colour is given. */
    deep: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float ph = fract(p_phase) * TAU;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Uneven organic puddle contour that creeps smoothly out and back once per 2 s period (exact seam at U = 0 and 1).
  float loopA = TAU * U * p_flow;
  float lobes = 0.078 * sin(ang * 3.0 + ph)
    + 0.056 * cos(ang * 5.0 - ph * 1.37)
    + 0.028 * sin(ang * 7.0 + ph * 0.63);
  float creepWave = 0.04 * p_creep * (
    0.65 * sin(ang * 4.0 + ph + loopA) +
    0.35 * cos(ang * 6.0 - ph * 0.8 - loopA)
  );
  float edgeR = p_radius * (1.0 + lobes + creepWave);
  float d = r - edgeR;
  float rn = r / max(edgeR, 1e-4);

  // Guard against quad edge clipping.
  float guard = 1.0 - smoothstep(0.88, 0.985, r);
  float bodyA = fill(d * 1.7) * guard;

  // Organic swirling liquid acid interior using circular-path fbm (100% seamless over U, zero grid pattern).
  vec2 drift = vec2(cos(loopA), sin(loopA)) * 0.34;
  vec2 seedOff = vec2(fract(p_phase * 7.13) * 4.0, fract(p_phase * 13.7) * 4.0);
  float n1 = fbm(uv * 2.9 + drift + seedOff);
  float n2 = fbm(uv * 4.6 - drift * 0.8 + seedOff + vec2(3.1, 1.7));
  float liquid = smoothstep(0.24, 0.78, 0.62 * n1 + 0.38 * n2);

  // Two churning liquid colours across the interior: deep/subsurface c1 swirling into main c0.
  vec3 subAcid = c1 * mix(1.0, mix(0.42, 0.58, S), clamp(p_deep, 0.0, 1.0));
  float bodyMix = clamp(liquid * 0.86 + (rn - 0.34) * 0.42 + 0.09, 0.0, 1.0);
  bodyMix = mix(bodyMix, smoothstep(0.32, 0.68, bodyMix), S * 0.65);
  vec3 midAcid = mix(subAcid, c0, bodyMix);

  // Frothy bright reactive veins on the highest churn crests (c2).
  float foamVeins = smoothstep(0.64, 0.9, liquid) * smoothstep(0.18, 0.82, rn);
  midAcid = mix(midAcid, c2, foamVeins * 0.58);

  // Bright, uneven glowing rim around the pool perimeter (c2 reactive edge).
  float rimW = max(p_rim * 1.38, 1.75 * PIXEL * S);
  float rimFactor = 1.0 - smoothstep(0.0, rimW, max(-d, 0.0));
  float rimHot = 1.0 - smoothstep(0.0, rimW * 0.52, abs(d + rimW * 0.36));
  vec3 poolRgb = mix(midAcid, mix(c0, c2, 0.78), rimFactor * 0.92);
  poolRgb = mix(poolRgb, c2, rimHot * (0.82 + 0.14 * (1.0 - S)));

  // Surface bubbles: swell smoothly into glossy domes and pop into expanding surface rings (seamless over U).
  float bubCount = clamp(floor(p_bubbles + 0.5), 0.0, 6.0);
  float bubGlow = 0.0;
  float bubSpec = 0.0;
  float bubRing = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float live = fi < bubCount ? 1.0 : 0.0;
    float h0 = hash21(vec2(fi + 1.3, fract(p_phase * 17.3)));
    float h1 = hash21(vec2(fi + 9.7, fract(p_phase * 29.1)));
    float ba = h0 * TAU + fi * 1.0472;
    float br = p_radius * (0.14 + 0.48 * sqrt(h1));
    vec2 bc = vec2(cos(ba), sin(ba)) * br;
    // Two pops per loop for the first two bubbles, one per loop for the rest — all whole multiples of U.
    float cycles = i < 2 ? 2.0 : 1.0;
    float bu = fract(U * cycles * p_flow + h0 + fi * 0.19);
    // Swell from 0..0.68, then burst into a crisp expanding surface ring from 0.68..0.96.
    float swell = smoothstep(0.04, 0.66, bu) * (1.0 - smoothstep(0.66, 0.72, bu));
    float popT = clamp((bu - 0.68) / 0.28, 0.0, 1.0);
    float popOn = step(0.68, bu) * (1.0 - step(0.96, bu));
    float maxR = (0.095 + 0.055 * h1) * max(p_radius / 0.72, 0.65);
    float curR = maxR * (0.28 + 0.72 * swell);
    float bd = length(uv - bc) - curR;
    float dome = live * swell * fill(bd * 3.2);
    // Glossy specular crescent on upper-left of each swelling bubble dome.
    float specD = length(uv - (bc + vec2(-curR * 0.3, curR * 0.32))) - curR * 0.36;
    bubSpec = max(bubSpec, dome * fill(specD * 4.5));
    bubGlow = max(bubGlow, dome * (0.58 + 0.42 * smoothstep(-curR, 0.0, bd)));
    // Popping ripple ring on the acid surface: bold and crisp so flat themes never break it into thin dots.
    float ringR = maxR * (0.9 + 1.25 * popT);
    float ringW = max(0.036 * (1.0 - 0.5 * popT), 1.35 * PIXEL * S);
    float rd = abs(length(uv - bc) - ringR) - ringW * 0.5;
    float popFade = (1.0 - smoothstep(0.12, 1.0, popT));
    bubRing = max(bubRing, live * popOn * popFade * fill(rd * 3.0));
  }

  // Layer bubbles and pop rings cleanly over the liquid pool interior.
  float insideMask = (1.0 - smoothstep(-0.02, 0.02, d));
  poolRgb = mix(poolRgb, mix(c0, c2, 0.65), clamp(bubGlow * insideMask * 0.88, 0.0, 1.0));
  poolRgb = mix(poolRgb, c2, clamp(max(bubSpec, bubRing * 0.94) * insideMask, 0.0, 1.0));
  poolRgb = inked(poolRgb, d);

  // Soft radioactive rim halo on glowing themes only; flat themes keep crisp solid edge.
  float haloA = (1.0 - S) * EDGE * 0.64 * halo(max(d, 0.0), 0.17) * guard;
  vec3 haloRgb = mix(c0, c2, 0.55);

  float a = bodyA + haloA * (1.0 - bodyA);
  vec3 rgb = (poolRgb * bodyA + haloRgb * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
