import { defineShape } from '../core/define.ts';

// The camera sees the end grain obliquely. Turn the planks in the disc's
// own plane, but leave the bevel light and the thickness facing the viewer.
export const timberCheek = defineShape({
  name: 'timber-cheek',
  about: 'A planked reel flange with a bored hub, pegs and a turned lip.',
  params: { angle: 0, bore: 0.17 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2((uv.x + 0.048) / 0.36, uv.y) / 0.88;
  vec2 side = q - vec2(clamp(q.x, 0.0, 0.28), 0.0);
  float d = length(side) - 1.0;
  float r = length(q);
  float co = cos(p_angle), sn = sin(p_angle);
  vec2 wood = vec2(q.x * co + q.y * sn, q.y * co - q.x * sn);
  float plank = floor(wood.y * 2.35 + 0.5);
  float seam = abs(wood.y * 2.35 - plank);
  float grain = wood.y * 34.0 + 1.8 * sin(wood.x * 4.0 + plank) + plank * 8.0;
  float knot = length((wood - vec2(0.46, 0.08)) * vec2(1.0, 2.4));
  float streak = sin(grain + 2.6 * exp(-knot * 4.0));
  vec3 face = mix(c1, c0, 0.55 + 0.14 * sin(plank * 8.0) + 0.11 * streak);
  face *= 0.87 + 0.16 * q.y - 0.12 * q.x;
  face = mix(face, c1 * 0.32, smoothstep(0.448, 0.49, seam));
  face = mix(face, c1 * 0.36, stroke(knot - 0.125, 0.028));
  face = mix(face, c1 * 0.35, stroke(r - 0.835, 0.044));
  face = mix(face, mix(c0, c2, 0.36), stroke(r - 0.917, 0.105));
  vec2 pin = abs(wood) - vec2(0.48, 0.46);
  face = mix(face, c1 * 0.29, fillw(length(pin) - 0.089, 0.1));
  face = mix(face, c2, fillw(length(pin) - 0.055, 0.07));
  face = mix(face, c1 * 0.42, fillw(r - p_bore - 0.16, 0.28));
  face = mix(face, c2, stroke(r - p_bore - 0.08, 0.095));
  face = mix(face, c1 * 0.16, fillw(r - p_bore, 0.16));
  vec3 edge = mix(c1, c0, 0.32 + 0.23 * uv.y) * (0.56 + 0.3 * uv.y);
  vec3 rgb = mix(edge, face, fillw(r - 0.99, 0.35));
  return vec4(inked(rgb, d * 0.72), fillw(d * 0.72, 0.45));
}`,
});

export const laidCoils = defineShape({
  name: 'laid-hemp-coils',
  about: 'Successive rope turns around a barrel, with a travelling diagonal lay.',
  params: { radius: 0.68, turns: 7, spin: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y / p_radius;
  float arc = sqrt(max(0.0, 1.0 - y * y));
  float x = uv.x - 0.36 * p_radius * arc;
  float phi = asin(clamp(y, -1.0, 1.0)) - p_spin;
  float turn = (x + 0.6) * p_turns / 1.20 + 0.16 * y;
  float t = fract(turn) - 0.5;
  float roundness = sqrt(max(0.0, 1.0 - 4.0 * t * t));
  float twist = sin(phi * 13.0 - 5.4 * t + floor(turn) * 1.6);
  float light = 0.48 + 0.25 * y + 0.16 * arc;
  float notch = 0.023 * (1.0 - roundness);
  float d = max(abs(x) - 0.615, abs(uv.y) - p_radius + notch);
  vec3 hemp = mix(c1 * 0.42, c0, roundness * (0.78 + 0.19 * twist));
  hemp = mix(hemp, c2, smoothstep(0.65, 0.99, twist) * roundness * 0.62);
  return vec4(inked(hemp * light, d), fillw(d, 0.32));
}`,
});
