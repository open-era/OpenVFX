import { defineShape } from '../core/define.ts';

/** A shallow pool of rising water on the floor: deep shade, travelling ripple crests and a foaming shoreline. */
export const tidePool = defineShape({
  name: 'crystal-tide-pool',
  about: 'A shallow pool of rising water on the floor with travelling ripple crests and a bright foam lip.',
  params: { phase: 0, chop: 0.12, level: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase;
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float shore = 0.83 + 0.055 * sin(3.0 * a + t * 0.6) + 0.038 * sin(7.0 * a - t * 0.9)
    + p_chop * (0.16 * sin(5.0 * a + t) + 0.09 * sin(11.0 * a - 1.7 * t));
  shore *= 0.84 + 0.16 * p_level;
  float d = r - shore;
  float ringR = r * 7.5 - t * 1.1 - p_level * 3.0;
  float ripple = sin(ringR + 0.8 * sin(a * 3.0 + t));
  float crest = smoothstep(0.55, 0.95, sin(ringR));
  float depth = clamp(r / max(shore, 0.001), 0.0, 1.0);
  vec3 body = mix(c1 * 0.9, c0, 0.16 + 0.68 * depth + 0.12 * ripple);
  body = mix(body, c2, (0.42 + 0.25 * depth) * crest);
  float foam = stroke(d + 0.045, 0.055);
  body = mix(body, c2, 0.9 * foam);
  return vec4(inked(body, d * 1.5), fillw(d, 0.25));
}`,
});

/** Two wavy foam rings spreading across the floor ahead of and behind the advancing waterline. */
export const tideCrest = defineShape({
  name: 'crystal-tide-crest',
  about: 'Two wavy foam rings spreading over the ground as the waterline climbs.',
  params: { phase: 0, chop: 0.12, radius: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase;
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float wob = p_chop * (0.55 * sin(4.0 * a + t) + 0.32 * sin(9.0 * a - 1.4 * t));
  float outer = abs(r - (p_radius + wob)) - (0.034 + 0.012 * sin(6.0 * a + t * 1.3));
  float inner = abs(r - (p_radius * 0.64 + wob * 0.7)) - 0.02;
  float dash = step(0.1, sin(7.0 * a - t * 1.6 + r * 3.0));
  float au = fillw(outer, 0.08);
  float ai = fillw(inner, 0.06) * dash;
  float cover = max(au, ai);
  vec3 col = mix(c1, c0, clamp(max(au, ai * 0.65), 0.0, 1.0));
  return vec4(col, cover);
}`,
});

/** An upright faceted crystal spike: a pointed prism with a bright ridge and a sweeping glint. */
export const crystalFacet = defineShape({
  name: 'crystal-facet',
  about: 'An upright faceted crystal spike with a bright ridge and a sweeping glint.',
  params: { shine: 0, twist: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float y = q.y;
  float up = clamp((0.96 - y) / 0.84, 0.0, 1.0);
  float down = clamp((y + 0.94) / 1.06, 0.0, 1.0);
  float halfW = y > 0.12 ? 0.72 * up : mix(0.6, 0.72, down);
  float d = max(abs(q.x) - halfW, abs(y) - 0.96);
  float ridge = q.x - 0.055 * sin(y * 2.4 + p_twist);
  float side = ridge < 0.0 ? 0.0 : 1.0;
  vec3 col = mix(c1, c0, 0.18 + 0.82 * side);
  float innerLine = abs(abs(q.x) - halfW * 0.52) - 0.045;
  col = mix(col, mix(c1 * 0.72, c0 * 1.2, side), fillw(innerLine, 0.08) * 0.7);
  float ridgeLine = abs(ridge) - 0.045;
  col = mix(col, c2, fillw(ridgeLine, 0.07));
  float sweep = exp(-pow(abs((y - p_shine) * 4.5), 2.0)) * (0.4 + 0.6 * smoothstep(-0.5, 0.4, q.x));
  col = mix(col, c2, 0.75 * sweep);
  col = mix(col, c1 * 0.55, (1.0 - smoothstep(-0.94, -0.4, y)) * 0.55);
  return vec4(inked(col, d * 1.6), fillw(d, 0.24));
}`,
});
