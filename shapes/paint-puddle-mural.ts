// A spilled paint puddle on the floor with a painted wall mural reflected in its wet surface.
// pass 0: marbled paint body and bright rim; pass 1: the arched reflected mural (sun, rays, hills, frame) bent by ripples;
// pass 2: travelling ripple crests across the pool; pass 3: the wet sheen, crescent glint and small highlights.
import { defineShape } from '../core/define.ts';

export const paintPuddleMural = defineShape({
  name: 'paint-puddle-mural',
  about:
    'A glossy puddle of spilled paint: pass 0 its marbled body and bright painted rim, pass 1 an arched wall mural ' +
    'reflected in the paint with a sun, rays, hills and frame bent by ripples, pass 2 travelling ripple crests, ' +
    'pass 3 its wet sheen and glints.',
  params: { pass: 0, lobes: 5, ripple: 0.55, waves: 4, mural: 0.62, rays: 8, gloss: 0.55, motion: 1 },
  glsl: `float puddleR(float a) {
  float sd = PLAY * 6.2831853;
  float l = max(2.0, floor(p_lobes + 0.5));
  return 0.56
    + 0.090 * sin(a + sd * 1.3)
    + 0.060 * sin(2.0 * a - sd * 2.1 + 0.9)
    + 0.040 * sin(3.0 * a + sd * 0.7)
    + 0.055 * sin(l * a - sd * 1.9);
}
float poolDist(vec2 q) {
  float a = atan(q.y, q.x + 1e-4);
  return length(q) - puddleR(a);
}
vec2 rippleOff(vec2 q) {
  float sd = PLAY * 6.2831853;
  float tt = T * p_motion;
  float r = length(q);
  float a = atan(q.y, q.x + 1e-4);
  float w1 = sin(r * (6.0 + 2.0 * p_waves) * 2.2 - tt * 3.2 + sd);
  float w2 = sin(q.x * 8.0 + q.y * 6.0 + tt * 2.1 - sd * 1.4);
  float w3 = sin(a * 4.0 + r * 9.0 + tt * 1.7 + sd * 0.7);
  return vec2(w2 * 0.62 + w1 * 0.48, w3 * 0.58 + w1 * 0.42) * (p_ripple * 0.095);
}
float archD(vec2 q) {
  float w = 0.64;
  float ay = 0.12;
  float topD = q.y > ay ? length(vec2(q.x, q.y - ay)) - w : abs(q.x) - w;
  return max(topD, -0.62 - q.y);
}
vec4 shape(vec2 uv) {
  float sd = PLAY * 6.2831853;
  float tt = T * p_motion;
  if (p_pass < 0.5) {
    float d = poolDist(uv);
    float wet = fillw(d, 0.22);
    float r = length(uv);
    float a = atan(uv.y, uv.x + 1e-4);
    float k = clamp(r / 0.70, 0.0, 1.0);
    float tone = 0.5 + 0.5 * sin(a * 2.0 + r * 8.0 - tt * 1.1 + sd * 2.2 + 0.9 * sin(r * 4.5 - tt * 0.5 + sd));
    vec3 col = mix(c0, c1, 0.10 + 0.32 * tone);
    col = mix(col, c0, smoothstep(0.45, 1.0, k) * 0.55);
    // Broad marbled swirls of lighter paint, then fine accent veins.
    float sw = sin(a * 2.0 + r * 10.0 - tt * 1.3 + sd * 2.2 + 1.1 * sin(r * 5.0 - tt * 0.6 + sd));
    col = mix(col, c1, fillw(0.62 - sw, 0.16) * 0.75);
    float sw2 = sin(a * 3.0 - r * 15.0 + tt * 1.6 + sd * 3.1);
    col = mix(col, c2, fillw(0.88 - sw2, 0.09) * 0.65);
    // Wet raised rim along the edge of the spill.
    float rim = fillw(abs(d + 0.05) - 0.03, 0.08);
    col = mix(col, c2, rim * 0.9);
    return vec4(inked(col, d), wet);
  }
  if (p_pass < 1.5) {
    float wet = fillw(poolDist(uv), 0.20);
    vec2 q = (uv + rippleOff(uv)) / max(p_mural, 0.2);
    float outer = archD(q);
    float panel = fillw(outer + 0.09, 0.12);
    float frame = fillw(abs(outer + 0.045) - 0.045, 0.09);
    vec3 col = c0;
    // Sun and radiating painted wedges.
    vec2 sq = q - vec2(0.0, 0.30);
    float sr = length(sq);
    float sa = atan(sq.y, sq.x + 1e-4);
    float n = max(3.0, floor(p_rays + 0.5));
    float ang = abs(fract(sa / 6.2831853 * n) - 0.5);
    float tr = clamp((sr - 0.215) / 0.24, 0.0, 1.0);
    float hw = 0.21 * (1.0 - tr) + 0.04;
    float dAng = (ang - hw) * (6.2831853 / n) * max(sr, 0.05);
    float dRay = max(max(sr - 0.46, 0.21 - sr), dAng);
    float ray = fillw(dRay, 0.06);
    float sun = fillw(sr - 0.19, 0.08);
    // Rolling hills rising from the foot of the panel.
    float h1 = length(q - vec2(-0.20, -0.64)) - 0.46;
    float h2 = length(q - vec2(0.26, -0.70)) - 0.50;
    float hill = fillw(min(h1, h2), 0.12);
    float ridge = fillw(min(abs(h2 + 0.045), abs(h1 + 0.045)) - 0.022, 0.06);
    col = mix(col, c1, hill * panel);
    col = mix(col, c2, ridge * hill * panel * 0.9);
    col = mix(col, c1, ray * panel);
    col = mix(col, c2, sun * panel);
    col = mix(col, c1, frame);
    return vec4(inked(col, outer * 0.7), fillw(outer, 0.16) * wet);
  }
  if (p_pass < 2.5) {
    float d = poolDist(uv);
    float wet = fillw(d + 0.03, 0.2);
    float r = length(uv);
    float a = atan(uv.y, uv.x + 1e-4);
    float phase = r * (2.0 + p_waves * 7.5) - tt * 4.2 + 0.55 * sin(a * 3.0 + sd)
      + 0.28 * sin(r * 17.0 - tt * 2.1 + sd * 2.0);
    float wave = sin(phase);
    float band = fillw(0.80 - wave, 0.12);
    float seg = sin(a * (3.0 + floor(p_lobes)) + phase * 0.45 + sd * 3.0);
    band *= fillw(0.0 - seg, 0.35);
    band *= fillw(0.10 - r, 0.2);
    vec3 col = mix(c1, c0, smoothstep(0.15, 0.72, r));
    return vec4(col, band * wet);
  }
  float d = poolDist(uv);
  float wet = fillw(d + 0.04, 0.18);
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  // Bright crescent along the rim facing the light.
  float nrm = dot(dir, vec2(-0.55, 0.72));
  float side = fillw(0.24 - nrm, 0.22);
  float rimW = 0.012 + 0.050 * p_gloss;
  float rim = fillw(abs(d + 0.09) - rimW, 0.07) * side;
  // Small oval glints drifting on the wet surface.
  vec2 g1 = rot2(-0.55) * (uv - vec2(-0.17 + 0.025 * sin(sd + tt * 0.5), 0.15 + 0.02 * cos(sd * 1.3 + tt * 0.4)));
  float gl1 = fillw((length(vec2(g1.x / 0.13, g1.y / (0.020 + 0.045 * p_gloss))) - 1.0) * 0.04, 0.06);
  vec2 g2 = rot2(-0.55) * (uv - vec2(0.18 + 0.025 * sin(sd * 1.7 - tt * 0.5), -0.11 + 0.02 * cos(sd * 2.1 + tt * 0.6)));
  float gl2 = fillw((length(vec2(g2.x / 0.105, g2.y / (0.018 + 0.040 * p_gloss))) - 1.0) * 0.04, 0.06);
  vec2 g3 = rot2(-0.55) * (uv - vec2(-0.05 + 0.02 * sin(sd * 2.3 + tt * 0.7), -0.25 + 0.02 * cos(sd * 0.9 - tt * 0.5)));
  float gl3 = fillw((length(vec2(g3.x / 0.09, g3.y / (0.015 + 0.035 * p_gloss))) - 1.0) * 0.04, 0.06);
  float cov = max(max(rim, gl1), max(gl2, gl3)) * wet;
  vec3 col = mix(c1, c0, clamp(max(rim, max(gl1, max(gl2, gl3))), 0.0, 1.0));
  return vec4(col, cov);
}`,
});
