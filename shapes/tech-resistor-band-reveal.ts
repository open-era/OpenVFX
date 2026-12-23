// Custom shapes for tech.resistor-band-reveal:
// 1. resistorCylinder: an iconic dog-bone ceramic axial resistor body with tinned wire leads,
//    cylindrical 3D lamp shading, and rolling surface highlight as the cylinder turns.
// 2. resistorBandGlow: 3 to 5 painted colour-code bands wrapped around the curved resistor waist
//    that illuminate sequentially as the body turns under the desk lamp.
// 3. resistorBenchShadow: a sliding banded bench shadow cast beneath the rotating resistor.
import { defineShape } from '../core/define.ts';

// Shared SDF helper for the classic axial resistor dog-bone silhouette (leads + flared caps + cylindrical waist).
const RESISTOR_SDF = `
float capBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float resistorBodySdf(vec2 p, float s) {
  // Flared cylindrical end caps at x = +-0.36*s tapering smoothly into a slightly slimmer waist.
  float ax = abs(p.x) / max(s, 1e-4);
  float capBulge = smoothstep(0.22, 0.42, ax) * (1.0 - smoothstep(0.46, 0.62, ax));
  float halfH = (0.24 + 0.065 * capBulge) * s;
  float halfW = 0.56 * s;
  return capBox(p, vec2(halfW, halfH), 0.14 * s);
}
float resistorLeadSdf(vec2 p, float s) {
  // Thin tinned wire leads extending from x = +-0.52*s out to x = +-0.86*s.
  return capBox(vec2(abs(p.x) - 0.68 * s, p.y), vec2(0.18 * s, 0.036 * s), 0.018 * s);
}`;

/** Classic dog-bone ceramic axial resistor body & tinned wire leads turning under a desk lamp. */
export const resistorCylinder = defineShape({
  name: 'tech-resistor-cylinder',
  about:
    'A turning dog-bone ceramic axial resistor with tinned wire leads and rolling cylindrical lamp highlight: ' +
    'c0 ceramic body, c1 overhead lamp specular & lead sheen, c2 shaded underside and end caps.',
  params: {
    /** Overall scale inside the quad (kept <= 0.88 so halos never clip the quad border). */
    scale: 0.84,
    /** Seamless rotation phase 0..1 (whole turns per period). */
    phase: 0,
    /** Whole turns per cycle (integer). */
    turns: 1,
    /** Glow intensity from the overhead desk lamp. */
    glow: 1,
  },
  thin: 'scale',
  glsl: `${RESISTOR_SDF}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_scale <= 0.02) return vec4(0.0);

  float dBody = resistorBodySdf(uv, p_scale);
  float dLead = resistorLeadSdf(uv, p_scale);
  float dAll = min(dBody, dLead);

  // Cylindrical vertical coordinate (-1..1 across the curved barrel) for 3D lamp shading.
  float ax = abs(uv.x) / max(p_scale, 1e-4);
  float capBulge = smoothstep(0.22, 0.42, ax) * (1.0 - smoothstep(0.46, 0.62, ax));
  float halfH = (0.24 + 0.065 * capBulge) * p_scale;
  float yn = clamp(uv.y / max(halfH, 1e-4), -1.0, 1.0);

  // Rolling cylindrical lamp catchlight & subtle ceramic grain turning seamlessly with p_phase * p_turns.
  float turnAng = (p_phase * floor(p_turns + 0.5)) * 6.2831853;
  float rollY = 0.34 + 0.16 * sin(turnAng);
  float spec = exp(-pow(abs((yn - rollY) / 0.24), 2.0));
  float grain = 0.5 + 0.5 * cos((asin(clamp(yn, -0.98, 0.98)) - turnAng) * 6.0);

  // Lead metallic glint travelling back and forth seamlessly along the axial wires.
  float leadSpec = (1.0 - smoothstep(0.0, 0.16, abs(ax - (0.68 + 0.12 * sin(turnAng)))));
  float isLead = step(dLead, dBody);
  float isCap = smoothstep(0.34, 0.46, ax);

  if (EDGE < 0.2) {
    // Flat/pixel themes: crisp cel-shaded ceramic resistor & metallic leads with clean ink outline.
    if (p_scale < 2.2 * px) return vec4(0.0);
    float a = fill(dAll);
    if (a <= 0.01) return vec4(0.0);
    // Top lit ceramic (c0), shaded lower barrel & end-cap rim (c2), specular highlight stripe (c1).
    vec3 bodyCol = mix(c0, c2, step(0.45, -yn + isCap * 0.4));
    bodyCol = mix(bodyCol, c1, step(0.64, spec));
    vec3 leadCol = mix(c2, c1, step(0.35, leadSpec + step(0.0, uv.y) * 0.45));
    vec3 col = mix(bodyCol, leadCol, isLead);
    float inkD = dAll * max(1.0, 0.14 / max(halfH, 0.05));
    return vec4(inked(col, inkD), a);
  }

  // Soft themes: smoothly shaded 3D cylinder under a desk lamp with subtle ceramic rim glow.
  float edgeMask = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));
  float bodyA = fill(dBody);
  float leadA = fillw(dLead, 0.07);
  float rimGlow = EDGE * 0.32 * clamp(p_glow, 0.3, 1.5) * halo(max(dBody, 0.0), 0.12);
  float a = clamp(max(max(bodyA, leadA), rimGlow) * edgeMask, 0.0, 1.0);

  vec3 bodyCol = mix(c2, c0, smoothstep(-0.85, 0.35, yn) * (1.0 - isCap * 0.22));
  bodyCol *= 0.9 + 0.1 * grain;
  bodyCol = mix(bodyCol, c1, clamp(spec * 0.72, 0.0, 1.0));
  vec3 leadCol = mix(c2, c1, clamp(0.42 + 0.52 * leadSpec, 0.0, 1.0));
  vec3 col = mix(bodyCol, leadCol, leadA * (1.0 - bodyA));
  return vec4(col, a);
}`,
});

/** Painted colour-code bands wrapped around the resistor barrel that light up sequentially under the lamp. */
export const resistorBandGlow = defineShape({
  name: 'tech-resistor-bands',
  about:
    'Three to five curved colour-code bands wrapped around a resistor cylinder that illuminate one by one in turn: ' +
    'c0 illuminated bands & tolerance ring, c1 blinding active-band flash, c2 alternating matte/secondary bands.',
  params: {
    /** Overall scale matching resistorCylinder. */
    scale: 0.84,
    /** Number of painted colour bands (3..5). */
    bands: 4,
    /** Seamless sweep phase 0..1. */
    phase: 0,
    /** Whole sweeps per cycle (matches resistorCylinder.turns). */
    turns: 1,
    /** Glow strength and band fullness, 0.35..2.0. */
    glow: 1.1,
  },
  thin: 'scale',
  glsl: `${RESISTOR_SDF}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_scale <= 0.02 || p_glow <= 0.01) return vec4(0.0);

  float dBody = resistorBodySdf(uv, p_scale);
  float ax = abs(uv.x) / max(p_scale, 1e-4);
  float capBulge = smoothstep(0.22, 0.42, ax) * (1.0 - smoothstep(0.46, 0.62, ax));
  float halfH = (0.24 + 0.065 * capBulge) * p_scale;
  float yn = clamp(uv.y / max(halfH, 1e-4), -1.0, 1.0);

  // Subtle 3D cylindrical foreshortening bends each band slightly as it wraps around the cylinder.
  float curveX = uv.x / max(p_scale, 1e-4) - 0.028 * (1.0 - yn * yn);
  float nBands = clamp(floor(p_bands + 0.5), 3.0, 5.0);
  float sweep = fract(p_phase * floor(p_turns + 0.5));
  float bandW = mix(0.056, 0.042, (nBands - 3.0) * 0.5) * (0.82 + 0.16 * clamp(p_glow, 0.35, 2.0));

  // Evaluate distance to each painted band and accumulate smooth per-band glow so halos never seam between bands.
  float minD = 10.0;
  float lit = 0.0;
  float bandTone = 0.0;
  float totalBloom = 0.0;
  float bloomR = 0.09 + 0.055 * clamp(p_glow, 0.35, 2.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float enabled = step(fi, nBands - 0.5);
    float isLast = step(nBands - 1.5, fi);
    float grpPos = mix(-0.34, 0.12, fi / max(nBands - 2.0, 1.0));
    float bx = mix(grpPos, 0.36, isLast);

    // Seamless cyclic distance between this band's slot and the moving reading highlight.
    float slot = (fi + 0.5) / nBands;
    float dSweep = abs(fract(sweep - slot + 0.5) - 0.5);
    float pulse = exp(-pow(dSweep / (0.12 + 0.03 * clamp(p_glow, 0.35, 2.0)), 2.0));
    // Active band swells slightly so sequential reading reads clearly even in flat/pixel styles.
    float localW = bandW * (1.0 + 0.22 * pulse);
    float dB = abs(curveX - bx) - localW;
    float dBClip = max(dB * p_scale, dBody);
    totalBloom = max(totalBloom, enabled * pulse * halo(max(dBClip, 0.0), bloomR));

    float closer = step(dB, minD) * enabled;
    minD = mix(minD, dB, closer);
    lit = mix(lit, pulse, closer);
    // Alternate between c0 (accent) and c2 (secondary) across bands, with tolerance ring always c0.
    float alt = mix(mod(fi, 2.0), 0.0, isLast);
    bandTone = mix(bandTone, alt, closer);
  }

  // Distance to bands clipped strictly to the curved resistor body.
  float dClip = max(minD * p_scale, dBody);

  if (EDGE < 0.2) {
    // Flat/pixel themes: bold solid colour-code stripes with crisp white-hot highlight popping on the active band.
    if (p_scale < 2.2 * px) return vec4(0.0);
    float a = fillw(dClip, max(bandW * 2.0, 0.08));
    if (a <= 0.01) return vec4(0.0);
    vec3 col = mix(c0, c2, step(0.5, bandTone));
    col = mix(col, c1, step(0.45, lit * (0.75 + 0.35 * p_glow)) * step(-0.38, yn));
    return vec4(col, a);
  }

  // Soft themes: matte unlit bands contrasting boldly with the smooth, seamless active-band bloom.
  float edgeMask = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));
  float bandFill = fillw(dClip, max(bandW * 2.0, 0.08));
  float activeBloom = EDGE * 0.88 * clamp(p_glow, 0.35, 2.0) * totalBloom;
  float a = clamp(max(bandFill * (0.64 + 0.36 * lit), activeBloom) * edgeMask, 0.0, 1.0);

  vec3 baseCol = mix(c0, c2, bandTone) * (0.62 + 0.38 * lit) * (0.74 + 0.32 * smoothstep(-0.7, 0.5, yn));
  vec3 bloomTint = mix(c0, c1, clamp(0.42 * clamp(p_glow, 0.35, 2.0) * smoothstep(-0.5, 0.7, yn), 0.0, 1.0));
  vec3 bandCol = mix(baseCol, c1, clamp(lit * (0.52 + 0.35 * clamp(p_glow, 0.35, 2.0)) * smoothstep(-0.45, 0.65, yn), 0.0, 1.0));
  vec3 col = mix(bloomTint, bandCol, bandFill);
  return vec4(col, a);
}`,
});

/** Elongated workbench cast shadow with sliding banded light ripples beneath the rotating resistor. */
export const resistorBenchShadow = defineShape({
  name: 'tech-resistor-bench-shadow',
  about:
    'A cast workbench shadow beneath a turning resistor with a sliding light-and-shadow band ripple: ' +
    'c0 shadow body, c2 warm bench lamp rim, c1 subtle sliding glint crest.',
  params: {
    /** Overall scale inside the quad (thinned to 0 on stop). */
    scale: 0.76,
    /** Horizontal stretch multiplier from shadowLength. */
    stretch: 1,
    /** Seamless sweep phase 0..1. */
    phase: 0,
    /** Whole sweeps per cycle. */
    turns: 1,
    /** Band count driving the sliding banded shadow ripples. */
    bands: 4,
  },
  thin: 'scale',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_scale <= 0.02) return vec4(0.0);

  float sweep = fract(p_phase * floor(p_turns + 0.5));
  float slide = (sweep - 0.5) * 0.34;
  vec2 p = uv - vec2(slide * p_scale, 0.0);

  // Soft capsule shadow footprint elongated along the resistor axis.
  vec2 halfExt = vec2(0.76 * clamp(p_stretch, 0.55, 1.05), 0.34) * p_scale;
  vec2 q = abs(p) - halfExt + vec2(halfExt.y);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - halfExt.y;

  // Sliding banded highlight ripple moving across the shadow after each colour band lights up.
  float nBands = clamp(floor(p_bands + 0.5), 3.0, 5.0);
  float sx = (p.x / max(halfExt.x, 0.05)) * 0.5 + 0.5;
  float dRipple = abs(fract(sx - sweep + 0.5) - 0.5);
  float ripple = exp(-pow(dRipple / 0.14, 2.0));
  float stripe = 0.5 + 0.5 * cos((sx * nBands - sweep * 1.0) * 6.2831853);

  if (EDGE < 0.2) {
    // Flat/pixel themes: crisp solid banded shadow pool on the workbench with sliding highlight bar.
    if (halfExt.y < 1.3 * px) return vec4(0.0);
    float a = fill(d);
    if (a <= 0.01) return vec4(0.0);
    vec3 col = mix(c0, c2, step(0.55, stripe * 0.55 + ripple * 0.65));
    col = mix(col, c1, step(0.78, ripple));
    float inkD = d * max(1.0, 0.14 / max(halfExt.y, 0.04));
    return vec4(inked(col, inkD), a);
  }

  // Soft themes: velvety bench shadow & warm lamp spill sliding smoothly across the mat.
  float edgeMask = (1.0 - smoothstep(0.74, 0.98, max(abs(uv.x), abs(uv.y))));
  float coreA = smoothstep(0.14 * p_scale, -0.06 * p_scale, d);
  float spill = EDGE * 0.38 * halo(max(d, 0.0), 0.2);
  float a = clamp(max(coreA * (0.62 + 0.22 * ripple), spill) * edgeMask, 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(0.25 + 0.55 * ripple + (1.0 - coreA) * 0.5, 0.0, 1.0));
  col = mix(col, c1, clamp(ripple * coreA * 0.42, 0.0, 1.0));
  return vec4(col, a);
}`,
});
