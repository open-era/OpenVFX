// Custom shapes for energy.stethoscope-sound-ripples: practice mat, brushed stethoscope bell, acoustic ring, and mat echo.
// All GLSL converts cleanly to WGSL (bounded loops <= 8, finite math, pure role colours).
import { defineShape } from '../core/define.ts';

/**
 * A soft rounded classroom practice mat with a stitched trim border and delicate concentric guide markings.
 * c0 is mat body (secondary), c1 stitched border & guide marks (accent), c2 passing acoustic sheen (primary).
 */
export const practiceMat = defineShape({
  name: 'energy-stethoscope-mat',
  about: 'A soft rounded classroom practice mat with a stitched border and subtle acoustic guide rings.',
  thin: '',
  params: {
    hw: 1.8,
    hh: 1.35,
    matW: 1.5,
    matH: 1.08,
    pulseR: 0,
    pulseA: 0,
    open: 1,
  },
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh);
  float sc = clamp(p_open, 0.001, 1.0);
  vec2 b = vec2(p_matW, p_matH) * sc;
  float corner = min(b.x, b.y) * 0.24;
  float d = rbox(p, b, corner);
  float bodyA = fill(d * 1.8) * step(0.14, p_open);

  // Soft pillowed mat cushion shading + subtle woven grain.
  float rN = length(p / max(b, vec2(0.1)));
  float grain = vnoise(p * 12.0 + vec2(SEED * 9.0, 2.7));
  float pillow = mix(0.68, 0.42, clamp(rN * 0.85, 0.0, 1.0));
  vec3 matRgb = c0 * clamp(pillow + (grain - 0.5) * 0.08, 0.26, 0.82);

  // Neat stitched border line inset inside the mat edge.
  float stitchD = abs(d + 0.11 * sc);
  float stitch = (1.0 - smoothstep(0.006, 0.028, stitchD)) * (0.45 + 0.55 * step(0.32, fract((p.x + p.y) * 5.5)));
  matRgb = mix(matRgb, c1, clamp(stitch * 0.72, 0.0, 0.82));

  // Faint concentric classroom listening guide circles printed on the mat.
  float rp = length(p);
  float g1 = (1.0 - smoothstep(0.005, 0.022, abs(rp - 0.72 * sc)));
  float g2 = (1.0 - smoothstep(0.005, 0.022, abs(rp - 1.02 * sc)));
  matRgb = mix(matRgb, c1, clamp((g1 + g2 * 0.7) * 0.36, 0.0, 0.5));

  // Subtle passing acoustic sheen washing across the mat in sync with the active sound ripple.
  float waveBand = exp(-pow(abs((rp - p_pulseR) * 4.5), 2.0)) * clamp(p_pulseA, 0.0, 1.2);
  matRgb = mix(matRgb, c2, clamp(waveBand * 0.52, 0.0, 0.65));

  vec3 solidRgb = inked(matRgb, d * 1.5);
  float softHalo = EDGE * halo(max(d, 0.0), 0.14) * 0.22 * step(0.14, p_open);
  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + c1 * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * A polished brushed-metal stethoscope chest-piece bell with outer bezel, chill-ring, side stem lug, and metallic sheen.
 * c0 is polished metal face (primary), c1 machined bevel rim (secondary), c2 specular highlight & acoustic glint (core).
 */
export const stethoscopeBell = defineShape({
  name: 'energy-stethoscope-bell',
  about: 'A circular brushed-metal stethoscope bell with machined bezel, side stem lug and subtle radial sheen.',
  thin: '',
  params: {
    scale: 1,
    facePulse: 0,
    pulseR: 0.2,
    glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = max(0.001, p_scale);
  vec2 p = uv / sc;
  float r = length(p);
  float dDisc = r - 0.68;

  // Short angled machined metal stem lug exiting toward upper-right (+0.78, +0.62) where tubing attaches.
  vec2 lugDir = normalize(vec2(0.76, 0.65));
  vec2 lugPerp = vec2(-lugDir.y, lugDir.x);
  float along = dot(p, lugDir);
  float across = abs(dot(p, lugPerp));
  vec2 lq = vec2(abs(along - 0.72) - 0.18, across - 0.12);
  float dLug = length(max(lq, 0.0)) + min(max(lq.x, lq.y), 0.0) - 0.025;

  float d = min(dDisc, dLug) * sc;
  float bodyA = fill(d) * step(0.1, p_scale);

  // Brushed radial stainless-metal sheen across the circular diaphragm face.
  float ang = atan(p.y, p.x);
  float anisotropic = 0.5 + 0.5 * cos(ang * 2.0 - 1.15);
  float concentric = 0.5 + 0.5 * sin(r * 42.0);
  float isRim = smoothstep(0.50, 0.56, r);
  float isOuterBezel = smoothstep(0.60, 0.65, r);
  float isCenterButton = (1.0 - smoothstep(0.07, 0.11, r));
  float isLug = step(dLug, dDisc + 0.01);

  // Inner brushed metal diaphragm face: luminous silver/primary polish inside a crisp recessed bevel.
  float innerBevel = smoothstep(0.46, 0.51, r);
  vec3 faceRgb = mix(c1 * 0.62, c0, 0.50 + 0.38 * anisotropic + 0.08 * concentric);
  float spec = (1.0 - smoothstep(0.04, 0.42, length((p - vec2(-0.16, 0.18)) * vec2(1.2, 1.5))));
  faceRgb = mix(faceRgb, c2, clamp(spec * 0.58 * clamp(p_glow, 0.4, 1.5), 0.0, 0.78));

  // Passing pale acoustic ring glinting crisply across the metal face!
  float faceRing = exp(-pow(abs((r - p_pulseR) * 13.0), 2.0)) * clamp(p_facePulse, 0.0, 1.4) * (1.0 - isOuterBezel);
  faceRgb = mix(faceRgb, c2, clamp(faceRing * 0.72, 0.0, 0.82));

  // Machined stainless bevel + outer non-chill rim ring.
  vec3 rimRgb = mix(c1 * 0.36, c1 * 0.84, anisotropic);
  vec3 bellRgb = mix(faceRgb, rimRgb, clamp(innerBevel * 0.75 + isRim * 0.2 + isOuterBezel * 0.3, 0.0, 0.94));
  bellRgb = mix(bellRgb, c2, isCenterButton * 0.55);
  bellRgb = mix(bellRgb, mix(c1 * 0.48, c0, 0.48), isLug * 0.88);

  vec3 solidRgb = inked(bellRgb, d * 1.25);
  float softHalo = EDGE * halo(max(d, 0.0), 0.18 * clamp(p_glow, 0.5, 1.5)) * clamp(0.26 + 0.45 * p_facePulse, 0.1, 0.75) * step(0.1, p_scale);
  vec3 haloRgb = mix(c0, c2, 0.4 * p_facePulse);

  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + haloRgb * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * A crisp pale acoustic sound ring that widens, thins cleanly to zero and fades without leaving a flat-theme ghost.
 * c0 is main ring body (primary/accent), c1 bright inner crest (core), c2 soft outer bloom (accent/primary).
 */
export const acousticRing = defineShape({
  name: 'energy-stethoscope-ring',
  about: 'A delicate expanding sound ripple that widens smoothly and thins cleanly away in every theme.',
  thin: '',
  params: {
    radius: 0.4,
    width: 0.08,
    strength: 1,
    glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float str = clamp(p_strength, 0.0, 1.5);
  float r = length(uv);
  float pixMin = PIXEL * 0.95;
  float wEff = max(pixMin, p_width * mix(1.0, clamp(str, 0.0, 1.0), hard));
  float live = step(mix(0.02, 0.22, hard), str) * step(0.008, p_width);
  float d = abs(r - p_radius) - wEff * 0.5;

  float body = fill(d * 2.4) * live * mix(clamp(str, 0.0, 1.0), 1.0, hard);
  float crest = fill((abs(r - p_radius) - wEff * 0.24) * 2.6) * live;
  // Delicate pale acoustic halo: tight and refined rather than a heavy neon donut.
  float softHalo = EDGE * halo(max(d, 0.0), max(0.035, p_width * 1.45 + 0.025)) * clamp(str * 0.48 * p_glow, 0.0, 0.72) * live;

  vec3 ringRgb = mix(c0, c1, clamp(crest * 0.78, 0.0, 0.9));
  float inkD = d * max(1.7, 0.15 / max(wEff, 0.016));
  ringRgb = inked(ringRgb, inkD);

  float a = body + softHalo * (1.0 - body);
  vec3 rgb = (ringRgb * body + mix(c0, c2, 0.45) * softHalo * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Outer harmonic acoustic echo ticks/halo radiating across the practice mat behind the main sound rings.
 * c0 is harmonic arc (accent), c1 secondary sheen (primary), c2 deep subtle rim (secondary).
 */
export const matEcho = defineShape({
  name: 'energy-stethoscope-echo',
  about: 'A faint segmented harmonic echo halo radiating outward from a stethoscope bell across the practice mat.',
  thin: '',
  params: {
    radius: 0.65,
    width: 0.05,
    strength: 1,
    rot: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float str = clamp(p_strength, 0.0, 1.5);
  float live = step(mix(0.03, 0.22, hard), str);

  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_rot;
  // Four balanced acoustic wave brackets around the compass directions.
  float seg = smoothstep(0.18, 0.42, abs(sin(ang * 2.0)));
  float w = max(PIXEL * 0.9, p_width * mix(1.0, clamp(str, 0.0, 1.0), hard));
  float d = abs(r - p_radius) - w * 0.5;

  float body = fill(d * 2.2) * seg * live * mix(clamp(str * 0.85, 0.0, 0.9), 1.0, hard);
  float softHalo = EDGE * halo(max(d, 0.0), 0.12) * seg * clamp(str * 0.48, 0.0, 0.7) * live;

  vec3 col = mix(c0, c1, 0.35 + 0.3 * sin(ang * 4.0));
  float a = body + softHalo * (1.0 - body);
  vec3 rgb = (col * body + mix(c0, c2, 0.35) * softHalo * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
