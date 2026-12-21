// Screen shapes for transition.rising-dust-wipe: a billowing dust bank that climbs from the bottom of the screen,
// covers it, and carries on out the top to reveal the new scene.
import { defineShape } from '../core/define.ts';

// Geometry shared by every layer of the wipe. `travel` runs 0..1 as the band climbs: the band is hidden below the
// screen at 0, covers it completely while pinned around the midpoint, and is gone above the screen at 1. The caller
// fits topStart, span and height to the parameters so the screen is fully buried while covered and empty at both ends.
const shared = `
float frontTop() { return p_topStart + p_travel * p_span; }
float frontBottom() { return frontTop() - p_height; }
float leanShift(vec2 q) { return (q.x / max(ASPECT, 0.001)) * p_slant; }
float topLobes(vec2 q) {
  float x = q.x * p_billows;
  float a = vnoise(vec2(x * 0.86 + PLAY * 19.0, p_roll * 0.52 + 1.7));
  float b = vnoise(vec2(x * 2.12 - PLAY * 11.0, p_roll * 0.94 + 5.3));
  return a * 0.64 + b * 0.36;
}
float bottomTatters(vec2 q) {
  float x = q.x * p_billows;
  float a = vnoise(vec2(x * 0.78 - PLAY * 15.0, p_roll * 0.5 + 11.0));
  float b = vnoise(vec2(x * 2.05 + PLAY * 7.0, p_roll * 0.9 + 3.1));
  return a * 0.62 + b * 0.38;
}
float topEdge(vec2 q) { return frontTop() + leanShift(q) + (topLobes(q) - 0.5) * 2.0 * p_ampTop; }
float bottomEdge(vec2 q) { return frontBottom() + leanShift(q) + (bottomTatters(q) - 0.5) * 2.0 * p_ampBot; }
float shadeStep(float v) { return EDGE > 0.2 ? v : floor(v * 4.0 + 0.5) * 0.25; }
`;

const base = {
  travel: 0, topStart: 0, span: 1, height: 1, ampTop: 0.28, ampBot: 0.26,
  billows: 4.6, roll: 0, slant: 0, shadeLevel: 1,
};

export const dustRiseCloud = defineShape({
  name: 'rising-dust-cloud',
  about: 'The main billowing bank of dust that climbs up the screen, lit on its upper rolls and heavy underneath.',
  params: base,
  glsl: `${shared}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float yT = topEdge(q);
  float yB = bottomEdge(q);
  float d = max(q.y - yT, yB - q.y);
  float mask = fillw(d, 0.55);
  float h = clamp((q.y - yB) / max(yT - yB, 0.001), 0.0, 1.0);
  vec2 st = vec2(q.x * p_billows * 0.66, (q.y - frontTop()) * p_billows * 0.58 + p_roll * 1.5 + PLAY * 23.0);
  float warp = vnoise(st * 0.7 + vec2(4.1, PLAY * 9.0));
  float n = vnoise(st + vec2(warp * 1.8, -p_roll * 0.4)) * 0.62
          + vnoise(st * 2.2 + vec2(7.3 - warp * 1.5, 3.1 + warp)) * 0.38;
  float v = shadeStep(clamp(n * 0.72 + h * 0.5 - 0.12, 0.0, 1.0));
  vec3 body = mix(c1, c0, 0.06 + 0.94 * v);
  float litCap = shadeStep(smoothstep(0.56, 0.93, n * 0.72 + h * 0.52 - 0.1));
  body = mix(body, c2, litCap * 0.84);
  body *= 0.82 + 0.18 * shadeStep(smoothstep(0.0, 0.38, h));
  return vec4(inked(body * p_shadeLevel, d), mask);
}`,
});

export const dustRiseCrest = defineShape({
  name: 'rising-dust-crest',
  about: 'A row of lit billows riding above the rising dust front, with a shaded underside and ink in flat styles.',
  params: { ...base, crest: 0.62 },
  glsl: `${shared}
float crestPuff(vec2 q) {
  float x = q.x * p_billows;
  float a = vnoise(vec2(x * 0.95 + PLAY * 27.0, p_roll * 0.9 + 8.2));
  float b = vnoise(vec2(x * 2.05 - PLAY * 5.0, p_roll * 1.35 + 2.4));
  return a * 0.66 + b * 0.34;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float yT = topEdge(q);
  float puff = crestPuff(q);
  float yU = yT + p_crest * (puff * 0.6 - 0.08);
  float yL = yT - p_crest * (0.5 - 0.32 * puff);
  float d = max(q.y - yU, yL - q.y);
  float w = max(0.001, yU - yL);
  float lit = clamp(((q.y - yL) / w) * 0.74 + (puff - 0.5) * 0.56 + 0.17, 0.0, 1.0);
  lit = shadeStep(lit);
  vec3 body = mix(c1, c0, 0.22 + 0.78 * lit);
  body = mix(body, c2, smoothstep(0.52, 1.0, lit) * 0.86);
  body *= 1.0 - 0.24 * (1.0 - smoothstep(0.0, 0.55, lit));
  return vec4(inked(body * p_shadeLevel, d), fillw(d, 0.45));
}`,
});

export const dustRiseWisps = defineShape({
  name: 'rising-dust-wisps',
  about: 'Ragged fingers of loose dust peeling off both fronts: ahead of the rise and trailing the clearing edge.',
  params: { ...base, wisps: 0.5 },
  glsl: `${shared}
float wispStreak(vec2 q, float s) {
  float x = q.x * p_billows;
  float a = vnoise(vec2(x * 2.6 + PLAY * 13.0 + s, (q.y - p_roll * 1.3) * 1.5 + s * 2.1));
  float b = vnoise(vec2(x * 5.1 - PLAY * 6.0 + s, (q.y - p_roll * 1.9) * 2.3 + 4.7));
  return a * 0.66 + b * 0.34;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float yT = topEdge(q);
  float yB = bottomEdge(q);
  float oT = q.y - yT;
  float oB = yB - q.y;
  float side = step(oB, oT);
  float open = max(oT, oB);
  float streak = wispStreak(q, side * 7.3);
  float life = smoothstep(0.0, 0.07, p_travel) * (1.0 - smoothstep(0.93, 1.0, p_travel));
  float reach = p_wisps * 0.55 * (0.25 + 0.95 * streak * streak) * life;
  float d = max(-open * 0.85, open - reach);
  float mask = fillw(d, 0.35);
  float v = shadeStep(clamp(0.35 + 0.65 * streak, 0.0, 1.0));
  vec3 body = mix(c2, c0, 0.3 + 0.7 * v);
  body = mix(body, c1, smoothstep(0.55, 1.0, v) * 0.85);
  return vec4(inked(body * p_shadeLevel, d), mask);
}`,
});

export const dustRiseGrit = defineShape({
  name: 'rising-dust-grit',
  about: 'Loose sand grains kicked up around the two dust fronts as the cloud rises and clears.',
  params: { ...base, grain: 0.42 },
  glsl: `${shared}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float yT = topEdge(q);
  float yB = bottomEdge(q);
  float oT = q.y - yT;
  float oB = yB - q.y;
  float open = max(oT, oB);
  float swell = smoothstep(0.03, 0.11, p_travel) * (1.0 - smoothstep(0.89, 0.97, p_travel));
  float band = smoothstep(0.0, 0.06, open) * (1.0 - smoothstep(0.2, 0.62, open));
  float pitch = max(0.105, PIXEL * 3.5);
  vec2 grid = q / pitch + floor(PLAY * 67.0) * vec2(0.37, 0.71);
  vec2 cell = floor(grid);
  float h = hash21(cell);
  vec2 offset = (vec2(hash21(cell + 3.1), hash21(cell + 7.7)) - 0.5) * 0.72;
  float radius = (0.08 + 0.16 * hash21(cell + 11.3)) * band * swell;
  float d = (length(fract(grid) - 0.5 - offset * 0.5) - radius) * pitch;
  float filled = step(hash21(cell + 19.0), p_grain) * step(0.001, radius);
  float mask = fillw(d, pitch * 0.85) * filled;
  vec3 body = mix(c0, c1, smoothstep(0.35, 0.8, h));
  body = mix(body, c2, step(h, 0.26));
  return vec4(body * p_shadeLevel, mask);
}`,
});
