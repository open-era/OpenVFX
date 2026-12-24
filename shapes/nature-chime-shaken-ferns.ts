import { defineShape } from '../core/index.ts';

// A polished hanging chime bar: the quad is the bar's own box, so the tube fills it edge to edge.
// uv.x runs across the narrow width and uv.y along the bar; p_aspect is halfWidth / halfHeight.
export const chimeTube = defineShape({
  name: 'chime-tube',
  about: 'A polished hanging chime bar with a capped top, bright glint and shaded edges.',
  params: { aspect: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float rx = 0.44;
  float ry = 0.15;
  vec2 b = vec2(1.0 - rx, 1.0 - ry);
  vec2 e = max((q - b) / vec2(rx, ry), 0.0);
  float d = (length(e) - 1.0) * min(rx, ry);
  float cyl = sqrt(max(0.0, 1.0 - uv.x * uv.x));
  vec3 col = mix(c2, c0, 0.22 + 0.78 * cyl);
  float w = max(0.016, p_aspect * p_aspect * 0.9);
  float shine = exp(-((uv.x + 0.34) * (uv.x + 0.34)) / w);
  col = mix(col, c1, 0.82 * shine * (0.45 + 0.55 * cyl));
  float cap = smoothstep(0.66, 0.73, uv.y);
  col = mix(col, mix(c2, c1, 0.55), cap * 0.78);
  float lip = 1.0 - smoothstep(0.0, 0.07, abs(uv.y - 0.66));
  col = mix(col, c1, lip * 0.6);
  float lineA = 1.0 - smoothstep(0.01, 0.035, abs(uv.y - 0.47));
  float lineB = 1.0 - smoothstep(0.01, 0.035, abs(uv.y - 0.39));
  col = mix(col, c1, max(lineA, lineB) * 0.45);
  float foot = (1.0 - smoothstep(-0.92, -0.72, uv.y));
  col = mix(col, c2, foot * 0.45);
  col = mix(col, c1, 0.5 * foot * shine);
  return vec4(inked(col, d), fill(d));
}`,
});
