import { defineShape } from '../core/define.ts';

// Both surfaces use the same shoreline so the water meets the undercut lip.
const shore = `
float pocket(vec2 q, float radius, float phase) {
  float scallop = sin(q.x * 21.0 + phase) * sin(q.y * 13.0 - phase)
                + 0.55 * sin(q.y * 24.0 + 7.0 * q.x);
  return length(q) - radius * (1.0 + 0.082 * scallop);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.59);
  float wave = sin(q.x * 17.0 + p_phase) * sin(q.y * 22.0) + 0.45 * sin(29.0 * q.x - 7.0 * q.y);
  float bank = length(q * vec2(1.0, 1.83)) - 0.87 + 0.049 * wave;
  float lake = min(pocket(q, p_middle, p_phase),
               min(pocket(q - vec2(-p_gap, 0.0767), p_left, p_phase + 2.0),
                   pocket(q - vec2( p_gap,-0.0531), p_right, p_phase - 1.0)));
`;
const shoreParams = { gap: 0.48, phase: 0, left: 0, middle: 0, right: 0 };

export const drift = defineShape({
  name: 'flower-thaw-drift', about: 'Scalloped snow shelf, thick at the near edge and wet at each root.',
  params: shoreParams,
  glsl: shore + `
  float edge = max(bank, -lake);
  float ledge = max(bank - min(0.0, q.y) * 0.27, -lake + max(0.0, q.y) * 0.24);
  float crust = smoothstep(-0.075, -0.018, ledge);
  float dimple = smoothstep(0.88, 1.28, wave) * 0.26;
  vec3 snow = mix(c0, c1, clamp(0.08 + crust * 0.78 + dimple, 0.0, 1.0));
  snow = mix(snow, c2, 0.65 * smoothstep(-0.036, 0.0, edge));
  return vec4(inked(snow, edge * 1.6), fillw(edge, 0.22));
}`,
});

export const runoff = defineShape({
  name: 'flower-thaw-runoff', about: 'Linked pools with ripples just inside the retreating snow line.',
  params: { ...shoreParams, ripple: 0 },
  glsl: shore + `
  float edge = max(bank + 0.024, lake - 0.014);
  float curl = abs(lake + 0.074 + 0.028 * sin(p_ripple + q.x * 9.0));
  float shine = (1.0 - smoothstep(0.005, 0.018, curl)) * smoothstep(0.1, 0.65, sin(q.x * 18.0 + q.y * 13.0));
  vec3 pool = mix(c0 * 0.63, c1, 0.22 + 0.59 * smoothstep(-0.13, 0.0, lake));
  return vec4(inked(mix(pool, c2, shine), edge * 2.0), fillw(edge, 0.16));
}`,
});

export const shoot = defineShape({
  name: 'flower-thaw-shoot', about: 'A curving stalk with two tapered, folded leaves.',
  params: { lean: 0, reach: 0.7 },
  glsl: `
float blade(vec2 q, float side, float lift) {
  float t = clamp(q.x * side / p_reach, 0.0, 1.0);
  float mid = lift * t + 0.09 * sin(t * 3.14159);
  return length(vec2(q.x - side * t * p_reach, q.y - mid)) - 0.172 * sin(t * 3.14159);
}
vec4 shape(vec2 uv) {
  vec2 local = uv * 1.26;
  float t = clamp((local.y + 0.90) / 1.80, 0.0, 1.0);
  vec2 q = vec2(local.x - p_lean * t * t, local.y);
  float stalk = length(vec2(q.x, q.y - 1.80 * t + 0.9)) - max(0.092, min(0.16, PIXEL * 0.84));
  float a = blade(q + vec2(0.0, 0.65), -1.0, 0.58);
  float b = blade(q + vec2(0.0, 0.49), 1.0, 0.73);
  float d = min(stalk, min(a, b));
  vec3 leaf = mix(c1, c0, smoothstep(-0.11, 0.035, d + 0.03 * sin(q.y * 16.0)));
  leaf = mix(leaf, c2, 0.42 * smoothstep(0.02, 0.12, q.y + 0.58 - abs(q.x) * 0.95));
  return vec4(inked(leaf, d * 2.3), fillw(d, 0.12));
}`,
});

export const corolla = defineShape({
  name: 'flower-thaw-corolla', about: 'Round petals with radial pleats and a ring of pollen on the eye.',
  params: { petals: 5, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float sector = 6.2831853 / p_petals;
  float a = mod(atan(uv.y, uv.x + 0.00001) + sector * 0.5, sector) - 0.5 * sector;
  vec2 petal = vec2(cos(a), sin(a)) * r;
  float thick = sin(0.5 * sector) * (0.52 + 0.23 * p_open);
  float d = (length((petal - vec2(0.49, 0.0)) / vec2(0.42, thick)) - 1.0) * thick;
  d = min(d, r - 0.33);
  float pleat = (1.0 - smoothstep(0.01, 0.07, abs(petal.y))) * (1.0 - smoothstep(0.35, 0.73, r));
  vec3 color = mix(c0, c1, 0.48 * pleat + 0.33 * smoothstep(0.55, 0.93, r));
  float eye = r - 0.255 - 0.018 * cos(2.0 * p_petals * a);
  color = mix(color, mix(c2, c1, 0.73 * smoothstep(0.12, 0.22, r)), fillw(eye, 0.12));
  return vec4(inked(color, d), fillw(d, 0.24));
}`,
});
