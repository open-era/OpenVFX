import { defineShape } from '../core/define.ts';

export const mossRabbit = defineShape({
  name: 'moss-rabbit',
  about: 'A seated rabbit with cushion moss, slanted leaf ears, a twitching nose and paired forepaws.',
  params: { spread: 0.41, height: 0.65, width: 0.16, tufts: 1, blink: 1, sniff: 0, breath: 0, seed: 0 },
  glsl: `float oval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 f = q - vec2(0.0, p_breath);
  vec2 grain = uv * 15.0 + vec2(p_seed * 13.0, 4.8);
  float cushion = vnoise(grain);
  float nap = p_tufts * (0.05 * (cushion - 0.5) + 0.012 * (vnoise(grain * 3.2) - 0.5));
  float h = p_height * (uv.x < 0.0 ? 0.94 : 1.0);
  float t = (q.y - 0.12) / h;
  vec2 ear = vec2(q.x - 0.16 - t * p_spread, (t - 0.5) * h);
  float leaf = oval(ear, vec2(p_width, h * 0.5));
  float inset = oval(ear, vec2(p_width * 0.53, h * 0.365));
  float rump = oval(q - vec2(0.0, -0.47), vec2(0.367, 0.35));
  float haunch = oval(q - vec2(0.313, -0.585), vec2(0.187, 0.201));
  float foot = oval(q - vec2(0.312, -0.754), vec2(0.164, 0.089));
  float paw = oval(q - vec2(0.128, -0.619), vec2(0.091, 0.186));
  float face = min(oval(f - vec2(0.0, -0.032), vec2(0.415, 0.345)),
                   oval(f - vec2(0.228, -0.135), vec2(0.221, 0.185)));
  float body = min(min(rump, haunch), min(foot, paw));
  float d = min(min(leaf, face), body) - nap;
  float shade = 1.0 - smoothstep(-0.04, 0.03, -d - 0.073 - uv.x * 0.14 + nap);
  vec3 moss = mix(c0, c1, 0.9 * shade);
  vec3 paint = mix(moss, c2, 0.94 * fillw(inset + nap * 0.45, 0.11));
  float bib = oval(q - vec2(0.0, -0.455), vec2(0.24, 0.212));
  float belly = min(bib, foot);
  paint = mix(paint, mix(c0,c2,0.62), fillw(belly - nap, 0.13));
  paint = mix(paint, c1 * 0.38, fillw(paw - 0.013, 0.07));
  paint = mix(paint, mix(c0,c2,0.25), fillw(paw, 0.07));
  paint = mix(paint, c1 * 0.34, fillw(face - nap - 0.019, 0.14));
  paint = mix(paint, moss, fillw(face - nap, 0.12));
  // Little cushions catch the light across the crown and shoulders.
  float coat = max(smoothstep(0.018, 0.12, f.y), smoothstep(0.26, 0.38, q.x));
  float tips = smoothstep(0.58, 0.69, cushion) * max(coat, smoothstep(-0.17, -0.02, d));
  float flecks = smoothstep(0.62, 0.76, vnoise(grain * 2.3)) * coat;
  paint = mix(paint, mix(c0, c2, 0.49), tips * 0.88);
  paint = mix(paint, c1 * 0.54, flecks * 0.43);
  vec2 cheek = f - vec2(0.085, -0.167 + p_sniff);
  float muzzle = oval(cheek, vec2(0.125, 0.093));
  paint = mix(paint, mix(c0,c2,0.64), fillw(muzzle, 0.09));
  vec2 eye = f - vec2(0.208, -0.065);
  float lid = oval(eye, vec2(0.046, 0.012 + 0.052 * p_blink));
  paint = mix(paint, c1 * 0.12, fillw(lid, 0.045));
  paint = mix(paint, c2, p_blink * fillw(length(eye - vec2(-0.012, 0.023)) - 0.016, 0.026));
  vec2 nose = f - vec2(0.0, -0.133 + p_sniff);
  float button = max(nose.y - 0.019, nose.x * 0.78 - nose.y - 0.028);
  float smile = max(abs(length(nose - vec2(0.045, -0.009)) - 0.05) - 0.008, nose.y + 0.024);
  paint = mix(paint, c1 * 0.19, fillw(min(button, smile), 0.03));
  return vec4(inked(paint, d * 2.7), fillw(d, 0.115));
}`,
});

export const earDew = defineShape({
  name: 'moss-rabbit-dew',
  about: 'A bead elongates below its attachment point, narrowing to a thread above the drop.',
  params: { pull: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.39 * p_pull);
  float bead = length(q * vec2(1.0, 0.84)) - 0.43;
  float neck = max(abs(q.x) - mix(0.32, 0.055, smoothstep(0.15, 0.82, q.y)), q.y - 0.49 - 0.39 * p_pull);
  float d = min(bead, max(neck, -q.y));
  vec3 tint = mix(mix(c0 * 0.62, c1, 0.12), c0, smoothstep(-0.43, 0.19, q.y));
  tint = mix(tint, c2, fillw(length(q - vec2(-0.15, 0.13)) - 0.12, 0.13));
  return vec4(inked(tint, d), fillw(d, 0.48));
}`,
});
