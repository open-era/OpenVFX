import { defineShape } from '../core/define.ts';

export const pulleyShade = defineShape({
  name: 'pulley-shade',
  about: 'A spoked overhead pulley wheel cast as a dark shadow flat on the floor, its arms turning.',
  params: { spokes: 5, spin: 0, hub: 0.4, arm0: 0.085, arm1: 0.06, shear: 0.12, ax: 1.007, fit: 0.78, soft: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_ax + p_shear * uv.y, -uv.y) / max(p_fit, 0.1);
  float r = length(q);
  float n = max(p_spokes, 2.0);
  float ta = 6.2831853 / n;
  float ang = atan(q.y, q.x) - p_spin;
  float sector = mod(ang + ta * 0.5, ta) - ta * 0.5;
  float along = cos(sector) * r;
  float across = sin(sector) * r;
  float halfW = p_arm0 + p_arm1 * clamp(along, 0.0, 1.0);
  float dArm = max(abs(across) - halfW, max(p_hub * 0.8 - along, r - 1.0));
  float dd = min(r - p_hub, dArm);
  if (EDGE < 0.2) {
    return vec4(c0, fillw(dd, 0.14));
  }
  float pen = halo(max(dd, 0.0), 0.1 + 0.24 * p_soft);
  return vec4(c0, max(fillw(dd, 0.16), pen * 0.42));
}`,
});

export const lampPool = defineShape({
  name: 'pulley-lamp-pool',
  about: 'A soft pool of overhead lamp light on the floor with faint spoke beams turning through it.',
  params: { beams: 5, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float n = max(p_beams, 2.0);
  float beams = 0.5 + 0.5 * cos((ang - p_turn) * n);
  beams = beams * beams;
  if (EDGE < 0.2) {
    vec3 solid = mix(c2, c1, step(r, 0.64));
    solid = mix(solid, c0, step(r, 0.38));
    solid = mix(solid, c1, 0.2 * beams * step(r, 0.86));
    return vec4(solid, fillw(r - 0.88, 0.16));
  }
  float body = 1.0 - smoothstep(0.35, 1.0, r);
  vec3 rgb = mix(c0, c2, smoothstep(0.25, 0.45, r));
  rgb = mix(rgb, c1, smoothstep(0.68, 0.96, r));
  rgb = mix(rgb, c0, 0.18 * beams * body);
  return vec4(rgb, clamp(body * (0.68 + 0.14 * beams), 0.0, 0.82));
}`,
});
