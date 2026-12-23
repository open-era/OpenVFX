// Shapes for the twin anglerfish pair: the fish body (with animated gaping jaw and teeth), its
// trailing fins on a depth layer behind, the pulsing lure bulb, and the breathing halo/pool.
import { defineShape } from '../core/define.ts';

const BODY_GLSL = `
float anglerSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float anglerEllipse(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}

float anglerTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  vec2 v = vec2(uv.x * p_flip, uv.y);
  float gap = clamp(p_gap, 0.0, 1.0);
  float br = clamp(p_breath, 0.0, 1.0);

  // Rounded body: deep flank, heavy head and brow, with the stalk base on top.
  float dTorso = anglerEllipse(v, vec2(-0.18, -0.14), vec2(0.44, 0.40));
  float dHead = anglerEllipse(v, vec2(0.14, -0.05), vec2(0.40, 0.33));
  float dBrow = length(v - vec2(0.13, 0.24)) - 0.095;
  float dBody = anglerSmin(anglerSmin(dTorso, dHead, 0.14), dBrow, 0.08);

  // Jaws: fixed upper snout and a lower jaw hinged open by the breath.
  vec2 upA = vec2(0.32, 0.05);
  vec2 upB = vec2(0.84, 0.15);
  vec2 loA = vec2(0.16, -0.22);
  vec2 loB = vec2(0.76, -0.40 - 0.22 * gap);
  float dUpper = anglerTaper(v, upA, upB, 0.115, 0.038);
  float dLower = anglerTaper(v, loA, loB, 0.095, 0.034);

  // Mouth cavity wedge between the two jaws.
  float yU = -0.065 + 0.354 * (v.x - 0.34);
  float mL = (-0.241 - 0.22 * gap) / 0.58;
  float yL = -0.125 + mL * (v.x - 0.18);
  float tt = clamp((v.y - loB.y) / max(upB.y - 0.11 - loB.y, 0.08), 0.0, 1.0);
  float xFront = mix(loB.x, upB.x - 0.02, tt);
  float mouthD = max(max(0.16 - v.x, v.x - xFront), max(v.y - yU, yL - v.y));

  // Pectoral fin sweeping back over the flank.
  float dPec1 = anglerTaper(v, vec2(0.02, -0.16), vec2(-0.22, -0.41), 0.075, 0.020);
  float dPec2 = anglerTaper(v, vec2(0.02, -0.16), vec2(-0.08, -0.46), 0.070, 0.018);
  float dPec3 = anglerTaper(v, vec2(0.02, -0.16), vec2(0.06, -0.44), 0.060, 0.016);
  float dPec = min(dPec1, min(dPec2, dPec3));

  float d = min(dBody, min(min(dUpper, dLower), mouthD));
  d = min(d, dPec);

  // Skin: primary along the back, secondary toward the belly.
  vec3 skin = mix(c1 * 0.92, c0, smoothstep(-0.52, 0.22, v.y) * 0.88 + 0.12);
  float belly = (1.0 - smoothstep(-0.50, -0.02, v.y));
  skin = mix(skin, c1, belly * 0.72);

  // Accent spots along the back and flank.
  float spots = 0.0;
  spots = max(spots, fill((length((v - vec2(-0.34, 0.04)) / vec2(0.075, 0.060)) - 1.0) * 0.06));
  spots = max(spots, fill((length((v - vec2(-0.10, 0.11)) / vec2(0.060, 0.050)) - 1.0) * 0.05));
  spots = max(spots, fill((length((v - vec2(0.16, 0.18)) / vec2(0.055, 0.045)) - 1.0) * 0.05));
  spots = max(spots, fill((length((v - vec2(-0.46, -0.18)) / vec2(0.045, 0.045)) - 1.0) * 0.045));
  spots = max(spots, fill((length((v - vec2(-0.02, -0.33)) / vec2(0.050, 0.040)) - 1.0) * 0.05));
  skin = mix(skin, c2, spots * (0.55 + 0.25 * br));

  // Gill arc behind the head.
  float gillD = abs(length(v - vec2(-0.02, -0.14)) - (0.26 + 0.015 * br)) - 0.013;
  float gillMask = fillw(gillD, 0.06) * step(v.x, 0.02);
  skin = mix(skin, c1 * 0.45, gillMask * 0.85);

  // Mouth cavity, then dark rims along both jaw edges.
  skin = mix(skin, c1 * 0.30, fill(mouthD));
  float rimU = fillw(abs(v.y - yU) - 0.013, 0.04) * step(0.26, v.x) * step(v.x, upB.x);
  float rimL = fillw(abs(v.y - yL) - 0.013, 0.04) * step(0.16, v.x) * step(v.x, loB.x - 0.02);
  skin = mix(skin, c1 * 0.38, clamp(rimU + rimL, 0.0, 1.0) * 0.9);

  // Jaw bodies slightly brighter than the throat.
  float dJaw = min(dUpper, dLower);
  skin = mix(skin, mix(c0, c2, 0.12), fillw(dJaw, 0.12) * 0.5);

  // Needle teeth on both jaws (staggered lengths across cells).
  float txU = (v.x - 0.32) / 0.075;
  float cellU = floor(txU);
  float fxU = fract(txU) - 0.5;
  float lyU = v.y - yU;
  float lenU = 0.120 + 0.040 * mod(cellU, 2.0);
  float toothU = fillw((abs(fxU) / 0.42 + (-lyU) / lenU - 1.0) * 0.03, 0.03)
    * step(0.0, cellU) * step(cellU, 6.0) * step(lyU, 0.02);
  float txL = (v.x - 0.24) / 0.082;
  float cellL = floor(txL);
  float fxL = fract(txL) - 0.5;
  float lyL = v.y - yL;
  float lenL = 0.110 + 0.035 * mod(cellL, 2.0);
  float toothL = fillw((abs(fxL) / 0.40 + lyL / lenL - 1.0) * 0.03, 0.03)
    * step(0.0, cellL) * step(cellL, 5.0) * step(-0.01, lyL);
  skin = mix(skin, mix(c2, c0, 0.10), clamp(toothU + toothL, 0.0, 1.0));

  // Pectoral fin with alternating ray stripes and a dark seam.
  float pecAng = atan(v.y + 0.16, v.x - 0.02);
  vec3 pecCol = mix(c1, c2, 0.30 + 0.42 * (0.5 + 0.5 * sin(pecAng * 17.0 + 0.7)));
  pecCol = mix(pecCol, c1 * 0.55, (1.0 - smoothstep(-0.44, -0.33, v.y)) * 0.45);
  skin = mix(skin, c1 * 0.35, stroke(dPec - 0.002, 0.011) * 0.85);
  skin = mix(skin, pecCol, fillw(dPec, 0.12));

  // Eye: dark rim, pale sclera, dark pupil, tiny glint.
  vec2 eyeC = vec2(0.29, 0.14);
  float dEye = length(v - eyeC) - 0.066;
  skin = mix(skin, c1 * 0.35, stroke(dEye, 0.012));
  skin = mix(skin, c2, fillw(dEye, 0.10));
  float dPupil = length(v - (eyeC + vec2(0.014, 0.0))) - 0.034;
  skin = mix(skin, c1 * 0.28, fillw(dPupil, 0.06));
  float dGlint = length(v - (eyeC + vec2(0.026, 0.014))) - 0.012;
  skin = mix(skin, mix(c2, c0, 0.35), fillw(dGlint, 0.03));

  // Glowing lure base on the brow, pulsing with the breath.
  float stub = length(v - vec2(0.12, 0.28)) - (0.052 + 0.010 * br);
  skin = mix(skin, mix(c2, c1, 0.25), fillw(stub, 0.08) * (0.72 + 0.25 * br));

  return vec4(inked(skin, d), fillw(d, 0.45));
}
`;

/** One anglerfish in side view: gaping toothy jaw, heavy brow, pectoral fin, glowing stalk base. */
export const anglerBody = defineShape({
  name: 'angler-body',
  about: 'An anglerfish in side view: c0 primed back, c1 shaded belly and mouth, c2 accent spots, eye and teeth.',
  params: {
    /** 1 faces right, -1 mirrors the fish to face left. */
    flip: 1,
    /** Jaw opening 0..1, driven by the synced breath. */
    gap: 0,
    /** Synced breath 0..1: brightens the brow stub and spots. */
    breath: 0,
  },
  glsl: BODY_GLSL,
});

const FINS_GLSL = `
float afEllipse(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}

float afTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  vec2 v = vec2(uv.x * p_flip, uv.y);
  float sw = clamp(p_sway, -1.0, 1.0);
  float bend = (1.0 - smoothstep(-0.94, -0.52, v.x));
  vec2 tv = v;
  tv.x -= 0.050 * sw * bend;
  tv.y += 0.020 * sw * bend;

  // Forked tail fan behind the body.
  float dTail = afEllipse(tv, vec2(-0.74, -0.13), vec2(0.19, 0.28));
  float dNotch = afEllipse(tv, vec2(-0.92, -0.13), vec2(0.135, 0.115));
  dTail = max(dTail, -dNotch);

  // Dorsal spines along the back.
  float s1 = afTaper(v, vec2(-0.46, 0.20), vec2(-0.58 + 0.02 * sw, 0.42), 0.050, 0.012);
  float s2 = afTaper(v, vec2(-0.34, 0.23), vec2(-0.44 + 0.02 * sw, 0.49), 0.050, 0.012);
  float s3 = afTaper(v, vec2(-0.20, 0.24), vec2(-0.27 + 0.02 * sw, 0.52), 0.048, 0.012);
  float s4 = afTaper(v, vec2(-0.06, 0.23), vec2(-0.10 + 0.02 * sw, 0.49), 0.045, 0.012);
  float spines = min(min(s1, s2), min(s3, s4));

  // Small anal spines under the flank.
  float a1 = afTaper(v, vec2(-0.36, -0.44), vec2(-0.47 + 0.015 * sw, -0.64), 0.045, 0.011);
  float a2 = afTaper(v, vec2(-0.20, -0.48), vec2(-0.26 + 0.015 * sw, -0.66), 0.042, 0.011);
  float anal = min(a1, a2);

  float d = min(dTail, min(spines, anal));

  // Alternating ray stripes, accent tip glow.
  float stripe = 0.5 + 0.5 * sin((tv.y + 0.13) * 38.0 + tv.x * 10.0);
  vec3 col = mix(c1 * 0.92, c0, 0.26 + 0.20 * stripe);
  col = mix(col, c2, 0.18 + 0.34 * stripe);
  float tipMask = (1.0 - smoothstep(-0.96, -0.84, v.x)) + smoothstep(0.40, 0.52, v.y) + (1.0 - smoothstep(-0.68, -0.56, v.y));
  col = mix(col, c2, clamp(tipMask, 0.0, 1.0) * 0.55);
  return vec4(inked(col, d), fillw(d, 0.30));
}
`;

/** Tail fan, dorsal and anal spines of one anglerfish, drawn on a depth layer behind the body. */
export const anglerFins = defineShape({
  name: 'angler-fins',
  about: 'Forked tail fan and dorsal/anal spines of an anglerfish: c1 base, c0 ribs, c2 glowing tips.',
  params: {
    /** 1 faces right, -1 mirrors the fish to face left. */
    flip: 1,
    /** Fin sway -1..1 synchronized with the pulse. */
    sway: 0,
  },
  glsl: FINS_GLSL,
});

const LURE_GLSL = `
float lureSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = 0.74;
  float br = clamp(p_breath, 0.0, 1.0);
  float warmth = clamp(p_warmth, 0.0, 1.0);

  // Pear-drop bulb with a small collar where the stalk meets it.
  vec2 q = (uv - vec2(0.0, -0.05)) / R;
  float dSac = length(q) * R - (0.82 + 0.08 * br) * R;
  float dNeck = length(uv - vec2(0.0, 0.52)) - 0.20;
  float d = lureSmin(dSac, dNeck, 0.22);
  float cover = fill(d);
  float r = length(q) / (0.82 + 0.08 * br);

  // Soft themes: translucent outer skin with a warm inner organ and pale hot heart.
  float warmR = mix(0.42, 0.80, warmth) * (0.90 + 0.16 * br);
  float coreR = mix(0.26, 0.42, warmth) * (0.88 + 0.22 * br);
  float grain = vnoise(q * 3.2 + vec2(p_phase * 9.0, -0.6 * sin(6.2831853 * U * 2.0)));
  float inWarm = 1.0 - smoothstep(warmR * 0.22, warmR * 1.12, r);
  float inCore = 1.0 - smoothstep(0.0, coreR * 1.05, r);
  vec3 softRgb = mix(c0, c2, clamp(inWarm * (0.54 + 0.42 * warmth), 0.0, 1.0));
  softRgb = mix(softRgb, c1, clamp(inCore * (0.70 + 0.26 * br), 0.0, 1.0));
  softRgb = mix(softRgb, c0, smoothstep(0.60, 0.97, r) * 0.28);
  softRgb *= 0.92 + 0.12 * grain;

  // Flat themes: crisp banded shading in three solid tones.
  float warmMask = fill((r - warmR) * R * 0.82);
  float coreMask = fill((r - coreR * 0.80) * R * 0.82);
  vec3 flatRgb = mix(c0, c2, warmMask * (0.52 + 0.48 * warmth));
  flatRgb = mix(flatRgb, c1, coreMask);

  vec3 rgb = mix(softRgb, flatRgb, S);

  // Wet highlight on the upper-left shoulder.
  vec2 sp = rot2(0.62) * (q - vec2(-0.34, 0.30));
  float spec = fillw((length(sp / vec2(0.22, 0.08)) - 1.0) * 0.09, 0.05) * (0.68 + 0.28 * br);
  rgb = mix(rgb, c1, clamp(spec * 0.78, 0.0, 1.0));

  // Soft outer bloom, kept clean of the quad edge.
  float outer = 1.0 - smoothstep(0.76, 1.0, length(uv));
  float aura = (1.0 - S) * EDGE * (0.52 + 0.30 * br) * halo(max(d, 0.0), 0.28) * outer;
  vec3 auraRgb = mix(c0, c2, warmth * 0.5);
  float a = cover + aura * (1.0 - cover);
  vec3 col = (inked(rgb, d) * cover + auraRgb * aura * (1.0 - cover)) / max(a, 1e-4);
  return vec4(col, a);
}
`;

/** The pulsing lure bulb hanging at the tip of an anglerfish stalk. */
export const twinLure = defineShape({
  name: 'twin-lure',
  about: 'A pear-drop bioluminescent lure bulb: c0 outer skin, c1 pale hot heart, c2 warm inner organ.',
  params: {
    /** Synced breath 0..1: swells the inner glow. */
    breath: 0,
    /** Warm inner glow share 0..1. */
    warmth: 0.45,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
    /** Per-play shimmer phase offset 0..1. */
    phase: 0,
  },
  glsl: LURE_GLSL,
});

const HALO_GLSL = `
float twinArc(vec2 uv, float ra, float halfA, float w, float rot, float count) {
  float seg = 6.2831853 / count;
  float a = atan(uv.y, uv.x) - rot;
  float id = floor(a / seg + 0.5);
  float la = a - id * seg;
  float dr = abs(length(uv) - ra) - w * 0.5;
  float da = (abs(la) - halfA) * max(ra, 0.05);
  return max(dr, da);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.1);
  float pulses = max(1.0, floor(p_pulses + 0.5));
  float warmth = clamp(p_warmth, 0.0, 1.0);
  float breath = 0.5 - 0.5 * cos(6.2831853 * (pulses * U + p_phase));
  float r = length(uv) / R;
  float ang = atan(uv.y, uv.x);

  // Soft themes: breathing pool of deep light with a wave band travelling outward on each pulse.
  float reach = mix(0.76, 1.0, breath);
  float fall = clamp(1.0 - r / max(reach, 0.1), 0.0, 1.0);
  float shimmer = 0.88 + 0.12 * sin(ang * 3.0 + p_phase * 6.2831853 - 6.2831853 * U * 2.0);
  float wPhase = fract(pulses * U + p_phase);
  float waveR = mix(0.20, 0.86, wPhase);
  float waveBand = exp(-pow(abs((r - waveR) / 0.14), 2.0)) * sin(3.14159265 * wPhase);
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float softA = clamp((pow(fall, 1.65) * shimmer * (0.52 + 0.26 * breath) + waveBand * 0.32) * edgeFade, 0.0, 1.0);
  vec3 inner = mix(c1, c2, 0.28 + 0.52 * warmth);
  vec3 softRgb = mix(c0, inner, clamp(pow(fall, 1.35) * 0.68 + waveBand * 0.45, 0.0, 1.0));

  // Flat themes: rotating breathing arcs in solid tones.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width * 0.5, 0.85 * PIXEL);
  float on = step(1.0 * px, p_width * 0.5);
  float rotOut = p_phase * 6.2831853 + (6.2831853 / 3.0) * U;
  float dOut = twinArc(uv, mix(0.72, 0.86, breath) * R, 0.48 + 0.10 * breath, w, rotOut, 3.0);
  float dIn = twinArc(uv, mix(0.46, 0.56, breath) * R, 0.34 + 0.08 * breath, w * 0.88, rotOut + 1.0471976, 2.0);
  float outCov = fill(dOut) * on;
  float inCov = fill(dIn) * on;
  float flatA = max(outCov, inCov);
  float inkOut = dOut * max(1.0, 0.11 / max(w, 1e-4));
  float inkIn = dIn * max(1.0, 0.11 / max(w * 0.88, 1e-4));
  vec3 outCol = inked(c0, inkOut);
  vec3 inCol = inked(mix(c1, c2, 0.34 + 0.52 * warmth), inkIn);
  vec3 flatRgb = mix(outCol, inCol, clamp(inCov / max(flatA, 1e-4), 0.0, 1.0));

  return mix(vec4(softRgb, softA), vec4(flatRgb, flatA), S);
}
`;

/** Breathing bioluminescent halo around a lure bulb, or the pool of light it casts on the seafloor. */
export const twinHalo = defineShape({
  name: 'twin-halo',
  about: 'A soft breathing halo (crisp rotating arcs in flat themes): c0 outer haze, c1 inner glow, c2 warm pulse.',
  params: {
    radius: 0.88,
    /** Pulses per loop period (rounded to a whole number). */
    pulses: 2,
    /** Warm inner blend 0..1. */
    warmth: 0.45,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
    /** Arc thickness in flat themes, as a fraction of the quad half-size. */
    width: 0.085,
    /** Per-play phase offset in turns. */
    phase: 0,
  },
  thin: 'width',
  glsl: HALO_GLSL,
});
