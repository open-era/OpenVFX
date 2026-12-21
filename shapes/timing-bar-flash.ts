import { defineShape } from '../core/define.ts';

/** A bevelled timing ruler with short divisions and longer quarter marks. */
export const timingRail = defineShape({
  name: 'timing-rail',
  about: 'Clipped rail with a coloured lip, inset face and engraved scale.',
  params: { ratio: 0.1, divisions: 16 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 ruler = uv * vec2(1.05, 1.25);
  vec2 a = abs(ruler);
  float d = max(a.y - 0.91, (a.x - 0.98) / p_ratio + max(a.y - 0.39, 0.0));
  float cell = (ruler.x * 0.5 + 0.5) * p_divisions;
  float major = 1.0 - step(0.25, abs(fract(cell * 0.25 + 0.5) - 0.5) * 4.0);
  float tick = abs(fract(cell + 0.5) - 0.5) * 2.0 / (p_divisions * p_ratio);
  float cut = max(tick - 0.105, abs(ruler.y + 0.32 - major * 0.14) - 0.27 - major * 0.14);
  vec3 face = mix(c0, c1, 0.18 + 0.45 * smoothstep(-0.5, 0.6, ruler.y));
  face = mix(face, c2, fillw(cut, 0.1));
  vec3 rim = mix(c0, c2, smoothstep(-0.55, 0.75, ruler.y));
  vec3 paint = mix(rim, face, fillw(d + 0.23, 0.12));
  paint = mix(paint, c0, fillw(abs(d + 0.21) - 0.06, 0.08));
  return vec4(inked(paint, d), fillw(d, 0.18));
}`,
});

export const timingZone = defineShape({
  name: 'timing-zone',
  about: 'Contrasting sweet spot between two raised stops.',
  params: { ratio: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float side = (a.x - 0.8) * p_ratio;
  float d = max(side, a.y - 0.335);
  float stopWidth = min(0.079, 0.112 * p_ratio);
  float stopLine = max(abs(side + stopWidth) - stopWidth, a.y - 0.78);
  float hatch = abs(fract((uv.x * p_ratio - uv.y * 0.4) * 2.0) - 0.5);
  vec3 paint = mix(c0, c1, 0.28 * fillw(hatch - 0.17, 0.1));
  paint = mix(paint, c2, fillw(stopLine, 0.1));
  float edge = min(d, stopLine);
  return vec4(inked(paint, edge), fillw(edge, 0.18));
}`,
});

export const timingNeedle = defineShape({
  name: 'timing-needle',
  about: 'Paired inward pointing tabs joined by a fine line across the ruler.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float tab = max(max(a.x - 0.9, (a.y - 0.94) * 3.0), a.x * 0.83 - (a.y - 0.38) * 2.0);
  float line = max(a.x - 0.23, a.y - 0.62);
  float d = min(line, tab);
  vec3 paint = mix(c0, c1, fillw(d + 0.13, 0.12));
  return vec4(inked(paint, d), fillw(d, 0.24));
}`,
});

export const timingGlint = defineShape({
  name: 'timing-glint',
  about: 'A white reflection cut to the face of the ruler.',
  params: { ratio: 0.1, coverage: 1, exposure: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float d = max(a.y - 0.74 * p_coverage, (a.x - 0.957) / p_ratio + max(a.y - 0.36, 0.0));
  vec3 highlight = mix(c0, vec3(dot(c0, vec3(0.333333))), p_exposure);
  return vec4(highlight * (1.0 + 1.65 * p_exposure), fillw(d, 0.2));
}`,
});
