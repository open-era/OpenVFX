import { defineShape } from '../core/define.ts';

// Fold the pitch circle into one tooth and one spoke. Both wheels use the same tooth module.
export const dustCog = defineShape({
  name: 'dust-cog',
  about: 'A bevelled spur wheel with open spokes, a keyed bearing and a raised timing mark.',
  params: { angle: 0, teeth: 12, spoke: 0.074, hub: 0.27 },
  glsl: `float cogCut(vec2 q) {
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001) - p_angle;
  float pitch = 6.2831853 / p_teeth;
  float b = mod(a + 0.5 * pitch, pitch) - 0.5 * pitch;
  float moduleSize = 12.0 / p_teeth;
  float root = 0.78 - 0.1 * moduleSize;
  float side = abs(r * sin(b)) + 0.24 * (r - 0.78) - 0.092 * moduleSize;
  float tip = r * cos(b) - 0.78 - 0.082 * moduleSize;
  float rim = min(r - root, max(max(side, tip), (side + tip + 0.022) * 0.707));
  float slot = mod(a + pitch, 2.0 * pitch) - pitch;
  float bar = abs(r * sin(slot)) - p_spoke - 0.055 * (0.49 - r);
  float opening = min(min(r - p_hub, root - 0.153 - r), bar);
  return max(max(rim, opening), 0.107 - r);
}
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.032);
  float face = cogCut(q);
  float back = cogCut(q + vec2(0.0, 0.067));
  float d = min(face, back);
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001) - p_angle;
  float key = fillw(max(abs(r - 0.448) - 0.153, abs(a - 6.2831853 * floor(a / 6.2831853 + 0.5)) * r - 0.074), 0.12);
  float lip = fillw(abs(r - p_hub + 0.036) - 0.033, 0.09);
  float cut = fillw(abs(r - (0.67 - 1.2 / p_teeth)) - 0.016, 0.06);
  float shine = smoothstep(-0.46, 0.55, q.y - 0.48 * q.x);
  vec3 metal = mix(c1, c0, 0.42 + 0.58 * shine);
  metal = mix(metal, c1, max(cut, fillw(r - p_hub, 0.15)));
  metal = mix(metal, c2, max(lip, key));
  float bevel = fillw(face + 0.046, 0.09);
  vec3 front = mix(mix(c1, c2, shine), metal, bevel);
  return vec4(inked(mix(c1 * 0.59, front, fillw(face, 0.12)), d * 1.65), fillw(d, 0.16));
}`,
});
