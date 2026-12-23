// Shapes for fire.afterburner-flame-ring: convergent-divergent jet tail nozzle, supersonic shock-diamond
// exhaust plume, and 3/4-perspective blue-white afterburner flame ring that breaks into embers. All WGSL-portable.
import { defineShape } from '../core/define.ts';

/** Segmented convergent-divergent jet tail nozzle pointing along +x with glowing inner throat. */
export const jetNozzle = defineShape({
  name: 'jet-nozzle',
  about: 'A tapered jet engine exhaust nozzle pointing right with segmented titanium petals and an incandescent inner throat.',
  params: { open: 1, heat: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_open, 0.001);
  vec2 q = uv / s;

  // Convergent tapered nozzle cone from left (-0.75) to exhaust lip (+0.62).
  float t = clamp((q.x + 0.75) / 1.37, 0.0, 1.0);
  float halfH = mix(0.68, 0.44, t);
  float dx = max(-0.75 - q.x, q.x - 0.62);
  float dy = abs(q.y) - halfH;
  float dBody = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0) - 0.03;

  // Perspective elliptical mouth opening at the right exhaust lip (+0.62).
  float dMouth = (length((q - vec2(0.58, 0.0)) / vec2(0.18, 0.44)) - 1.0) * 0.26;
  float dAll = min(dBody, dMouth);

  // Longitudinal titanium petal seams along the nozzle barrel.
  float ny = clamp(q.y / max(halfH, 0.01), -1.0, 1.0);
  float nz = sqrt(max(0.0, 1.0 - ny * ny));
  float petals = 0.5 + 0.5 * cos(ny * 15.7);
  float shade = clamp(0.24 + 0.58 * nz + 0.14 * ny, 0.0, 1.0) * mix(0.76, 1.08, petals);

  // c0 (secondary) dark titanium housing, c1 (primary) heat-blushed rim, c2 (accent) glowing afterburner throat.
  float heatLip = smoothstep(0.52, 1.0, t) * clamp(p_heat, 0.0, 1.5);
  vec3 metal = mix(c0, c1, smoothstep(0.32, 0.88, shade) * 0.62 + heatLip * 0.48);
  float inMouth = fillw(dMouth, 0.35);
  float throatCore = (1.0 - smoothstep(0.0, 0.24, length((q - vec2(0.56, 0.0)) / vec2(0.65, 1.4))));
  vec3 mouthCol = mix(c2, c1, throatCore * 0.55);
  vec3 col = mix(metal, mouthCol, inMouth);

  float bodyA = fill(dAll);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.32 * p_heat * halo(max(dMouth, 0.0), 0.18) * edgeFade;
  return vec4(inked(col, dAll), max(bodyA, glowA) * step(0.03, p_open));
}`,
});

/** Supersonic afterburner exhaust plume shooting along +x with pulsing Mach shock diamonds. */
export const shockPlume = defineShape({
  name: 'shock-plume',
  about: 'A tapered supersonic afterburner flame cone pointing along +x with pulsing internal Mach shock diamonds.',
  params: { open: 1, shocks: 4, core: 1, flicker: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_open, 0.001);
  vec2 q = uv / s;

  // Plume stretches from nozzle mouth (-0.88) to pointed flame tip (+0.88).
  float t = clamp((q.x + 0.88) / 1.76, 0.0, 1.0);
  float wave = 1.0 + 0.06 * sin(t * p_shocks * 6.2831853 - p_flicker * 10.0);
  float env = sin(pow(t, 0.58) * 3.14159265) * mix(1.0, 0.18, pow(t, 1.45));
  float halfH = 0.58 * env * wave;

  float dx = max(-0.88 - q.x, q.x - 0.88);
  float dy = abs(q.y) - halfH;
  float dPlume = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  // Repeating Mach shock diamonds lined up down the centreline.
  float cellX = fract(t * p_shocks - p_flicker * 0.45) - 0.5;
  float cellFade = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.72, 0.98, t));
  vec2 dp = vec2(abs(cellX) * 2.1, abs(q.y) / max(halfH * 0.72, 0.04));
  float dDiamond = (dp.x + dp.y - 0.85) * 0.5;
  float inDiamond = (1.0 - smoothstep(-0.08, 0.12, dDiamond)) * cellFade * clamp(p_core, 0.3, 1.8);

  // Inner blue-white plasma core sheath vs outer orange-gold combustion envelope.
  float rNorm = clamp(abs(q.y) / max(halfH, 0.02), 0.0, 1.0);
  float sheath = 1.0 - smoothstep(0.32, 0.78, rNorm);

  // c0 (core) blazing Mach diamonds, c1 (accent) blue-white plasma sheath, c2 (primary) outer orange flame.
  vec3 col = mix(c2, c1, clamp(sheath * (0.68 + 0.25 * (1.0 - t)), 0.0, 1.0));
  float coreStep = EDGE > 0.2 ? clamp(inDiamond, 0.0, 1.0) : step(0.38, inDiamond);
  col = mix(col, c0, coreStep);

  float bodyA = fill(dPlume);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * 0.48 * clamp(p_core, 0.4, 1.6) * halo(max(dPlume, 0.0), 0.20) * edgeFade;
  return vec4(col, max(bodyA, haloA) * step(0.03, p_open));
}`,
});

/** Perspective afterburner flame ring that snaps open behind the tail, holds, then fractures into drifting threads. */
export const burnerRing = defineShape({
  name: 'burner-ring',
  about: 'A 3/4-perspective luminous flame hoop behind the jet tail with a hot inner core that fractures cleanly into fiery threads.',
  params: { radius: 0.74, width: 0.16, core: 1, fracture: 0, open: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_open, 0.001);
  vec2 q = uv / s;
  // Upright 3/4 perspective oval hoop facing along the exhaust axis (+x).
  vec2 qe = vec2(q.x / 0.56, q.y);
  float r = length(qe);
  float ang = atan(qe.y, qe.x);

  // Organic turbulence + angular breakup into fiery threads as p_fracture goes 0 -> 1.
  float turb = 0.018 * sin(ang * 5.0 + U * 12.0 + SEED * 6.2831853) + 0.012 * cos(ang * 9.0 - U * 8.0);
  float brkWave = 0.5 + 0.5 * sin(ang * 6.0 + SEED * 6.2831853) * cos(ang * 3.0 - SEED * 9.0);
  float gapRaw = smoothstep(p_fracture * 1.15 - 0.12, p_fracture * 1.15 + 0.08, brkWave);
  float gapCut = mix(1.0, gapRaw, smoothstep(0.0, 0.08, p_fracture));

  float halfW = p_width * 0.5 * mix(1.0, 0.48, p_fracture) * (0.88 + 0.22 * brkWave);
  float dRing = (abs(r - (p_radius + turb)) - halfW) * 0.72;

  // Inner hot spine (c1 core), main blue-white plasma hoop (c0 accent), outer orange-gold fringe (c2 primary).
  float radialSigned = (r - (p_radius + turb)) / max(halfW, 0.005);
  float spine = 1.0 - clamp(abs(radialSigned) / max(0.55 * clamp(p_core, 0.4, 1.7), 0.2), 0.0, 1.0);
  float outerFringe = smoothstep(0.08, 0.90, radialSigned);

  vec3 col = mix(c0, c2, outerFringe * (0.68 + 0.32 * p_fracture));
  col = mix(col, c1, clamp(spine * (0.72 + 0.28 * p_core) * (1.0 - p_fracture * 0.55), 0.0, 1.0));

  float breakMask = EDGE > 0.2 ? gapCut : step(0.45, gapCut);
  float solidA = fillw(dRing, 0.42) * breakMask;
  float edgeFade = 1.0 - smoothstep(0.82, 0.99, length(uv));
  float haloA = EDGE * 0.58 * (1.0 - p_fracture * 0.7) * clamp(p_core, 0.4, 1.6) * halo(max(dRing, 0.0), 0.22) * edgeFade * breakMask;
  float a = max(solidA, haloA) * step(0.03, p_open) * step(0.015, p_width);
  return vec4(col, a);
}`,
});
