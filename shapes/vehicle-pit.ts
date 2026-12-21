// Shapes for a pit stop seen from above: the car, its four wheels and the signal light over it.
import { defineShape } from '../core/define.ts';

const OVER = `vec4 over(vec4 top, vec4 bot) {
  float a = top.a + bot.a * (1.0 - top.a);
  return vec4((top.rgb * top.a + bot.rgb * bot.a * (1.0 - top.a)) / max(a, 0.0001), a);
}
`;

/**
 * A single-seat race car from above, nose up the picture: a tapering body with a centre stripe and a cockpit, and a
 * wing at each end. The wheels are not part of it (see `pitWheels`). c0 is the livery, c1 the stripe and wings, c2 the cockpit
 * and wings.
 */
export const pitCar = defineShape({
  name: 'pit-car',
  about: 'A race car seen from above, nose up, without its wheels: body, stripe, cockpit and two wings (c0 livery, c1 stripe and wings, c2 cockpit).',
  params: { lit: 1 },
  glsl: `${OVER}vec4 shape(vec2 uv) {
  vec2 q = uv;
  float bw = 0.3;
  float bl = 0.78;
  float t = clamp(q.y / bl, -1.0, 1.0);
  float w = bw * mix(mix(0.75, 1.2, smoothstep(-0.9, -0.3, t)), 0.28, smoothstep(0.25, 0.85, t));
  float dBody = max(abs(q.x) - w, max(q.y - bl, -q.y - bl * 0.88));
  float dCock = max(abs(q.x) - 0.1, abs(q.y + 0.08) - 0.22);
  dCock = min(dCock, length(vec2(q.x * 1.3, q.y - 0.14)) - 0.1);
  float dFront = max(abs(q.x) - 0.66, abs(q.y - 0.82) - 0.045);
  float dRear = max(abs(q.x) - 0.5, abs(q.y + 0.8) - 0.065);
  float dStripe = max(abs(q.x) - 0.075, max(q.y - bl, -q.y - bl * 0.88));
  float aWings = max(fillw(dFront, 0.05), fillw(dRear, 0.06));
  float dWing = min(dFront, dRear);
  vec4 acc = vec4(inked(c1, dWing), aWings);
  vec3 bodyCol = inked(mix(c0, c2, 0.85 * smoothstep(-0.11, -0.06, dBody)), dBody);
  acc = over(vec4(bodyCol, fillw(dBody, 0.35)), acc);
  acc = over(vec4(c1, fillw(dStripe, 0.1) * fillw(dBody, 0.35)), acc);
  acc = over(vec4(inked(c2, dCock), fillw(dCock, 0.1)), acc);
  return acc;
}`,
});

/**
 * The car's wheels, up to four (front left, front right, rear left, rear right), each in its own place: `o0` to `o3`
 * are how far each has flown off its hub along the corner's diagonal (0 on the hub, 1 gone `far` away), `rot` the angle
 * the nuts and spokes have turned, `blur` how much of that turning is smeared, `trail` how much ghost trail a wheel
 * in flight drags behind it. c0 is the tyre, c1 the rim, c2 the nuts.
 */
export const pitWheels = defineShape({
  name: 'pit-wheels',
  about: 'Up to four wheels at the corners of a car: tyre, rim with spokes and five lug nuts, flying off along their diagonals with an optional ghost trail and spin blur.',
  params: { count: 4, hx: 0.34, hy: 0.28, rw: 0.1, lug: 0.5, far: 0.4, o0: 0, o1: 0, o2: 0, o3: 0, rot: 0, blur: 0, trail: 0 },
  glsl: `${OVER}vec4 shape(vec2 uv) {
  vec4 acc = vec4(0.0);
  float cell = 6.2831853 / 5.0;
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float on = step(fk + 0.5, p_count);
    float sx = (k == 1 || k == 3) ? 1.0 : -1.0;
    float sy = k < 2 ? 1.0 : -1.0;
    float o = k == 0 ? p_o0 : (k == 1 ? p_o1 : (k == 2 ? p_o2 : p_o3));
    vec2 hub = vec2(sx * p_hx, sy * p_hy);
    vec2 dir = normalize(vec2(sx, sy * 0.7));
    for (int gi = 0; gi < 3; gi++) {
      float g = 2.0 - float(gi);
      float ghost = g > 0.5 ? step(0.02, p_trail) * step(0.04, o) : 1.0;
      float level = g > 0.5 ? 0.55 / g : 1.0;
      vec2 cc = hub + dir * p_far * o * (1.0 - min(0.9, p_trail * 0.3 * g));
      vec2 d0 = uv - cc;
      float r = length(d0);
      float a = atan(d0.y, d0.x);
      float dTyre = abs(r - p_rw * 0.82) - p_rw * 0.18;
      float dRim = r - p_rw * 0.66;
      float sp = abs(sin(2.5 * (a - p_rot)));
      float solid = mix(smoothstep(0.3, 0.55, sp), 0.8, p_blur);
      float sector = floor((a - p_rot) / cell + 0.5);
      float ca = sector * cell + p_rot;
      vec2 nut = vec2(cos(ca), sin(ca)) * p_rw * p_lug;
      float dNut = length(d0 - nut) - p_rw * 0.085;
      float dSmear = abs(r - p_rw * p_lug) - p_rw * 0.05;
      float w = on * ghost * level;
      vec4 wheel = vec4(inked(c0, dTyre), fillw(dTyre, p_rw * 2.0));
      wheel = over(vec4(inked(c1, dRim), fillw(dRim, p_rw * 2.0) * (0.3 + 0.7 * solid)), wheel);
      wheel = over(vec4(c2, fillw(dSmear, p_rw * 0.6) * p_blur * 0.6), wheel);
      wheel = over(vec4(c2, fillw(dNut, p_rw * 0.5) * (1.0 - p_blur)), wheel);
      wheel.a *= w;
      acc = over(wheel, acc);
    }
  }
  return acc;
}`,
});

/**
 * A pit-exit signal: three lamps side by side in a housing. `l0` (c0), `l1` (c1) and `l2` (c2) are how brightly each is lit,
 * 0 to 1; an unlit lamp is a dim glass.
 */
export const pitSignal = defineShape({
  name: 'pit-signal',
  about: 'A housing with three round lamps, each lit by its own level in its own colour.',
  params: { l0: 0, l1: 0, l2: 0 },
  glsl: `${OVER}vec4 shape(vec2 uv) {
  vec2 q = uv;
  float dHouse = max(abs(q.x) - 0.92, abs(q.y) - 0.34) - 0.06;
  float d0 = length(q - vec2(-0.6, 0.0)) - 0.24;
  float d1 = length(q - vec2(0.0, 0.0)) - 0.24;
  float d2 = length(q - vec2(0.6, 0.0)) - 0.24;
  vec4 acc = vec4(inked(INK * 1.3, dHouse), fill(dHouse));
  acc = over(vec4(mix(c0 * 0.25, c0, p_l0), fillw(d0, 0.25)), acc);
  acc = over(vec4(mix(c1 * 0.25, c1, p_l1), fillw(d1, 0.25)), acc);
  acc = over(vec4(mix(c2 * 0.25, c2, p_l2), fillw(d2, 0.25)), acc);
  float lamp = min(d0, min(d1, d2));
  float bloom = EDGE * 0.5 * halo(max(lamp, 0.0), 0.3) * max(p_l0, max(p_l1, p_l2));
  float lit = max(p_l0, max(p_l1, p_l2));
  vec3 glowCol = (c0 * p_l0 + c1 * p_l1 + c2 * p_l2) / max(p_l0 + p_l1 + p_l2, 0.001);
  acc = over(acc, vec4(glowCol, bloom * lit));
  return acc;
}`,
});

/**
 * Sculpted low-poly Formula race car fuselage resting flat on the ground (nose along +y, height along +z).
 * 116 triangles, 60 vertices; built with Sculta without wings so the 2D GL2 convex hull stays inside `pitCar`.
 */
export const pitCarFlatMesh = {
  kind: 'custom' as const,
  positions: [0.236,-0.264,0.111,0.229,-0.014,0.111,0.215,-0.264,0,0.208,-0.014,0,0.153,0.139,0.104,0.146,-0.264,0.222,0.139,-0.5,0.097,0.139,-0.014,0.222,0.132,0.139,0,0.125,-0.5,0,0.097,-0.5,0.195,0.09,0.139,0.188,0.083,0.319,0.083,0.076,0.319,0,0.056,0.319,0.146,0.049,0.5,0.063,0.045,-0.264,0.222,0.045,-0.465,0.199,0.045,-0.465,0.264,0.045,-0.062,0.264,0.042,0.5,0,0.028,0.5,0.104,-0.028,0.5,0.104,-0.042,0.5,0,-0.045,-0.264,0.222,-0.045,-0.465,0.199,-0.045,-0.465,0.264,-0.045,-0.062,0.264,-0.049,0.5,0.063,-0.056,0.319,0.146,-0.076,0.319,0,-0.083,0.319,0.083,-0.09,0.139,0.188,-0.097,-0.5,0.195,-0.125,-0.5,0,-0.132,0.139,0,-0.139,-0.5,0.097,-0.139,-0.014,0.222,-0.146,-0.264,0.222,-0.153,0.139,0.104,-0.208,-0.014,0,-0.215,-0.264,0,-0.229,-0.014,0.111,-0.236,-0.264,0.111,0.076,0.104,0.195,0.076,-0.16,0.222,0.076,-0.014,0.222,0.076,-0.16,0.233,0.076,0.104,0.233,0.045,-0.16,0.222,0.045,-0.16,0.233,0.045,-0.062,0.233,-0.045,-0.16,0.222,-0.045,-0.16,0.233,-0.045,-0.062,0.233,-0.076,-0.014,0.222,-0.076,0.104,0.195,-0.076,-0.16,0.222,-0.076,-0.16,0.233,-0.076,0.104,0.233],
  indices: [0,2,1,0,1,5,0,6,2,0,5,6,1,2,3,1,3,4,1,4,7,1,7,5,2,40,3,2,6,9,2,9,41,2,41,40,3,8,4,3,35,8,3,40,35,4,8,12,4,12,11,5,10,6,5,17,10,5,16,17,6,10,9,8,13,12,8,30,13,8,35,30,9,10,33,9,33,36,9,36,34,9,34,41,10,17,33,11,12,14,12,13,15,12,21,14,12,15,21,13,20,15,13,23,20,13,30,23,14,21,29,14,29,32,15,20,23,15,22,21,15,28,22,15,23,28,17,16,18,18,19,26,18,26,17,21,22,29,17,26,25,17,25,33,22,28,31,22,31,29,23,30,28,24,25,26,24,33,25,24,38,33,28,30,31,29,31,32,30,35,31,31,39,32,31,35,39,33,38,36,34,36,41,35,40,39,36,38,43,36,43,41,37,42,38,37,39,42,38,42,43,39,40,42,40,41,42,41,43,42,4,11,7,7,45,5,7,11,44,7,44,46,45,16,5,7,46,45,11,14,32,11,32,44,44,48,46,45,47,50,45,49,16,45,50,49,45,46,47,46,48,47,47,48,51,47,51,50,48,44,59,48,59,51,16,49,50,16,50,19,16,19,18,50,51,19,19,51,27,19,27,26,44,56,59,44,32,56,51,54,27,51,59,54,24,53,52,24,27,53,24,26,27,24,52,57,37,38,57,38,24,57,53,58,52,53,27,54,53,54,58,54,59,58,52,58,57,55,58,59,56,55,59,56,37,55,56,32,37,57,58,55,57,55,37,32,39,37],
};
