// Air warped by a short cough at a microphone: a screen-space pressure ripple lens that pushes the scene
// outward around the capsule, and the visible wobbling refraction shell that carries the moment where the
// scene warp does not run (flat themes, reduced motion, three.js view and hosts without a picture).
import { defineShape } from '../core/define.ts';

export const coughWarp = defineShape({
  name: 'cough-warp',
  about: 'A short wobbling pressure ring pushing the scene outward around the microphone, plus a compression pulse at the start.',
  params: {
    strength: 0.2,
    start: 0.14,
    end: 1.38,
    width: 0.44,
    ripple: 0.11,
    waves: 5,
    phase: 0.37,
    pulse: 0.62,
  },
  warp: true, taps: 7, channels: [1.16, 1, 0.84],
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float dirl = max(r, 0.0001);
  float travel = 1.0 - pow(max(0.0, 1.0 - U), 3.0);
  float radius = mix(p_start, p_end, travel);
  float wob = 0.62 * sin(p_waves * ang + p_phase * 6.2831853 + U * 4.6)
            + 0.38 * sin(p_waves * 1.7 * ang - p_phase * 3.9 - U * 2.7);
  float crestR = radius + p_ripple * wob * (0.32 + 0.68 * travel);
  float w = max(0.001, p_width * mix(0.62, 1.0, travel));
  float dr = (r - crestR) / w;
  float crest = exp(-dr * dr);
  float push = -dr * crest;
  float core = exp(-(r * r) / 0.36);
  float early = (1.0 - U) * (1.0 - U) * core * p_pulse;
  float amp = p_strength * (1.0 - U) * (1.0 - U) * smoothstep(0.0, 0.07, U);
  vec2 radial = q / dirl;
  vec2 swirl = vec2(-radial.y, radial.x);
  float tangent = cos(p_waves * ang + p_phase * 6.2831853) * crest * p_ripple * 1.5 / max(p_width, 0.12);
  return (radial * (push * 1.7 + early * 1.3) + swirl * tangent) * amp * UNIT * 0.5;
}`,
});

export const coughRipple = defineShape({
  name: 'cough-ripple',
  about: 'Wobbly bands of compressed air expanding around the microphone, with a hot leading bow and trailing refraction echoes.',
  params: {
    start: 0.1,
    end: 0.79,
    width: 0.03,
    ripple: 0.06,
    bulge: 0.16,
    waves: 5,
    phase: 0.37,
    echo: 0.78,
    fringe: 0.68,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float travel = 1.0 - pow(max(0.0, 1.0 - U), 2.7);
  float wob = 0.62 * sin(p_waves * ang + p_phase * 6.2831853 + U * 4.6)
            + 0.38 * sin(p_waves * 1.7 * ang - p_phase * 3.9 - U * 2.7);
  float radius = mix(p_start, p_end, travel);
  float rr = radius + p_ripple * wob * (0.28 + 0.72 * travel);
  float lead = 0.5 + 0.5 * cos(ang);
  float hot = smoothstep(0.25, 0.92, lead);

  float minW = mix(0.010, 0.0035, step(0.2, EDGE));
  float w = max(p_width * (0.65 + 2.4 * p_bulge), minW);
  float vis = step(minW, p_width);

  float aMain = abs(r - rr) - w;
  float wE1 = w * 0.62 * p_echo;
  float rE1 = rr * 0.87 - 0.016 - 0.045 * p_ripple * wob;
  float aE1 = abs(r - rE1) - wE1;
  float wE2 = w * 0.44 * p_echo;
  float rE2 = rr * 0.73 - 0.03 - 0.08 * p_ripple * wob;
  float aE2 = abs(r - rE2) - wE2;
  float echoVis = smoothstep(0.11, 0.32, U) * step(0.02, p_echo);

  float fringeOn = step(0.02, p_fringe);
  float rG = rr - w * 2.3 - p_bulge * 0.85 - 0.025 * wob;
  float wG = max(w * 0.24 * p_fringe, PIXEL * 0.55);
  float aG = abs(r - rG) - wG;
  float glintVis = fringeOn * smoothstep(0.05, 0.2, U) * vis;

  float covMain = fillw(aMain, max(w * 2.4, 0.05)) * vis;
  float covE1 = fillw(aE1, max(wE1 * 2.4, 0.045)) * vis * echoVis;
  float covE2 = fillw(aE2, max(wE2 * 2.4, 0.045)) * vis * echoVis;
  float covG = fillw(aG, max(wG * 2.5, 0.04)) * glintVis;

  float soft = step(0.2, EDGE);
  float gMain = soft * p_bloom * 0.42 * halo(max(aMain, 0.0), w * 2.6 + 0.03) * vis;
  float gEcho = soft * p_bloom * 0.3 * halo(max(min(aE1, aE2), 0.0), max(wE1, wE2) * 2.4 + 0.03) * vis * echoVis;
  float gGlint = soft * p_bloom * 0.34 * halo(max(aG, 0.0), wG * 2.8 + 0.04) * glintVis;
  float glowCov = max(gMain, max(gEcho, gGlint));

  float inkD = aMain * max(1.0, 0.09 / max(w, 0.0001));
  vec3 mainCol = mix(c0, c2, clamp(0.5 * (1.0 - lead) + 0.35 * (0.5 - 0.5 * wob), 0.0, 1.0));
  mainCol = mix(mainCol, c1, hot * 0.8);
  vec3 mainOut = inked(mainCol, inkD);

  float mask = 1.0 - smoothstep(0.93, 0.992, r);
  float tot = glowCov * 0.75 + covMain + covE1 + covE2 + covG;
  vec3 sum = c0 * glowCov * 0.75 + mainOut * covMain + c2 * (covE1 + covE2) + c1 * covG;
  vec3 col = sum / max(tot, 0.0001);
  float a = clamp(tot, 0.0, 1.0) * mask;
  return vec4(col, a);
}`,
});
