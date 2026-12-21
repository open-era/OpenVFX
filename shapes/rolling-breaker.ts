import { defineShape } from '../core/define.ts';

/** Cross-section of a breaker. The two banks of the rising sheet become the
 * outside and inside edges of a narrowing lip as it rolls past vertical. */
export const rollingBreaker = defineShape({
  name: 'rolling-breaker',
  about: 'A hollow curling wave with combed currents and a scalloped cap of foam.',
  params: { turn: 3.6, foam: 1, phase: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, 0.50 + 0.57 * uv.y);
  float y = clamp(q.y / 0.60, 0.0, 1.0);
  float back = -0.18 - 0.75 * (1.0 - pow(y, 0.55));
  float face = 0.14 + 0.73 * (1.0 - pow(y, 0.32));
  float bed = 0.018 + 0.025 * sin(6.0*q.x + p_phase + p_drift) + 0.035*q.x*q.x;
  float stem = max(max(back - q.x, q.x - face), max(q.y - 0.60, bed - q.y));

  vec2 v = (q - vec2(0.315, 0.60)) / vec2(0.335, 0.265);
  float a = atan(v.y, -v.x + 0.00001);
  if (a < -1.57) a += 6.283185;
  float t = clamp(a, 0.0, p_turn);
  float f = t / p_turn;
  float r = 1.0 - 0.22 * f*f;
  vec2 axis = vec2(-cos(t), sin(t));
  float rip = sin(t*8.0 + p_phase - p_drift) + 0.55*sin(t*17.0 - 1.7*p_drift);
  float froth = smoothstep(0.15, 0.52, f) * (0.049 + 0.025*rip) * p_foam;
  float thick = 0.16 - 0.105*f + 0.40*froth;
  float lip = length((v - axis*r)*vec2(0.335, 0.265)) - thick;
  float d = min(stem, lip);
  float outer = (length(v) - r) * 0.30;
  float wall = (q.x - back) / (face - back);
  float across = mix(wall, 0.5 - outer/(2.0*thick), smoothstep(0.53, 0.65, q.y));
  float travel = y + t*0.55 - p_drift*0.17;
  float comb = across + 0.032*sin(travel*7.0 + p_phase) + 0.014*sin(15.0*travel);
  float lines = smoothstep(0.81, 0.99, sin(comb*24.0 + p_phase + 1.7*sin(travel*2.0)));
  float shine = smoothstep(0.14, 0.85, q.y + 0.14*sin(11.0*comb + travel));
  vec3 col = mix(c1, c0, clamp(0.10 + 0.72*shine + 0.24*lines, 0.0, 1.0));
  float cap = smoothstep(0.055, 0.14, froth*1.8 + outer + 0.11*f*f);
  float lace = smoothstep(0.78, 0.99, sin(32.0*q.x + 8.0*q.y + p_phase - p_drift));
  float fringe = 1.0 - smoothstep(0.015, 0.055, q.y - bed - 0.018*lace);
  col = mix(col, c2, max(fringe, max(0.40*lines*shine, cap*smoothstep(0.06, 0.35, f))));
  return vec4(inked(col, 2.1*d), fillw(d, 0.14));
}`,
});
