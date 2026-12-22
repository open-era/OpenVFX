import { defineShape } from '../core/define.ts';

// A burrow bored through a coral reef, drawn in four stacked passes over one quad (p_layer):
// 0 the rugged reef wall, 1 the receding ribbed tunnel lining, 2 the bright far aperture, 3 the glowing polyp bulbs round the lip.
export const coralBurrow = defineShape({
  name: 'coral-burrow',
  about: 'A glowing tunnel bored through a coral reef: rugged porous reef wall, ribbed luminous tunnel rings, a bright far opening and bulbs round the mouth.',
  params: {
    layer: 0, bore: 0.16, rings: 7, rough: 0.6, twist: 7, winding: 1.1, pulse: 1, veins: 0.85,
    travel: 1, phase: 0, seed: 0, crown: 12, dLo: 0, dHi: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float a = ang / 6.2831853;
  vec2 dir = uv / max(r, 1e-4);
  float M = 0.64;
  float b = M * p_bore;
  float clock = U * p_pulse * p_travel;
  float soft = smoothstep(0.15, 0.32, EDGE);
  if (p_layer < 0.5) {
    // Rugged coral reef wall around the burrow mouth: lobed branches breaking the outline.
    float lobe = fbm(dir * 2.1 + vec2(p_seed * 4.1, p_seed * 2.7));
    float scallo = vnoise(dir * 8.0 + vec2(-p_seed * 5.0, p_seed * 3.3));
    float knobs = 0.5 + 0.5 * cos(ang * 5.0 + 5.0 * lobe + p_seed * 6.0);
    float fingers = 0.5 + 0.5 * cos(ang * 11.0 + 3.0 * scallo + p_seed * 9.0);
    float edgeR = 0.74 + p_rough * (0.15 * lobe + 0.07 * knobs * knobs + 0.06 * fingers * scallo + 0.035 * scallo);
    edgeR = clamp(edgeR, M + 0.11, 0.945);
    float inside = r - edgeR;
    float dEdge = max(inside, M - r);
    float mask = fillw(dEdge, 0.10);
    float t = clamp((r - M) / max(edgeR - M, 0.03), 0.0, 1.0);
    // Calcified ridges fanning outward from the burrow.
    float wa = a * 22.0 + 0.9 * vnoise(vec2(a * 5.0 + p_seed, t * 2.4));
    float fib = abs(fract(wa) - 0.5) * 2.0;
    float ridge = smoothstep(0.30, 0.9, fib);
    float relief = fbm(vec2(a * 12.0 + p_seed * 2.0, t * 5.0));
    // The reef is dark at its outer edge and lit only where the burrow's glow spills onto it.
    float rimSide = smoothstep(0.62, 1.0, t);
    float lit = (1.0 - 0.8 * rimSide) * (0.45 + 0.55 * ridge);
    vec3 darkReef = mix(c1 * 0.30, c2 * 0.28, smoothstep(0.45, 0.85, relief));
    vec3 body = mix(c1 * 0.78, c0 * 0.92, clamp(lit, 0.0, 1.0));
    body = mix(body, c0, 0.35 * ridge * smoothstep(0.05, 0.8, 1.0 - t));
    body = mix(body, c1 * 0.45, 0.50 * (1.0 - ridge) * smoothstep(0.08, 0.85, t));
    body = mix(body, darkReef, 0.82 * rimSide * (0.55 + 0.45 * relief));
    // Corallite pores glowing on the inner reef, swept by a pulse toward the mouth.
    vec2 pc = vec2(a * 30.0, t * 7.0);
    float ph = hash21(floor(pc) + vec2(p_seed * 19.0, 3.0));
    vec2 pcf = fract(pc) - 0.5;
    float pore = 1.0 - smoothstep(0.08, 0.24, length(pcf + 0.16 * vec2(ph - 0.5, 0.4 - ph)));
    float veinMask = step(0.36, ph) * (1.0 - smoothstep(0.05, 0.68, t));
    float wave = 0.62 + 0.38 * sin(6.2831853 * (t * 1.5 + p_phase + clock * 0.5));
    float pores = pore * veinMask * p_veins * wave;
    float lip = (1.0 - smoothstep(0.0, 0.18, t)) * p_veins * (0.55 + 0.45 * wave);
    body = mix(body, c2, clamp(0.88 * pores + 0.5 * lip, 0.0, 1.0));
    body = mix(body, c2, 0.30 * ridge * (1.0 - smoothstep(0.55, 0.95, t)) * p_veins * wave);
    return vec4(inked(body, inside), mask);
  }
  if (p_layer < 1.5) {
    // Ribbed tunnel lining receding from the mouth to the far aperture.
    float rLo = b * pow(M / b, p_dLo);
    float rHi = b * pow(M / b, p_dHi);
    float dEdge = max(r - rHi, rLo - r);
    float mask = fillw(dEdge, 0.08);
    float depth = clamp(log(max(r, b) / b) / log(M / b), 0.0, 1.0);
    float ribsC = a * p_twist + depth * p_winding;
    float rc = abs(fract(ribsC + 0.5) - 0.5) * 2.0;
    float crest = 1.0 - smoothstep(0.0, 0.36, rc);
    float groove = smoothstep(0.52, 0.96, rc);
    // Concentric growth rings recede down the burrow; the spiral ribs sit on them faintly.
    float sr = abs(fract(depth * p_rings + 0.5) - 0.5) * 2.0;
    float ringRidge = 1.0 - smoothstep(0.0, 0.38, sr);
    float ringCut = smoothstep(0.60, 0.98, sr);
    float bandPh = abs(fract(depth * p_rings + clock + 0.5) - 0.5) * 2.0;
    float pulse = pow(max(0.0, 1.0 - bandPh), 3.0);
    float far = 1.0 - smoothstep(0.0, 0.8, depth);
    vec3 wall = mix(c1 * 0.62, c0 * 0.72, smoothstep(0.02, 0.86, depth));
    wall = mix(wall, c1 * 0.30, 0.72 * ringCut);
    wall = mix(wall, c1 * 0.36, 0.38 * groove * (0.25 + 0.75 * smoothstep(0.15, 0.9, depth)));
    wall = mix(wall, mix(c0, c2, 0.62), 0.82 * ringRidge);
    wall = mix(wall, mix(c0, c2, 0.30), 0.30 * crest * (0.3 + 0.7 * smoothstep(0.1, 0.8, depth)));
    float mott = fbm(vec2(a * p_twist * 1.7 + p_seed, depth * 6.0 - clock));
    wall = mix(wall, c0, 0.18 * mott);
    wall = mix(wall, c0 * 0.82, 0.35 * far);
    wall = mix(wall, c1 * 0.24, 0.75 * smoothstep(0.86, 1.0, depth));
    vec3 col = mix(wall, c2, clamp(0.86 * pulse * (0.5 + 0.5 * ringRidge), 0.0, 1.0));
    return vec4(col, mask);
  }
  if (p_layer < 2.5) {
    // Bright aperture at the far end of the burrow.
    float breathe = 0.86 + 0.14 * sin(6.2831853 * (p_phase + clock * 0.5));
    float x = clamp(1.0 - r / max(b * 1.15, 0.001), 0.0, 1.0);
    float disc = fillw(r - b, 0.08);
    float haloA = soft * 0.75 * halo(max(r - b * 0.9, 0.0), b * 1.7) * breathe;
    float am = max(disc, haloA);
    vec3 col = mix(c1, c0, smoothstep(0.05, 0.8, x * breathe));
    float rim = 1.0 - smoothstep(0.0, 0.3, abs(r - b * 0.88) / max(b, 0.001));
    col = mix(col, c0, 0.42 * rim);
    return vec4(col, am);
  }
  // Glowing bulb polyps clustered round the mouth lip.
  float n = max(p_crown, 1.0);
  float seg = 6.2831853 / n;
  float idx = floor(ang / seg + 0.5);
  float h = hash21(vec2(idx, p_seed * 23.0 + 1.7));
  float h2 = hash21(vec2(idx + 11.0, p_seed * 13.0));
  float ba = idx * seg + (h - 0.5) * seg * 0.5;
  float flare = 0.55 + 0.45 * sin(6.2831853 * (h * 0.7 + clock * 0.5));
  float br = M * (1.01 + 0.07 * h2);
  vec2 bp = vec2(cos(ba), sin(ba)) * br;
  float dd = length(uv - bp);
  float rad = 0.028 + 0.024 * h * (0.85 + 0.15 * flare);
  float bulb = fillw(dd - rad, 0.05);
  float haloA = soft * 0.62 * halo(max(dd - rad, 0.0), rad * 2.8) * flare;
  float am = max(bulb, haloA);
  vec3 col = mix(c0, c1, smoothstep(rad, 0.0, dd) * (0.55 + 0.45 * flare));
  col = mix(col, c2, 0.35 * flare * smoothstep(rad * 0.75, rad, dd));
  return vec4(col, am);
}`,
});
