import { defineShape } from '../core/define.ts';

// Both light paths sample the same masonry. The lower ray is inverted and
// crosses a much steeper thermal gradient near the ground.
export const ruinedArcade = defineShape({
  name: 'ruined-arcade',
  about: 'A broken arcade and isolated pillars, refracted in horizontal bands.',
  params: { image: 0, phase: 0, wave: 0.05, bands: 8, gap: 0.06 },
  glsl: `float blockDist(vec2 p, vec2 centre, vec2 halfSize) {
  vec2 d = abs(p - centre) - halfSize;
  return max(d.x, d.y);
}
float ruinPier(vec2 p, float h) {
  float shaft = blockDist(p, vec2(0.0, h * 0.5), vec2(0.044 - 0.009 * p.y, h * 0.5));
  float base = blockDist(p, vec2(0.0, 0.063), vec2(0.062, 0.054));
  float crown = blockDist(p, vec2(0.0, h), vec2(0.063, 0.034));
  return min(shaft, min(base, crown));
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * (1.0 - 2.0 * p_image) - p_gap);
  float t = p_phase;
  float band = p.y * p_bands * 3.141593;
  float air = sin(band - t + 2.9 * p.x) + 0.47 * sin(2.43 * band - 2.0 * t - 4.0 * p.x);
  float bend = p_wave * mix(0.21, 0.68, p_image);
  float lift = 0.52 + 0.48 * sin(t + 1.7 * p.x);
  p.y *= 1.0 + p_wave * p_image * (4.2 * lift + sin(7.0 * p.x - t));
  p.x += bend * (0.67 * air + 0.32 * sin(t + 5.0 * p.y));
  p.y += bend * (0.32 * sin(11.0 * p.x + t) + 0.21 * sin(21.0 * p.x - t + 3.0 * p.y));

  // Two vaulted openings, one fallen span, and a single high western column.
  float arch = blockDist(p, vec2(-0.065, 0.325), vec2(0.375, 0.325));
  float bay = abs(p.x + 0.065) - 0.162;
  float opening = length(vec2(bay, max(0.0, (p.y - 0.312) * 0.72))) - 0.112;
  arch = max(arch, -opening);
  float fracture = 0.66 - 0.053 * floor(max(0.0, (p.x - 0.025) * 13.0));
  arch = max(arch, p.y - fracture);
  float ledge = blockDist(p, vec2(-0.224, 0.666), vec2(0.234, 0.026));
  float crest = blockDist(p, vec2(-0.323, 0.728), vec2(0.104, 0.04));
  float stone = min(arch, min(ledge, crest));
  stone = min(stone, ruinPier(p - vec2(-0.626, 0.0), 0.492));
  stone = min(stone, ruinPier(p - vec2(0.513, 0.0), 0.797));
  float stump = ruinPier(p - vec2(0.689, 0.0), 0.349);
  stone = min(stone, max(stump, p.y - 0.262 - 0.94 * (p.x - 0.689)));
  vec2 rubble = p - vec2(0.371, 0.092);
  stone = min(stone, blockDist(rot2(-0.46) * rubble, vec2(0.0), vec2(0.086, 0.047)));
  stone = min(stone, blockDist(p, vec2(-0.514, 0.083), vec2(0.055, 0.039)));
  stone = min(stone, blockDist(p, vec2(0.47, 0.851), vec2(0.107, 0.027)));
  float ridge = 0.049 + 0.031 * sin(16.0 * p.x) + 0.014 * sin(46.0 * p.x);
  float ground = max(abs(p.x) - 0.838, max(-p.y, p.y - ridge));
  float d = min(stone, ground);

  float side = smoothstep(0.018, 0.028, bay) * (1.0 - smoothstep(0.145, 0.156, bay));
  float sun = max(1.0 - smoothstep(0.015, 0.025, abs(p.y - 0.676)), step(0.815, p.y));
  float joints = smoothstep(0.89, 0.97, fract(8.0 * p.y));
  vec3 face = mix(c1, c0, clamp(0.18 + 0.68 * p.y + 0.23 * side - 0.18 * joints, 0.0, 1.0));
  vec3 colour = mix(face, c2, max(sun, 1.0 - smoothstep(0.012, 0.027, abs(d))));
  float ripple = sin(1.8 * band - t + 2.1 * sin(3.0 * p.x + t));
  float tear = p_image * smoothstep(0.9, 1.0, ripple);
  float coverage = fillw(d, 0.085) * (1.0 - tear);
  if (EDGE > 0.2) coverage *= 1.0 - p_image * (0.15 + 0.53 * clamp(p.y, 0.0, 1.0));
  return vec4(inked(colour, d * 3.8), coverage);
}`,
});
