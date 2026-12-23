// A V-shaped boat wake peeling backward from the bow along -x. Loops seamlessly on U (using integer `flow`
// cycles, never reading T or SEED), grows smoothly from the bow on open (`grow`), and thins cleanly away on
// stop (`thin` scaled up via close.p). Crisp solid fills on flat themes (zero ghost/checker fades).
import { defineShape } from '../core/define.ts';

export const boatWake = defineShape({
  name: 'boat-wake',
  about:
    'A diverging V-wake of foaming wavelets behind a bow moving along +x: c0 bright V-arm foam, c1 deeper churned ' +
    'stern water, c2 sunlit bow and outer crest accent shimmer.',
  params: {
    /** Tangent of the V half-angle (dy / dx). */
    tanA: 0.38,
    /** Quad half-height divided by wake length L, so uv maps to aspect-true wake fractions. */
    hRatio: 0.56,
    /** Thickness multiplier of the V foam arms (0.5..1.8). */
    thick: 1,
    /** Whole wavelet flow cycles per layer period U (keep whole for seamless loops; 0 for intros). */
    flow: 3,
    /** Extra flow phase offset in cycles (animate into 0 for seamless intro hand-off). */
    phase: 0,
    /** Opening reach fraction from bow backward (0.05..1). */
    grow: 1,
    /** Release thin-out sentinel: 0.001 while running; scale up to 1000 via close.p to thin away cleanly. */
    thin: 0.001,
  },
  glsl: `vec4 shape(vec2 uv) {
  float thin = clamp((p_thin - 0.002) / 0.998, 0.0, 1.0);
  if (p_grow <= 0.02 || thin >= 0.95) return vec4(c0, 0.0);

  // Convert uv into aspect-true fractions of wake length L: wx=0 at bow, wx=1 at tail; wy>=0 from centreline.
  float wx = (0.78 - uv.x) * 0.66;
  float wy = abs(uv.y) * max(p_hRatio, 0.15);
  float tanA = max(p_tanA, 0.08);
  float cosA = inversesqrt(1.0 + tanA * tanA);
  float len = max(p_grow, 0.05);
  float growW = smoothstep(0.04, 0.38, p_grow);

  // Seamless backward-streaming periodic wavelet phase (integer p_flow guarantees U=0 equals U=1).
  float cyc = 6.2831853 * (wx * 4.0 - p_flow * U - p_phase + PLAY);
  float cyc2 = 6.2831853 * (wx * 7.0 - p_flow * U - p_phase + PLAY * 1.7);
  float wave = sin(cyc - wy * 8.0);
  float wave2 = sin(cyc2 + wy * 5.0);

  // Longitudinal envelope: rounded prow at bow (wx=0), tapers cleanly toward wx=len.
  float s = clamp(wx / len, 0.0, 1.0);
  float headIn = smoothstep(-0.035, 0.045, wx);
  float tailOut = 1.0 - smoothstep(0.56, 0.98, s);
  float env = headIn * tailOut;

  // Smooth organic release thinning (no hard vertical chop): narrows arms and breaks into dissolving foam streaks.
  float releaseKeep = max(0.0, 1.0 - thin * 1.08);
  float breakPat = 0.5 + 0.5 * sin(cyc * 1.35 + 0.7 * wave2);
  float tailBreak = mix(1.0, smoothstep(0.14 + 0.58 * thin, 0.68 + 0.28 * thin, breakPat), smoothstep(0.28, 0.85, s));

  // Main diverging V-arm centerline with gentle organic Kelvin wavelet undulation.
  float armY = max(0.0, wx) * tanA + 0.022 * p_thick * growW + wave * 0.011 * p_thick * smoothstep(0.06, 0.48, s);
  float dPerp = abs(wy - armY) * cosA;
  float dBow = length(vec2(min(wx, 0.0), max(0.0, wy - 0.022 * p_thick * growW)));
  float dArm = wx < 0.0 ? dBow : dPerp;

  // Secondary inner Kelvin trough (soft themes only: adds rich water depth inside the V).
  float innerY = max(0.0, wx) * tanA * 0.58 + 0.01 * p_thick + wave2 * 0.008 * p_thick;
  float dInner = wx < 0.05 ? length(vec2(wx - 0.05, wy)) : abs(wy - innerY) * cosA;

  // Churned centre stern band running along wy=0 behind the bow and smoothly closing up toward the tail.
  float sternTaper = smoothstep(0.04, 0.16, s) * (1.0 - smoothstep(0.38, 0.86, s));
  float sternHalf = (0.062 * p_thick * growW * (1.0 - 0.6 * s) + 0.009 * wave2) * sternTaper * releaseKeep;
  float dStern = wx < 0.05 ? length(vec2(wx - 0.05, wy)) : wy - sternHalf;

  // Width of the main foam arm: crisp at the bow, broad through the middle, then tapers and breaks into specks.
  float armW = (0.036 + 0.024 * smoothstep(0.0, 0.3, s)) * p_thick * growW * (1.0 - 0.58 * smoothstep(0.42, 0.96, s));
  armW *= (0.86 + 0.18 * wave) * releaseKeep * tailBreak;
  float innerW = 0.024 * p_thick * growW * (1.0 - 0.7 * s) * (0.75 + 0.25 * wave2) * releaseKeep * smoothstep(0.08, 0.24, s);

  // Quad border guard guarantees zero clipping on any aspect or parameter value.
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  // ---- Soft-edge themes (neon): velvety glowing foam V-arms, soft inner trough, bright bow wave flare.
  float softArm = smoothstep(armW + 0.04, max(armW * 0.22, 0.002), dArm) * env * smoothstep(0.002, 0.016, armW);
  float softInner = smoothstep(innerW + 0.035, max(innerW * 0.2, 0.002), dInner) * env * 0.55 * smoothstep(0.002, 0.014, innerW);
  float softStern = (1.0 - smoothstep(-0.02, 0.048, dStern)) * sternTaper * releaseKeep * 0.62;
  float bowFlare = exp(-length(vec2(wx * 2.6, wy * 3.4)) * 5.2) * releaseKeep * growW;
  float softA = clamp(max(max(softArm, softInner), softStern) + bowFlare * 0.65, 0.0, 1.0) * edgeFade;

  // ---- Flat themes (toon, pixel): bold graphic V-arms + tapered stern band (zero thin scribbles, zero ghosts!).
  // dBow already bounds wx < 0 into a sleek rounded prow, so only cut the rear tail at wx > len.
  float flatScale = max(p_hRatio, 0.28);
  float dArmFlat = (dArm - armW * 1.15) / flatScale;
  float dSternFlat = (dStern - 0.004 * p_thick) / flatScale;
  float dTailCut = (wx - len * (0.94 - 0.16 * thin)) / flatScale;
  float dMainFlat = max(dArmFlat, dTailCut);
  float dCenterFlat = max(dSternFlat, max(0.06 - wx, wx - len * (0.82 - 0.18 * thin)) / flatScale);
  // Drop each piece cleanly once its half-width thins below a crisp threshold.
  float armMask = step(0.011, armW);
  float sternMask = step(0.014, sternHalf);
  float dFlat = min(mix(1.0, dMainFlat, armMask), mix(1.0, dCenterFlat, sternMask));
  float flatA = fill(dFlat) * step(0.02, edgeFade);

  float a = mix(flatA, softA, EDGE);

  // Clean 3-role water colouring (c0 primary, c1 secondary, c2 accent) without zebra-striping:
  // outer foam edge & bow crest gleam in accent (c2), main V-arms in primary (c0), stern churn & inner wake in secondary (c1).
  float isMain = (1.0 - smoothstep(-0.015, 0.035, dArm - armW * 1.1));
  float outerRim = smoothstep(armY - 0.008 * p_thick, armY + armW * 0.85, wy) * isMain;
  float bowAccent = exp(-length(vec2(max(0.0, wx) * 2.2, wy * 2.8)) * 3.8) * isMain;
  float accentMix = clamp(max(outerRim * 0.68, bowAccent * 0.88) + 0.14 * smoothstep(0.4, 0.95, wave) * isMain, 0.0, 0.88);
  vec3 bodyCol = mix(c1, c0, clamp(isMain + 0.12 * (1.0 - s), 0.0, 1.0));
  vec3 col = mix(bodyCol, c2, accentMix);

  // On toon, keep ink framing strong on broad foam arms without choking thin tips.
  float inkSafe = smoothstep(0.04, 0.088, (max(armW, sternHalf) * 2.2) / flatScale);
  vec3 finalCol = mix(col, inked(col, dFlat), mix(inkSafe, 1.0, EDGE));
  return vec4(finalCol, a);
}`,
});
