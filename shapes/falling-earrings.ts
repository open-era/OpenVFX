import { defineShape } from '../core/define.ts';

// A dangling drop earring seen from the front: a wire loop and bead above a faceted pear stone.
export const dropEarring = defineShape({
  name: 'falling-drop-earring',
  about: 'A dangling drop earring with a wire loop, a bead and a faceted pear-cut stone.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(abs(uv.x), uv.y);
  float w = max(0.085, PIXEL * 0.55);
  float loop = abs(length(uv - vec2(0.0, 0.64)) - 0.18) - w;
  float stem = length(vec2(uv.x, uv.y - clamp(uv.y, 0.34, 0.46))) - w;
  float bead = length(uv - vec2(0.0, 0.37)) - 0.115;
  float metal = min(loop, min(stem, bead));
  vec2 gc = vec2(a.x, uv.y + 0.46);
  float bulb = length(gc) - 0.44;
  float cone = (a.x + 0.635 * uv.y - 0.2286) / 1.184;
  float gemD = min(bulb, max(cone, -0.224 - uv.y));
  vec2 v = uv - vec2(0.0, -0.42);
  float table = length(v * vec2(1.0, 1.12)) - 0.2;
  float sector = floor((atan(v.y, a.x) + 1.5708) * 2.86);
  float plane = 0.5 + 0.5 * cos(sector * 2.4 + 0.45);
  float inTable = 1.0 - smoothstep(-0.012, 0.012, table);
  float spot = 1.0 - smoothstep(0.0, 0.17, length(vec2(a.x - 0.16, uv.y)));
  float streak = smoothstep(0.55, 0.95, plane) * (1.0 - smoothstep(-0.04, -0.02, table));
  vec3 jewel = mix(c1 * 0.5, mix(c1, c0, 0.85), plane);
  vec3 tableCol = mix(mix(c0, c2, 0.35), c2, 0.25);
  jewel = mix(jewel, tableCol, inTable);
  jewel = mix(jewel, c2, 0.6 * spot + 0.38 * streak);
  float rim = smoothstep(-0.09, -0.055, gemD);
  jewel = mix(jewel, mix(c0, c2, 0.55), 0.55 * rim);
  float sheen = smoothstep(0.25, 0.9, abs(sin(7.0 * uv.y + 2.4 * a.x + 0.7)));
  vec3 metalCol = mix(c0, c2, 0.15 + 0.72 * sheen);
  vec3 gemCol = inked(jewel, gemD * 0.9);
  vec3 rgb = mix(metalCol, gemCol, step(gemD, metal));
  float d = min(metal, gemD);
  return vec4(rgb, fillw(d, 0.36));
}`,
});
