import { defineShape } from '../core/define.ts';

export const kilnMouth = defineShape({
  name: 'kiln-mouth',
  about: 'Brick firing chamber with a capped flue, wedge arch and a recessed glowing hearth.',
  params: { mouth: 0.41, heat: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.28);
  float shell = max(length(vec2(q.x, max(q.y, 0.0))) - 0.82, -q.y - 0.54);
  float foot = max(abs(uv.x) - 0.90, abs(uv.y + 0.83) - 0.09);
  vec2 stack = uv - vec2(0.24, 0.62);
  float pipe = max(abs(stack.x) - 0.18, abs(stack.y) - 0.22);
  float cap = max(abs(stack.x) - 0.24, abs(stack.y - 0.22) - 0.075);
  float outline = min(min(shell, foot), min(pipe, cap));
  float course = (uv.y + 0.74) * 5.4;
  vec2 brick = vec2(uv.x * 2.7 + 0.5 * mod(floor(course), 2.0), course);
  vec2 joint = abs(fract(brick) - 0.5);
  float face = 1.0 - smoothstep(0.41, 0.49, max(joint.x, joint.y));
  float lightSide = 0.6 - 0.38 * uv.x;
  vec3 wall = mix(c1, c0, (0.24 + 0.45 * hash21(floor(brick))) * face * lightSide);
  if (min(foot, cap) < 0.0) wall = mix(c1, c0, 0.15 + 0.52 * step(0.0, uv.y + (uv.y > 0.0 ? -0.84 : 0.83)));
  vec2 arch = vec2(q.x, max(q.y, 0.0));
  float rim = length(arch) - p_mouth;
  float opening = max(rim, -uv.y - 0.74);
  float block = q.y > 0.0 ? atan(arch.y, arch.x + 0.0001) * 2.865 : q.y * 5.4;
  float wedge = smoothstep(0.025, 0.09, abs(fract(block + 0.5) - 0.5));
  vec3 trim = mix(c1, c0, wedge * (0.76 + 0.16 * hash21(vec2(floor(block), 2.0))));
  wall = mix(wall, trim, fillw(max(rim - 0.17, -uv.y - 0.74), 0.18));
  float bank = 1.0 - smoothstep(-0.68, -0.29, uv.y + 0.07 * sin(19.0 * uv.x + PLAY * 6.28));
  vec2 bed = vec2(uv.x * 8.5, uv.y * 10.5);
  bed.x += 0.47 * floor(bed.y);
  float coal = (0.55 + 0.45 * hash21(floor(bed))) * (1.0 - smoothstep(0.19, 0.54, length(fract(bed) - 0.5)));
  float warmth = clamp(bank * (0.74 + 0.48 * coal) + 0.38 * halo(abs(rim), 0.12) + 0.1, 0.0, 1.0);
  vec3 coals = mix(c1 * 0.13, c2, warmth * p_heat);
  coals += c2 * (0.54 * bank * p_heat * smoothstep(0.6, 0.93, coal));
  vec3 paint = mix(wall, coals, fillw(opening, 0.36));
  return vec4(inked(paint, outline), fillw(outline, 0.28));
}`,
});
