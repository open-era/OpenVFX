import { defineShape } from '../core/define.ts';

/**
 * The spread octopus mantle seen from above: a fleshy body with eight tapered splayed arms, a deep dome-shaded
 * skin with two slit-pupil eyes, mottled and rim-lit as each warning pulse crosses it.
 * p_arms: arms around the mantle; p_swell: how much it swells with each pulse; p_flash: 0..1 pulse level;
 * p_phase: per-play seed 0..1.
 */
export const octopusMantle = defineShape({
  name: 'octopus-mantle',
  about: 'A rounded octopus mantle seen from above with eight splayed arms and two slit-pupil eyes, deep dome-shaded and mottled, swelling and lighting its rim as the warning pulse crosses it.',
  params: { arms: 8, swell: 0.08, flash: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float r = length(p) + 1e-5;
  float th = atan(p.y, p.x) / 6.2831853 + 0.5;
  // The arms sway a little as the warning runs.
  float sway = 0.09 * sin((p_phase + U) * 6.2831853 + th * 6.2831853);
  float armT = th * p_arms + sway;
  float armIdx = floor(armT);
  float ac = abs(fract(armT) - 0.5) * 2.0;
  float armLen = 0.92 + 0.06 * hash21(vec2(armIdx, floor(p_phase * 97.0)));
  // Tapered arms with webbing between them.
  float lobe = 1.0 - smoothstep(0.2, 0.95, ac);
  float reach = 0.62 + (armLen - 0.62) * lobe;
  float breathe = 1.0 + p_swell * (0.25 + 0.75 * p_flash);
  float edgeR = reach * breathe;
  float d = (r - edgeR) * 0.82;
  // Deep dome shading from the upper left, so the bright rings read on the skin.
  float directional = dot(p / r, vec2(-0.6, 0.8));
  float lit = clamp(0.55 - r * 0.55 + 0.34 * directional * (1.0 - r * 0.6), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.85, lit) * 0.42);
  // Mottled skin.
  float mottle = fbm(p * 3.2 + vec2(p_phase * 19.0, p_phase * 7.0));
  col = mix(col, c2, smoothstep(0.46, 0.8, mottle) * 0.24);
  // Creases between the arms.
  float crease = smoothstep(0.58, 1.0, ac) * smoothstep(0.2, 0.62, r / max(edgeR, 0.001));
  col = mix(col, c0, crease * 0.5);
  // Two eyes near the head: dark ovals with a bright iris and a slit pupil.
  for (int e = 0; e < 2; e++) {
    vec2 ec = vec2(e == 0 ? -0.2 : 0.2, 0.12);
    float de = length((p - ec) * vec2(1.0, 1.22)) - 0.088;
    col = mix(col, c0, fillw(de, 0.22) * 0.95);
    float di = length(p - ec) - 0.05;
    col = mix(col, c1, fillw(di, 0.12) * 0.95);
    float dp = length((p - ec) * vec2(2.6, 1.0)) - 0.014;
    col = mix(col, c0, fillw(dp, 0.08) * 0.9);
  }
  // The rim lights up as the warning wave crosses it.
  float rim = smoothstep(0.62, 0.98, r / max(edgeR, 0.001));
  col = mix(col, c2, rim * (0.16 + 0.72 * p_flash));
  return vec4(inked(col, d), fillw(d, 1.0));
}`,
});

/**
 * The warning rings flashing across the skin: blue-ringed eye spots laid out on a golden-angle spiral, each a bold
 * double ring (a hot inner lip, a coloured band, a thin companion ring outside) that ignites in a wave travelling
 * out from the centre, with a soft halo in soft themes only. Transparent everywhere else so it reads as rings on the
 * skin (and alone, with the mantle switched off).
 * p_rings: number of rings (4..8); p_ringSize: ring size; p_spread: how far the pattern reaches; p_pulses: waves
 * over the play; p_flare: brightness multiplier (0.4..1.8); p_phase: per-play seed; p_solid: 1 for flat themes
 * (full paint, thickness carries the pulse), 0 for soft themes (alpha carries it).
 */
export const octopusWarningRings = defineShape({
  name: 'octopus-warning-rings',
  about: 'A field of neon warning rings across the mantle that ignite in an outward wave, each a hot double ring with a soft halo.',
  params: { rings: 6, ringSize: 0.46, spread: 0.54, pulses: 2, flare: 1, phase: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec3 col = c0;
  float a = 0.0;
  float glow = 0.0;
  float f = clamp(p_flare, 0.0, 1.8);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    // No early break: a loop cut short loses its soft edges on some GPUs. Inactive rings contribute nothing.
    float on = step(fi, p_rings - 0.5);
    float h1 = fract(sin(fi * 12.9898 + p_phase * 78.233 + 0.37) * 43758.5453);
    float h2 = fract(sin(fi * 45.164 + p_phase * 17.13 + 0.11) * 24634.6345);
    float ang = fi * 2.399963 + p_phase * 6.2831853 + (h1 - 0.5) * 1.25;
    float dist = sqrt((fi + 0.6) / max(p_rings, 1.0)) * p_spread;
    vec2 c = vec2(cos(ang), sin(ang)) * dist;
    float rr = p_ringSize * (0.16 + 0.18 * h2) * (0.82 + 0.64 * dist / max(p_spread, 1e-3));
    float dd = length(uv - c);
    // Ignition sweeps out from the mantle centre on each wave.
    float cyc = fract(U * p_pulses + 0.08 - dist * 0.42 + (h2 - 0.5) * 0.05);
    float bright = smoothstep(0.0, 0.16, cyc) * (1.0 - smoothstep(0.20, 0.58, cyc));
    float wid = clamp(0.75 + 0.25 * f, 0.75, 1.25);
    float w = rr * 0.38 * mix(0.5, 1.0, bright) * wid;
    float band = abs(dd - rr) - w * 0.5;
    float bandCov = fillw(band, 0.09);
    float outer = abs(dd - rr * 1.38) - rr * 0.06 * mix(0.55, 1.0, bright) * wid;
    float outerCov = fillw(outer, 0.09);
    // Hot inner lip, coloured band, thin companion ring outside it.
    float lip = clamp((rr - dd) / max(w, 1e-4) * 0.5 + 0.5, 0.0, 1.0);
    vec3 rc = mix(c0, c1, lip * lip);
    rc = mix(rc, c2, outerCov * (1.0 - bandCov));
    float softA = clamp((0.55 + 0.45 * bright) * f, 0.0, 1.0);
    float cover = max(bandCov, outerCov) * mix(softA, 1.0, p_solid) * on;
    col = mix(col, rc, cover);
    a = max(a, cover);
    glow = max(glow, halo(max(band, 0.0), w * 2.0 + 0.05) * (0.35 + 0.65 * bright) * f * on);
  }
  float g = EDGE * 0.5 * glow;
  col = mix(col, c0, clamp(g, 0.0, 1.0) * 0.85);
  a = max(a, clamp(g * 0.75, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * The central warning flare: a hot core with a star of rays and a neon halo that bursts out of the mantle on each
 * wave. p_power: 0..1.4 burst level (the burst shrinks to nothing at 0 in every theme);
 * p_rays: ray count; p_rayLen: ray reach as a share of the quad.
 */
export const octopusFlare = defineShape({
  name: 'octopus-flare',
  about: 'A hot-cored starburst flare with neon rays and a halo, bursting from the centre of the mantle.',
  params: { power: 0, rays: 10, rayLen: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  float k = clamp(p_power, 0.0, 1.4);
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float sp = abs(fract(turn * p_rays) - 0.5) * 2.0;
  float spike = clamp(1.0 - sp, 0.0, 1.0);
  float tip = spike * spike * sqrt(spike);
  float discR = 0.28 * k * (0.75 + 0.25 * min(k, 1.0));
  float rayR = max(discR, p_rayLen * (0.22 + 0.78 * tip) * k);
  float d = min(r - discR, r - rayR) + step(k, 0.002) * 2.0;
  float cov = fillw(d, 0.6);
  vec3 col = mix(c1, c0, smoothstep(0.0, max(discR, 0.001), r));
  col = mix(col, c2, smoothstep(discR, max(rayR, discR + 0.001), r) * 0.7);
  float g = EDGE * 0.75 * halo(max(r - discR * 0.7, 0.0), 0.68) * clamp(k, 0.0, 1.0);
  col = mix(col, c0, clamp(g, 0.0, 1.0) * 0.85);
  float a = max(cov, clamp(g * 0.8, 0.0, 1.0));
  return vec4(col, a);
}`,
});
