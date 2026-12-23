// Mirror revival shapes: floor mirror pool with gliding sheen, upside-down rising reflection figure,
// horizontal contact seam flash, and floor flash/closing ripples.
import { defineShape } from '../core/define.ts';

/**
 * A reflective mirror pool on the floor (use with space: 'ground').
 * c0 is the deep mirror glass (secondary), c1 is the luminous rim and highlight (primary), c2 is the bright sheen (core).
 * On flat themes it stays solid opaque and leaves by shrinking its radius/size to 0 (no alpha ghosting or checker dither).
 */
export const mirrorPool = defineShape({
  name: 'mirror-pool',
  about: 'A glassy floor mirror ellipse: c0 deep mirror body, c1 luminous rim, c2 sweeping diagonal sheen.',
  params: { radius: 0.82, rim: 0.08, sheenPos: 0, sheenWidth: 0.24, ripple: 0, bloom: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float rad = max(p_radius, 0.0);
  float d = r - rad;
  float live = step(1.5 * px, rad);

  float body = fill(d) * live;
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, r);
  float glowA = EDGE * p_bloom * 0.46 * halo(max(d, 0.0), 0.14) * edgeFade * live;
  float cov = max(body, glowA);

  // Diagonal mirror sheen sweeping across the reflective surface: broad main sheen (c1) + companion specular stripe (c2).
  float diag = (uv.x * 0.78 + uv.y * 0.62) / max(rad, 0.05);
  float sw = max(p_sheenWidth, 0.05);
  float sDist = abs(diag - p_sheenPos);
  float sDist2 = abs(diag - (p_sheenPos - sw * 1.12));
  float sheenMain = clamp(mix(step(sDist, sw * 0.52), smoothstep(sw, sw * 0.16, sDist), smoothstep(0.08, 0.35, EDGE)), 0.0, 1.0);
  float sheenAccent = clamp(mix(step(sDist2, sw * 0.28), smoothstep(sw * 0.52, 0.0, sDist2), smoothstep(0.08, 0.35, EDGE)), 0.0, 1.0);

  // Depth shading inside the mirror glass and concentric surface ripples as the mirror closes.
  float tRad = clamp(r / max(rad, 0.001), 0.0, 1.0);
  float ripWave = sin(tRad * 16.0 - p_ripple * 12.0) * 0.5 + 0.5;
  float ripBand = p_ripple > 0.01 ? smoothstep(0.65, 0.92, ripWave) * clamp(p_ripple, 0.0, 1.0) * 0.55 : 0.0;

  // Bevelled iridescent mirror rim band near the outer edge of the pool (c2 accent).
  float rimW = max(p_rim, 1.4 * px);
  float rimMask = smoothstep(rad - rimW * 1.35, rad - rimW * 0.3, r);
  float rimCrisp = step(rad - rimW, r);
  float rimVal = mix(rimCrisp, rimMask, smoothstep(0.08, 0.35, EDGE));

  vec3 glassCol = mix(c0, c1, 0.14 + 0.20 * (1.0 - tRad * tRad) + ripBand);
  glassCol = mix(glassCol, c1, sheenMain * 0.78);
  glassCol = mix(glassCol, c2, sheenAccent * 0.85);
  glassCol = mix(glassCol, c2, rimVal * 0.92);

  float inkD = d * max(1.0, 0.11 / max(rad, 0.04));
  vec3 filledRgb = inked(glassCol, inkD);
  vec3 rgb = mix(c2, filledRgb, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/**
 * A pale upside-down humanoid reflection standing up inside the floor mirror and rising toward the surface.
 * Clipped cleanly at uv.y = 0.72 (aligned to world y = 0), so as `rise` passes 1 the figure crosses through
 * the mirror surface and disappears completely without alpha fades on flat themes.
 * c0 is the pale body (primary), c1 is the bright luminous core (core), c2 is the ethereal rim aura (accent).
 */
export const mirrorFigure = defineShape({
  name: 'mirror-figure',
  about: 'An upside-down standing humanoid reflection clipped at the mirror plane: c1 pale core, c0 body, c2 rim aura.',
  params: { rise: 0, unfold: 1, shimmer: 1, bloom: 0.75 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float clipY = 0.72;
  // Subtle glassy mirror shimmer rippling across the reflection without breaking limb silhouettes.
  float wave = sin(uv.y * 22.0 - T * 6.5 + SEED * 6.28) * 0.008 * p_shimmer * (0.35 + 0.65 * EDGE);
  vec2 p = vec2(uv.x + wave, uv.y);

  // Feet rise from inside the mirror (0.34) up to the mirror plane (0.72 at rise=1),
  // then continue smoothly upward (past 0.72 up to 1.95) so the entire figure passes cleanly through the floor.
  float footY = mix(0.34, clipY, clamp(p_rise, 0.0, 1.0)) + max(0.0, p_rise - 1.0) * 1.25;
  // Stands up from crouched/gathered (0.44) into a clear standing upside-down figure (0.86) nested inside the mirror.
  float hFig = mix(0.44, 0.86, clamp(p_unfold, 0.0, 1.0));

  // Local upright coordinates measured downward from the feet (q.y = 0 at feet, 1 at crown of head).
  vec2 q = vec2(p.x / 0.70, (footY - p.y) / max(hFig, 0.1));
  vec2 qs = vec2(abs(q.x), q.y);

  // Unmistakable poised humanoid silhouette (round head, slim neck, broad shoulders, arms at sides, twin legs).
  float dHead = length(q - vec2(0.0, 0.90)) - 0.128;
  float dNeck = segDist(q, vec2(0.0, 0.79), vec2(0.0, 0.71)) - 0.048;
  float torsoR = mix(0.15, 0.105, (1.0 - smoothstep(0.43, 0.69, q.y)));
  float dTorso = segDist(q, vec2(0.0, 0.69), vec2(0.0, 0.43)) - torsoR;
  float dShoulders = segDist(qs, vec2(0.0, 0.68), vec2(0.22, 0.66)) - 0.072;
  // Arms gently lower beside the hips as the figure stands up (shorter and tucked compared to legs).
  float armOut = mix(0.34, 0.25, clamp(p_unfold, 0.0, 1.0));
  float armY = mix(0.62, 0.45, clamp(p_unfold, 0.0, 1.0));
  float dArms = segDist(qs, vec2(0.21, 0.65), vec2(armOut, armY)) - 0.052;
  // Long twin legs reaching up to meet the real character's feet at q.y = 0.
  float dLegs = segDist(qs, vec2(0.095, 0.44), vec2(0.125, 0.03)) - 0.068;

  float dBody = smin(dTorso, dShoulders, 0.035);
  dBody = smin(dBody, dNeck, 0.02);
  dBody = smin(dBody, dHead, 0.015);
  dBody = smin(dBody, dArms, 0.025);
  dBody = smin(dBody, dLegs, 0.03);
  float dUv = dBody * 0.68;

  // Clip strictly at the floor mirror plane (uv.y <= clipY) and keep well clear of quad borders.
  float dClip = uv.y - clipY;
  float d = max(dUv, dClip);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, -uv.y)) * (1.0 - smoothstep(0.72, 0.84, uv.y));

  float body = fillw(d, 0.08) * step(uv.y, clipY + px * 0.5);
  float glowA = EDGE * p_bloom * 0.46 * halo(max(d, 0.0), 0.11) * edgeFade;
  float cov = max(body, glowA);

  // Pale, luminous reflected figure: bright core interior, silvery primary mid-body, delicate accent outer aura.
  float depthIn = clamp(-dUv / 0.085, 0.0, 1.0);
  float nearFoot = 1.0 - smoothstep(0.0, 0.9, clamp(q.y, 0.0, 1.0));
  vec3 softCol = mix(c2, c0, smoothstep(0.08, 0.38, depthIn));
  softCol = mix(softCol, c1, smoothstep(0.32, 0.78, depthIn + nearFoot * 0.28));
  vec3 crispCol = mix(c2, c0, step(0.22, depthIn));
  crispCol = mix(crispCol, c1, step(0.46, depthIn + nearFoot * 0.18));
  vec3 baseCol = mix(crispCol, softCol, smoothstep(0.08, 0.35, EDGE));

  float inkD = d * max(1.0, 0.13 / max(0.085, px));
  vec3 filledRgb = inked(baseCol, inkD);
  vec3 rgb = mix(c2, filledRgb, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/**
 * A sleek horizontal mirror-contact gleam right where the rising reflection meets the real character's feet.
 * c0 is the outer chromatic flare (accent), c1 is the hot contact line (core), c2 is the mid flash (primary).
 */
export const mirrorSeam = defineShape({
  name: 'mirror-seam',
  about: 'A sharp horizontal light gleam along the mirror contact plane where the reflection meets the feet.',
  params: { reach: 0.85, thickness: 0.10, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float len = max(p_reach, 0.0);
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float safeLen = max(len, 0.001);
  float uX = clamp(ax / safeLen, 0.0, 1.0);
  float inv = 1.0 - uX;

  // Razor-sleek horizontal optical lens slash + tiny symmetrical vertical glint pinpoint at the centre.
  float hW = p_thickness * inv * inv;
  float dx = ax - len;
  float dy = ay - max(hW, PIXEL > 0.0 ? 0.65 * PIXEL * smoothstep(0.0, 0.25, inv) : 0.0);
  float dH = length(vec2(max(dx, 0.0), max(dy, 0.0))) + min(max(dx, dy), 0.0);

  float vLen = len * 0.24;
  float vU = clamp(ay / max(vLen, 0.001), 0.0, 1.0);
  float vW = p_thickness * 0.55 * (1.0 - vU) * (1.0 - vU);
  float dV = length(vec2(max(ax - vW, 0.0), max(ay - vLen, 0.0))) + min(max(ax - vW, ay - vLen), 0.0);
  float d = min(dH, dV);

  float live = step(1.5 * px, len);
  float body = fillw(d, max(p_thickness * 1.5, 0.055)) * live;
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, length(uv));
  float glowA = EDGE * p_bloom * 0.48 * halo(max(d, 0.0), 0.11) * edgeFade * live;
  float cov = max(body, glowA);

  vec3 softCol = mix(c1, c2, smoothstep(0.08, 0.42, uX));
  softCol = mix(softCol, c0, smoothstep(0.45, 0.85, uX));
  vec3 crispCol = mix(c1, c2, step(0.24, uX));
  crispCol = mix(crispCol, c0, step(0.52, uX));
  vec3 baseCol = mix(crispCol, softCol, smoothstep(0.08, 0.35, EDGE));

  float inkD = d * max(1.0, 0.15 / max(p_thickness, 0.02));
  vec3 filledRgb = inked(baseCol, inkD);
  vec3 rgb = mix(c0, filledRgb, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/**
 * A floor flash ring and closing mirror ripple (use with space: 'ground').
 * Stays solid and thins cleanly to 0 on flat themes (no grey ghost, hairline aliasing or pixel checkerboard).
 * c0 is outer ring colour, c1 is inner bright crest, c2 is mid band.
 */
export const mirrorRipple = defineShape({
  name: 'mirror-ripple',
  about: 'An expanding ground light ring or closing mirror ripple: c0 outer edge, c1 bright crest, c2 inner edge.',
  params: { radius: 0.5, width: 0.08, bloom: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float dr = r - p_radius;
  float w = p_width * 0.5;
  float d = abs(dr) - w;
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, r);

  float minCut = PIXEL > 0.0 ? 0.42 * PIXEL : 1.55 * px;
  float crisp = stroke(dr, max(w, 0.75 * PIXEL)) * step(minCut, w);
  float softFill = fillw(d, max(p_width * 1.4, 0.04));
  float body = mix(crisp, softFill, smoothstep(0.08, 0.35, EDGE)) * step(0.001, p_width);
  float glowA = EDGE * p_bloom * 0.46 * halo(max(d, 0.0), p_width * 2.1 + 0.04) * edgeFade * step(0.001, p_width);
  float cov = max(body, glowA);

  float inkD = d * max(1.0, 0.16 / max(w, 0.001));
  vec3 crispCol = inked(mix(c2, c0, step(0.0, dr)), inkD);
  float crest = 1.0 - clamp(abs(dr) / max(w, 0.001), 0.0, 1.0);
  vec3 softCol = mix(mix(c2, c0, smoothstep(-w, w, dr)), c1, crest * 0.55);
  vec3 ringRgb = mix(crispCol, softCol, smoothstep(0.08, 0.35, EDGE));
  vec3 rgb = mix(c0, ringRgb, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});
