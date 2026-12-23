// Shapes for light.borescope-blade-glow: a thin fibre-optic borescope probe glowing white at its tip inside a
// dark curved turbine casing, sweeping a bright halo and fading arc across the radial compressor blades.
import { defineShape } from '../core/define.ts';

/** Circular turbine casing cutaway with central rotor hub and radial compressor blades catching live sweep light. */
export const borescopeCasing = defineShape({
  name: 'borescope-casing',
  about:
    'A dark circular turbine casing cutaway with radial compressor blades: c0 machined casing and blade metal, ' +
    'c1 inner blade bevel highlight, c2 tinted rim sheen caught where the sweeping probe halo passes.',
  params: {
    /** Outer casing shroud radius in uv units. */
    radius: 0.72,
    /** Number of radial compressor blades (5..14, rounded). */
    blades: 9,
    /** Integer revolutions of the probe sweep per loop period (0 holds still for reduced motion). */
    turns: 1,
    /** Constant per-play angular offset in turns 0..1. */
    phase: 0,
    /** Strength of the tinted metallic rim catch, 0..1.8. */
    rimTint: 1,
    /** Angular trail length of the lit metal response, 0.4..1.65. */
    arcLen: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float R = max(p_radius, 0.05);
  float on = step(mix(0.01, 2.0 * px, S), R);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Seamless periodic sweep angle driven solely by U and whole turns (0 holds calmly still for reduced motion).
  float tipAng = (U * floor(max(0.0, p_turns) + 0.5) + p_phase) * TURN;
  // Angular distance lagging behind tipAng in [0, TURN).
  float lag = mod(tipAng - ang, TURN);
  float arcSpan = clamp(1.85 * p_arcLen, 0.7, 3.6);
  float sweepLit = exp(-pow(lag / max(arcSpan * 0.52, 0.2), 1.8));
  float headLit = pow(max(0.0, cos(ang - tipAng)), 6.0);
  float metalLight = clamp((sweepLit * 0.78 + headLit * 0.72) * clamp(p_rimTint, 0.2, 1.8), 0.0, 1.25);

  // Outer curved turbine casing shroud ring.
  float shroudW = R * 0.145;
  float dShroud = abs(r - (R - shroudW * 0.5)) - shroudW * 0.5;
  // Central rotor hub disc.
  float hubR = R * 0.24;
  float dHub = r - hubR;

  // Radial curved compressor blades spanning cleanly from rotor hub to inner casing wall.
  float nBlades = clamp(floor(p_blades + 0.5), 5.0, 14.0);
  float sector = TURN / nBlades;
  float twistedAng = ang - 0.36 * clamp((r - hubR) / max(R - hubR, 0.05), 0.0, 1.0);
  float localA = mod(twistedAng + sector * 0.5, sector) - sector * 0.5;
  float bladeHalfW = max(R * 0.062, mix(0.016, 0.90 * PIXEL, S));
  float dBladeAngle = abs(localA) * max(r, hubR * 0.55) - bladeHalfW * (0.76 + 0.34 * clamp(r / R, 0.0, 1.0));
  float dBladeRadial = max(hubR * 0.84 - r, r - (R - shroudW * 0.68));
  float dBlades = max(dBladeAngle, dBladeRadial);

  float dMetal = min(min(dShroud, dHub), dBlades);
  float metalA = fill(dMetal) * on;
  float quadFade = 1.0 - smoothstep(0.84, 0.99, r);
  float rimGlowA = (1.0 - S) * EDGE * 0.30 * halo(max(dMetal, 0.0), 0.055) * (0.28 + 0.72 * metalLight) * quadFade * on;

  // Sculptural blade shading: rich c0 metal body (un-crushed so recolour reaches 100% over light too),
  // crisp c1 leading-edge sheen, and vivid c2 rim catch where the sweeping probe halo passes.
  float leadEdge = smoothstep(-bladeHalfW, bladeHalfW, localA * r);
  float innerWall = smoothstep(R, R - shroudW * 1.1, r);
  vec3 metalCol = mix(c0 * 0.84, c0, 0.45 + 0.55 * leadEdge);
  metalCol = mix(metalCol, c1, clamp(leadEdge * 0.28 + headLit * 0.36, 0.0, 0.62));
  metalCol = mix(metalCol, c2, clamp(metalLight * (0.28 + 0.44 * innerWall), 0.0, 0.78));

  float a = max(metalA, rimGlowA);
  vec3 col = metalCol;

  float inkD = dMetal * max(1.0, 0.10 / max(shroudW, 0.02));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/** Bright curved arc left sweeping and fading behind the turning borescope probe tip along the casing wall. */
export const borescopeSweepArc = defineShape({
  name: 'borescope-sweep-arc',
  about:
    'A bright curved arc that sweeps across the turbine casing wall and fades smoothly behind the turning probe tip: ' +
    'c0 trailing rim arc tint, c1 bright leading beam, c2 hot tip crest. Flat themes taper width cleanly to zero.',
  params: {
    /** Arc centre radius inside the turbine casing in uv units. */
    radius: 0.61,
    /** Peak radial thickness of the arc at its leading head in uv units. */
    width: 0.12,
    /** Integer revolutions per loop period. */
    turns: 1,
    /** Constant per-play angular offset in turns 0..1. */
    phase: 0,
    /** Angular length multiplier of the fading arc (0.4..1.65). */
    arcLen: 1,
    /** Rim tint boost 0.35..1.8. */
    rimTint: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.2 * px, 0.42 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float tipAng = (U * floor(max(0.0, p_turns) + 0.5) + p_phase) * TURN;
  // Angular lag behind tipAng in [0, TURN): 0 at the glowing probe head, increasing backward along the faded arc.
  float lag = mod(tipAng - ang, TURN);
  float span = clamp(1.95 * p_arcLen, 0.72, 3.8);

  // Smooth leading shoulder just ahead of lag = 0 (always edge0 < edge1 for portable GLSL/WGSL).
  float aheadCap = smoothstep(TURN - 0.24, TURN, lag);
  float tailT = clamp(1.0 - lag / max(span, 0.1), 0.0, 1.0);
  float trailEnv = max(pow(tailT, 2.2), aheadCap * 0.92);

  // Radial distance to the curved casing wall arc.
  float dr = abs(r - p_radius);
  // Flat themes taper the arc's radial width cleanly to 0 along the trail (zero pixel dither!).
  float flatW = max(w * tailT, 0.78 * PIXEL * S);
  float flatOn = step(mix(1e-4, cutoff, S), w * tailT) * step(lag, span);
  float dFlat = dr - flatW;
  float flatA = fillw(dFlat, 0.16) * flatOn;

  // Soft themes: distinctly directional glowing comet arc hugging the curved metal, dark on the far side.
  float quadFade = 1.0 - smoothstep(0.84, 0.99, r);
  float softCore = exp(-pow(dr / max(w * 1.05, 0.025), 2.0)) * trailEnv;
  float softHalo = exp(-pow(dr / max(w * 2.4, 0.055), 2.0)) * trailEnv * 0.50;
  float rawSoft = (softCore + softHalo) * (0.68 + 0.42 * clamp(p_rimTint, 0.3, 1.8)) * quadFade;
  float softA = (rawSoft / (1.0 + rawSoft * 0.80)) * step(0.002, p_width);

  // Leading edge glows hot c2 -> c1, trailing curved fade carries rich c0 rim tint.
  float headHot = max(pow(tailT, 3.4), aheadCap * 0.85);
  vec3 col = mix(c0, c1, clamp(max(tailT * 0.82, aheadCap * 0.75), 0.0, 0.88));
  col = mix(col, c2, clamp(headHot * 0.85, 0.0, 0.94));

  float a = mix(softA, flatA, S) * on;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Sweeping luminous inspection halo centred on the turning fibre-probe tip. */
export const borescopeProbeHalo = defineShape({
  name: 'borescope-probe-halo',
  about:
    'The circular optical halo sweeping with the fibre-probe tip across the curved metal: ' +
    'c0 outer tinted rim, c1 bright inspection pool, c2 white-hot tip core.',
  params: {
    /** Orbit radius of the probe tip inside the quad in uv units. */
    orbitR: 0.56,
    /** Halo radius in uv units. */
    haloR: 0.28,
    /** Integer revolutions per loop period. */
    turns: 1,
    /** Constant per-play angular offset in turns 0..1. */
    phase: 0,
    /** Rim tint weight 0.35..1.8. */
    rimTint: 1,
    /** Ring width scale for flat themes (thinned to 0 on close). */
    width: 0.09,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.15 * px, 0.42 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w);

  float tipAng = (U * floor(max(0.0, p_turns) + 0.5) + p_phase) * TURN;
  vec2 tipPos = vec2(cos(tipAng), sin(tipAng)) * p_orbitR;
  float dTip = length(uv - tipPos);
  float hr = max(p_haloR, 0.05);
  float rn = dTip / hr;

  float quadFade = 1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y)));

  // Soft themes: silky radial borescope spotlight pool with soft-knee roll-off and tinted outer rim.
  float spot = pow(clamp(1.0 - rn, 0.0, 1.0), 1.9);
  float outerRim = exp(-pow(abs((rn - 0.68) / 0.22), 2.0)) * 0.55 * clamp(p_rimTint, 0.3, 1.8);
  float hotCore = exp(-pow(rn / 0.26, 2.0)) * 0.85;
  float rawSoft = (spot * 0.72 + outerRim + hotCore) * quadFade;
  float softA = (rawSoft / (1.0 + rawSoft * 0.82)) * step(0.002, p_width);
  vec3 softCol = mix(c0, c1, clamp(spot * 0.85 + 0.2, 0.0, 0.9));
  softCol = mix(softCol, c2, clamp(hotCore * 0.95, 0.0, 0.95));

  // Flat themes: crisp concentric spotlight ring + bright inner halo disc centred on the turning tip.
  float drawW = max(w, 0.8 * PIXEL * S);
  float dRing = abs(dTip - hr * 0.62) - drawW * 0.78;
  float dInner = dTip - min(hr * 0.24, drawW * 1.65);
  float aRing = fillw(dRing, 0.16) * on;
  float aInner = fill(dInner) * on;
  float flatA = max(aRing, aInner) * step(max(abs(uv.x), abs(uv.y)), 0.96);
  vec3 flatCol = mix(c0, c1, clamp(aInner * 0.75 + 0.25, 0.0, 0.9));
  flatCol = mix(flatCol, c2, aInner * 0.65);

  vec3 col = mix(softCol, flatCol, S);
  float a = mix(softA, flatA, S);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Thin flexible fibre-optic borescope shaft curving from the casing port to its white-glowing turning tip. */
export const borescopeProbeArm = defineShape({
  name: 'borescope-probe-arm',
  about:
    'A slender flexible fibre-optic borescope probe entering from a turbine casing port to its glowing white tip: ' +
    'c0 braided fibre sheath, c1 optical core highlight along the shaft, c2 bright white tip emitter.',
  params: {
    /** Orbit radius of the articulated probe tip in uv units. */
    orbitR: 0.56,
    /** Casing entry port radius in uv units. */
    portR: 0.67,
    /** Shaft thickness (full width) in uv units. */
    width: 0.052,
    /** Integer revolutions per loop period. */
    turns: 1,
    /** Constant per-play angular offset in turns 0..1. */
    phase: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
float bsSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.1 * px, 0.36 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w);

  float tipAng = (U * floor(max(0.0, p_turns) + 0.5) + p_phase) * TURN;
  // Probe enters cleanly through the lower-left casing shroud grommet and curves smoothly to the turning tip.
  vec2 p0 = vec2(-0.68, -0.73) * p_portR;
  vec2 p2 = vec2(cos(tipAng), sin(tipAng)) * p_orbitR;
  vec2 p1 = vec2(-0.18, -0.20) * p_portR + p2 * 0.25;

  // 6-segment smooth quadratic Bezier approximation (6 <= 8 loop cap, 100% WGSL portable).
  float dCurve = 10.0;
  float bestT = 0.0;
  vec2 prev = p0;
  for (int i = 1; i <= 6; i++) {
    float t = float(i) / 6.0;
    float omt = 1.0 - t;
    vec2 cur = omt * omt * p0 + 2.0 * omt * t * p1 + t * t * p2;
    float ds = bsSeg(uv, prev, cur);
    if (ds < dCurve) {
      dCurve = ds;
      bestT = t;
    }
    prev = cur;
  }

  float drawW = max(w, 0.85 * PIXEL * S);
  float dShaft = dCurve - drawW;
  // Glowing optical white tip bead seated squarely at the end of the fibre probe.
  float tipR = max(drawW * 2.15, 1.3 * PIXEL * S);
  float dTip = length(uv - p2) - tipR;
  // Small port collar grommet bolted flush on the casing shroud ring.
  float dPort = length(uv - p0) - drawW * 1.85;

  float dAll = min(min(dShaft, dTip), dPort);
  float bodyA = fill(dAll) * on;
  float tipGlowA = (1.0 - S) * EDGE * 0.85 * halo(max(dTip, 0.0), tipR * 2.8) * on;
  float a = max(bodyA, tipGlowA);

  // Fibre sheath in c0 brightening toward c1 near the tip, with white-hot c2 emitter at the lens tip.
  float tipMask = fillw(dTip, 0.16);
  vec3 shaftCol = mix(c0, c1, clamp(bestT * 0.72, 0.0, 0.82));
  vec3 col = mix(shaftCol, c2, clamp(tipMask + tipGlowA * 0.65, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.10 / max(drawW, 0.02));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
