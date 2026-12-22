import { defineShape } from '../core/index.ts';

export const riseSun = defineShape({
  name: 'rise-sun',
  about: 'A low sunrise disc with short corona rays and a bright core.',
  params: { radius: 0.57, side: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = p_radius;
  vec2 q = uv - vec2(p_side * 0.06 * uv.y, 0.0);
  float rad = length(q);
  float d = rad - r;
  float ang = atan(q.y, q.x);
  float sec = abs(fract(ang * 8.0 / 6.2831853 + 0.5) - 0.5) * 6.2831853 / 8.0;
  float dRay = max(sec * rad - 0.042, max(r * 1.18 - rad, rad - r * 1.52));
  d = min(d, dRay);
  float core = 1.0 - smoothstep(0.0, r * 0.9, rad);
  vec3 sun = mix(c1, c0, clamp(smoothstep(-r, r, q.y) * 0.78 + 0.22, 0.0, 1.0));
  sun = mix(sun, c2, clamp(core * 0.95 - 0.10, 0.0, 1.0));
  return vec4(inked(sun, d), fillw(d, 0.5));
}`,
});

export const castFigure = defineShape({
  name: 'cast-figure',
  about: 'The stretched ground shadow of a robed statue raising a staff with an orb.',
  params: { grain: 0.4 },
  glsl: `float capsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0)) - r;
}
float boxAt(vec2 p, vec2 c, vec2 h) {
  vec2 z = abs(p - c) - h;
  return max(z.x, z.y);
}
float bodyWidth(float z) {
  float w = 0.30;
  w = mix(w, 0.35, clamp((z - 0.34) / 0.05, 0.0, 1.0));
  w = mix(w, 0.30, clamp((z - 0.39) / 0.15, 0.0, 1.0));
  w = mix(w, 0.255, clamp((z - 0.54) / 0.22, 0.0, 1.0));
  w = mix(w, 0.275, clamp((z - 0.76) / 0.20, 0.0, 1.0));
  w = mix(w, 0.32, clamp((z - 0.96) / 0.18, 0.0, 1.0));
  w = mix(w, 0.335, clamp((z - 1.14) / 0.10, 0.0, 1.0));
  w = mix(w, 0.30, clamp((z - 1.24) / 0.08, 0.0, 1.0));
  w = mix(w, 0.19, clamp((z - 1.32) / 0.05, 0.0, 1.0));
  w = mix(w, 0.105, clamp((z - 1.37) / 0.05, 0.0, 1.0));
  w = mix(w, 0.14, clamp((z - 1.42) / 0.08, 0.0, 1.0));
  w = mix(w, 0.155, clamp((z - 1.50) / 0.16, 0.0, 1.0));
  w = mix(w, 0.125, clamp((z - 1.66) / 0.13, 0.0, 1.0));
  w = mix(w, 0.06, clamp((z - 1.79) / 0.06, 0.0, 1.0));
  w = mix(w, 0.0, clamp((z - 1.85) / 0.02, 0.0, 1.0));
  return w;
}
vec4 shape(vec2 uv) {
  // P.x runs along the shadow from the base (height 0) to the crown (1.87); P.y is the lateral offset.
  vec2 P = vec2((uv.x * 0.54 + 0.5) * 1.87, uv.y * 0.83);
  float z = P.x;
  float lat = P.y;
  float dBase = boxAt(P, vec2(0.07, 0.0), vec2(0.07, 0.46));
  float dStep = boxAt(P, vec2(0.24, 0.0), vec2(0.10, 0.36));
  float dBody = max(abs(lat) - bodyWidth(z), max(0.34 - z, z - 1.87));
  float dArm = capsule(P, vec2(1.16, 0.23), vec2(1.63, 0.57), 0.06);
  float dStaff = capsule(P, vec2(0.0, 0.58), vec2(1.68, 0.58), 0.036);
  float dOrb = length(P - vec2(1.705, 0.58)) - 0.10;
  float d = min(min(min(dBase, dStep), dBody), min(min(dArm, dStaff), dOrb));
  float grain = (vnoise(P * 5.0 + p_grain * 7.0) - 0.5) * 0.014;
  float duv = (d + grain) * 1.25;
  vec3 col = mix(c0, c1, clamp(0.06 + 0.24 * (z / 1.87) + 0.10 * p_grain, 0.0, 0.42));
  return vec4(inked(col, duv), fillw(duv, 0.75));
}`,
});

export const sunPatch = defineShape({
  name: 'sun-patch',
  about: 'A raking pool of sunrise light on the floor, streaked with long morning rays.',
  params: { seed: 0.4, streak: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sweep = atan(uv.y, uv.x + 1.15);
  float ray = smoothstep(0.35, 0.9, 0.5 + 0.5 * sin(sweep * 13.0 + p_seed * 6.0));
  float d = length(uv) - 0.88 + 0.05 * (vnoise(uv * 3.0 + p_seed) - 0.5);
  vec3 col = mix(c0, c1, 0.22 + 0.52 * ray * p_streak);
  col = mix(col, c2, 0.55 * ray * ray * p_streak);
  return vec4(col, fillw(d, 0.85));
}`,
});
