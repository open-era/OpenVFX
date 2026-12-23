import { defineShape } from '../core/define.ts';

/** A round rubbery pellicle: raised dome shading, a thick rolled rim and faint growth rings. */
export const teaPellicle = defineShape({
  name: 'tea-pellicle',
  about: 'A round rubbery culture disc with a thick glossy rim and faint concentric growth rings.',
  params: { radius: 0.86, rings: 1, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + 0.045 * sin(3.0 * ang + 1.7) + 0.03 * sin(5.0 * ang - 0.6);
  float edge = p_radius * wob;
  float d = r - edge;
  float k = clamp(r / edge, 0.0, 1.0);
  float dome = sqrt(max(0.0, 1.0 - k * k));
  vec3 col = mix(c2, c0, 0.28 + 0.72 * clamp(dome, 0.0, 1.0));
  float rim = smoothstep(0.72, 0.9, k);
  col = mix(col, c2, rim * 0.72);
  float rimLight = smoothstep(0.84, 0.95, k) * smoothstep(-0.2, 0.9, uv.y / max(edge, 0.001));
  col = mix(col, c1, rimLight * 0.5 * p_sheen);
  float rings = sin(k * 19.0 + 0.8 * sin(ang * 2.0)) * 0.5 + 0.5;
  col = mix(col, c2, smoothstep(0.76, 1.0, rings) * 0.28 * p_rings * (1.0 - rim));
  vec2 gl = uv - vec2(-0.3, 0.34);
  float glint = (1.0 - smoothstep(0.04, 0.24, length(gl * vec2(1.0, 1.35))));
  col = mix(col, c1, glint * 0.85 * p_sheen);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A shallow puddle of tea: darker meniscus rim, soft wet sheen and spreading ripple rings. */
export const teaPool = defineShape({
  name: 'tea-pool',
  about: 'A shallow puddle of tea with a darker rim, a soft sheen and spreading ripple rings.',
  params: { radius: 0.86, ring: 0, phase: 0, sheen: 1, wobble: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + p_wobble * (0.06 * sin(3.0 * ang + p_phase) + 0.04 * sin(5.0 * ang - 1.7 * p_phase + 1.1));
  float edge = p_radius * wob;
  float d = r - edge;
  float k = clamp(r / edge, 0.0, 1.0);
  vec3 col = mix(c0, c2, smoothstep(0.15, 1.0, k) * 0.6);
  float rim = smoothstep(0.86, 0.97, k);
  col = mix(col, c2, rim * 0.5);
  float ripple = sin((r - p_ring * 0.34) * 30.0 / max(edge, 0.001));
  col = mix(col, c1, smoothstep(0.78, 1.0, ripple) * (1.0 - rim) * 0.16 * smoothstep(0.12, 0.3, k));
  vec2 sh = uv - vec2(-0.26, 0.26);
  float sheen = (1.0 - smoothstep(0.08, 0.42, length(sh * vec2(1.0, 1.25))));
  col = mix(col, c1, sheen * 0.5 * p_sheen * (1.0 - rim));
  return vec4(inked(col, d), fill(d));
}`,
});
