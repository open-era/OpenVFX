import { defineShape } from '../core/index.ts';

// The water, the reflected sun, the ripple rings and the mirrored bird all share one ripple field so that the
// rings stay registered as the reflection bends and breaks over them.
const RIPPLE_GLSL = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float waterPanel(vec2 uv) {
  return sdRoundBox(uv - vec2(0.0, -0.36), vec2(0.94, 0.60), 0.18);
}
float ringFall(float front, float r, float reach) {
  float frontR = front * reach * 1.10;
  float inside = 1.0 - smoothstep(frontR - 0.035, frontR + 0.035, r);
  float act = smoothstep(0.0, 0.06, front);
  float fadeOut = 1.0 - smoothstep(0.74, 1.0, front);
  float radFade = 1.0 - smoothstep(reach * 0.70, reach * 1.02, r);
  return act * fadeOut * radFade * inside;
}
float ringPhase(float front, float r, float reach, float crests) {
  float lam = max(reach, 0.08) / max(crests, 1.0);
  return (front * reach * 1.10 - r) / lam;
}
vec2 waterScene(vec2 uv) {
  return vec2(uv.x, uv.y / max(p_tilt, 0.05));
}
float flatten(float a) {
  return EDGE <= 0.2 ? step(0.45, a) : a;
}
`;

export const duskSun = defineShape({
  name: 'dusk-sun',
  about: 'A low setting sun with cloud bars across its face and a soft corona.',
  params: { halo: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float disc = r - 0.52;
  float wob = 0.032 * sin(uv.x * 8.0 + PLAY * 6.2831853 + 1.2);
  float barA = abs(uv.y + 0.065 + wob) - 0.042;
  float barB = abs(uv.y + 0.247 + wob * 0.7 + 0.078 * sin(uv.x * 11.0 + 2.0)) - 0.027;
  float bar = min(barA, barB);
  vec3 body = mix(c0, c1, smoothstep(-0.455, 0.49, uv.y));
  body = mix(body, c2, smoothstep(0.16, 0.75, r) * 0.55);
  body = mix(body, c2, 0.88 * step(bar, 0.0) * step(disc, 0.0));
  float cover = fillw(disc, 0.16);
  vec3 col = inked(body, disc * 1.6);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float corona = soft * p_halo * halo(max(disc, 0.0), 0.18);
  vec3 glowCol = mix(c1, c0, 0.35);
  col = mix(glowCol, col, cover);
  return vec4(col, max(cover, corona * (1.0 - cover)));
}`,
});

export const sunsetWater = defineShape({
  name: 'sunset-water',
  about: 'A rounded panel of dusk water shading from a warm horizon to deep reflected colour, dented by ripple troughs.',
  params: { front: 0, reach: 0.78, crests: 4, tilt: 0.45 },
  glsl: `${RIPPLE_GLSL}
vec4 shape(vec2 uv) {
  float panel = waterPanel(uv);
  float dep = clamp((0.24 - uv.y) / 1.24, 0.0, 1.0);
  vec3 col = c0;
  col = mix(col, c1, smoothstep(0.10, 0.95, dep) * 0.85);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.35, dep)) * 0.85);
  float glowBand = (1.0 - smoothstep(0.0, 0.13, dep)) * (0.45 + 0.55 * (1.0 - smoothstep(0.0, 1.0, abs(uv.x))));
  col = mix(col, c2, 0.55 * glowBand);
  float swell = 0.5 + 0.5 * sin(dep * 24.0 - T * 1.25 + uv.x * 2.2 + PLAY * 6.2831853);
  col = mix(col, c1, 0.10 * swell);
  vec2 rq = waterScene(uv);
  float r = length(rq);
  float env = ringFall(p_front, r, p_reach);
  float ph = ringPhase(p_front, r, p_reach, p_crests);
  float w = cos(ph * 6.2831853);
  col = mix(col, c1, 0.34 * env * max(-w, 0.0));
  col = mix(col, c2, 0.22 * env * max(w, 0.0));
  col = inked(col, panel * 2.2);
  return vec4(col, fillw(panel, 0.18));
}`,
});

export const sunPath = defineShape({
  name: 'sun-path',
  about: 'Broken dashes of reflected sunlight that bend and split where the touchdown ripple rings pass.',
  params: { front: 0, reach: 0.78, crests: 4, tilt: 0.45, bend: 0.13, sunR: 0.24, rows: 9 },
  glsl: `${RIPPLE_GLSL}
vec4 shape(vec2 uv) {
  vec2 rq = waterScene(uv);
  float r = length(rq);
  float env = ringFall(p_front, r, p_reach);
  float ph = ringPhase(p_front, r, p_reach, p_crests);
  float w = cos(ph * 6.2831853);
  float w2 = sin(2.0 * ph * 6.2831853 + uv.y * 13.0 + PLAY * 5.0);
  vec2 suv = uv;
  suv.x += p_bend * env * (w * 1.35 + 0.40 * w2);
  suv.y += p_bend * 0.32 * env * sin(ph * 6.2831853 + 1.1);
  float panel = waterPanel(uv);
  float clipD = max(panel + 0.02, uv.y - 0.24 + 0.01);
  float mask = fillw(clipD, 0.16);
  float dep = clamp((0.24 - suv.y) / 1.24, 0.0, 1.0);
  float colW = max(0.05, p_sunR * (0.42 + 1.05 * dep));
  float rows = max(p_rows, 3.0);
  float rowY = dep * rows;
  float cell = floor(rowY);
  float fy = fract(rowY);
  float seed = floor(PLAY * 97.0) + 1.0;
  float h1 = hash21(vec2(cell, seed));
  float h2 = hash21(vec2(cell + 31.0, seed + 7.0));
  float h3 = hash21(vec2(cell + 61.0, seed + 13.0));
  float u = suv.x / colW;
  float rowH = 1.24 / rows;
  // One long shimmering streak and a short glint per row, drifting with the swell.
  float cx = (h1 - 0.5) * 0.9 + 0.18 * sin(T * (0.9 + h2) + cell * 1.7 + h1 * 6.0);
  float len = 0.22 + 0.62 * h2 + 0.12 * dep;
  float d1 = max((abs(u - cx) - len) * colW, (abs(fy - 0.5) - (0.18 + 0.10 * h3)) * rowH);
  float cx2 = (h3 - 0.5) * 1.1 - 0.15 * sin(T * (0.7 + h1) + cell * 2.3);
  float len2 = 0.10 + 0.24 * h1;
  float d2 = max((abs(u - cx2) - len2) * colW, (abs(fy - 0.5) - (0.12 + 0.08 * h1)) * rowH);
  float dDash = min(d1, d2);
  float tide = smoothstep(0.0, 0.10, env);
  float waveBreak = mix(1.0, smoothstep(-0.52, -0.18, w), tide);
  float glint = fillw(dDash, 0.12) * mask * waveBreak;
  float glowW = p_sunR * (0.78 + 1.05 * dep);
  float glowMask = (1.0 - smoothstep(glowW * 0.5, glowW, abs(suv.x))) * mask * (0.25 + 0.5 * (1.0 - dep));
  vec3 glCol = mix(c0, c1, 0.15 + 0.62 * dep);
  vec3 glowCol = mix(c2, c1, 0.45 + 0.35 * (1.0 - dep));
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float haloA = soft * 0.36 * halo(max(dDash, 0.0), 0.15) * mask * waveBreak;
  float a = max(glint, max(glowMask * 0.5, haloA) * soft);
  vec3 col = mix(glowCol, glCol, glint);
  a = flatten(a);
  return vec4(col, a);
}`,
});

export const touchdownRipples = defineShape({
  name: 'touchdown-ripples',
  about: 'Bright ripple crests spreading in flattened ellipses across the water from the touchdown point.',
  params: { front: 0, reach: 0.78, crests: 4, tilt: 0.45, width: 0.022 },
  glsl: `${RIPPLE_GLSL}
vec4 shape(vec2 uv) {
  float panel = waterPanel(uv);
  float mask = fillw(panel + 0.012, 0.16);
  vec2 rq = waterScene(uv);
  float r = length(rq);
  float env = ringFall(p_front, r, p_reach);
  float ph = ringPhase(p_front, r, p_reach, p_crests);
  float lam = max(p_reach, 0.08) / max(p_crests, 1.0);
  float crestDist = abs(fract(ph + 0.5) - 0.5) * lam;
  float halfW = p_width * (0.55 + 0.45 * (1.0 - clamp(r / max(p_reach, 0.08), 0.0, 1.0)));
  float line = fillw(crestDist - halfW, 0.05);
  float ang = atan(rq.y, rq.x);
  float fleck = 0.78 + 0.22 * sin(ang * 11.0 + r * 26.0 + PLAY * 18.0);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float glowA = soft * 0.6 * halo(crestDist, halfW * 4.2 + 0.025);
  float a = max(line, glowA) * mask * env * smoothstep(0.0, 0.10, env + 0.02);
  vec3 col = mix(c0, c1, clamp(1.0 - crestDist / max(halfW, 1e-4) * 0.8, 0.0, 1.0));
  col = mix(col, c2, 0.25 * (1.0 - fleck));
  return vec4(col, flatten(a * fleck));
}`,
});

export const duskBird = defineShape({
  name: 'dusk-bird',
  about: 'A landing waterbird with raised wings, or its rippled mirror image below the waterline.',
  params: { spread: 0.85, mirror: 0, foot: 0.52, tilt: 0.45, ratio: 0.33, front: 0, reach: 0.78, crests: 4, bend: 0.13 },
  glsl: `${RIPPLE_GLSL}
float eggCap(vec2 p, vec2 a, vec2 b, float wa, float wb) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - a - ab * h) - mix(wa, wb, h);
}
float ovalDist(vec2 p, vec2 c, vec2 rad) {
  vec2 d = (p - c) / rad;
  return (length(d) - 1.0) * min(rad.x, rad.y);
}
float birdDist(vec2 q, float s) {
  vec2 qq = rot2(-0.06) * q;
  float d = ovalDist(qq, vec2(0.01, 0.02), vec2(0.54, 0.165));
  d = min(d, eggCap(q, vec2(0.42, 0.06), vec2(0.56, 0.14), 0.115, 0.12));
  d = min(d, length(q - vec2(0.585, 0.16)) - 0.155);
  d = min(d, eggCap(q, vec2(0.70, 0.145), vec2(0.93, 0.075), 0.072, 0.012));
  d = min(d, eggCap(q, vec2(-0.44, 0.06), vec2(-0.86, 0.24), 0.105, 0.015));
  d = min(d, eggCap(q, vec2(-0.44, 0.01), vec2(-0.88, -0.08), 0.105, 0.015));
  d = min(d, eggCap(q, vec2(-0.44, -0.02), vec2(-0.78, -0.20), 0.085, 0.012));
  vec2 e1 = mix(vec2(-0.30, 0.09), vec2(-0.20, 0.46), s);
  vec2 t1 = mix(vec2(-0.76, -0.02), vec2(-0.64, 0.82), s);
  d = min(d, eggCap(q, vec2(0.01, 0.12), e1, 0.16, 0.135));
  d = min(d, eggCap(q, e1, t1, 0.135, 0.022));
  vec2 e1b = mix(vec2(-0.22, 0.06), vec2(-0.10, 0.34), s);
  vec2 t1b = mix(vec2(-0.68, -0.12), vec2(-0.44, 0.62), s);
  d = min(d, eggCap(q, vec2(0.02, 0.10), e1b, 0.125, 0.10));
  d = min(d, eggCap(q, e1b, t1b, 0.10, 0.018));
  vec2 e2 = mix(vec2(0.34, 0.09), vec2(0.42, 0.44), s);
  vec2 t2 = mix(vec2(0.74, -0.02), vec2(0.74, 0.76), s);
  d = min(d, eggCap(q, vec2(0.08, 0.12), e2, 0.15, 0.125));
  d = min(d, eggCap(q, e2, t2, 0.125, 0.02));
  vec2 e2b = mix(vec2(0.28, 0.06), vec2(0.24, 0.32), s);
  vec2 t2b = mix(vec2(0.66, -0.10), vec2(0.54, 0.56), s);
  d = min(d, eggCap(q, vec2(0.06, 0.08), e2b, 0.115, 0.10));
  d = min(d, eggCap(q, e2b, t2b, 0.10, 0.016));
  d = min(d, eggCap(q, vec2(0.12, -0.13), vec2(0.15, -0.49), 0.028, 0.025));
  d = min(d, eggCap(q, vec2(0.05, -0.10), vec2(0.00, -0.48), 0.028, 0.025));
  d = min(d, eggCap(q, vec2(0.15, -0.49), vec2(0.26, -0.53), 0.045, 0.02));
  d = min(d, eggCap(q, vec2(0.15, -0.49), vec2(0.08, -0.55), 0.04, 0.02));
  d = min(d, eggCap(q, vec2(0.00, -0.48), vec2(-0.10, -0.53), 0.04, 0.02));
  return d;
}
vec4 shape(vec2 uv) {
  if (p_mirror > 0.5) {
    float r = length(waterScene(uv));
    float env = ringFall(p_front, r, p_reach);
    float ph = ringPhase(p_front, r, p_reach, p_crests);
    float w = cos(ph * 6.2831853);
    float w2 = sin(2.0 * ph * 6.2831853 + uv.y * 12.0 + PLAY * 5.0);
    vec2 suv = uv + p_bend * env * vec2(w * 1.35 + 0.40 * w2, 0.32 * sin(ph * 6.2831853 + 1.1));
    float ratio = max(p_ratio, 0.05);
    float vf = sqrt(max(0.12, 1.0 - p_tilt * p_tilt));
    vec2 q = vec2(suv.x / ratio, -suv.y / (ratio * vf) - p_foot);
    float d = birdDist(q, p_spread) * ratio;
    float cut = max(uv.y, waterPanel(uv) + 0.012);
    float dScene = max(d, cut);
    float cover = fillw(dScene, 0.06);
    float tide = smoothstep(0.0, 0.10, env);
    float rip = mix(1.0, 0.72 + 0.28 * smoothstep(-0.55, 0.1, w), tide);
    float band = 0.88 + 0.12 * sin(uv.y * 90.0 - T * 1.8 + uv.x * 25.0);
    vec3 col = mix(c1, c0, clamp(-uv.y / (ratio * vf) * 1.2, 0.0, 1.0));
    col = mix(col, c2, 0.22 + 0.34 * max(w, 0.0) * tide);
    vec3 fin = inked(col, dScene * 2.0);
    return vec4(fin, flatten(cover * rip * band));
  }
  float d = birdDist(uv, p_spread);
  vec3 col = mix(c0, c1, (1.0 - smoothstep(-0.22, 0.18, uv.y)) * 0.55);
  col = mix(col, c1, smoothstep(0.42, 0.72, uv.x) * 0.45);
  col = mix(col, c2, smoothstep(0.62, 0.82, uv.x) * 0.65);
  col = mix(col, c2, smoothstep(0.45, 0.92, abs(uv.x)) * smoothstep(0.28, 0.78, uv.y) * 0.65);
  col = mix(col, c0, smoothstep(0.35, 0.90, abs(uv.x)) * smoothstep(0.35, 0.80, uv.y) * 0.25);
  float eye = length(uv - vec2(0.60, 0.20)) - 0.036;
  col = mix(col, c2, 0.85 * step(eye, 0.0));
  vec3 fin = inked(col, d * 1.25);
  return vec4(fin, fillw(d, 0.13));
}`,
});

export const splashCrown = defineShape({
  name: 'splash-crown',
  about: 'A small crown of spray spikes and a foam ring thrown up where the bird meets the water.',
  params: { age: 0.3, spread: 1 },
  glsl: `float taperCap(vec2 p, vec2 a, vec2 b, float wa, float wb) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - a - ab * h) - mix(wa, wb, h);
}
vec4 shape(vec2 uv) {
  float rise = sin(clamp(p_age, 0.0, 1.0) * 3.14159265);
  float grow = pow(max(rise, 0.0), 0.68);
  float widen = 0.62 + 0.38 * smoothstep(0.0, 0.42, p_age);
  float d = 1000.0;
  for (int i = 0; i < 5; i++) {
    float t = (float(i) - 2.0) / 2.0;
    float baseX = t * 0.58;
    float h = (0.92 - 0.42 * t * t) * p_spread * grow;
    vec2 a = vec2(baseX, -0.50);
    vec2 b = vec2(baseX + t * h * 0.78, -0.50 + h * 1.25);
    d = min(d, taperCap(uv, a, b, 0.115 * widen, 0.024));
  }
  float baseD = (length(vec2(uv.x / (0.76 * widen), (uv.y + 0.52) / 0.13)) - 1.0) * 0.13;
  float shapeD = min(d, baseD);
  float cover = fillw(shapeD, 0.16) * smoothstep(0.0, 0.06, rise);
  cover = EDGE <= 0.2 ? step(0.45, cover) : cover;
  vec3 spikeCol = mix(c1, c0, smoothstep(-0.50, 0.55, uv.y));
  vec3 col = mix(c2, spikeCol, step(d, baseD));
  col = mix(col, c0, (1.0 - smoothstep(-0.35, 0.10, uv.y)) * 0.35);
  vec3 fin = inked(col, shapeD * 2.0);
  return vec4(fin, cover);
}`,
});
