// A closed trail laid on the floor (a circle, or a rounded tray when n is raised) that catches fire at one angle.
// The flame runs both ways round it and meets itself on the far side. Everything is read in the box -1..1.
import { defineShape } from '../core/define.ts';

/** The loop of spirit trail: cold and dim until the fire reaches it, then hot at the front and cooling behind it. */
export const ignitionLoop = defineShape({
  name: 'ignition-loop',
  about: 'A thin closed loop (n 2 is a circle, higher a rounded tray) lit from the angle start: front 0..1 is how far each flame has run, age cools the burnt part.',
  params: { rad: 0.75, n: 2, start: 0, front: 0, width: 0.03, cold: 0.5, race: 1, ember: 0.5, age: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float th = atan(uv.y, uv.x);
  vec2 cs = max(abs(vec2(cos(th), sin(th))), vec2(1e-3));
  float rr = p_rad / pow(pow(cs.x, p_n) + pow(cs.y, p_n), 1.0 / p_n);
  float soft = smoothstep(0.1, 0.5, EDGE);
  float da = abs(mod(th - p_start + 3.14159265, 6.2831853) - 3.14159265);
  float front = p_front * 3.14159265;
  // Measure past the two tips along the trail. An angular step cut a straight wedge
  // through the entire glow, especially when the floor was viewed at a shallow angle.
  float past = max(da - front, 0.0) * rr;
  float tip = max(p_width, 0.5 * PIXEL);
  float lit = smoothstep(0.0, 0.012, p_front);
  float burned = (1.0 - smoothstep(0.0, tip * 2.0, past)) * lit;
  float since = max(front - da, 0.0) / 3.14159265 * p_race + p_age;
  float heat = lit * (0.12 + 0.88 * exp(-since * 2.2 / max(p_ember, 0.05)));
  float w = p_width * mix(mix(0.4, 0.7, soft), 1.0, burned);
  float across = abs(r - rr) * 0.85;
  float d = across - w;
  float a = fill(d);
  vec3 hot = mix(mix(c2, c0, smoothstep(0.0, 0.55, heat)), c1, smoothstep(0.55, 1.0, heat));
  vec3 col = mix(c2, hot, burned);
  a *= mix(1.0, mix(p_cold, 1.0, burned), soft);
  float cap = max(length(vec2(across, past)) - p_width, 0.0);
  a = max(a, soft * 0.6 * heat * exp(-cap / (p_width * 0.9 + 0.008)) * (1.0 - smoothstep(0.0, 6.0 * p_width + 0.05, cap)));
  return vec4(col, a);
}`,
});
