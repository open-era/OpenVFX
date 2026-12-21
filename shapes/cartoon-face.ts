import { defineShape } from '../core/define.ts';

// Parts of a cartoon face, each drawn on its own upright card so the effect can space them in depth and
// squash each one by its quad size.

/** Round cartoon head with cheek blush and a top-left sheen. The quad size squashes it flat. */
export const faceHead = defineShape({
  name: 'cartoon-face-head',
  about: 'Round cartoon head with cheek blush and a soft sheen; squash the quad to flatten it.',
  params: { blush: 0.5, shine: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.03;
  vec2 egg = vec2(p.x * (1.0 + 0.11 * p.y), p.y);
  float d = length(egg) - 0.84;
  vec3 rgb = c0;
  float shade = smoothstep(-0.25, 0.95, 0.55 * p.y - 0.48 * p.x + 0.18);
  rgb = mix(rgb, c1, 0.42 * shade);
  vec2 cheek = vec2(abs(p.x) - 0.46, p.y + 0.16);
  float bl = (1.0 - smoothstep(0.0, 0.30, length(cheek * vec2(1.0, 1.25)))) * clamp(p_blush, 0.0, 1.0);
  rgb = mix(rgb, mix(c0, c1, 0.78), 0.68 * bl);
  vec2 gl = vec2(p.x + 0.34, p.y - 0.44);
  float sh = (1.0 - smoothstep(0.0, 0.24, length(gl * vec2(1.0, 1.6)))) * clamp(p_shine, 0.0, 1.0);
  rgb = mix(rgb, c2, 0.62 * sh);
  return vec4(inked(rgb, d), fillw(d, 0.5));
}`,
});

/** Two big white cartoon eyes with a rolling pupil, a glint and a closing lid. */
export const faceEyes = defineShape({
  name: 'cartoon-face-eyes',
  about: 'Two big white cartoon eyes with a rolling pupil, glint and closing lid; the quad narrows them when squashed.',
  params: { blink: 0, lookX: 0, lookY: 0, pupil: 1, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 s = vec2(uv.x, uv.y * 0.729);
  vec2 q = vec2(abs(s.x) - 0.58, s.y);
  float de = (length(q / vec2(0.30, 0.405)) - 1.0) * 0.30;
  float lidY = mix(0.44, -0.32, clamp(p_blink, 0.0, 1.0));
  float dl = q.y - lidY;
  float d = max(de, dl);
  vec3 rgb = mix(c0, c1, smoothstep(0.6, 0.95, p_blink));
  vec2 gc = vec2(clamp(p_lookX, -1.0, 1.0) * 0.11, clamp(p_lookY, -1.0, 1.0) * 0.18 - 0.01);
  float dg = max(length(q - gc) - 0.175 * clamp(p_pupil, 0.2, 1.4), dl);
  rgb = mix(rgb, c1, fillw(dg, 0.3) * (1.0 - smoothstep(0.72, 0.95, p_blink)));
  float dh = max(length(q - gc - vec2(-0.055, 0.085)) - 0.045 * clamp(p_glint, 0.0, 1.5), dl);
  rgb = mix(rgb, c2, fillw(dh, 0.3) * clamp(p_glint, 0.0, 1.5) * (1.0 - smoothstep(0.5, 0.9, p_blink)));
  return vec4(inked(rgb, d), fillw(d, 0.4));
}`,
});

/** Two arched eyebrows that lift and tilt. */
export const faceBrows = defineShape({
  name: 'cartoon-face-brows',
  about: 'Two arched cartoon eyebrows that lift and tilt with the face.',
  params: { lift: 0, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 s = vec2(uv.x, uv.y * 0.40);
  vec2 q = vec2(abs(s.x) - 0.56, s.y - clamp(p_lift, -1.2, 1.2) * 0.085);
  float a = clamp(p_tilt, -1.2, 1.2);
  float ca = cos(a), sa = sin(a);
  vec2 r = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
  float yc = 0.060 - 0.30 * r.x * r.x;
  float th = 0.082 + 0.022 * (1.0 - 2.5 * r.x * r.x);
  float d = max(abs(r.y - yc) - th, abs(r.x) - 0.38);
  return vec4(inked(c0, d), fillw(d, 0.25));
}`,
});

/** A smiling mouth that opens wider and wobbles. */
export const faceMouth = defineShape({
  name: 'cartoon-face-mouth',
  about: 'A cartoon smile with an opening mouth, tongue and teeth; the quad squashes it flat.',
  params: { open: 0, grin: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 s = vec2(uv.x, uv.y * 0.565);
  float g = clamp(p_grin, 0.0, 1.0);
  float o = clamp(p_open, 0.0, 1.0);
  float x = s.x;
  float yc = -0.04 - 0.14 * g;
  float curve = 0.14 + 0.42 * g;
  float y0 = yc + curve * x * x;
  float th = 0.085 + 0.30 * o * (1.0 - 0.72 * x * x);
  float d = max(abs(s.y - y0) - th, abs(x) - 0.90);
  vec3 rgb = c0;
  if (o > 0.12) {
    vec2 tc = vec2(0.0, yc - 0.06 - 0.20 * o);
    float dt = max(d, length((s - tc) / vec2(0.38, 0.10 + 0.20 * o)) - 1.0);
    rgb = mix(rgb, c1, fillw(dt, 0.3) * smoothstep(0.10, 0.30, o));
  }
  if (o > 0.22) {
    float top = y0 + th;
    float dteeth = max(d, (top - 0.11) - s.y);
    float band = 1.0 - smoothstep(0.32, 0.58, abs(x));
    rgb = mix(rgb, c2, fillw(dteeth, 0.3) * smoothstep(0.22, 0.45, o) * band);
  }
  return vec4(inked(rgb, d), fillw(d, 0.3));
}`,
});

/** A round ball nose drawn as a lit sphere. */
export const faceNose = defineShape({
  name: 'cartoon-face-nose',
  about: 'A round ball nose lit as a sphere with a bright glint.',
  params: { shine: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.06;
  float r = length(p);
  float d = r - 0.80;
  float z = sqrt(max(0.0, 1.0 - min(r, 1.0) * min(r, 1.0)));
  vec3 n = normalize(vec3(p.x, p.y, z + 0.15));
  float lit = clamp(dot(n, normalize(vec3(-0.42, 0.58, 0.70))), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, 0.25 + 0.75 * lit);
  float spec = pow(max(0.0, dot(n, normalize(vec3(-0.35, 0.62, 0.70)))), 14.0);
  rgb = mix(rgb, c2, 0.75 * spec * clamp(p_shine, 0.0, 1.5));
  return vec4(inked(rgb, d), fillw(d, 0.5));
}`,
});

/** A rounded ear with an inner fold, turned out from the head by its card's normal. */
export const faceEar = defineShape({
  name: 'cartoon-face-ear',
  about: 'A rounded cartoon ear with an inner fold.',
  params: { fold: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float d = length(vec2(p.x * 0.90 + 0.06, p.y * 1.02)) - 0.80;
  vec3 rgb = mix(c0, c0 * 0.56, 0.22 + 0.36 * smoothstep(-0.5, 0.8, p.y - p.x * 0.35));
  float ringD = abs(length(vec2(p.x + 0.20, p.y * 1.12)) - 0.44) - 0.075;
  rgb = mix(rgb, c0 * 0.44, clamp(p_fold, 0.0, 1.0) * 0.55 * fillw(max(ringD, d), 0.3));
  return vec4(inked(rgb, d), fillw(d, 0.5));
}`,
});
