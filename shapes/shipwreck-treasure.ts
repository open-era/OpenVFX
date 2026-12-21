import { defineShape } from '../core/define.ts';

/** A domed sea chest. The lid and its two straps lift clear of the coin pile. */
export const wreckChest = defineShape({
  name: 'wreck-chest',
  about: 'Strapped strongbox with a keyhole plate and a scalloped ridge of coins under its lid.',
  params: { open: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float y = q.y - 0.04 - p_open;
  float lid = max(-y, length(vec2(max(q.x - 0.51, 0.0), y)) - 0.34);
  float body = max(q.x - 0.82 - 0.08*q.y, abs(q.y + 0.32) - 0.32);
  float seam = max(q.x - 0.85, abs(q.y + 0.045) - 0.065);
  float chest = min(lid, min(body, seam));
  float band = abs(q.x - 0.57) - 0.067;
  float metal = min(band, min(abs(y - 0.052) - 0.05, min(seam, q.y + 0.555)));
  float lock = max(q.x - 0.146, abs(q.y + 0.17) - 0.16);
  float key = min(length(vec2(q.x, q.y+0.139)) - 0.054, max(q.x - 0.027, abs(q.y+0.208) - 0.059));
  float plank = abs(q.y + 0.377) - 0.016;
  vec3 wood = c0 * (0.32 + 0.24*step(0.0,plank) + 0.33*smoothstep(0.0,0.33,y));
  vec3 shell = mix(wood, c1 * (0.76 + 0.24*step(0.0,y)), fillw(metal,0.1));
  shell = mix(shell, c1, fillw(lock,0.24));
  shell = mix(shell, c0 * 0.18, fillw(key,0.08));
  float coin = length(vec2(mod(uv.x + 0.105,0.21)-0.105, q.y-0.044-p_open*0.25+0.1*q.x))-0.113;
  float pile = max(q.x-0.735, min(coin, q.y-0.075));
  float gap = max(max(0.02-q.y, y), pile);
  vec3 gleam = mix(c1,c2,0.8*fillw(coin+0.035,0.08));
  float lining = max(q.x - 0.75 + 0.16*q.y, max(-q.y, y));
  float d = min(min(chest, gap), lining);
  vec3 cavity = mix(c0 * 0.24, c1, 0.48 * (1.0-smoothstep(0.04, 0.37, q.y)));
  vec3 box = mix(cavity, shell, fillw(chest,0.18));
  return vec4(inked(mix(box, gleam, fillw(gap,0.1)), d),fillw(d,0.32));
}`,
});
