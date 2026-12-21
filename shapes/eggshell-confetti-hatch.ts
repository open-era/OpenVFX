// One half of a speckled eggshell with a jagged broken rim, a shaded outer face and a glowing crack seam.
// The upper cap and lower cup share the same fault curve so they mesh into a whole egg while closed.
import { defineShape } from '../core/define.ts';

export const eggHalf = defineShape({
  name: 'egg-half',
  about: 'Half an eggshell: top 1 draws the upper cap and top 0 the lower cup, sharing a jagged fault rim; crack is how far the seam has run and seam is how brightly it glows.',
  params: { top: 0, crack: 1, seam: 0, teeth: 4.2 },
  glsl: `float eggFault(float x) {
  float s = x * p_teeth + PLAY * 23.0;
  float z = floor(s);
  float f = fract(s);
  float apex = 0.28 + 0.44 * hash21(vec2(z, PLAY * 13.7 + 1.3));
  float tri = min(f / apex, (1.0 - f) / (1.0 - apex));
  float amp = 0.07 + 0.075 * hash21(vec2(z, PLAY * 7.3 + 4.1));
  return 0.22 * x * x + amp * tri - 0.03 + 0.035 * sin(x * 3.1 + PLAY * 5.0);
}
vec4 shape(vec2 uv) {
  // Egg body: full based, gently tapering crown. Shader coords run -1..1 over the quad, the egg fits inside.
  float v = clamp(uv.y / 0.78, -1.0, 1.0);
  float taper = 1.0 - 0.21 * (0.5 + 0.5 * v);
  vec2 ep = vec2(uv.x / (0.62 * taper), uv.y / 0.78);
  float r = length(ep);
  float dEgg = (r - 1.0) * 0.60;

  // Each layer draws one side of the shared jagged fault, with a tiny overlap so the closed egg has no seam.
  // Ahead of the travelling crack tip (p_crack) neither half is clipped, so the intact egg stays whole.
  float fault = eggFault(uv.x);
  float reach = mix(-0.68, 0.70, clamp(p_crack, 0.0, 1.0));
  float behind = 1.0 - smoothstep(reach - 0.03, reach + 0.015, uv.x);
  float halfSd = p_top > 0.5 ? (fault - 0.014 - uv.y) : (uv.y - fault - 0.014);
  float d = max(dEgg, mix(-0.2, halfSd, behind));

  // Shaded shell face with a soft mottle so it reads as a curved, speckled egg.
  float depth = sqrt(max(0.0, 1.0 - r * r));
  vec3 n = normalize(vec3(ep, depth + 0.001));
  float diff = clamp(dot(n, normalize(vec3(-0.45, 0.55, 0.70))), 0.0, 1.0);
  float mott = vnoise(uv * 3.6 + vec2(PLAY * 17.0, PLAY * 9.0));
  float shade;
  if (EDGE < 0.2) {
    shade = 0.14 + 0.72 * step(0.30, diff + (mott - 0.5) * 0.12);
  } else {
    shade = smoothstep(0.02, 0.92, diff + (mott - 0.5) * 0.24);
  }
  vec3 paint = mix(c1, c0, shade);

  // Bright broken rim along the fault, brightest on the lip nearest the opening.
  float lipDist = p_top > 0.5 ? (uv.y - fault) : (fault - uv.y);
  float lip = EDGE < 0.2 ? step(lipDist, 0.075) : 1.0 - smoothstep(0.0, 0.10, lipDist);
  paint = mix(paint, c2, 0.62 * lip * behind);

  // Soft oval sheen on each half so the shell reads glossy in every art style.
  vec2 shineC = p_top > 0.5 ? vec2(-0.24, 0.36) : vec2(-0.28, -0.28);
  vec2 hp = (uv - shineC) * vec2(1.15, 1.65);
  float shineD = length(hp) - 0.085;
  paint = mix(paint, c2, 0.5 * fillw(shineD, 0.14));

  // Travelling crack seam across the shell: reaches right as p_crack rises, bright while p_seam holds.
  float lineD = abs(uv.y - fault) - 0.014;
  float along = smoothstep(-0.70, -0.60, uv.x) * (1.0 - smoothstep(reach - 0.05, reach + 0.025, uv.x));
  float mask = along * p_seam;
  float inside = fill(dEgg);
  float crackCov = fillw(lineD, 0.09) * mask * inside;
  float aura = smoothstep(0.2, 0.6, EDGE) * EDGE * 0.75 * halo(max(lineD, 0.0), 0.055) * mask * inside;
  vec3 seamCol = mix(c2, c0, 0.22);
  paint = mix(paint, seamCol, clamp(crackCov + aura, 0.0, 1.0));

  float body = fill(d);
  float alpha = max(body, max(crackCov, aura));
  return vec4(inked(paint, d * 1.35), clamp(alpha, 0.0, 1.0));
}`,
});
