import { defineShape } from '../core/index.ts';

// Each rank shares one ground layer. In the flat drawing the feet sit below the centres.
export const beadContacts = defineShape({
  name: 'bead-contacts', about: 'Paired pools of transmitted light under a row of glass beads.',
  params: { x0: 0, x1: 0, x2: 0, x3: 0, r0: 0, r1: 0, r2: 0, r3: 0, span: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec4 centres = vec4(p_x0, p_x1, p_x2, p_x3);
  vec4 radii = vec4(p_r0, p_r1, p_r2, p_r3);
  vec4 result = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    float r = radii[i];
    vec2 q = (uv * SIZE - vec2(centres[i], 0.0)) / max(r, 0.0001);
#ifdef SHADER_TYPE
    q.y *= 0.48;
#else
    q.y += 0.89;
#endif
    q.x = (q.x - 0.14) / max(0.001, 0.98 * p_span);
    float d = length(vec2(q.x, q.y / 0.165)) - 1.0;
    float a = fillw(d * 0.165, 0.16) * step(0.0001, r);
    if (a > result.a) result = vec4(mix(c0, c1, clamp(q.x, 0.0, 1.0)), a);
  }
  return result;
}`,
});

// The bore turns with the bead, while the softbox and the light focused on the floor stay put.
export const rollingBead = defineShape({
  name: 'rolling-bead',
  about: 'A drilled glass sphere with a turning bore, a pool of transmitted light and a curved reflection.',
  params: { turn: 0, bore: 0.2, shine: 1, layer: 0, glass: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.14;
  float r = length(q);
  float d = (r - 1.0) / 1.14;
  if (p_layer > 1.5) {
    vec2 a = rot2(-0.58) * (q - vec2(-0.36, 0.51));
    float spot = length(a * vec2(0.64, 1.3)) - 0.155 * p_shine;
    float pin = length(q - vec2(-0.64, 0.16)) - 0.072 * p_shine;
    float arc = max(abs(r - 0.84) - 0.036 * p_shine, abs(q.x + 0.28) - 0.29);
    arc = max(arc, 0.57 - q.y);
    return vec4(c0, fillw(min(spot, min(pin, arc)), 0.085));
  }
  float z = sqrt(max(0.0, 1.0 - r*r));
  float sky = smoothstep(-0.38, 0.18, 0.8*q.y - 0.55*q.x + 0.08*z);
  vec3 body = mix(c1 * 0.90, c0, 0.12 + 0.85 * sky);
  float lens = length((q - vec2(0.24, -0.48)) * vec2(0.86, 1.16));
  float focus = (1.0 - smoothstep(0.1, 0.63, lens)) * smoothstep(0.04, 0.4, z);
  body = mix(body, c2, focus);
  body = mix(body, c1 * 0.48, smoothstep(0.76, 0.96, r));
  body = mix(body, c2, stroke(r - 0.92, 0.05) * (0.44 + 0.5 * p_glass));
  vec2 local = rot2(p_turn) * q;
  vec2 hole = (local - vec2(0.43, 0.0)) * vec2(1.13, 1.0);
  float lip = length(hole) - p_bore;
#ifdef SHADER_TYPE
  // Intersect the visible glass hemisphere with a rotating cylinder through the centre.
  vec3 axis = mat3(viewMatrix) * vec3(0.43 * cos(p_turn), 0.43 * sin(p_turn), sqrt(1.0 - 0.43 * 0.43));
  vec3 surface = vec3(q, z);
  vec3 radial = surface - axis * dot(surface, axis);
  lip = length(radial) - p_bore;
  hole.x = dot(radial.xz, vec2(axis.z, -axis.x)) / max(length(axis.xz), 0.00001);
#endif
  body = mix(body, c1 * 0.55, fillw(lip - 0.078, 0.16));
  body = mix(body, c2, fillw(lip - 0.058, 0.12));
  body = mix(body, mix(c1 * 0.21, c0 * 0.56, smoothstep(-p_bore, p_bore, hole.x)), fillw(lip, 0.14));
  float window = smoothstep(0.08, 0.46, z) * (1.0 - focus) * smoothstep(0.0, 0.12, lip);
  return vec4(inked(body, d), fillw(d, 0.3) * (1.0 - p_glass * window * 0.46));
}`,
});
