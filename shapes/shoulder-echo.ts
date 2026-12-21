import { defineShape } from '../core/define.ts';

/** A tucked arm puts the shoulder, not a fist or the head, at the front of the charge. */
export const shoulderEcho = defineShape({
  name: 'shoulder-echo',
  about: 'A hunched profile behind a raised shoulder, torn into horizontal streamers at the back.',
  params: { pad: 1, hollow: 0, fray: 0, phase: 0 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float r, float tip) {
  vec2 axis = b - a;
  float s = clamp(dot(q - a, axis) / dot(axis, axis), 0.0, 1.0);
  return length(q - a - s * axis) - mix(r, tip, s);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y += 0.13 * q.x;
  vec2 h = q - vec2(0.015, 0.54);
  float skull = length(h * vec2(0.94, 1.0)) - 0.267;
  float jaw = limb(h, vec2(0.08,-0.03), vec2(0.177,-0.217), 0.176, 0.105);
  float face = min(skull, jaw);
  float visor = limb(h, vec2(-0.124,0.042), vec2(0.307,-0.041), 0.016, 0.081);
  float neck = limb(q, vec2(-0.31,0.17), vec2(-0.069,0.408), 0.188, 0.155);
  float back = limb(q, vec2(-0.8,-0.39), vec2(-0.165,0.011), 0.305, 0.392);
  float torso = min(back, neck);
  float arm = limb(q, vec2(-0.205,-0.493), vec2(0.337,-0.032), 0.183, 0.275);
  float cuff = limb(q, vec2(-0.162,-0.53), vec2(0.389,-0.517), 0.156, 0.116);
  vec2 local = q - vec2(0.323,0.031);
  float cap = length(local * vec2(0.94,1.09)) - 0.373 * p_pad;
  cap = max(cap, -local.y - 0.18 * p_pad - 0.24 * local.x);
  float mass = min(min(torso,face), min(min(arm,cuff),cap));
  float t = uv.y * 19.0 + p_phase;
  float tear = 0.085 * sin(t) + 0.05 * sin(2.6*t);
  float trim = -0.71 + tear + 0.29*abs(uv.y) - uv.x + p_fray*(1.76 + 0.13*sin(t*1.6));
  float d = max(mass, trim);
  float seam = min(abs(cap), max(abs(arm),q.y + 0.19));
  float interior = min(abs(mass),seam);
  float shell = max(d, interior - 0.079);
  d = mix(d, shell, p_hollow);
  vec3 paint = mix(c1,c0,0.28 + 0.28*q.y);
  paint = mix(paint,c0,fillw(face,0.3));
  paint = mix(paint,c1,fillw(visor,0.1) * fillw(face,0.24));
  paint = mix(paint,c2,fillw(visor+0.023,0.08) * fillw(face,0.24));
  paint = mix(paint,c0,fillw(cuff,0.25));
  paint = mix(paint,c1,fillw(arm,0.4));
  paint = mix(paint,c0,fillw(arm+0.065,0.34));
  paint = mix(paint,c1,fillw(cap-0.041,0.34));
  paint = mix(paint,c2,fillw(cap,0.4));
  float inset = length((local + vec2(0.052,0.068))*vec2(0.94,1.09)) - 0.325 * p_pad;
  paint = mix(paint,c0,fillw(max(inset,cap+0.036),0.35));
  paint = mix(paint,c1,fillw(max(inset+0.113,cap+0.084),0.28));
  paint = mix(paint,c2,fillw(abs(mass)-0.034,0.1));
  paint = mix(paint,c2,fillw(abs(trim)-0.035,0.12));
  return vec4(inked(paint, d*1.95), fillw(d,0.33));
}`,
});
