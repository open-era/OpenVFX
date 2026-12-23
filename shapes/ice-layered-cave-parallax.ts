import { defineShape } from '../core/define.ts';

// A distant ice wall: broad crystal plates, a few fluted ice falls, frozen strata and jagged peaks along the top.
export const farIceWall = defineShape({
  name: 'layered-cave-far-wall',
  about: 'A distant cave wall of broad frozen plates, fluted ice falls and jagged crystal peaks.',
  params: { seed: 0, teeth: 5, jag: 0.55, cols: 10, strata: 7, relief: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float s = p_seed;
  float n1 = vnoise(vec2(x * 3.3 + s * 8.0, s * 2.0));
  float n2 = vnoise(vec2(x * 8.0 - s * 3.0, 2.0 + s));
  float cup = x * p_teeth * 0.5 + s * 3.1 + 0.45 * sin(x * 2.7 + s * 5.0) + 0.25 * n1;
  float peak = 1.0 - abs(fract(cup) * 2.0 - 1.0);
  float mass = 0.6 * vnoise(vec2(x * 1.7 + s * 4.0, 1.7 + s)) + 0.4 * vnoise(vec2(x * 3.6 - s * 2.3, 5.1 + s));
  float top = min(0.92, 0.34 + 0.42 * mass + p_jag * (0.26 * peak * peak + 0.08 * n2));
  float scrub = vnoise(vec2(x * 5.5 + s, 5.7 + s));
  float bottom = -0.96 + p_jag * 0.035 * scrub;
  float d = max(max(y - top, bottom - y), abs(x) - 0.94);
  float p1 = vnoise(vec2(x * 2.1 + y * 0.7 + s * 5.0, y * 1.2 - x * 0.4 + s * 2.0));
  float p2 = vnoise(vec2(x * 4.6 - y * 0.8 + s * 3.0, y * 1.9 + x * 0.5 + s * 1.3));
  float plate = smoothstep(0.38, 0.62, 0.6 * p1 + 0.4 * p2);
  float cu = (x * 0.5 + 0.5) * p_cols + s * 11.0 + 0.07 * n1;
  float ci = floor(cu), f = fract(cu);
  float ridge = 1.0 - abs(f * 2.0 - 1.0);
  float rnd = hash21(vec2(ci, 4.3 + s));
  float flute = smoothstep(0.25, 0.85, ridge);
  float band = fract(y * p_strata * 0.5 + 0.10 * sin(x * 2.9 + s * 4.0) + 0.20 * n2 + s * 3.0);
  float seam = smoothstep(0.0, 0.06, band) * (1.0 - smoothstep(0.06, 0.16, band));
  float tone = clamp(0.20 + 0.34 * plate + 0.26 * flute * (0.6 + 0.4 * rnd) + 0.10 * rnd + 0.10 * (y - bottom), 0.0, 1.0);
  float crack = abs(vnoise(vec2(x * 1.9 + y * 0.6 + s * 6.0, y * 1.5 - x * 0.4 + s * 2.0)) - 0.5);
  float vein = 1.0 - smoothstep(0.0, 0.030, crack);
  float crest = (1.0 - smoothstep(0.0, 0.14, top - y));
  vec3 col = mix(c1, c0, tone);
  col = mix(col, c1 * 0.70, 0.24 * (1.0 - smoothstep(-0.9, 0.3, y)));
  float hi = clamp(0.40 * crest + 0.48 * vein * p_relief + 0.30 * seam * p_relief, 0.0, 1.0);
  col = mix(col, c2, hi);
  if (EDGE < 0.2) {
    col = mix(c1, c0, step(0.46, plate * 0.6 + flute * 0.35 + 0.18 * rnd + 0.08 * step(0.4, band)));
    col = mix(col, c2, step(0.72, crest * 0.7 + vein * p_relief + seam * 0.34 * p_relief));
  }
  return vec4(inked(col, d), fillw(d, 0.3));
}`,
});

// A middle rank of big chunky ice crystals rising from the cave floor.
export const midIceWall = defineShape({
  name: 'layered-cave-mid-wall',
  about: 'A middle rank of chunky angular ice crystals with broad faceted faces and frozen rims.',
  params: { seed: 0, cols: 12, jag: 0.55, relief: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float s = p_seed;
  float cu = (x * 0.5 + 0.5) * p_cols + s * 19.0;
  float ci = floor(cu), f = fract(cu);
  float r1 = hash21(vec2(ci, 3.1 + s));
  float r2 = hash21(vec2(ci, 8.7 + s));
  float r3 = hash21(vec2(ci, 14.2 + s));
  float center = 0.5 + (r2 - 0.5) * 0.16;
  float q = (f - center) * 2.0;
  float side = abs(q);
  float tall = mix(0.10, 0.84, pow(r1, 0.8));
  float top = tall - p_jag * (0.36 * side + 0.10 * side * side + 0.05 * (1.0 - r3));
  float n = vnoise(vec2(x * 6.0 + s * 3.0, 4.1 + s));
  float bottom = -0.96 + p_jag * 0.028 * n;
  float d = max(max(y - top, bottom - y), abs(x) - 0.94);
  float face = step(0.0, q);
  float shelf = smoothstep(0.15, 0.85, fract(y * 1.15 + r2 * 2.0 + 0.18 * q));
  float tone = (0.18 + 0.46 * face * (0.72 + 0.28 * r2) + 0.24 * shelf * (0.65 + 0.35 * r3)) * (0.78 + 0.30 * r3);
  tone = clamp(tone + 0.12 * smoothstep(-0.995, 0.8, y), 0.0, 1.0);
  float rimTop = (1.0 - smoothstep(0.0, 0.15, top - y));
  float seam = (1.0 - smoothstep(0.0, 0.10, min(f, 1.0 - f))) * 0.55;
  float crack = abs(vnoise(vec2(x * 2.3 + y * 1.0 + s * 7.0, y * 2.5 - x + s * 2.0)) - 0.5);
  float vein = 1.0 - smoothstep(0.0, 0.04, crack);
  vec3 col = mix(c1, c0, tone);
  float hi = clamp(p_relief * (0.82 * rimTop + 0.34 * seam + 0.26 * vein), 0.0, 1.0);
  col = mix(col, c2, hi);
  if (EDGE < 0.2) {
    col = mix(c1, c0, step(0.50, face * 0.72 + 0.30 * shelf));
    col = mix(col, c2, step(0.62, rimTop + 0.35 * seam + 0.22 * vein));
  }
  return vec4(inked(col, d), fillw(d, 0.3));
}`,
});

// One foreground cluster of two tall faceted ice buttresses standing in front of the walls.
export const nearIceColumn = defineShape({
  name: 'layered-cave-near-column',
  about: 'A near foreground cluster of broad faceted ice buttresses with bright frozen edges.',
  params: { seed: 0, jag: 0.55, relief: 0.55 },
  glsl: `vec4 pillar(vec2 p, float cx, float w, float h, float r) {
  float q = (p.x - cx) / w;
  float side = abs(q);
  float top = h - 0.20 * h * smoothstep(0.25, 1.0, side) - 0.05 * side * h;
  float d = max(max((side - 1.0) * w, p.y - top), -0.96 - p.y);
  return vec4(d, q, top, r);
}
vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float s = p_seed;
  float rA = hash21(vec2(s, 2.3));
  float rB = hash21(vec2(s, 9.1));
  float jitter = (s - floor(s)) * 2.0 - 1.0;
  vec4 a = pillar(uv, -0.28 + 0.02 * jitter, 0.62, 0.87 + 0.04 * rA, 1.0 + rA);
  vec4 b = pillar(uv, 0.56 - 0.02 * jitter, 0.38, 0.55 + 0.12 * rB + p_jag * 0.06, 4.0 + rB);
  vec4 p = a.x < b.x ? a : b;
  float d = min(a.x, b.x);
  float q = p.y;
  float side = abs(q);
  float faceA = step(0.0, q);
  float plane = fract(side * 1.15 + y * 0.16 + p.w * 0.9);
  float planeT = smoothstep(0.38, 0.62, plane);
  float tone = (0.18 + 0.42 * faceA * (0.68 + 0.32 * p.w) + 0.32 * planeT * (0.7 + 0.3 * p.w)) * (0.76 + 0.28 * smoothstep(-0.995, 0.75, y));
  tone = clamp(tone, 0.0, 1.0);
  float crack = abs(vnoise(vec2(x * 2.6 + y * 1.0 + s * 5.0, y * 2.4 - x * 0.9 + s * 3.0)) - 0.5);
  float vein = 1.0 - smoothstep(0.0, 0.045, crack);
  float rim = (1.0 - smoothstep(0.0, 0.10, -d));
  float edge = (1.0 - smoothstep(0.0, 0.06, 1.0 - side)) * 0.45;
  float tip = (1.0 - smoothstep(0.0, 0.12, p.z - y));
  vec3 col = mix(c1, c0, tone);
  float hi = clamp(p_relief * (0.62 * rim + 0.42 * edge + 0.76 * tip + 0.26 * vein), 0.0, 1.0);
  col = mix(col, c2, hi);
  if (EDGE < 0.2) {
    col = mix(c1, c0, step(0.50, faceA * 0.8 + 0.30 * planeT));
    col = mix(col, c2, step(0.58, 0.72 * rim + 0.8 * tip + 0.3 * vein + 0.35 * edge));
  }
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});

// A foreground ledge of cracked ice along the front of the cave floor.
export const iceCaveFloor = defineShape({
  name: 'layered-cave-floor',
  about: 'A jagged foreground shelf of cracked ice with bright frozen splinters.',
  params: { seed: 0, teeth: 7, jag: 0.55, cols: 12, relief: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float s = p_seed;
  float cup = x * p_teeth * 0.5 + s * 5.0 + 0.2 * sin(x * 4.1 + s * 3.0);
  float peak = 1.0 - abs(fract(cup) * 2.0 - 1.0);
  float n = vnoise(vec2(x * 5.0 + s * 7.0, 2.3 + s));
  float top = 0.02 + p_jag * (0.24 * peak * peak + 0.10 * n);
  float bottom = -0.93;
  float d = max(max(y - top, bottom - y), abs(x) - 0.94);
  float p1 = vnoise(vec2(x * 2.4 + y * 0.9 + s * 4.0, y * 2.6 - x * 0.3 + s));
  float plate = smoothstep(0.38, 0.62, p1);
  float cu = (x * 0.5 + 0.5) * p_cols + s * 9.0;
  float ci = floor(cu), f = fract(cu);
  float ridge = 1.0 - abs(f * 2.0 - 1.0);
  float rnd = hash21(vec2(ci, 7.1 + s));
  float tone = clamp(0.26 + 0.30 * plate + 0.28 * smoothstep(0.2, 0.9, ridge) * (0.65 + 0.35 * rnd) + 0.12 * smoothstep(-0.85, 0.0, y), 0.0, 1.0);
  float crack = abs(vnoise(vec2(x * 2.6 + y * 0.8 + s * 4.0, y * 3.2 - x * 0.35)) - 0.5);
  float vein = 1.0 - smoothstep(0.0, 0.038, crack);
  float rim = (1.0 - smoothstep(0.0, 0.12, top - y));
  vec3 colr = mix(c1, c0, tone);
  colr = mix(colr, c2, clamp(0.68 * rim + 0.46 * vein * p_relief, 0.0, 1.0));
  if (EDGE < 0.2) {
    colr = mix(c1, c0, step(0.48, plate * 0.55 + ridge * 0.35 + 0.2 * rnd));
    colr = mix(colr, c2, step(0.55, rim + vein * 0.5));
  }
  return vec4(inked(colr, d), fillw(d, 0.4));
}`,
});
