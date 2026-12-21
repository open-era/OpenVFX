import { defineShape } from '../core/define.ts';

/** A red eggshell, upright, lit from the upper left. Fissures spread from the contact side and the shell splits along a jagged seam. */
export const redEgg = defineShape({
  name: 'red-egg',
  about: 'An upright red egg with a lit shell, fissures that spread from the contact side and a jagged seam that splits open onto a hot interior.',
  params: { crack: 0, split: 0, shine: 0 },
  glsl: `
float eggDist(vec2 q) {
  float y = q.y / 0.92;
  float hw = 0.64 * (1.0 - 0.22 * y);
  float qx = q.x / hw;
  float r = sqrt(qx * qx + y * y);
  return (r - 1.0) * 0.55;
}
float eggSeam(float x) {
  return -0.03 + 0.05 * sin(x * 8.5 + 0.7) + 0.028 * sin(x * 19.0 - 1.1) + 0.016 * sin(x * 33.0 + 2.0);
}
float crackBranch(vec2 w, float r, vec2 dir, float phase, float len, float reach) {
  float perp = abs(w.x * (-dir.y) + w.y * dir.x + 0.05 * sin(r * 13.0 + phase) + 0.025 * sin(r * 29.0 - phase * 1.7));
  float w0 = 0.03 * (1.0 - 0.42 * clamp(r / 1.35, 0.0, 1.0)) + 0.009;
  return max(perp - w0, r - len * reach);
}
vec3 eggShell(vec2 q, float crack) {
  float y = q.y / 0.92;
  float hw = 0.64 * (1.0 - 0.22 * y);
  float qx = q.x / hw;
  float rr = sqrt(qx * qx + y * y);
  float z = sqrt(max(0.0, 1.0 - min(1.0, rr * rr)));
  vec3 n = normalize(vec3(qx * 0.9, y * 0.9, z + 0.18));
  float lit = clamp(dot(n, normalize(vec3(-0.5, 0.62, 0.72))), 0.0, 1.0);
  vec3 deep = mix(c0 * 0.44, c1 * 0.68, 0.16);
  vec3 col = mix(deep, c0, smoothstep(0.04, 0.78, lit));
  float key = smoothstep(0.58, 0.96, lit);
  float glint = pow(clamp(dot(n, normalize(vec3(-0.38, 0.74, 0.82))), 0.0, 1.0), 22.0);
  col = mix(col, c2, 0.26 * key + (0.55 + 0.35 * p_shine) * glint);
  float grain = vnoise(q * 22.0 + PLAY * 7.0);
  col *= 0.9 + 0.18 * grain;
  float dRim = (rr - 1.0) * 0.55;
  col = mix(col, c1 * 0.62, smoothstep(-0.17, -0.01, dRim) * 0.55);
  vec2 w = q - vec2(0.56, -0.04);
  float r = length(w);
  float reach = crack;
  float ph = PLAY * 6.2831853;
  float cd = crackBranch(w, r, normalize(vec2(-1.0, 0.02)), 0.4 + ph, 1.3, reach);
  cd = min(cd, crackBranch(w, r, normalize(vec2(-0.7, 0.7)), 1.9 + ph, 1.1, reach));
  cd = min(cd, crackBranch(w, r, normalize(vec2(-0.72, -0.69)), 3.3 + ph, 1.05, reach));
  cd = min(cd, crackBranch(w, r, normalize(vec2(-0.05, 1.0)), 4.7 + ph, 0.95, reach));
  float cOn = smoothstep(0.0, 0.06, crack);
  col = mix(col, col * 0.42, fillw(cd - 0.028, 0.16) * cOn);
  col = mix(col, c2, fillw(cd, 0.12) * cOn);
  float hit = exp(-r * r * 26.0);
  col = mix(col, c2, hit * 0.85 * smoothstep(0.0, 0.35, crack));
  return col;
}
vec4 shape(vec2 uv) {
  float split = clamp(p_split, 0.0, 1.0);
  float g = split * 0.08;
  float f = 1.0 - 0.16 * split;
  vec2 tShift = vec2(0.02 * split, g);
  vec2 bShift = vec2(-0.02 * split, -g);
  float tr = 0.07 * split;
  float br = -0.05 * split;
  vec2 uvT = (uv - tShift) / f;
  uvT = vec2(uvT.x * cos(tr) + uvT.y * sin(tr), -uvT.x * sin(tr) + uvT.y * cos(tr));
  vec2 uvB = (uv - bShift) / f;
  uvB = vec2(uvB.x * cos(br) + uvB.y * sin(br), -uvB.x * sin(br) + uvB.y * cos(br));
  float dT = max(eggDist(uvT), eggSeam(uvT.x) - uvT.y - 0.025);
  float dB = max(eggDist(uvB), uvB.y - eggSeam(uvB.x) - 0.025);
  float aT = fillw(dT, 0.25);
  float aB = fillw(dB, 0.25);
  float cover = max(aT, aB);
  float crack = clamp(p_crack, 0.0, 1.0);
  vec3 colT = eggShell(uvT, crack);
  vec3 colB = eggShell(uvB, crack);
  vec3 halfCol = (colT * aT + colB * aB) / max(aT + aB, 0.001);
  float dOuter = mix(eggDist(uvB), eggDist(uvT), step(aB, aT));
  float dHalf = mix(dB, dT, step(aB, aT));
  float dShell = mix(dOuter, dHalf, smoothstep(0.02, 0.18, split));
  halfCol = inked(halfCol, dShell);
  float y0 = uv.y / 0.92;
  float hw0 = 0.64 * (1.0 - 0.22 * y0);
  float qx0 = uv.x / hw0;
  float r0 = sqrt(qx0 * qx0 + y0 * y0);
  vec3 inner = mix(c2, c1, smoothstep(0.15, 0.95, r0));
  inner = mix(inner, c0, smoothstep(0.72, 0.98, r0) * 0.55);
  float innerCov = fillw(max(eggDist(uv) + 0.03, 0.1), 0.3) * smoothstep(0.0, 0.25, split);
  vec3 col = mix(inner, halfCol, cover);
  return vec4(col, max(cover, innerCov));
}
`,
});

/** The impact star where the two shells meet: jagged spikes around a hot core. */
export const clashBurst = defineShape({
  name: 'clash-burst',
  about: 'A jagged impact star of uneven spikes around a hot core, crisp in flat themes.',
  params: { reach: 0.92, core: 0.34, spikes: 12, jag: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.2831853 + PLAY + 0.11;
  float cell = floor(turn * p_spikes);
  float s = abs(fract(turn * p_spikes) - 0.5) * 2.0;
  float len = mix(p_reach, p_core * 1.7, p_jag * hash21(vec2(cell + 3.0, floor(PLAY * 71.0))));
  float edge = mix(p_core, len, pow(1.0 - s, 1.9));
  float d = r - edge;
  vec3 col = mix(c1, c0, smoothstep(0.0, max(edge, 0.05), r));
  col = mix(col, c0, 1.0 - smoothstep(p_core * 0.15, p_core * 0.9, r));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A soft oval contact shadow under a shell; feathered in soft themes, crisp in flat ones. */
export const eggShadow = defineShape({
  name: 'egg-shadow',
  about: 'A soft oval contact shadow under an egg, feathered in soft themes and crisp in flat ones.',
  params: { width: 0.6, height: 0.28, bloom: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float rr = length(uv / vec2(p_width, p_height));
  float d = (rr - 1.0) * p_height;
  float px = fwidth(length(uv));
  float soft = EDGE * 0.6 * p_bloom * halo(max(d, 0.0), 0.16);
  soft *= clamp((0.94 - px - length(uv)) / 0.24, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(1.0 - rr, 0.0, 1.0)) * 0.42;
  float flatw = 1.0 - smoothstep(0.2, 0.5, EDGE);
  float body = fillw(d, 0.6) * mix(0.62, 1.0, flatw);
  return vec4(col, max(body, soft * 0.55));
}`,
});

/** A single curved shell fragment, the flat-host fallback for the tumbling shards. */
export const shellShard = defineShape({
  name: 'shell-shard',
  about: 'A curved red shell fragment with a pale broken inner face and a darker rim.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float d = max(max(r - 0.88, 0.36 - r), (abs(a) - 0.66) * r);
  d += 0.018 * sin(a * 17.0 + r * 9.0);
  vec3 col = mix(c2, c0, smoothstep(0.42, 0.58, r));
  col = mix(col, c1, smoothstep(0.76, 0.9, r));
  return vec4(inked(col, d), fillw(d, 0.3));
}`,
});
