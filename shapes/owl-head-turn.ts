import { defineShape } from '../core/index.ts';

export const watchOwl = defineShape({
  name: 'watch-owl',
  about: 'A tufted owl with a turning facial disc, folded wings and gripping toes.',
  params: { offset: 0, span: 1, yaw: 0, nod: 0, lid: 1, gaze: 0, eyes: 1, tufts: 1, breath: 0, part: -1 },
  glsl: `float owlOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float owlLine(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  float perchY = -0.535 - 0.078 * p_offset * p_offset + 0.015 * p_offset;
  vec2 p = (uv - vec2(p_offset, perchY)) / p_span;
  float yaw = p_yaw;
  float nod = p_nod;
  float breath = p_breath * (0.77 + 0.45 * PLAY);
  vec2 b = p - vec2(0.0, 0.36 + breath);
  vec2 side = vec2(abs(b.x), b.y);
  float body = owlOval(b, vec2(0.355 + b.y * 0.08, 0.395));
  float tail = owlOval(vec2(abs(p.x) - 0.075, p.y + 0.025), vec2(0.105, 0.19));
  float shell = min(body, tail);
  vec3 plume = mix(c1 * 0.38, c0, smoothstep(-0.15, 0.45, p.y));
  float bib = owlOval(b - vec2(0.0, 0.05), vec2(0.247, 0.36));
  plume = mix(plume, mix(c0, c2, 0.42), fillw(bib, 0.23));
  // Three staggered rows of little V-shaped breast feathers.
  for (int i = 0; i < 3; i++) {
    float row = float(i);
    vec2 f = vec2(side.x - 0.065 * mod(row, 2.0), b.y + 0.18 - row * 0.108);
    f.x = abs(mod(f.x + 0.067, 0.134) - 0.067);
    float barb = owlLine(f, vec2(0.0, -0.022), vec2(0.041, 0.015)) - 0.014;
    plume = mix(plume, c1 * 0.63, fillw(max(barb, side.x - 0.19), 0.04));
  }
  vec2 w = side - vec2(0.295, 0.017);
  w.x -= 0.18 * w.y;
  float wing = owlOval(w, vec2(0.121, 0.331));
  shell = min(shell, wing);
  vec3 flight = mix(c1 * 0.44, c1, smoothstep(-0.29, 0.23, w.y));
  float tips = min(abs(w.x + 0.034), abs(w.x - 0.033)) - 0.011;
  flight = mix(flight, c0, fillw(max(tips, abs(w.y + 0.109) - 0.112), 0.05));
  plume = mix(plume, flight, fillw(wing, 0.15));
  vec2 toe = vec2(abs(abs(p.x) - 0.14) - 0.037, p.y - 0.005);
  float claw = owlOval(toe, vec2(0.032, 0.066));
  shell = min(shell, claw);
  plume = mix(plume, c2, fillw(claw, 0.06));

  // The shoulders stay fixed. The near cheek widens as the far eye goes round the rim.
  vec2 h = p - vec2(0.047 * yaw, 0.756 + breath - 0.31 * nod);
  h.y /= 1.0 - 0.17 * nod;
  h.y += 0.085 * h.x * yaw;
  vec2 ear = vec2(abs(h.x), h.y);
  float hood = owlOval(h, vec2(0.455 - 0.03 * abs(yaw), 0.385));
  float crest = max(abs(ear.x - 0.321 - 0.24 * ear.y) - (0.12 - 0.265 * ear.y / p_tufts), 0.105 - ear.y);
  hood = min(hood, crest);
  vec3 head = mix(c1 * 0.46, c0, smoothstep(-0.36, 0.41, h.y));
  float rim = abs(hood + 0.053) - 0.014;
  head = mix(head, c2, fillw(max(rim, 0.14 - ear.y), 0.06));
  float turn = abs(yaw);
  vec2 face = h - vec2(0.247 * yaw, -0.013 - 0.088 * nod);
  float faceD = 10.0;
  for (int j = 0; j < 2; j++) {
    float s = float(j) * 2.0 - 1.0;
    float farSide = max(0.0, yaw * s);
    float squash = 1.0 - 0.85 * farSide * farSide;
    float visible = 1.0 - smoothstep(0.60, 0.84, farSide);
    vec2 e = face - vec2(s * (0.177 - 0.054 * turn), 0.012 + 0.024 * yaw * s);
    e.x /= squash;
    float cheek = owlOval(e + vec2(0.0, 0.036), vec2(0.209, 0.248));
    faceD = min(faceD, cheek);
    head = mix(head, mix(c0, c2, 0.66), visible * fillw(cheek, 0.2));
    e /= p_eyes;
    e.y += (1.0 - p_lid) * (0.028 - 1.65 * e.x * e.x);
    float socket = length(vec2(e.x, e.y / (0.115 + 0.885 * p_lid))) - 0.15;
    vec3 iris = c1 * 0.16;
    vec2 eye = vec2(e.x, e.y / max(0.06, p_lid));
    float disc = length(eye) - 0.125;
    iris = mix(iris, c2, fillw(disc, 0.12));
    vec2 pupil = eye - vec2(0.035 * p_gaze, -0.012 * nod);
    iris = mix(iris, c1 * 0.09, fillw(length(pupil) - 0.079, 0.08));
    iris = mix(iris, c0 * 1.6, fillw(length(pupil - vec2(-0.029, 0.038)) - 0.027, 0.03));
    iris = mix(c1 * 0.16, iris, smoothstep(0.1, 0.45, p_lid));
    head = mix(head, iris, visible * fillw(socket, 0.15));
  }
  vec2 bill = face - vec2(0.142 * yaw, -0.115 + 0.031 * turn);
  bill.x += yaw * bill.y * 0.72;
  float beak = max(abs(bill.x) - 0.052 - 0.48 * bill.y, abs(bill.y) - 0.105);
  float edge = max(beak, length(bill - vec2(0.0, -0.027)) - 0.123);
  faceD = min(faceD, edge);
  head = mix(head, c1 * 0.26, fillw(edge - 0.017, 0.085));
  head = mix(head, c2, fillw(edge, 0.08));
  hood = min(hood, edge);
  plume = mix(plume, head, fillw(hood, 0.34));
  shell = min(shell, hood);
  // Four depth slices of one drawing: body, tail and gripping toes form the middle, the folded wings
  // wrap just in front of the flanks, then the head with its ear tufts, and the facial disc with eyes
  // and beak proudest at the front.
  float owner = faceD < 0.0 ? 3.0 : hood < 0.0 ? 2.0 : (wing < 0.0 && claw >= 0.0) ? 1.0 : 0.0;
  if (p_part > -0.5 && abs(owner - p_part) > 0.5) return vec4(0.0);
  float d = shell * p_span;
  return vec4(inked(plume, d * 2.2), fillw(d, 0.18 * p_span));
}`,
});

export const owlBough = defineShape({
  name: 'owl-bough',
  about: 'A slender forked perch with a pale upper edge and paired leaves.',
  params: { reach: 0.84 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x / p_reach, uv.y + 0.558);
  float bark = p.y + 0.065 * p.x * p.x - 0.014 * p.x;
  float limb = max(abs(bark) - (0.043 - 0.023 * p.x), abs(p.x) - 0.97);
  vec2 twig = p - vec2(0.73, -0.013);
  float fork = max(abs(twig.y - 0.94 * twig.x) * 0.72 - 0.015, abs(twig.x - 0.078) - 0.093);
  vec2 a = p - vec2(0.9, 0.168);
  vec2 b = p - vec2(0.777, 0.161);
  float leaf = min(abs(a.x) * 0.45 + abs(a.y - a.x * 0.38) - 0.05,
                   abs(b.y) * 0.43 + abs(b.x + b.y * 0.25) - 0.044);
  float d = min(leaf, min(limb, fork));
  vec3 wood = mix(c1 * 0.56, c0, smoothstep(-0.035, 0.026, bark));
  wood = mix(wood, c2, fillw(leaf, 0.08));
  return vec4(inked(wood, 3.0 * d), fillw(d, 0.09));
}`,
});

export const owlNight = defineShape({
  name: 'owl-night',
  about: 'A cut crescent and scattered four-point stars above the perch.',
  params: { moon: 0.19, shine: 1, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(-0.686, 0.622);
  float moon = max(length(q) - p_moon, p_moon * 0.91 - length(q - vec2(0.47, 0.24) * p_moon));
  float d = 2.0;
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    vec2 pos = vec2(0.6 + 0.19 * sin(n * 2.22), 0.68 - n * 0.183);
    if (i == 3) pos = vec2(-0.774, 0.13);
    if (i == 4) pos = vec2(-0.55, -0.105);
    vec2 v = abs(uv - pos);
    float r = (0.041 + 0.014 * cos(n * 3.0 + p_drift + PLAY * 6.283)) * p_shine;
    d = min(d, min(v.x, v.y) + 0.22 * max(v.x, v.y) - r * 0.31);
  }
  vec3 tone = mix(c0, c1, smoothstep(-p_moon, p_moon, q.y));
  return vec4(inked(mix(tone, c2, fillw(d, 0.04)), moon * 3.0), fillw(min(moon, d), 0.055));
}`,
});
