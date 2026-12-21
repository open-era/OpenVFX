import { defineShape } from '../core/define.ts';

// The two electrodes, the live discharge and its retinal print share a silhouette.
export const phosphorTubes = defineShape({
  name: 'phosphor-tubes',
  about: 'Twin fluorescent tubes with hot electrodes and a split-colour residual image.',
  params: { charge: 1, residue: 0, wear: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = abs(uv.y) - 0.31;
  float grain = vnoise(vec2(uv.x * 14.0 + p_phase, sign(uv.y) + p_phase));
  float end = 0.795 - p_wear * (0.19 + 0.09 * sin(p_phase + 3.0 * uv.y));
  end *= 1.0 - smoothstep(0.29, 0.89, p_wear) * (1.0 - EDGE);
  float r = 0.177 * p_charge * (1.0 - p_wear * (0.22 + 0.54 * grain));
  r = max(r, min(PIXEL * 0.57, 0.12));
  float d = length(vec2(max(0.0, x - end) * ASPECT, y)) - r;
  float band = abs(y + 0.028) / max(0.001, r);
  float cathode = smoothstep(0.62, 0.79, x + 0.026 * grain);
  vec3 glass = mix(c0, c1, smoothstep(0.22, 0.94, band));
  glass = mix(glass, c2, cathode * 0.87);
  vec3 printColor = mix(c1, c2, smoothstep(-0.09, 0.07, y * sign(uv.y)));
  printColor = mix(printColor, c0, smoothstep(0.5, 0.95, band));
  vec3 rgb = mix(glass, printColor, p_residue);
  float edge = fillw(d, 0.18);
  float haze = EDGE * halo(max(d, 0.0), 0.22) * (0.32 + 0.1 * p_residue);
  return vec4(inked(rgb, d), max(edge, haze));
}`,
});

export const phosphorSockets = defineShape({
  name: 'phosphor-sockets',
  about: 'Ribbed end ferrules, paired contacts and the dim glass left between them.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = abs(abs(uv.y) - 0.31);
  vec2 q = vec2((abs(x - 0.882) - 0.044) * ASPECT, y - 0.183);
  float cap = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.042;
  float pin = max((abs(x - 0.956) - 0.029) * ASPECT, abs(y - 0.085) - 0.034);
  float glass = max((x - 0.843) * ASPECT, y - mix(0.064, 0.143, EDGE));
  float d = min(min(cap, pin), glass);
  float ridge = smoothstep(0.013, 0.027, abs(x - 0.865));
  vec3 metal = mix(c2, c1, ridge * (0.48 + 0.5 * smoothstep(0.11, 0.2, y)));
  vec3 shade = mix(c0, c1, 0.48 * smoothstep(0.07, 0.175, y));
  vec3 rgb = mix(shade, metal, step(cap, 0.0));
  return vec4(inked(mix(rgb, c2, step(pin, 0.0)), d), fillw(d, 0.15));
}`,
});

export const phosphorBloom = defineShape({
  name: 'phosphor-bloom',
  about: 'Soft envelope around the length of a pair of lit tubes.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = length(vec2(max(abs(uv.x) - 0.57, 0.0) * ASPECT, uv.y));
  float a = halo(d, 0.73) * (1.0 - smoothstep(0.74, 0.99, length(uv)));
  return vec4(mix(c0, c1, smoothstep(0.12, 0.73, d)), a);
}`,
});
