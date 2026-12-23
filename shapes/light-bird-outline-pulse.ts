// Shapes for light.bird-outline-pulse: a sleek soaring bird silhouette with a crisp pulsing luminous outline,
// expanding bird-shaped light pulse echoes, and a central heart pulse flare.
import { defineShape } from '../core/define.ts';

const BIRD_SDF_GLSL = `
float sminB(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdTaperSegB(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float sdBird(vec2 p, float ws, float wa) {
  // Sleek tapered avian body, proud raised neck/head and crisp right-pointing beak
  float dBody = sdTaperSegB(p, vec2(0.0, 0.18), vec2(0.0, -0.26), 0.110, 0.065);
  float dNeck = sdTaperSegB(p, vec2(0.0, 0.16), vec2(0.015, 0.43), 0.082, 0.068);
  float dHead = length(p - vec2(0.025, 0.47)) - 0.095;
  float dBeak = sdTaperSegB(p, vec2(0.085, 0.48), vec2(0.295, 0.51), 0.044, 0.008);
  float dTorso = sminB(dBody, sminB(dNeck, dHead, 0.042), 0.050);
  dTorso = sminB(dTorso, dBeak, 0.018);

  // Graceful swept gull/swallow wings with arched wrist, crisp primary tip and concave trailing edge
  vec2 q = vec2(abs(p.x), p.y);
  vec2 s0 = vec2(0.05, 0.12);
  vec2 s1 = vec2(0.42 * ws, 0.25 + 0.18 * wa);
  vec2 s2 = vec2(0.92 * ws, 0.26 + 0.34 * wa);
  vec2 s3 = vec2(0.46 * ws, 0.06 + 0.12 * wa);
  vec2 s4 = vec2(0.76 * ws, 0.13 + 0.22 * wa);

  float dWingIn = sdTaperSegB(q, s0, s1, 0.098, 0.072);
  float dWingOut = sdTaperSegB(q, s1, s2, 0.070, 0.018);
  float dWingBack = sdTaperSegB(q, vec2(0.08, -0.02), s3, 0.082, 0.038);
  float dWingPinion = sdTaperSegB(q, s3, s4, 0.036, 0.014);

  float dWing = sminB(dWingIn, dWingOut, 0.048);
  dWing = sminB(dWing, sminB(dWingBack, dWingPinion, 0.038), 0.062);

  // Sleek forked swallow tail
  float dTailSide = sdTaperSegB(q, vec2(0.028, -0.22), vec2(0.22, -0.62), 0.055, 0.016);
  float dTailMid = sdTaperSegB(q, vec2(0.0, -0.22), vec2(0.0, -0.39), 0.060, 0.032);
  float dTail = sminB(dTailSide, dTailMid, 0.040);

  return sminB(sminB(dTorso, dWing, 0.055), dTail, 0.048);
}
`;

/** Subtle tinted interior bird silhouette (the optional object layer beneath the luminous outline). */
export const birdSilhouette = defineShape({
  name: 'bird-silhouette',
  about: 'A sleek tinted soaring bird silhouette with subtle inner rim shading beneath the glowing outline.',
  params: {
    wingSpan: 1.0,
    wingArch: 0.35,
    pulseWave: 0.0,
    vis: 1.0,
    glow: 1.0,
  },
  glsl: `${BIRD_SDF_GLSL}
vec4 shape(vec2 uv) {
  float vis = clamp(p_vis, 0.0, 1.0);
  if (vis <= 0.01) return vec4(0.0);
  if (EDGE < 0.2 && vis < 0.24) return vec4(0.0);

  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float ws = clamp(p_wingSpan, 0.65, 1.35);
  float wa = clamp(p_wingArch, -0.35, 1.05);
  float d = sdBird(p, ws, wa);

  float body = fillw(d, 0.26);
  if (body <= 0.001) return vec4(0.0);

  float innerRim = smoothstep(-0.18, -0.01, d);
  float r = length(p - vec2(0.0, 0.08));
  float waveBand = exp(-pow(abs((r - p_pulseWave) / 0.20), 2.0));
  float grad = clamp(0.45 + 0.45 * p.y, 0.0, 1.0);

  // c0 = secondary (rich tinted silhouette fill), c1 = primary (subtle inner rim), c2 = core (pulse wash)
  vec3 col = mix(c0 * (0.64 + 0.28 * grad), c1, innerRim * 0.32 + waveBand * 0.22);
  col = mix(col, c2, waveBand * innerRim * 0.28);

  float a = EDGE < 0.2 ? body * 0.96 : body * (0.20 + 0.24 * innerRim + 0.14 * waveBand) * vis;
  if (EDGE < 0.2) {
    col = mix(c0 * 0.80, c0, step(0.55, innerRim + waveBand * 0.35));
    col = inked(col, d);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Crisp luminous bird outline with a rhythmic light pulse surging from the heart out to the wingtips. */
export const birdOutline = defineShape({
  name: 'bird-outline',
  about: 'A luminous soaring bird outline with a bright light pulse travelling from chest to wingtips and tail.',
  params: {
    wingSpan: 1.0,
    wingArch: 0.35,
    stroke: 0.048,
    pulseWave: 0.0,
    pulseBoost: 1.0,
    vis: 1.0,
    glow: 1.0,
  },
  glsl: `${BIRD_SDF_GLSL}
vec4 shape(vec2 uv) {
  float vis = clamp(p_vis, 0.0, 1.0);
  if (vis <= 0.01) return vec4(0.0);
  if (EDGE < 0.2 && vis < 0.24) return vec4(0.0);

  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float ws = clamp(p_wingSpan, 0.65, 1.35);
  float wa = clamp(p_wingArch, -0.35, 1.05);
  float d = sdBird(p, ws, wa);

  float r = length(p - vec2(0.0, 0.08));
  float wave = exp(-pow(abs((r - p_pulseWave) / 0.22), 2.0)) * clamp(p_pulseBoost, 0.0, 1.5);
  float baseW = clamp(p_stroke, 0.018, 0.12);
  float minW = EDGE < 0.2 ? max(0.034, PIXEL * 1.45) : 0.014;
  float w = max(minW, baseW * (1.0 + 0.62 * wave) * (EDGE < 0.2 ? (0.42 + 0.58 * vis) : 1.0));

  float dEdge = abs(d) - w * 0.5;
  float lineMask = fillw(dEdge, 0.15);
  float innerCore = fillw(abs(d) - w * 0.26, 0.12);

  float gl = clamp(p_glow, 0.25, 1.85);
  float quadFade = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float haloR = w * (1.25 + 1.55 * wave) + 0.022;
  float haloA = EDGE * (0.24 + 0.44 * wave) * gl * halo(max(dEdge, 0.0), haloR) * quadFade;

  // c0 = primary (crisp outline), c1 = core (hot pulsing filament), c2 = accent (outer pulse tint)
  vec3 col = mix(c0, c2, 0.38 * wave + 0.20 * smoothstep(0.15, 0.90, r));
  col = mix(col, c1, clamp(innerCore * (0.55 + 0.45 * wave), 0.0, 1.0));

  float a = max(lineMask * 0.98, haloA) * (EDGE < 0.2 ? 1.0 : vis);
  if (EDGE < 0.2) {
    col = mix(c0, c1, step(0.42, wave * 0.90 + innerCore * 0.45));
    a = lineMask;
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Expanding bird-shaped light pulse echoes peeling outward from the bird outline. */
export const birdPulseWave = defineShape({
  name: 'bird-pulse-wave',
  about: 'Concentric bird-shaped light pulse outlines expanding smoothly outward from the bird silhouette.',
  params: {
    wingSpan: 1.0,
    wingArch: 0.35,
    expand: 0.12,
    width: 0.052,
    fade: 1.0,
    glow: 1.0,
  },
  glsl: `${BIRD_SDF_GLSL}
vec4 shape(vec2 uv) {
  float fd = clamp(p_fade, 0.0, 1.0);
  if (fd <= 0.01) return vec4(0.0);
  if (EDGE < 0.2 && fd < 0.26) return vec4(0.0);

  // Quad is 1.62x larger than the bird quad so wide expanding pulses never clip at edges.
  vec2 p = vec2(uv.x * ASPECT, uv.y) * 1.62;
  float ws = clamp(p_wingSpan, 0.65, 1.35);
  float wa = clamp(p_wingArch, -0.35, 1.05);
  float d = sdBird(p, ws, wa);

  float minW = EDGE < 0.2 ? max(0.030, PIXEL * 1.45) : 0.014;
  float w = max(minW, clamp(p_width, 0.014, 0.11) * (EDGE < 0.2 ? (0.40 + 0.60 * fd) : 1.0));

  float dOut = abs(d - p_expand) - w * 0.5;
  float dIn = abs(d - p_expand * 0.54) - w * 0.44;
  float dMin = min(dOut, dIn);

  float m1 = fillw(dOut, 0.16);
  float m2 = fillw(dIn, 0.16) * 0.92;
  float edgeMask = max(m1, m2);

  float gl = clamp(p_glow, 0.25, 1.85);
  float quadFade = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float haloA = EDGE * 0.38 * gl * halo(max(dMin, 0.0), w * 1.75 + 0.032) * quadFade;

  // c0 = accent (outer pulse echo), c1 = secondary (inner pulse echo), c2 = core (bright crest)
  vec3 col = mix(c1, c0, smoothstep(p_expand * 0.52, max(p_expand, 0.06), d));
  col = mix(col, c2, 0.24 * fd);

  float a = max(edgeMask * quadFade, haloA) * (EDGE < 0.2 ? 1.0 : fd);
  if (EDGE < 0.2) {
    col = mix(c1, c0, step(p_expand * 0.74, d));
    a = edgeMask * quadFade;
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Four-ray luminous heart star pulsing at the center of the bird where each light wave originates. */
export const birdPulseCore = defineShape({
  name: 'bird-pulse-core',
  about: 'A bright four-point star flare at the heart of the bird silhouette that blooms with each light pulse.',
  params: {
    flare: 0.5,
    glow: 1.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.98) return vec4(0.0);

  float fl = clamp(p_flare, 0.0, 1.0);
  float gl = clamp(p_glow, 0.25, 1.85);

  float dOrb = r - mix(0.22, 0.28, fl);
  float rayLen = mix(0.46, 0.92, fl);
  float dStar = min(
    length(vec2(uv.x / max(rayLen, 0.1), uv.y * 5.2)) - 0.20,
    length(vec2(uv.x * 5.2, uv.y / max(rayLen, 0.1))) - 0.20
  );
  float dAll = min(dOrb, dStar);
  float body = fillw(dAll, 0.20);

  float haloA = EDGE * 0.56 * gl * halo(max(dAll, 0.0), 0.22)
    * (1.0 - smoothstep(0.84, 0.99, abs(uv.x)))
    * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));

  // c0 = primary/core, c1 = accent, c2 = core/primary
  vec3 col = mix(c0, mix(c1, c2, smoothstep(0.25, 0.80, r)), smoothstep(0.16, 0.65, r));
  if (EDGE < 0.2) {
    col = mix(c0, c1, step(0.26, r));
    col = inked(col, dAll);
  }
  return vec4(col, clamp(max(body, haloA), 0.0, 1.0));
}`,
});
