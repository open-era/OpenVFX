import { defineShape } from '../core/define.ts';

export const developingDish = defineShape({
  name: 'developing-dish',
  about: 'A shallow round darkroom developing dish seen from above: rolled rim, enamelled well and a soft inner shade.',
  params: { lip: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float outer = fillw(r - 0.985, 0.12);
  float rimD = r - 0.93;
  float rim = stroke(rimD, 0.05 * p_lip);
  float inner = fillw(r - 0.885, 0.10);
  float gl = 0.5 + 0.5 * sin(uv.x * 3.0 - uv.y * 2.2 + 0.7);
  vec3 enamel = mix(c1, c0, 0.20 + 0.45 * gl);
  enamel = mix(enamel, c2, rim * 0.55);
  enamel *= 0.72 + 0.30 * smoothstep(0.0, 0.85, -rimD + 0.04);
  enamel = mix(enamel, mix(c2, c1, 0.4), 0.30 * inner * smoothstep(0.55, 0.9, r));
  return vec4(inked(enamel, r - 0.985), outer);
}`,
});

export const developingPhoto = defineShape({
  name: 'developing-photo-paper',
  about: 'A bordered sheet of photo paper in a darkroom bath where a landscape print slowly emerges through a wet chemical front.',
  params: { develop: 0, contrast: 1, grain: 0.5, wet: 0.6 },
  glsl: `
float gaussAt(float x, float c, float w) { float d = (x - c) / w; return exp(-d * d); }
float pineSil(vec2 q, float cx, float baseY, float h, float w) {
  float dy = (q.y - baseY) / h;
  float alive = smoothstep(0.0, 0.06, dy) * (1.0 - smoothstep(0.94, 1.0, dy));
  float tier = 0.60 + 0.40 * abs(fract(dy * 5.0 + 0.35) - 0.5) * 2.0;
  float halfW = w * (1.0 - 0.9 * clamp(dy, 0.0, 1.0)) * tier;
  return fillw(abs(q.x - cx) - halfW, 0.2) * alive;
}
float sceneTone(vec2 q) {
  float horizon = -0.16;
  float cloud = fbm(vec2(q.x * 2.4 + 4.1, q.y * 7.0 + 1.7 + SEED * 3.0));
  float tone = 0.80 - 0.22 * (q.y - horizon) - 0.09 * smoothstep(0.46, 0.80, cloud);
  // Sun disc and its glow.
  vec2 sun = vec2(0.52, 0.40);
  float sd = length(q - sun);
  tone = min(0.97, tone + 0.18 * exp(-sd * sd * 4.0));
  tone = mix(tone, 1.0, fillw(sd - 0.145, 0.12));
  // Far range with snow caps.
  float farRidge = horizon + 0.05 + 0.60 * gaussAt(q.x, -0.42, 0.36) + 0.42 * gaussAt(q.x, 0.54, 0.28) + 0.025 * sin(q.x * 17.0 + 1.0);
  float snow = fillw(q.y - farRidge + 0.115 + 0.035 * sin(q.x * 21.0), 0.08);
  float farTone = 0.44 + 0.09 * sin(q.x * 12.0 - q.y * 8.0);
  farTone = mix(farTone, 0.88, snow * 0.85);
  farTone -= 0.09 * smoothstep(0.0, 0.24, farRidge - q.y);
  tone = mix(tone, farTone, fillw(q.y - farRidge, 0.10));
  // Near ridge, darker with a rim-lit crest.
  float nearRidge = horizon + 0.01 + 0.30 * gaussAt(q.x, 0.02, 0.56) + 0.20 * gaussAt(q.x, 0.86, 0.24) + 0.02 * sin(q.x * 25.0 + 2.4);
  float nearTone = 0.17 + 0.06 * sin(q.x * 15.0 + q.y * 10.0);
  nearTone += 0.19 * fillw(abs(q.y - nearRidge + 0.026) - 0.026, 0.06);
  tone = mix(tone, nearTone, fillw(q.y - nearRidge, 0.10));
  // Lake with a foam-streaked sun path.
  float shore = horizon - 0.01;
  float depthY = shore - q.y;
  float lakeTone = 0.68 - 0.18 * depthY;
  lakeTone += 0.065 * sin(q.y * 42.0 + 1.4 * sin(q.x * 6.5 + 0.5));
  lakeTone -= 0.30 * exp(-(depthY / 0.085) * (depthY / 0.085)) * (0.45 + 0.55 * gaussAt(q.x, -0.25, 0.55));
  float pathW = 0.05 + 0.24 * depthY;
  float sunPath = fillw(abs(q.x - sun.x + 0.04 * sin(q.y * 52.0)) - pathW, 0.07);
  sunPath *= smoothstep(0.0, 0.05, depthY) * (0.55 + 0.45 * sin(q.y * 74.0 - 1.0 + SEED * 4.0));
  lakeTone = mix(lakeTone, 0.99, clamp(sunPath, 0.0, 1.0));
  tone = mix(tone, lakeTone, fillw(q.y - shore, 0.08));
  // Foreground bank and pine silhouettes.
  float bank = -0.66 + 0.045 * sin(q.x * 3.2 + 0.7) + 0.15 * gaussAt(q.x, -0.86, 0.22) + 0.11 * gaussAt(q.x, 0.88, 0.18);
  tone = mix(tone, 0.065, fillw(q.y - bank, 0.10));
  float pines = 0.0;
  pines = max(pines, pineSil(q, -0.90, -0.50, 0.76, 0.066));
  pines = max(pines, pineSil(q, -0.76, -0.50, 0.66, 0.062));
  pines = max(pines, pineSil(q, -0.61, -0.50, 0.56, 0.058));
  pines = max(pines, pineSil(q, -0.47, -0.50, 0.44, 0.052));
  tone = mix(tone, 0.045, pines);
  return clamp(tone, 0.0, 1.0);
}
vec4 shape(vec2 uv) {
  float wob = 0.005 * (vnoise(uv * 12.0 + SEED * 23.0) - 0.5);
  float sheet = max(abs(uv.x), abs(uv.y)) - 0.962 + wob;
  vec2 qv = uv * vec2(1.24, 1.0);
  float win = max(abs(uv.x) - 0.905, abs(uv.y) - 0.865);
  float inPhoto = fillw(win, 0.06);
  float fibre = fbm(uv * vec2(24.0, 32.0) + SEED * 7.0);
  vec3 blank = mix(c0, c1, 0.045 + 0.05 * fibre);
  blank *= 1.0 - 0.13 * smoothstep(-0.05, 0.0, sheet);
  float tone = sceneTone(qv);
  float fn = 0.14 * (fbm(vec2(qv.x * 2.0 + 3.7, qv.y * 1.9 - 2.3) + SEED * 18.0) - 0.5)
           + 0.045 * (vnoise(qv * 7.0 + SEED * 41.0) - 0.5);
  float front = mix(-1.5, 1.9, clamp(p_develop, 0.0, 1.0)) + fn;
  float sweep = qv.x * 0.85 + qv.y * 0.28;
  float lat = clamp((front - sweep) / 0.55, 0.0, 1.0);
  float appear = smoothstep(0.0, 1.0, lat);
  float density = appear * (0.22 + 0.78 * smoothstep(0.18, 0.85, lat));
  float silver = (hash21(floor(uv * 210.0) + SEED * 57.0) - 0.5) * p_grain * density;
  float t = clamp(0.5 + (tone - 0.5 + silver * 0.30) * p_contrast, 0.0, 1.0);
  vec3 photo = mix(c2, c1, smoothstep(0.02, 0.55, t));
  photo = mix(photo, c0, smoothstep(0.56, 0.96, t));
  vec3 sheetCol = mix(blank, photo, density * inPhoto);
  sheetCol = mix(sheetCol, mix(c1, c2, 0.4), 0.05 + 0.07 * (1.0 - density));
  float dl = (lat - 0.10) / 0.09;
  float waveLine = exp(-dl * dl) * smoothstep(0.0, 0.06, lat) * (1.0 - smoothstep(0.88, 1.0, lat));
  sheetCol = mix(sheetCol, c0, waveLine * p_wet * 0.26);
  float band = 0.55 + 0.45 * sin(T * 0.85 + SEED * 6.0);
  float gx = (uv.x * 0.72 + uv.y * 0.38 - band + 0.2) / 0.22;
  float gloss = exp(-gx * gx);
  sheetCol = mix(sheetCol, c0, gloss * p_wet * (0.06 + 0.08 * density));
  return vec4(inked(sheetCol, sheet * 2.2), fillw(sheet, 0.25));
}
`,
});

export const developingBath = defineShape({
  name: 'developing-bath',
  about: 'A shallow bath of developer liquid on the floor: drifting currents, a rocking swell line and a bright meniscus at the dish rim.',
  params: { cover: 0.9, wave: 1, sheen: 0.6, phase: 0, swirl: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float inside = fillw(r - p_cover, 0.10);
  if (inside <= 0.0) return vec4(0.0);
  float slosh = 0.5 + 0.5 * sin(uv.x * 4.4 - T * 1.8 + p_phase + uv.y * 1.2);
  float slow = fbm(uv * 2.4 + vec2(T * 0.12 + SEED * 5.0, -T * 0.06));
  float cur = clamp(0.5 * slosh + 0.62 * slow, 0.0, 1.0) * p_swirl;
  vec3 liquid = mix(c1, c0, 0.22 + 0.38 * clamp(cur, 0.0, 1.0));
  liquid = mix(liquid, c2, 0.24 * smoothstep(0.55, 1.0, cur));
  float coord = fract((uv.x * 0.55 + uv.y * 0.32) * 1.35 + T * 0.15 + SEED * 0.4);
  float gx = (coord - 0.5) / 0.10;
  float gl = exp(-gx * gx) * (0.55 + 0.55 * slow);
  float rim = stroke(r - p_cover + 0.036, 0.024);
  float rimHalo = halo(max(r - p_cover + 0.036, 0.0), 0.10);
  vec3 col = mix(liquid, c2, 0.16 * rim);
  col = mix(col, c0, clamp(gl * p_sheen + rim * p_wave * 0.7, 0.0, 1.0));
  float a = inside * (0.20 + 0.12 * cur + gl * p_sheen * 0.22 + rim * 0.62 + rimHalo * 0.10);
  if (PIXEL > 0.0) a = inside * max(rim * 0.62, max(gl * p_sheen * 0.55, rimHalo * 0.16));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

export const developingRipples = defineShape({
  name: 'developing-ripples',
  about: 'Concentric ripple rings spreading across the developer bath from several points while gentle crests rock the liquid.',
  params: { phase: 0, strength: 1, cover: 0.88 },
  glsl: `float rippleRing(vec2 uv, vec2 c, float cyc, float maxR, float w) {
  float d = length(uv - c);
  float radius = cyc * maxR;
  float band = stroke(d - radius, w * (1.0 - 0.55 * cyc));
  return band * smoothstep(0.0, 0.14, cyc) * (1.0 - smoothstep(0.7, 1.0, cyc));
}
vec4 shape(vec2 uv) {
  float inside = fillw(length(uv) - p_cover, 0.12);
  if (inside <= 0.0) return vec4(0.0);
  float sum = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ang = SEED * 6.2831 + fi * 2.35 + 0.7;
    vec2 c = vec2(cos(ang), sin(ang)) * 0.31;
    float sp = 0.36 + 0.11 * fi;
    float cyc = fract(T * sp * (0.55 + 0.35 * p_strength) + p_phase + fi * 0.41);
    sum += rippleRing(uv, c, cyc, 0.60, 0.015 + 0.010 * (1.0 - cyc));
    sum += rippleRing(uv, c, fract(cyc + 0.22), 0.60, 0.009) * 0.35;
  }
  float crest = 0.5 + 0.5 * sin(uv.x * 5.4 - T * 2.0 + p_phase * 3.0 + uv.y * 2.1 + SEED * 4.0);
  crest = smoothstep(0.84, 0.985, crest) * 0.42;
  float a = clamp(sum + crest, 0.0, 1.0) * 0.82 * p_strength;
  vec3 col = mix(c2, c1, clamp(sum * 0.8 + crest, 0.0, 1.0));
  col = mix(col, c0, clamp(sum * 0.45, 0.0, 1.0));
  return vec4(col, clamp(a * inside, 0.0, 1.0));
}`,
});

export const developingFumes = defineShape({
  name: 'developing-fumes',
  about: 'Soft developer vapour drifting up from a warm bath: dense over the liquid, tearing into thin wisps as it lifts.',
  params: { age: 0.2, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  float t = T * 0.32 + SEED * 9.0 + p_phase * 2.0;
  float n = fbm(vec2(uv.x * 2.4 + t * 0.7, uv.y * 2.1 - t));
  float n2 = vnoise(vec2(uv.x * 5.2 - t * 0.9 + SEED * 4.0, uv.y * 4.4 - t * 1.7));
  vec2 e = vec2(uv.x * 0.78, (uv.y + 0.34) * 1.25);
  float cloud = 0.42 - dot(e, e) - 0.16 * a + (n - 0.47) * 1.05 + (n2 - 0.5) * 0.30;
  float cov = fillw(-cloud, 0.35);
  float dens = clamp(0.30 + cloud * 1.15, 0.0, 1.0);
  vec3 rgb = mix(c2, c1, smoothstep(0.10, 0.55, dens));
  rgb = mix(rgb, c0, smoothstep(0.48, 0.92, dens));
  float softA = cov * mix(0.8, 0.42, a);
  float isFlat = EDGE < 0.15 || PIXEL > 0.0 ? 1.0 : 0.0;
  return vec4(inked(rgb, -cloud), mix(softA, cov, isFlat));
}`,
});
