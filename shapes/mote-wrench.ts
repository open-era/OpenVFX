import { defineShape } from '../core/define.ts';

/** Five independently timed bead paths share a quad and a palette. */
export const orbitBeads = defineShape({
  name: 'wrench-beads',
  about: 'A handful of orbiting lights with small hot centers and a soft falloff.',
  params: { x0: 0, y0: 0, r0: 0, x1: 0, y1: 0, r1: 0, x2: 0, y2: 0, r2: 0,
    x3: 0, y3: 0, r3: 0, x4: 0, y4: 0, r4: 0 },
  glsl: `float beadDist(vec2 uv, float x, float y, float r) {
  return r < 0.0001 ? 10.0 : length(uv - vec2(x,y)) / max(0.0001, r);
}
vec4 shape(vec2 uv) {
  float a = min(beadDist(uv,p_x0,p_y0,p_r0), beadDist(uv,p_x3,p_y3,p_r3));
  float b = min(beadDist(uv,p_x1,p_y1,p_r1), beadDist(uv,p_x4,p_y4,p_r4));
  float c = beadDist(uv,p_x2,p_y2,p_r2);
  float nearest = min(a,min(b,c));
  vec3 tint = nearest == a ? c0 : (nearest == b ? c1 : c2);
  float d = nearest - 0.73;
  float alpha = max(fillw(d,0.24), EDGE * 0.62 * halo(max(d,0.0),1.05));
  return vec4(inked(tint * (1.0 + 0.7 * (1.0 - smoothstep(0.0,0.6,nearest))),d * 0.35),alpha);
}`,
});

/** A forged spanner. Its moving cut follows the last row of settling beads. */
export const moteWrench = defineShape({
  name: 'mote-wrench',
  about: 'An open wrench with a hexagonal bite, ring end and recessed handle.',
  params: { angle: 0.72, edge: 1, shine: -2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 axis = vec2(cos(p_angle), sin(p_angle));
  vec2 q = vec2(dot(uv, axis), dot(uv, vec2(-axis.y, axis.x)));
  float eye = length(q + vec2(0.70, 0.0));
  vec2 h = q - vec2(0.57, 0.0);
  float bite = max(abs(h.y) - 0.166, 0.5 * abs(h.y) - 0.134 - h.x);
  float jaw = max(length(h) - 0.318, -bite);
  float shaft = length(q - vec2(clamp(q.x, -0.69, 0.49), 0.0)) - 0.11;
  float body = max(min(min(jaw, shaft), eye - 0.192), 0.092 - eye);
  body = max(body, -bite);
  float d = max(body, q.x - p_edge);
  float slot = length(q - vec2(clamp(q.x, -0.44, 0.19), 0.0)) - 0.045;
  float bevel = smoothstep(-0.053, -0.02, body);
  vec3 steel = mix(c0, c1, 0.24 + 0.6 * smoothstep(-0.19, 0.15, q.y));
  steel = mix(steel, c0, fillw(slot, 0.06));
  steel = mix(steel, c2, bevel * 0.83);
  float glint = 1.0 - smoothstep(0.012, 0.12, abs(q.x + 0.46 * q.y - p_shine));
  steel = mix(steel, c2, glint);
  return vec4(inked(steel, 2.8 * d), fillw(d, 0.16));
}`,
});
