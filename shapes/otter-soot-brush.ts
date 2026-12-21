import { defineShape } from '../core/define.ts';

const curves = `
float oval(vec2 q, vec2 radii) {
  return (length(q / radii) - 1.0) * min(radii.x, radii.y);
}
float limb(vec2 q, vec2 a, vec2 b, float root, float tip) {
  vec2 v = b - a;
  float s = clamp(dot(q - a, v) / max(dot(v, v), 0.0001), 0.0, 1.0);
  return length(q - a - s * v) - mix(root, tip, s);
}`;

export const otterCoat = defineShape({
  name: 'otter-coat',
  about: 'A seated otter with a tapered curling tail, splayed toes and a pale, tufted bib.',
  params: { bib: 0.26, curl: 0.0 },
  glsl: `${curves}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float back = oval((uv + vec2(0., 0.29)) * vec2(1.0 + 0.26 * (uv.y + 0.28), 1.), vec2(0.39, 0.565));
  float haunch = oval(q - vec2(0.27, -0.595), vec2(0.197, 0.208));
  float toes = oval(q - vec2(0.279, -0.795), vec2(0.165, 0.089));
  float tail = 1.0;
  vec2 a = vec2(0.17, -0.65);
  for (int i = 1; i <= 7; i++) {
    float t = float(i) / 7.;
    vec2 b = vec2(0.17 + 0.75 * sin(1.67*t), -0.65 - 0.13*sin(3.6*t) + (0.27+p_curl)*t*t);
    tail = min(tail, limb(uv, a, b, 0.166 - 0.14*t, 0.146 - 0.14*t));
    a = b;
  }
  float d = min(min(back, tail), min(haunch, toes));
  vec3 fur = c1 * 0.49;
  fur = mix(fur, c1 * 0.77, fillw(haunch, 0.12));
  float bib = oval(uv + vec2(0., 0.194), vec2(p_bib, 0.48));
  bib += 0.014 * sin(uv.x * 66. + 5. * uv.y) * smoothstep(0.25, 0.56, -uv.y);
  vec3 coat = mix(c1, c0, 0.57 + 0.3 * uv.y - uv.x * 0.35);
  coat = mix(coat, mix(c2, c0, 0.2 + 0.24*uv.x), fillw(bib, 0.10));
  fur = mix(fur, coat, fillw(back, 0.15));
  float toesLine = abs(abs(q.x - 0.28) - 0.048) - 0.009;
  vec3 foot = mix(c1 * 0.74, c1 * 0.24, fillw(max(toesLine, uv.y + 0.785), 0.04));
  fur = mix(fur, foot, fillw(toes, 0.09));
  return vec4(inked(fur, d*1.95), fillw(d, 0.14));
}`,
});

export const otterFace = defineShape({
  name: 'otter-face',
  about: 'Low round ears, whisker pads and a wide nose on a blinking river otter.',
  params: { blink: 0, glance: 0 },
  glsl: `${curves}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 ear = q - vec2(0.634, 0.342);
  float ears = length(ear) - 0.152;
  float head = oval(vec2(q.x * (1. + uv.y*0.14), q.y), vec2(0.754, 0.626));
  float jaw = oval(q - vec2(0.26, -0.179), vec2(0.478, 0.405));
  float mask = min(head, jaw);
  float d = min(mask, ears);
  vec3 deep = c1 * 0.115;
  vec3 fur = mix(c1, c0, clamp(0.7 + 0.56*uv.y - 0.31*uv.x, 0., 1.));
  vec3 rgb = mix(c0, c1 * 0.4, fillw(ears + 0.068, 0.09));
  rgb = mix(rgb, fur, fillw(mask, 0.12));
  float pad = oval(q - vec2(0.178, -0.238), vec2(0.341, 0.22));
  float chin = oval(uv + vec2(0., 0.395), vec2(0.29, 0.174));
  rgb = mix(rgb, mix(c0, c2, 0.56), fillw(chin, 0.11));
  rgb = mix(rgb, mix(c0, c2, 0.86), fillw(pad, 0.10));
  vec2 eye = vec2(abs(uv.x - p_glance) - 0.349, uv.y - 0.083);
  float lid = mix(0.104, 0.021, p_blink);
  float pupil = oval(eye, vec2(0.079, lid));
  rgb = mix(rgb, deep, fillw(pupil, 0.06));
  float gleam = length(eye + vec2(0.02, -0.037)) - 0.031;
  rgb = mix(rgb, c2, fillw(gleam, 0.02) * (1.0-p_blink));
  float mouth = max(abs(length(q - vec2(0.102, -0.218)) - 0.104) - 0.014, uv.y + 0.24);
  mouth = min(mouth, limb(q, vec2(0., -0.15), vec2(0., -0.25), 0.017, 0.014));
  float nose = oval(vec2(uv.x*(1.-3.3*(uv.y+0.117)), uv.y+0.117), vec2(0.158, 0.096));
  nose = max(nose, uv.y - 0.01);
  rgb = mix(rgb, deep, fillw(min(mouth, nose), 0.04));
  rgb = mix(rgb, c2, fillw(oval(uv + vec2(0.052, 0.081), vec2(0.044, 0.014)), 0.03));
  float whiskers = 1.;
  for (int j = 0; j < 3; j++) {
    float k = float(j);
    whiskers = min(whiskers, limb(q, vec2(0.31 + 0.031*sin(4.*k), -0.178-0.066*k),
      vec2(0.96-0.06*k, -0.083-0.207*k), 0.016, 0.007));
  }
  rgb = mix(rgb, mix(deep, c2, smoothstep(0.43, 0.56, q.x)), fillw(whiskers, 0.036));
  return vec4(inked(rgb, d*2.1), max(fillw(d, 0.16), fillw(whiskers, 0.04)));
}`,
});

export const otterSmudge = defineShape({
  name: 'otter-smudge',
  about: 'Two broken charcoal smears with a combed edge advancing under each paw.',
  params: { left: 0, right: 0, grain: 20, seedOffset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float n = vnoise(uv*p_grain + p_seedOffset);
  float grit = vnoise(uv*p_grain*2.6 - p_seedOffset);
  float patchD = (length((q - vec2(0.165, -0.269)) / vec2(0.181, 0.267))-1.)*0.19;
  patchD += (n-0.5)*0.126 + (grit-0.5)*0.082;
  float wipe = mix(p_left, p_right, step(0., uv.x));
  float edge = 0.81*wipe - 0.10 - (0.54*q.x - uv.y*0.77) + 0.024*sin(89.*q.x) + 0.04*(grit-0.5);
  float d = max(patchD, edge);
  vec3 coal = mix(c0, c1*0.34, 0.35*grit + 0.22*n);
  return vec4(inked(coal, d*4.), fillw(d, 0.041));
}`,
});

export const otterPaw = defineShape({
  name: 'otter-paw',
  about: 'A foreleg reaching in from the shoulder with three rounded digits at the wiping edge.',
  params: { side: 1, x: 0.14, y: -0.08, paw: 0.105 },
  glsl: `${curves}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*p_side, uv.y);
  vec2 end = vec2(p_x, p_y);
  vec2 elbow = vec2(0.39 + 0.12*p_x, 0.56*p_y-0.078);
  float arm = min(limb(q, vec2(0.292, -0.054), elbow, 0.117, 0.10), limb(q, elbow, end, 0.101, 0.8*p_paw));
  vec2 rel = q - end;
  float hand = length(rel) - p_paw;
  for (int i = -1; i <= 1; i++) {
    float f = float(i);
    hand = min(hand, length(rel - p_paw*vec2(0.52*f - 0.22, -0.94+0.18*f*f)) - 0.37*p_paw);
  }
  float d = min(arm, hand);
  vec3 sleeve = mix(c1*0.52, c0, smoothstep(-0.10, 0.08, rel.y));
  vec3 fur = mix(sleeve, mix(c1, c2, 0.14), fillw(hand, 0.055));
  float crease = abs(abs(rel.x+0.22*p_paw) - p_paw*0.26) - 0.006;
  fur = mix(fur, c1*0.22, fillw(max(crease, rel.y+0.53*p_paw), 0.025));
  return vec4(inked(fur, d*2.65), fillw(d, 0.08));
}`,
});
