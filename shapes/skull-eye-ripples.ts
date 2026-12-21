import { defineShape } from '../core/define.ts';

export const hollowSkull = defineShape({
  name: 'hollow-skull',
  about: 'A bevelled skull with a cleft brow, deep sockets, a split nasal cavity and a row of teeth.',
  params: { spacing: 0.31, jaw: 0.25, crack: 0.1, light: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float dome = length((q - vec2(0.0, 0.19)) * vec2(0.97, 1.02)) - 0.68;
  float cheek = length((q - vec2(0.48, -0.215)) * vec2(0.91, 1.2)) - 0.19;
  float face = max(q.x - 0.416 - 0.28 * (q.y + 0.4), abs(q.y + 0.25) - 0.28);
  float bone = min(dome, min(cheek, face));
  float tooth = abs(mod(q.x, 0.134) - 0.067);
  float tip = -0.48 - p_jaw + 0.64 * q.x * q.x;
  float teeth = max(max(tooth - 0.059, q.x - 0.4), max(q.y + 0.41, tip - q.y)) - 0.006;
  teeth = max(teeth, tooth * 0.55 + tip - q.y - 0.011);
  bone = min(bone, teeth);
  vec2 eye = q - vec2(p_spacing, 0.0);
  eye.y -= eye.x * 0.285;
  float socket = length(eye * vec2(0.89, 1.04)) - 0.217;
  socket = max(socket, eye.y - 0.145 - 0.12 * eye.x);
  vec2 nose = q - vec2(0.058, -0.32);
  float cavity = max(length(nose * vec2(1.28, 0.84)) - 0.108, q.x + q.y * 0.42 + 0.02);
  float depth = min(socket, cavity);
  float crown = smoothstep(-0.4, 0.76, q.y - 0.47 * uv.x);
  float bevel = smoothstep(-0.105, -0.018, bone);
  float brow = 1.0 - smoothstep(0.0, 0.085, abs(socket - 0.049));
  float ridge = smoothstep(0.08, 0.15, q.y) * brow;
  float edge = max(ridge, smoothstep(0.43, 0.48, q.y - uv.x * 0.33) * bevel);
  vec3 paint = mix(c1, c0, 0.28 + 0.58 * crown);
  paint = mix(paint, c1 * 0.52, 0.72 * bevel);
  paint = mix(paint, c2, 0.72 * edge + 0.21 * crown);
  float enamel = 1.0 - smoothstep(-0.55, -0.43, q.y);
  paint = mix(paint, mix(c0, c2, 0.44) * (1.0 - 0.68 * smoothstep(0.033, 0.062, tooth)), enamel);
  float seam = abs(uv.x - p_crack - 0.43 * abs(q.y - 0.64) + 0.96 * abs(q.y - 0.49) - 0.29 * (q.y - 0.48));
  paint = mix(paint, c1 * 0.26, (1.0 - smoothstep(0.005, 0.017, seam)) * smoothstep(0.32, 0.54, q.y));
  paint = mix(paint, c1 * 0.09, 1.0 - smoothstep(-0.012, 0.021, depth));
  paint += c0 * (0.14 + 0.37 * p_light) * (1.0 - smoothstep(0.0, 0.078, abs(socket))) * (1.0 - ridge);
  return vec4(inked(paint, bone * 2.3), fillw(bone, 0.19));
}`,
});

export const skullBeacon = defineShape({
  name: 'skull-beacon',
  about: 'A small hot slit haloed by a bright iris with a horizontal flare.',
  params: { power: 0.7, flare: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float orb = r - 0.34 - 0.12 * p_power;
  float slit = length(uv * vec2(1.87, 0.96)) - 0.234 - 0.061 * p_power;
  float ray = abs(uv.y) + 0.085 * abs(uv.x) - 0.087 * p_flare;
  float d = min(orb, ray);
  vec3 light = mix(c0, c1, 1.0 - smoothstep(0.13, 0.41, r));
  light = mix(light, c2, fillw(min(slit, ray + 0.026), 0.08));
  float fog = EDGE * halo(max(orb, 0.0), 0.36) * 0.76;
  return vec4(light, max(fillw(d, 0.09), fog));
}`,
});

export const skullCrest = defineShape({
  name: 'skull-crest',
  about: 'An airborne pressure front with a bright lip and a broken inner reflection on its outward side.',
  params: { width: 0.05, side: 1, travel: 0, phase: 0, bend: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side, uv.y);
  float r = length(q);
  vec2 dir = q / max(0.001, r);
  float a = atan(q.y, q.x + 0.00001);
  float drift = 3.0 * a + p_phase + 3.6 * p_travel;
  float crest = r - 0.844 - p_bend * (sin(drift) + 0.43 * sin(7.0 * a - p_phase));
  float sweep = smoothstep(-1.0, 0.45, dir.x);
  float glint = 0.5 + 0.5 * sin(5.0 * a + p_phase - 4.0 * p_travel);
  float breadth = p_width * (1.14 + 0.62 * glint) * mix(1.0, 0.24 + 0.76 * sweep, smoothstep(0.04, 0.34, p_travel));
  float pixelLip = PIXEL * (1.0 - smoothstep(0.55, 0.9, p_travel)) * sweep;
  float lip = abs(crest) - 0.5 * max(breadth, 1.24 * pixelLip);
  float echo = abs(crest + 0.079 + 0.023 * glint) - 0.22 * breadth;
  float d = min(lip, max(echo, 0.61 - glint * sweep));
  vec3 col = mix(c1, c0 * (0.53 + 0.47 * EDGE), smoothstep(-0.11, 0.35, crest / max(breadth, 0.001)));
  col = mix(col, c2, glint * sweep * 0.74);
  float rim = fillw(d, max(breadth, 0.012));
  float haze = EDGE * 0.53 * halo(abs(crest + 0.033), 0.097) * sweep;
  float openArc = smoothstep(0.0, 0.08, 1.0 + dir.x - 1.85 * smoothstep(0.33, 1.0, p_travel) + 0.12 * glint);
  return vec4(col, max(rim, haze) * openArc);
}`,
});

export const skullRefraction = defineShape({
  name: 'skull-refraction',
  about: 'Twin pressure crests displace the scene radially away from the eye sockets.',
  warp: true,
  params: { spacing: 0.4, radius: 1, depth: 0.8, width: 0.2, force: 0.08 },
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 delta = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    float side = 2.0 * float(i) - 1.0;
    vec2 v = vec2(q.x - side * p_spacing, q.y / p_depth);
    float r = length(v);
    float band = 1.0 - smoothstep(0.0, p_width, abs(r - p_radius));
    delta += band * v / max(0.001, r) * smoothstep(-0.1, 0.42, side * q.x);
  }
  return -delta * p_force * UNIT * 0.5;
}`,
});
