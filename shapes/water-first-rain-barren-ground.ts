// Shapes for water.first-rain-barren-ground: a falling raindrop, a displaced regolith impact crater, and a cupped dust crown.
import { defineShape } from '../core/define.ts';

/** A crisp falling teardrop with a motion taper and specular glint that squashes flat on contact. */
export const rainDrop = defineShape({
  name: 'rain-drop',
  about: 'A falling teardrop with a specular glint that squashes flat on ground impact.',
  params: { radius: 0.5, stretch: 1.25, squash: 0, sheen: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float sx = 1.0 + p_squash * 0.72;
  float sy = max(0.32, p_stretch * (1.0 - p_squash * 0.58));
  vec2 q = vec2(uv.x / sx, uv.y / sy);
  float h = clamp((q.y + 0.22) / 0.64, 0.0, 1.0);
  float r0 = p_radius * 0.48;
  float r1 = mix(p_radius * 0.05, p_radius * 0.42, p_squash);
  float rad = mix(r0, r1, pow(h, 0.85));
  float d = (length(vec2(q.x, q.y - (-0.22 + h * 0.64))) - rad) * min(sx, sy);
  float hi = fillw(length(q - vec2(-0.13 * p_radius, -0.19)) - p_radius * 0.16, 0.24) * p_sheen;
  vec3 body = mix(c0, c2, (1.0 - smoothstep(-0.35, 0.08, q.y)) * 0.35);
  vec3 col = mix(body, c1, hi * 0.92);
  float a = max(fill(d), EDGE * 0.42 * halo(max(d, 0.0), 0.14));
  return vec4(inked(col, d), a);
}`,
});

/** Ground-plane micro-crater: a damp central drop stain ringed by an organically irregular rim of displaced dust. */
export const regolithCrater = defineShape({
  name: 'regolith-crater',
  about: 'A damp central impact spot ringed by an organically irregular rim of displaced dust.',
  params: { radius: 0.76, rim: 0.14, wet: 0.36, glint: 0.7 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float p1 = PLAY * 6.2831853;
  float p2 = PLAY * 13.71;
  float p3 = PLAY * 21.43;
  float lob = 0.042 * sin(ang * 3.0 + p1)
            + 0.028 * cos(ang * 5.0 - p2)
            + 0.016 * sin(ang * 8.0 + p3);
  float rr = r / max(0.3, 1.0 + lob);
  float rimVar = p_rim * (0.76 + 0.46 * (0.5 + 0.5 * sin(ang * 4.0 - p2 + 1.1)));
  float dRim = abs(rr - p_radius) - rimVar * 0.5;
  float dWet = rr - p_wet;
  float rimOn = smoothstep(0.005, 0.025, p_rim);
  float wetOn = smoothstep(0.005, 0.025, p_wet);
  float aRim = rimOn * max(fill(dRim), EDGE * 0.34 * halo(max(dRim, 0.0), 0.12));
  float aWet = wetOn * max(fill(dWet), EDGE * 0.26 * halo(max(dWet, 0.0), 0.1));
  float rimT = clamp((rr - p_radius) / max(rimVar, 0.001) + 0.5, 0.0, 1.0);
  float inkRim = dRim * max(1.0, 0.12 / max(rimVar, 1e-4));
  vec3 rimCol = inked(mix(c1, c0, rimT), inkRim);
  float gDist = length(uv - vec2(-0.16 * p_wet, 0.16 * p_wet)) - p_wet * 0.22;
  float wetGlint = fillw(gDist, 0.25) * p_glint * wetOn;
  vec3 wetBase = mix(c2, c1, smoothstep(0.0, max(p_wet, 0.05), r) * 0.32);
  vec3 wetCol = inked(mix(wetBase, c0, wetGlint * 0.58), dWet);
  float a = max(aRim, aWet);
  vec3 col = mix(rimCol, wetCol, clamp(aWet / max(a, 1e-4), 0.0, 1.0) * (1.0 - 0.3 * aRim));
  return vec4(col, a);
}`,
});

/** Cupped upward splash-collar of displaced dust with smooth tapered edges and airy irregular plumes. */
export const dustCrown = defineShape({
  name: 'dust-crown',
  about: 'A cupped, upward-flaring collar of fine dust lifting out of a raindrop impact.',
  params: { open: 0.76, thick: 0.24, spread: 0.96 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, -0.58);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float halfArc = max(0.3, p_spread);
  float aNorm = (ang - 1.5707963) / halfArc;
  float inFan = clamp(aNorm, -1.0, 1.0);
  float edge = (1.0 - smoothstep(0.18, 1.0, abs(aNorm)));
  float p1 = PLAY * 6.2831853;
  float plumes = 0.55 * (0.5 + 0.5 * cos(inFan * 12.56637 + p1))
               + 0.45 * (0.5 + 0.5 * sin(inFan * 18.84955 - p1 * 1.7));
  float arch = 1.0 - 0.14 * inFan * inFan;
  float rOut = p_open * (0.68 + 0.32 * plumes * edge) * arch;
  float band = p_thick * edge * (0.68 + 0.48 * plumes);
  float rIn = max(0.0, rOut - band);
  float dRad = max(r - rOut, rIn - r);
  float dAng = (abs(aNorm) - 1.0) * max(r, 0.16) * halfArc;
  float dBot = -q.y - 0.02;
  float d = max(max(dRad, dAng), dBot);
  float on = smoothstep(0.008, 0.032, band);
  float a = on * max(fill(d), EDGE * 0.38 * halo(max(d, 0.0), 0.13));
  float t = clamp((r - rIn) / max(band, 0.001), 0.0, 1.0);
  vec3 col = mix(c2, mix(c0, c1, smoothstep(0.38, 1.0, t)), smoothstep(0.0, 0.5, t));
  float inkD = d * max(1.0, 0.12 / max(band, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
