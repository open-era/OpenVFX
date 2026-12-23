// Nitro boost exhaust flame shape: a supersonic jet shooting along +x from the nozzle (uv.x = -0.78) to its tip.
// Part 0 draws the 3-band outer flame cone (c0 = primary, c1 = hot core, c2 = secondary sheath);
// Part 1 draws the pulsing Mach shock diamonds along the jet axis (c0 = accent, c1 = hot core, c2 = primary).
import { defineShape } from '../core/define.ts';

/**
 * Directional vehicle boost flame jet along +x.
 * Keep reach in 0..1 and spread in 0..1 so the quad's generous border margins prevent quad-edge clipping.
 */
export const boostJet = defineShape({
  name: 'boost-jet',
  about: 'A nitro exhaust flame jet shooting along +x that folds into a wide pulsing cone with supersonic Mach diamonds.',
  params: {
    /** Current jet length as a fraction of the quad's drawable span (0..1). */
    reach: 1,
    /** Current cone half-width as a fraction of the quad's drawable half-height (0..1). */
    spread: 0.65,
    /** Shape profile: 0 is a sleek supersonic lance, 1 is a wider flared afterburner cone. */
    cone: 0,
    /** Pulse intensity 0..1: brightens the hot core and swells the Mach shock diamonds. */
    pulse: 0.5,
    /** Flame edge turbulence and tail flicker strength (0..2). */
    turb: 1,
    /** 0 = main 3-band flame plume, 1 = Mach shock diamonds inside the core. */
    part: 0,
    /** Theme art-pixel size (fx.look.theme.pixel) for crisp whole-pixel silhouettes in pixel themes. */
    px: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_reach <= 0.015 || p_spread <= 0.015) return vec4(c0, 0.0);
  float hard = step(0.5, p_px);
  float x0 = -0.78;
  // Soft border fade on glow only so nothing ever clips against the quad edge.
  float borderMask = (1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y))));

  // Rapid downstream flow noise along +x; anchored steady at the nozzle (t = 0) and livelier near the flame tip.
  float playS = floor(fract(PLAY) * 67.0) * 0.37;
  float flowT = fract(T * 4.6) * 6.2831853;
  float n1 = vnoise(vec2(uv.x * 5.2 - T * 16.0 + playS, uv.y * 5.2 + playS * 0.7));
  float n2 = vnoise(vec2(uv.x * 11.0 - T * 25.0 + playS * 1.3, uv.y * 8.5));
  float wave = ((n1 - 0.5) * 0.72 + (n2 - 0.5) * 0.28) * p_turb;
  float tipJitter = (vnoise(vec2(T * 14.0 + playS, playS * 1.9)) - 0.5) * 0.09 * p_turb;

  // Apply tip length jitter directly to span so halfW always tapers smoothly to 0 right at the flame tip (no blunt chop).
  float span = max(0.06, p_reach * 1.50 * (1.0 + tipJitter));
  float t = (uv.x - x0) / span;
  float tc = clamp(t, 0.0, 1.0);

  // Lateral centerline sway near the tail during flicker, pinned at the exhaust nozzle.
  float sway = wave * 0.08 * smoothstep(0.10, 0.95, tc);
  float ay = abs(uv.y - sway);

  // Part 0: main jet flame cone (primary body, hot core tongue, secondary outer sheath & tapered flame tip).
  if (p_part < 0.5) {
    float maxW = min(0.58, p_spread * 0.58);
    // Continuous parabolic-root flame profiles: rounded exhaust nose at tc=0, roaring belly, sharp tapered tip at tc=1.
    // Normalized so peak equals 1.0 cleanly with zero nozzle shoulder seam at any reach or cone width.
    float lanceProf = pow(max(tc, 1e-5), 0.34) * pow(max(1.0 - tc, 1e-5), 1.02) * 2.02;
    float coneProf = pow(max(tc, 1e-5), 0.44) * pow(max(1.0 - tc, 1e-5), 0.84) * 2.34;
    float prof = mix(lanceProf, coneProf, clamp(p_cone, 0.0, 1.0));
    // Licking flame tongues along the flanks, tapering cleanly to 0 at nozzle and tip.
    float lick = 1.0 + wave * 0.28 * sin(tc * 3.14159265) * (0.68 + 0.32 * sin(flowT));
    float halfW = maxW * prof * clamp(lick, 0.68, 1.26);

    // Single seamless distance field: rounded nose at x0, smooth flame body, pointed tip at x0 + span.
    float dLeft = length(vec2(max(x0 - uv.x, 0.0), ay));
    float dRight = length(vec2(max(uv.x - (x0 + span), 0.0), ay));
    float d = uv.x < x0 ? dLeft : (uv.x > x0 + span ? dRight : ay - halfW);

    // Flat themes draw crisp inked/pixelated silhouettes with zero semi-transparent ghosting.
    float solid = mix(fillw(d, 0.20), step(d, 0.0), hard);
    float glowA = EDGE * (0.50 + 0.30 * p_pulse) * halo(max(d, 0.0), 0.11 + 0.06 * p_spread) * borderMask;
    float a = clamp(max(solid, glowA), 0.0, 1.0);
    if (a <= 0.002) return vec4(c0, 0.0);

    // Colour bands from hot core centerline -> main primary flame -> deeper secondary outer sheath and tip.
    float rNorm = ay / max(halfW, 0.015);
    float coreReach = 0.52 + 0.20 * p_pulse;
    float coreField = clamp(1.0 - length(vec2(rNorm / 0.50, tc / coreReach)), 0.0, 1.0);
    float secField = clamp(smoothstep(0.46, 0.90, rNorm) + smoothstep(0.46, 0.92, tc) * 0.85, 0.0, 1.0);

    // Crisp cel bands in flat themes; lush continuous plasma gradient in soft themes.
    float coreBand = mix(step(0.32, coreField), smoothstep(0.08, 0.70, coreField), EDGE);
    float secBand = mix(step(0.48, secField), smoothstep(0.24, 0.88, secField), EDGE);
    vec3 flameCol = mix(c0, c2, secBand);
    flameCol = mix(flameCol, c1, coreBand);

    // Soft outer halo shifts toward secondary/primary; inked outline wraps the flat silhouette cleanly.
    vec3 flatCol = inked(flameCol, d);
    vec3 softCol = mix(mix(c0, c2, 0.45), flameCol, clamp(solid, 0.0, 1.0));
    vec3 rgb = mix(flatCol, softCol, EDGE);
    return vec4(rgb, a);
  }

  // Part 1: Supersonic Mach shock diamonds pulsing along the center axis (c0 = accent, c1 = hot core).
  float maxW = min(0.56, p_spread * 0.56);
  float dMin = 10.0;
  float bestI = 0.0;
  for (int i = 0; i < 3; i += 1) {
    float fi = float(i);
    float centerT = 0.17 + fi * 0.23 + 0.03 * p_pulse;
    float cx = x0 + span * centerT;
    float scaleD = (1.0 - fi * 0.20) * (0.76 + 0.36 * p_pulse);
    float dx = abs(uv.x - cx) / max(0.035, span * 0.135 * scaleD);
    float dy = ay / max(0.025, maxW * 0.44 * scaleD);
    // Crisp Manhattan diamond normalized back into UV-like distance units.
    float dDia = (dx + dy - 1.0) * min(span * 0.095, maxW * 0.32) * scaleD;
    if (dDia < dMin) {
      dMin = dDia;
      bestI = fi;
    }
  }
  float solid = mix(fillw(dMin, 0.16), step(dMin, 0.0), hard);
  float glowA = EDGE * (0.56 + 0.36 * p_pulse) * halo(max(dMin, 0.0), 0.075) * borderMask;
  float a = clamp(max(solid, glowA), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Bold c0 (accent) Mach shock diamonds with a tight incandescent c1 (core) heart.
  float innerHot = mix(step(dMin, -0.042), (1.0 - smoothstep(-0.055, -0.005, dMin)), EDGE) * (1.0 - bestI * 0.18);
  vec3 diaCol = mix(c0, c1, clamp(innerHot * (0.48 + 0.36 * p_pulse), 0.0, 0.88));
  vec3 softCol = mix(c0, diaCol, clamp(solid, 0.0, 1.0));
  vec3 rgb = mix(diaCol, softCol, EDGE);
  return vec4(rgb, a);
}`,
});
