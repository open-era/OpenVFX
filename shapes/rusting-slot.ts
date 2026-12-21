import { defineShape } from '../core/index.ts';

// The frame, oxide and split lips share one coordinate system, even on a game-supplied slot.
export const rustingSlot = defineShape({
  name: 'rusting-slot',
  about: 'A clipped metal cell with a pitted oxide front and four branching edge fractures.',
  params: { pass: 0, rim: 0.22, salt: 0, spread: 0.7, split: 0.5, gap: 0.04, depth: 0.52 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float outer = max(max(a.x, a.y) - 0.9, (a.x + a.y - 1.65) * 0.7071);
  float inner = outer + p_rim;
  vec2 grainPos = uv + vec2(p_salt, -p_salt);
  float grain = vnoise(grainPos * 47.0);
  float pits = vnoise(grainPos * 19.0);
  float stain = vnoise(grainPos * 4.5) * 0.53 + pits * 0.3 + grain * 0.17;
  float oxide = stain + 0.39 - p_spread - 0.09 * (a.x + a.y);
  float bite = (1.0 - smoothstep(-0.27, 0.01, oxide)) * (0.035 + 0.09 * pits);
  float edge = max(outer + bite, -inner + bite * 0.45);

  // Fold the four sides onto the top rail. Each split starts in a different place.
  bool vertical = a.x > a.y;
  vec2 side = vertical ? vec2(-uv.y, uv.x) : uv;
  float face = (vertical ? 2.0 : 0.0) + step(0.0, side.y);
  float twist = sign(side.y);
  float along = side.x * twist;
  float start = 0.36 * sin(p_salt + face * 2.4);
  float z = 0.9 - abs(side.y);
  float run = clamp(p_split * 1.52 - 0.16 * face, 0.0, 1.0);
  float reach = p_depth * (0.86 + 0.14 * cos(face * 4.0)) * run;
  float t = z / p_depth;
  float kink = abs(fract(2.65 * t + 0.08) - 0.5) - 0.42;
  float center = start + (0.22 * kink + 0.12 * t) * twist + 0.034 * (pits - 0.5);
  float jaw = p_gap * run * (1.0 - 0.88 * t) * (0.75 + 0.55 * grain);
  float cut = max(abs(along - center) - jaw, z - reach);
  float forkCenter = start + twist * (0.019 - (t - 0.29) * 0.49) + 0.026 * (pits - 0.5);
  float fork = abs(along - forkCenter);
  float branch = max(fork - jaw * 0.62, max(0.29 * p_depth - z, z - reach * 0.7));
  float fault = run > 0.0 ? max(min(cut, branch), outer) : 1.0;
  float crack = fillw(fault, 0.055);
  float tear = max(-fault, outer + bite);
  if (p_pass < 0.5) {
    float key = clamp(0.48 + (uv.y - uv.x) * 0.26 + (grain - 0.5) * 0.11, 0.0, 1.0);
    vec3 steel = mix(c0, c1, key);
    vec3 well = mix(c0, c2, 0.24 + 0.48 * key) * (0.54 + 0.19 * key + 0.06 * pits);
    well *= 0.46 + 0.54 * smoothstep(0.0, 0.14, -inner);
    vec3 plate = mix(steel * 0.48, steel, smoothstep(0.0, 0.045, -edge));
    plate = mix(plate, c2, 0.76 * key * stroke(edge + 0.035, 0.025));
    plate *= 1.0 - 0.56 * stroke(edge + 0.06, 0.013);
    vec2 stud = a - vec2(0.9 - p_rim * 0.66);
    float bolt = length(stud);
    plate = mix(plate, c0 * 0.18, fillw(bolt - 0.052, 0.09));
    plate = mix(plate, mix(c1, c2, step(stud.x, stud.y)), fillw(bolt - 0.035, 0.06));
    plate *= 1.0 - 0.72 * stroke((stud.y + stud.x) * 0.7071, 0.014) * step(bolt, 0.035);
    vec3 metal = mix(well, plate, fillw(edge, 0.2));
    return vec4(inked(metal, tear), fillw(tear, 0.18));
  }
  if (p_pass < 1.5) {
    float deposit = max(oxide * 0.28, max(outer + bite, -inner - pits * 0.072));
    vec3 crust = mix(c0 * 0.28, c1 * 0.82, smoothstep(0.26, 0.75, pits + 0.23 * (grain - 0.5)));
    crust *= 0.54 + 0.46 * step(0.22, grain);
    crust = mix(crust, c2, 0.68 * stroke(oxide * 0.24 + 0.005, 0.012));
    return vec4(crust, fillw(max(deposit, -fault), 0.08));
  }
  float lip = max(fault - 0.019 * run, max(outer + bite, 0.03 - run));
  vec3 ridge = mix(c1 * 0.36, c2, step(along, center));
  return vec4(mix(ridge, c0 * 0.075, crack), fillw(lip, 0.045));
}`,
});
