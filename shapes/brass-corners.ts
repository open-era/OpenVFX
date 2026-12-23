import { defineShape } from '../core/define.ts';

/** An ornate L-shaped brass corner bracket with chamfered apex, bevelled inlay, rivets, and sweeping flash sheen. */
export const brassCorner = defineShape({
  name: 'brass-corner',
  about: 'Riveted L-shaped brass corner bracket oriented at top-right; rotates cleanly for all four corners.',
  params: { arm: 0.44, flash: 0, sweep: -1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float s = 0.66;
  float w = clamp(p_arm, 0.26, 0.56);
  vec2 qh = abs(uv - vec2(0.0, s - w * 0.5)) - vec2(s, w * 0.5);
  float dh = length(max(qh, 0.0)) + min(max(qh.x, qh.y), 0.0);
  vec2 qv = abs(uv - vec2(s - w * 0.5, 0.0)) - vec2(w * 0.5, s);
  float dv = length(max(qv, 0.0)) + min(max(qv.x, qv.y), 0.0);
  float g = w * 1.62;
  vec2 qg = abs(uv - vec2(s - g * 0.5)) - vec2(g * 0.5);
  float dgBox = length(max(qg, 0.0)) + min(max(qg.x, qg.y), 0.0);
  float dgDiag = ((2.0 * s - w * 2.02) - (uv.x + uv.y)) * 0.70710678;
  float dg = max(dgBox, dgDiag);
  float dRaw = min(min(dh, dv), dg);
  float chamfer = ((uv.x + uv.y) - (2.0 * s - 0.125)) * 0.70710678;
  float d = max(dRaw, chamfer) - 0.02;

  // Warm brushed brass face (c0), crisp recessed bevel trim (c1), and raised corner accents (c2).
  float brush = 0.90 + 0.15 * sin((uv.x - uv.y) * 10.0 + 0.5);
  float outerBevel = smoothstep(-0.06, -0.008, d);
  float groove = smoothstep(-0.135, -0.105, d) * (1.0 - smoothstep(-0.09, -0.065, d));
  float innerFillet = smoothstep(-0.18, -0.14, d) * (1.0 - smoothstep(-0.14, -0.115, d));
  vec3 col = mix(c0 * brush, c1, outerBevel * 0.55 + groove * 0.72);
  col = mix(col, c2, innerFillet * 0.48);

  // Corner medallion diamond and two arm rivets with dark sockets and gleaming caps.
  vec2 apex = vec2(s - w * 0.56, s - w * 0.56);
  vec2 rA = vec2(-s + 0.21, s - w * 0.5);
  vec2 rB = vec2(s - w * 0.5, -s + 0.21);
  float dMed = (abs(uv.x - apex.x) + abs(uv.y - apex.y)) * 0.70710678 - 0.13;
  float dRiv = min(length(uv - rA), length(uv - rB)) - 0.082;
  float dStud = min(dMed, dRiv);
  float studSocket = (1.0 - smoothstep(0.012, 0.048, abs(dStud - 0.016)));
  float studCap = 1.0 - smoothstep(-0.016, 0.012, dStud);
  col = mix(col, c1 * 0.75, studSocket * 0.85);
  col = mix(col, mix(c0, c2, 0.65), studCap * 0.95);

  // Sequential flash: sweeping diagonal specular sheen and warm brass flare.
  float diag = (uv.x + uv.y) * 0.64;
  float glint = exp(-16.0 * (diag - p_sweep) * (diag - p_sweep)) * p_flash;
  float flare = clamp(p_flash * 0.35 + glint * 0.85, 0.0, 1.0);
  col = mix(col, mix(c0, c2, 0.55), flare) * (1.0 + 0.32 * p_flash + 0.42 * glint);

  float edgeFade = 1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y)));
  float a = max(fillw(d, 0.34), EDGE * (0.16 + 0.52 * p_flash) * p_bloom * halo(max(d, 0.0), 0.10 + 0.10 * p_flash) * edgeFade);
  return vec4(inked(col, d), a);
}`,
});

/** Crisp eight-point metallic starburst flare with a faceted diamond core. */
export const brassFlashStar = defineShape({
  name: 'brass-flash-star',
  about: 'Sharp four-point primary and diagonal secondary brass starburst with a faceted core.',
  params: { core: 0.16, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float r = length(uv);
  float f1 = a.x + a.y + 11.0 * a.x * a.y - 0.72;
  float d1 = max(f1 / length(vec2(1.0 + 11.0 * a.y, 1.0 + 11.0 * a.x)), r - 0.72);
  vec2 b = abs(vec2(uv.x - uv.y, uv.x + uv.y) * 0.70710678);
  float f2 = b.x + b.y + 11.5 * b.x * b.y - 0.48;
  float d2 = max(f2 / length(vec2(1.0 + 11.5 * b.y, 1.0 + 11.5 * b.x)), r - 0.48);
  float dCore = (a.x + a.y - p_core) * 0.70710678;
  float d = min(min(d1, d2), dCore);

  vec3 primaryRay = mix(c0, c1, smoothstep(0.05, 0.56, r));
  vec3 diagRay = mix(c1, c2, smoothstep(0.04, 0.38, r));
  vec3 col = d1 <= d2 ? primaryRay : diagRay;
  col = mix(col, c0, 1.0 - smoothstep(-0.016, 0.02, dCore));

  float edgeFade = 1.0 - smoothstep(0.76, 0.96, max(a.x, a.y));
  float aOut = max(fillw(d, 0.20), EDGE * 0.44 * p_bloom * halo(max(d, 0.0), 0.12) * edgeFade);
  return vec4(inked(col, d), aOut);
}`,
});

/** Expanding bevelled octagonal brass flash frame around a corner. */
export const brassCornerHalo = defineShape({
  name: 'brass-corner-halo',
  about: 'A chamfered diamond-octagon shock ring that frames a corner flash.',
  params: { radius: 0.58, width: 0.14, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float dia = max((a.x + a.y) * 0.76, max(a.x, a.y) * 0.92);
  float d = abs(dia - p_radius) - p_width * 0.5;
  float minW = max(0.05, PIXEL * 1.35);
  float vis = smoothstep(minW * 0.75, minW * 1.25, p_width);
  float edgeFade = 1.0 - smoothstep(0.76, 0.96, max(a.x, a.y));
  float aOut = max(fillw(d, 0.28), EDGE * 0.44 * p_bloom * halo(max(d, 0.0), p_width * 0.9 + 0.025) * edgeFade) * vis;
  float inkD = d * max(1.0, 0.13 / max(p_width, 1e-4));
  vec3 col = mix(c1, c0, clamp(d / max(p_width, 0.001) + 0.5, 0.0, 1.0));
  return vec4(inked(col, inkD), aOut);
}`,
});
