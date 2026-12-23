// Anglerfish lure shapes: the hanging bioluminescent bulb (lureBulb) and its breathing underwater halo (lureHalo).
// Both read U (0..1 per loop period) with whole-number pulse cycles so loops close seamlessly without any jump.
import { defineShape } from '../core/define.ts';

const BULB_GLSL = `
float lureSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 lureOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.1);
  float pulses = max(1.0, floor(p_pulses + 0.5));
  float breath = 0.5 - 0.5 * cos(TURN * pulses * U);
  float warmth = clamp(p_warmth, 0.0, 1.0);

  // Organic pear-drop lure bulb: plump lower luminous sac smoothly joined to a narrow top collar where the rod plugs in.
  vec2 bodyC = vec2(0.0, -0.09 * R);
  float bodyR = 0.80 * R;
  float dSac = length(uv - bodyC) - bodyR;
  float dNeck = length(uv - vec2(0.0, 0.64 * R)) - 0.25 * R;
  float d = lureSmin(dSac, dNeck, 0.26 * R);
  float cover = fill(d);

  // Radial coordinates inside the luminous sac (0 at centre, 1 at rim).
  vec2 q = (uv - bodyC) / max(bodyR, 1e-4);
  float r = length(q);
  float warmR = mix(0.34, 0.78, warmth) * (0.90 + 0.14 * breath);
  float coreR = mix(0.24, 0.42, warmth) * (0.90 + 0.16 * breath);

  // Gentle bioluminescent internal convection shimmer inside the translucent skin on soft themes.
  float grain = vnoise(q * 3.0 + vec2(p_phase * 7.0, -0.5 * sin(TURN * U)));

  // Soft-theme translucent bulb: outer pearlescent skin (c0), warm inner bioluminescent organ (c2), pale hot heart (c1).
  float inWarmSoft = 1.0 - smoothstep(warmR * 0.20, warmR * 1.15, r);
  float inCoreSoft = 1.0 - smoothstep(0.0, coreR * 1.05, r);
  float rimSoft = smoothstep(0.58, 0.96, r);
  vec3 softRgb = mix(c0, c2, clamp(inWarmSoft * (0.48 + 0.50 * warmth), 0.0, 1.0));
  softRgb = mix(softRgb, c1, clamp(inCoreSoft * (0.68 + 0.24 * breath), 0.0, 1.0));
  softRgb = mix(softRgb, c0, rimSoft * 0.30);
  softRgb *= 0.92 + 0.12 * grain;

  // Flat-theme crisp banded shading: zero alpha mud, unmistakable outer skin, warm organ and hot centre.
  float dWarm = (r - warmR) * bodyR;
  float dCore = (r - coreR * 0.80) * bodyR;
  float warmMask = fill(dWarm);
  float coreMask = fill(dCore);
  vec3 flatRgb = mix(c0, c2, warmMask * (0.50 + 0.50 * warmth));
  flatRgb = mix(flatRgb, c1, coreMask);

  vec3 bodyRgb = mix(softRgb, flatRgb, S);

  // Top collar cap where the slender rod attaches to the bulb.
  float capMask = smoothstep(0.48 * R, 0.66 * R, uv.y);
  bodyRgb = mix(bodyRgb, mix(c0, c2, 0.42), capMask * 0.55);

  // Subtle wet-glass membrane highlight on the upper-left shoulder of the bulb (kept crisp on flat themes).
  vec2 sp = rot2(0.62) * (q - vec2(-0.36, 0.38));
  float dSpec = (length(sp / vec2(0.22, 0.09)) - 1.0) * 0.09 * bodyR;
  float specA = fill(dSpec) * (0.65 + 0.20 * breath);
  bodyRgb = mix(bodyRgb, c1, clamp(specA * 0.72, 0.0, 1.0));

  // Soft outer bioluminescent bloom around the bulb on soft themes only, tapered cleanly before the quad edge.
  float outer = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float auraA = (1.0 - S) * EDGE * (0.56 + 0.26 * breath) * halo(max(d, 0.0), 0.30 * R) * outer;
  vec3 auraRgb = mix(c0, c2, warmth * 0.55);

  return lureOver(vec4(inked(bodyRgb, d), cover), vec4(auraRgb, auraA));
}
`;

/** The hanging pale lure bulb at the tip of the anglerfish rod. */
export const lureBulb = defineShape({
  name: 'lure-bulb',
  about:
    'An organic hanging lure bulb: c0 translucent outer skin, c1 pale hot centre and wet highlight, c2 warm inner organ.',
  params: {
    radius: 0.68,
    /** Breathing pulses per loop period (rounded to a whole number). */
    pulses: 2,
    /** Warm inner glow share, 0 (cool pale core) to 1 (broad warm inner glow). */
    warmth: 0.45,
    /** 1 for flat/solid themes (no see-through haze), 0 for soft themes. */
    solid: 0,
    /** Per-play seed phase offset. */
    phase: 0,
  },
  glsl: BULB_GLSL,
});

const HALO_GLSL = `
float lureArcSdf(vec2 p, float ra, float halfA, float w) {
  p.y = abs(p.y);
  vec2 sc = vec2(cos(halfA), sin(halfA));
  float d = (p.y * sc.x > p.x * sc.y) ? length(p - sc * ra) : abs(length(p) - ra);
  return d - w;
}

float lureArcRing(vec2 uv, float ra, float halfA, float w, float rot, float count) {
  float seg = 6.2831853 / count;
  float a = atan(uv.y, uv.x) - rot;
  float id = floor(a / seg + 0.5);
  vec2 q = rot2(-(id * seg + rot)) * uv;
  return lureArcSdf(q, ra, halfA, w);
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.1);
  float pulses = max(1.0, floor(p_pulses + 0.5));
  float breath = 0.5 - 0.5 * cos(TURN * pulses * U);
  float warmth = clamp(p_warmth, 0.0, 1.0);
  float len = length(uv);
  float r = len / R;

  // --- Soft themes: dreamy breathing underwater halo with slow caustic shimmer and outward pulse wave ---
  float reach = mix(0.76, 1.0, breath);
  float fall = clamp(1.0 - r / max(reach, 0.1), 0.0, 1.0);
  float ang = atan(uv.y, uv.x);
  float caustic = 0.88 + 0.12 * sin(ang * 3.0 + p_phase * TURN + r * 3.6 - TURN * U);
  float softOuter = pow(fall, 1.65) * caustic;

  // Soft expanding luminous wave band inside the halo, synchronized with the pulse rate.
  float wPhase = fract(U * pulses);
  float waveR = mix(0.22, 0.88, wPhase);
  float waveBand = exp(-pow(abs((r - waveR) / 0.14), 2.0)) * sin(3.14159265 * wPhase);

  float edgeFade = 1.0 - smoothstep(0.84, 1.0, len);
  float softA = clamp((softOuter * (0.52 + 0.24 * breath) + waveBand * 0.30) * edgeFade, 0.0, 1.0);
  vec3 innerMix = mix(c1, c2, 0.28 + 0.52 * warmth);
  vec3 softRgb = mix(c0, innerMix, clamp(pow(fall, 1.35) * 0.68 + waveBand * 0.45, 0.0, 1.0));

  // --- Flat themes (toon / pixel): crisp, uncluttered breathing bioluminescent halo arcs (zero alpha ghosts) ---
  // Outer set of 3 bold secondary arcs + 3 offset smaller accent/primary crescents with clean open water between.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width * 0.5, 0.85 * PIXEL);
  float on = step(1.0 * px, p_width * 0.5);

  float rotOut = p_phase * TURN + (TURN / 3.0) * U;
  float rotMid = rotOut + 1.0471976; // offset halfway between outer arcs so they never crowd
  float dOut = lureArcRing(uv, mix(0.76, 0.88, breath) * R, 0.42 + 0.10 * breath, w, rotOut, 3.0);
  float dMid = lureArcRing(uv, mix(0.54, 0.64, breath) * R, 0.28 + 0.08 * breath, w * 0.88, rotMid, 3.0);

  float outCov = fill(dOut) * on;
  float midCov = fill(dMid) * on;
  float flatA = max(outCov, midCov);
  float inkOut = dOut * max(1.0, 0.11 / max(w, 1e-4));
  float inkMid = dMid * max(1.0, 0.11 / max(w * 0.88, 1e-4));
  vec3 outCol = inked(c0, inkOut);
  vec3 midCol = inked(mix(c1, c2, 0.38 + 0.52 * warmth), inkMid);
  vec3 flatRgb = mix(outCol, midCol, clamp(midCov / max(flatA, 1e-4), 0.0, 1.0));

  return mix(vec4(softRgb, softA), vec4(flatRgb, flatA), S);
}
`;

/** The breathing underwater halo surrounding the anglerfish lure bulb. */
export const lureHalo = defineShape({
  name: 'lure-halo',
  about:
    'A soft breathing halo (or crisp solid breathing arcs in flat themes): c0 outer deep-water haze, c1 inner glow, c2 warm breathing pulse.',
  params: {
    radius: 0.88,
    /** Breathing pulses per loop period (rounded to a whole number). */
    pulses: 2,
    /** Warmth accent blend inside the halo, 0..1. */
    warmth: 0.45,
    /** 1 for flat/solid themes (toon, pixel), 0 for soft themes. */
    solid: 0,
    /** Band thickness of the solid halo arcs in flat themes. */
    width: 0.085,
    /** Constant per-play angle offset in turns. */
    phase: 0,
  },
  thin: 'width',
  glsl: HALO_GLSL,
});
