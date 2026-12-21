import { defineShape } from '../core/define.ts';

// Both surfaces use the centre of the bend as their origin, with the eye above the left arm.
export const forgedHook = defineShape({
  name: 'forged-hook',
  about: 'A forged J with a rolled eye, a flattened collar and a tapered point.',
  params: { bend: 0.56, gauge: 0.127, eye: 0.23 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.8;
  float r = p_bend;
  float w = p_gauge;
  float angle = atan(-q.y, -q.x + 0.00001);
  float arm = clamp((angle - 1.55) / 1.59, 0.0, 1.0);
  float radial = length(q) - r;
  float under = abs(radial) - w * (1.0 - 0.39 * arm * arm);
  float shaft = -q.x - r;
  float tip = q.x - r + 0.14 * pow(clamp(q.y / 0.46, 0.0, 1.0), 2.0);
  float side = q.x < 0.0 ? shaft : tip;
  float tine = max(abs(tip) - w * 0.61 * (1.0 - q.y / 0.46), q.y - 0.46);
  float bar = max(abs(shaft) - w, q.y - (1.18 - p_eye));
  float d = q.y < 0.0 ? under : min(bar, tine);
  float face = q.y < 0.0 ? radial : side;
  vec2 eye = q - vec2(-r, 1.18);
  float loopD = abs(length(eye) - p_eye) - 0.68 * w;
  if (loopD < d) { d = loopD; face = (length(eye) - p_eye) / 0.68; }
  float bandY = 1.15 - p_eye;
  float band = max(abs(shaft) - 1.29 * w, abs(q.y - bandY) - 0.08) - 0.012;
  if (band < d) { d = band; face = shaft / 1.35; }
  float f = face / w;
  float facet = 0.23 + 0.62 * smoothstep(-0.8, 0.45, f);
  float polished = 1.0 - smoothstep(0.05, 0.22, abs(f - 0.39));
  float grain = vnoise(q * vec2(15.0, 23.0) + PLAY * 6.0);
  float bevel = smoothstep(0.0, 0.38, f) * (1.0 - smoothstep(0.72, 1.0, f));
  vec3 metal = mix(c0, c1, 0.58 * bevel) * (facet + 0.15 * grain);
  metal = mix(metal, c2, polished * (0.23 + 0.43 * grain));
  if (band < 0.0) { metal = mix(metal, c1, 0.72) * (0.5 + 0.6 * smoothstep(-0.05, 0.05, q.y - bandY)); }
  return vec4(inked(metal, d * 1.8), fillw(d / 1.8, 0.095));
}`,
});

export const waxRun = defineShape({
  name: 'hook-wax-run',
  about: 'Soft ridges of wax following the outside of a bend and pinching into a pendant drop.',
  params: { bend: 0.56, gauge: 0.127, thickness: 0.1, front: 0, bead: 0, drift: 0, reach: 0.23, start: 0.82 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.8;
  float r = p_bend;
  float w = p_thickness;
  float a = clamp(atan(-q.y, -q.x + 0.00001), 0.0, 1.7);
  float run = q.y > 0.0 ? p_start - q.y : p_start + a * r;
  float len = p_start + r * 1.57;
  float travel = p_front * len;
  float rib = sin(11.0 * run + p_drift);
  float wave = sin(20.0 * run - p_drift + rib);
  float side = q.y > 0.0 ? -q.x - r : length(q) - r;
  float off = side - p_gauge * (0.54 + 0.32 * run / len) - w * (0.18 * rib + 0.09 * wave);
  float wide = w * (0.80 + 0.13 * wave + 0.17 * rib + 0.50 * exp(-38.0 * run * run));
  float cap = max(-run, run - travel);
  float film = length(vec2(off, max(0.0, cap))) - wide;
  film = max(film, q.x - 0.065);
  float nose = length(vec2(off, run - travel)) - 1.12 * w;
  float d = min(film, max(nose, q.x - 0.085));
  float ridge = abs(off / w - 0.27);
  float root = -r - p_gauge;
  float dropY = root - p_reach * p_bead;
  vec2 bulb = q - vec2(0.0, dropY);
  float pear = length(bulb * vec2(1.0, 0.86)) - w * (0.42 + 0.69 * p_bead);
  float neck = max(abs(q.x) - w * (0.82 - 0.51 * p_bead), max(q.y - root, dropY - q.y));
  float drip = min(pear, neck);
  drip = max(drip, (0.89 - p_front) * 1.6);
  if (drip < d) { ridge = length((bulb - vec2(-0.03, 0.035)) * vec2(1.0, 0.68)) / w; }
  float join = max(0.0, 0.052 - abs(d - drip));
  d = min(d, drip) - join * join / 0.208;
  vec3 wax = mix(c1, c0, smoothstep(0.21, 0.74, -d / w));
  wax = mix(wax, c2, 0.82 * (1.0 - smoothstep(0.06, 0.42, ridge)));
  return vec4(inked(wax, d * 2.5), fillw(d / 1.8, 0.079));
}`,
});
