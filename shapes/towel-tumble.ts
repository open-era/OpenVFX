import { defineShape } from '../core/define.ts';

export const washBasket = defineShape({
  name: 'wash-basket',
  about: 'Recessed perforated metal basket with three lifting ribs.',
  params: { angle: 0, holes: 24 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) - p_angle;
  float wall = smoothstep(0.49, 0.74, r);
  float row = (r - 0.5) * 12.0;
  vec2 cell = vec2(fract(a * p_holes / 6.2831853 + floor(row) * 0.5) - 0.5, fract(row) - 0.5);
  float holes = fillw(length(cell * vec2(0.17, 0.083)) - 0.018, 0.035) * wall;
  float rib = fillw(abs(sin(1.5 * a)) * r - 0.047, 0.08) * smoothstep(0.32, 0.51, r);
  vec3 metal = mix(c0 * 0.24, c1 * 0.58, wall * (0.67 + 0.3 * uv.y));
  metal = mix(metal, mix(c1, c2, 0.27) * 0.38, rib) * (1.0 - 0.81 * holes);
  return vec4(inked(metal, r - 0.8), fill(r - 0.8));
}`,
});

export const bathTowel = defineShape({
  name: 'bath-towel',
  about: 'A rolling terry panel with raised folds, a turned edge and paired woven hems.',
  params: { angle: 0, turn: 0, loft: 0.5, breadth: 0.23, reach: 0.44, lane: 0, hem: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  // Each panel rides up the drum wall then rolls inward, towards the window.
  float a = p_angle;
  float roll = p_turn;
  float drop = smoothstep(-0.45, 0.95, sin(a - 0.6));
  float orbit = 0.454 - p_loft * (0.092 + drop * 0.44);
  vec3 centre = vec3(orbit * cos(a), orbit * sin(a) - 0.144 - drop * 0.06, p_lane + 0.13 * sin(roll));
  float yaw = a + 1.57 + p_loft * 0.87 * sin(roll + 0.7);
  vec3 tangent = vec3(cos(yaw), sin(yaw), 0.0);
  vec3 across = vec3(-tangent.y, tangent.x, 0.0);
  float tilt = 0.94 * sin(roll);
  vec3 weft = vec3(across.xy * cos(tilt), sin(tilt));
  vec3 normal = cross(tangent, weft);
  vec3 ray = vec3(uv, -3.0);
  vec3 eye = vec3(0.0, 0.0, 3.0);
  float hit = dot(centre - eye, normal) / min(-0.1, dot(ray, normal));
  vec3 local = eye + ray * hit - centre;
  float x = dot(local, tangent);
  float t = x / p_reach;
  float y = dot(local, weft) + 0.083 * t * t + p_loft * 0.065 * sin(4.3 * t + roll);
  float w = p_breadth * (1.0 + 0.11 * cos(t * 5.2 - roll));
  float fold = y / p_breadth * 6.5 + 1.15 * sin(t * 3.7 + roll);
  float end = abs(x + 0.012 * sin(fold + roll) + 0.017 * y / p_breadth) - p_reach;
  vec2 q = vec2(end, abs(y) - w) + 0.062;
  float d = min(max(q.x, q.y), 0.0) + length(max(q, vec2(0.0))) - 0.062;
  d = max(d, length(uv) - 0.757);
  float seam = max(fillw(abs(end + 0.083) - p_hem * 0.62, 0.045), fillw(abs(end + 0.151) - p_hem * 0.25, 0.022));
  float pile = hash21(floor(vec2(x,y) * 126.0));
  float shade = 0.78 + 0.12 * sin(fold) + 0.05 * cos(fold * 2.0) + 0.085 * pile;
  vec3 dye = mix(c0, c1, 0.16 * smoothstep(0.25, 1.0, cos(fold)));
  dye = mix(dye, c2 * 0.56, seam);
  dye = mix(dye, c1, 0.52 * stroke(y - w + 0.028, 0.023));
  return vec4(inked(dye * shade, d * 2.2), fillw(d, 0.24));
}`,
});

export const washerDoor = defineShape({
  name: 'washer-door',
  about: 'Stationary bevel, inset rubber gasket and finger recess at the latch.',
  params: { lip: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float s = (r - 0.742) / p_lip;
  float d = max(0.742 - r, r - 0.742 - p_lip);
  float key = dot(uv, vec2(-0.62, 0.73));
  float bevel = smoothstep(0.16, 0.36, s) * (1.0 - smoothstep(0.78, 1.0, s));
  vec3 steel = mix(c0, c1, 0.51 + 0.45 * key);
  vec3 rim = mix(c2 * 0.27, steel, bevel);
  rim = mix(rim, c1, stroke(s - 0.34, 0.075));
  float latch = length((uv - vec2(0.742 + 0.57 * p_lip, 0.0)) / vec2(p_lip * 0.26, 0.147));
  rim = mix(rim, c2 * 0.34, fillw((latch - 1.0) * p_lip, 0.1));
  return vec4(inked(rim, d * 2.9), fillw(d, 0.16));
}`,
});

export const laundryGlass = defineShape({
  name: 'laundry-glass',
  about: 'Curved window catching two long reflections and a short lower glint.',
  params: { gloss: 0.07 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float diagonal = dot(uv, vec2(-0.79, 0.61));
  float arc = max(abs(r - 0.637) - p_gloss * 0.52, 0.43 - diagonal);
  float trace = max(abs(r - 0.537) - p_gloss * 0.17, 0.45 - diagonal);
  float foot = max(abs(r - 0.68) - p_gloss * 0.24, diagonal + 0.56);
  float d = min(arc, min(trace, foot));
  float gleam = fillw(d, 0.06);
  float film = EDGE > 0.2 ? fillw(r - 0.737, 0.12) * (0.04 + 0.18 * r * r) : 0.0;
  return vec4(mix(c1, c0, gleam), max(film, gleam * (1.0 - 0.24 * EDGE)));
}`,
});
