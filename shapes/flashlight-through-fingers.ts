import { defineShape } from '../core/define.ts';

/** Pulsing red pool behind the hand and torch, with a soft fluted corona and a solid flat-theme core. */
export const torchBloom = defineShape({
  name: 'torch-bloom',
  about: 'A pulsing red backlight pool and fluted corona spreading behind a hand-held torch.',
  params: { power: 0.9, reach: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.94);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float lim = clamp(p_reach * (0.90 + 0.08 * p_power), 0.25, 0.96);
  float flute = 0.5 + 0.5 * cos(ang * 10.0 + PLAY * 6.2831853);

  // Soft themes: layered red bloom with a hot core and a gently fluted outer edge.
  float softR = r / max(lim + 0.014 * (flute - 0.5), 0.08);
  float t = clamp(1.0 - softR, 0.0, 1.0);
  vec3 softCol = mix(c1, c0, smoothstep(0.02, 0.42, t));
  softCol = mix(softCol, c2, smoothstep(0.54, 0.92, t) * 0.88);
  float softA = pow(t, 1.45) * (0.50 + 0.44 * p_power);
  softA *= 1.0 - smoothstep(0.88, 1.0, r);

  // Flat themes: clean concentric red-light bands, with no ink, no half-transparent haze and no toothed edge.
  float flatR = r / max(lim * 0.78, 0.08);
  vec3 flatCol = c1;
  flatCol = mix(flatCol, c0, fillw(flatR - 0.66, 0.14));
  flatCol = mix(flatCol, c2, fillw(flatR - 0.35, 0.12) * 0.92);
  float flatA = fillw(flatR - 0.80, 0.12);

  float isSoft = smoothstep(0.18, 0.35, EDGE);
  return vec4(mix(flatCol, softCol, isSoft), mix(flatA, softA, isSoft));
}`,
});

/** Red shafts escaping around the hand from the torch lens, visible in the finger gaps and past the fingertips. */
export const torchLeaks = defineShape({
  name: 'torch-leaks',
  about: 'A fan of red light shafts cast outward from a torch lens, broken up by the hand in front of it.',
  params: { rays: 9, reach: 0.98, power: 0.9, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + PLAY * 6.2831853 + 0.07 * sin(p_phase * 6.2831853);
  float count = max(3.0, floor(p_rays + 0.5));
  float sector = 6.2831853 / count;
  float shifted = ang + 3.14159265;
  float idx = floor(shifted / sector);
  float local = mod(shifted, sector) - sector * 0.5;
  float h1 = hash21(vec2(idx + 2.7, floor(PLAY * 53.0) + 3.1));
  float h2 = hash21(vec2(idx + 7.9, floor(PLAY * 41.0) + 5.7));
  float up = smoothstep(-0.35, 0.85, sin(ang));
  float rayLen = clamp(p_reach * (0.58 + 0.28 * h1) * (0.82 + 0.18 * up) * (0.90 + 0.10 * p_power), 0.34, 0.92);
  float inner = 0.11;
  float tRad = clamp((r - inner) / max(rayLen - inner, 0.05), 0.0, 1.0);
  float wedge = sector * (0.055 + 0.065 * (1.0 - tRad)) * (0.78 + 0.34 * h2);
  float angD = (abs(local) - wedge) * max(r, 0.16);
  float radD = max(inner - r, r - rayLen);
  float dRay = max(angD, radD);

  // Soft themes: feathered volumetric shafts clustered from the hot lens.
  float g = abs(local) / max(wedge * 1.35, 0.01);
  float softBeam = exp(-g * g);
  softBeam *= smoothstep(inner * 0.7, inner * 2.0, r) * (1.0 - smoothstep(rayLen * 0.62, rayLen, r));
  softBeam *= 0.44 + 0.46 * p_power;
  softBeam *= 1.0 - smoothstep(0.93, 0.99, r);
  vec3 softCol = mix(c2, c0, smoothstep(0.14, 0.56, tRad));
  softCol = mix(softCol, c1, smoothstep(0.70, 0.98, tRad));

  // Flat themes: crisp tapered wedges with sharp light edges.
  float flatA = fillw(dRay, 0.10) * (1.0 - smoothstep(0.93, 0.99, r));
  vec3 flatCol = mix(c2, c0, smoothstep(0.18, 0.62, tRad));
  flatCol = mix(flatCol, c1, smoothstep(0.70, 0.98, tRad));

  float isSoft = smoothstep(0.18, 0.35, EDGE);
  return vec4(mix(flatCol, softCol, isSoft), mix(flatA, softBeam, isSoft));
}`,
});

/** Upright pocket torch with a ribbed handle, flared head, side switch and oval glowing lens. */
export const torchBody = defineShape({
  name: 'torch-body',
  about: 'An upright pocket flashlight with a ribbed grip, flared head, side switch and glowing lens.',
  params: { power: 0.9 },
  glsl: `float torchBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float dHandle = torchBox(q - vec2(0.0, -0.42), vec2(0.235, 0.54), 0.07);
  float hy = clamp((q.y + 0.12) / 0.56, 0.0, 1.0);
  float hw = mix(0.235, 0.42, smoothstep(0.0, 1.0, hy));
  float dHead = max(abs(q.x) - hw, max(-0.12 - q.y, q.y - 0.44));
  float dRim = (length((q - vec2(0.0, 0.47)) / vec2(0.45, 0.195)) - 1.0) * 0.195;
  float dLens = (length((q - vec2(0.0, 0.47)) / vec2(0.33, 0.115)) - 1.0) * 0.115;
  float dSwitch = torchBox(q - vec2(0.255, -0.11), vec2(0.075, 0.125), 0.04);
  float dBody = min(min(dHandle, dHead), min(dRim, dSwitch));

  float ridged = smoothstep(0.55, 0.90, 0.5 + 0.5 * cos((q.y + 0.88) * 46.0));
  float gripMask = (1.0 - smoothstep(0.18, 0.25, abs(q.x))) * smoothstep(-0.89, -0.80, q.y) * (1.0 - smoothstep(-0.30, -0.22, q.y));
  float headMask = smoothstep(0.02, 0.34, q.y) * (1.0 - smoothstep(0.41, 0.47, q.y));
  vec3 rgb = mix(c0, c1, 0.18 + 0.58 * headMask);
  rgb = mix(rgb, c0 * 0.62, ridged * gripMask * 0.55);

  float rimMask = fillw(dRim, 0.035);
  float lensMask = fillw(dLens, 0.03);
  float switchMask = fillw(dSwitch, 0.035);
  rgb = mix(rgb, c1, max(rimMask, switchMask) * 0.86);

  vec3 lensCol = mix(c0, c2, clamp(0.22 + 0.78 * p_power, 0.0, 1.0));
  lensCol = mix(lensCol, c2, 0.38);
  rgb = mix(rgb, lensCol, lensMask * 0.96);
  float hotSpot = 1.0 - smoothstep(0.0, 0.22, length((q - vec2(0.0, 0.47)) / vec2(0.31, 0.105)));
  rgb = mix(rgb, c2, hotSpot * lensMask * 0.5);

  return vec4(inked(rgb, dBody), fillw(dBody, 0.07));
}`,
});

const handSdf = `float handCapsule(vec2 p, vec2 a, vec2 b, float r1, float r2) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r1, r2, h);
}
float handSmoothMin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float handDigits(vec2 q, float splay) {
  float sp = clamp(splay, 0.55, 1.45);
  float pinky = handCapsule(q, vec2(-0.30, 0.07), vec2(-0.30 - 0.215 * sp, 0.58), 0.082, 0.052);
  float ring = handCapsule(q, vec2(-0.115, 0.12), vec2(-0.115 - 0.150 * sp, 0.82), 0.089, 0.056);
  float middle = handCapsule(q, vec2(0.075, 0.13), vec2(0.075 + 0.055 * sp, 0.94), 0.092, 0.059);
  float index = handCapsule(q, vec2(0.265, 0.075), vec2(0.265 + 0.225 * sp, 0.66), 0.082, 0.052);
  float fingers = min(min(pinky, ring), min(middle, index));
  float thumbA = handCapsule(q, vec2(0.255, -0.20), vec2(0.47, -0.03), 0.125, 0.085);
  float thumbB = handCapsule(q, vec2(0.47, -0.03), vec2(0.60 + 0.10 * (sp - 1.0), 0.18), 0.085, 0.060);
  float thumb = handSmoothMin(thumbA, thumbB, 0.055);
  return handSmoothMin(fingers, thumb, 0.060);
}
float handSdf(vec2 q, float splay) {
  float palm = (length((q - vec2(0.005, -0.075)) / vec2(0.40, 0.34)) - 1.0) * 0.34;
  float wrist = handCapsule(q, vec2(-0.02, -0.24), vec2(0.015, -0.72), 0.25, 0.18);
  float d = handSmoothMin(palm, wrist, 0.12);
  return handSmoothMin(d, handDigits(q, splay), 0.060);
}`;

/** Splayed hand silhouette backlit by the torch, with translucent red flesh and dark silhouette rims. */
export const backlitHand = defineShape({
  name: 'backlit-hand',
  about: 'A splayed hand cupped over a torch, its fingers glowing red from behind with darker rims.',
  params: { splay: 1, pulse: 0.72, glow: 1, lampY: -0.36, sway: 0 },
  glsl: `${handSdf}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.14;
  q.x += p_sway * q.y * q.y;
  float d = handSdf(q, p_splay);
  float inside = max(-d, 0.0);
  vec2 lamp = vec2(0.0, p_lampY);
  float nearLamp = 1.0 - smoothstep(0.18, 1.45, length(q - lamp));
  float up = smoothstep(-0.55, 0.82, q.y);
  float coreMask = smoothstep(0.012, 0.082, inside);
  float edgeRim = 1.0 - smoothstep(0.0, 0.055, inside);
  float transmission = clamp(coreMask * (0.44 + 0.38 * up + 0.22 * nearLamp) * p_glow, 0.0, 1.35);

  vec3 rgb = mix(c1, c0, clamp(0.48 + 0.38 * up + 0.22 * nearLamp, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(transmission, 0.0, 1.0) * 0.24);
  rgb = mix(rgb, c2, edgeRim * (0.30 + 0.18 * p_pulse));

  float palmZone = 1.0 - smoothstep(0.08, 0.34, length((q - vec2(0.0, -0.075)) / vec2(0.40, 0.34)));
  float creaseA = 1.0 - smoothstep(0.006, 0.020, abs(q.y + 0.04 + 0.20 * q.x * q.x + 0.08 * q.x));
  float creaseB = 1.0 - smoothstep(0.006, 0.018, abs(q.y + 0.16 - 0.28 * q.x * q.x - 0.04 * q.x));
  rgb = mix(rgb, c1, max(creaseA, creaseB) * palmZone * 0.34);

  float pulseGlow = 0.84 + 0.16 * p_pulse;
  return vec4(inked(rgb * pulseGlow, d), fillw(d, 0.09));
}`,
});

/** The hot transmitted light inside the fingers and palm, where the red beam passes through thin flesh. */
export const fingerCore = defineShape({
  name: 'finger-core',
  about: 'A hot red core of light shining through the thin centres of the fingers and thumb.',
  params: { splay: 1, pulse: 0.72, glow: 1, lampY: -0.36, sway: 0 },
  glsl: `${handSdf}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.14;
  q.x += p_sway * q.y * q.y;
  float fd = handDigits(q, p_splay);
  float inside = max(-fd, 0.0);
  vec2 lamp = vec2(0.0, p_lampY);
  float nearLamp = 1.0 - smoothstep(0.18, 1.25, length(q - lamp));
  float up = smoothstep(-0.20, 0.86, q.y);
  float coreR = (0.030 + 0.020 * p_pulse) * clamp(0.70 + 0.35 * p_glow, 0.5, 1.3);

  // Light passes most vividly along the middle of each finger and thumb, never in the thick palm.
  float band = smoothstep(coreR * 0.40, coreR * 1.35, inside);
  float tone = clamp(band * (0.62 + 0.38 * up) * (0.50 + 0.50 * nearLamp), 0.0, 1.0);

  // Flat themes: opaque hot bands sitting cleanly inside the hand silhouette.
  float flatA = fillw(fd + coreR * 0.58, 0.050) * (0.78 + 0.22 * up);
  vec3 flatCol = mix(c1, c0, smoothstep(coreR * 0.48, coreR * 1.80, inside));

  // Soft themes: a lush inner glow with a bright centre and feathered shoulders.
  float softA = tone * clamp((0.48 + 0.34 * p_pulse) * (0.44 + 0.58 * p_glow), 0.0, 1.15);
  vec3 softCol = mix(c1, c0, smoothstep(coreR * 0.52, coreR * 1.95, inside));
  softCol = mix(softCol, c2, (1.0 - smoothstep(0.0, coreR * 0.85, inside)) * 0.28);

  float isSoft = smoothstep(0.18, 0.35, EDGE);
  return vec4(mix(flatCol, softCol, isSoft), mix(flatA, softA, isSoft));
}`,
});
