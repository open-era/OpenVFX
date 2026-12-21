import { defineShape } from '../core/define.ts';

export const foilBottle = defineShape({
  name: 'glitter-foil-bottle',
  about: 'A long-necked glass bottle with a rolled lip, foil collar and a star on the label.',
  params: { glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float shoulder = smoothstep(0.02, 0.48, y);
  float width = mix(0.374, 0.118, shoulder) + 0.032 * smoothstep(0.77, 0.8, y);
  vec2 box = vec2(abs(x) - width, abs(y) - 0.92) + 0.065;
  float d = length(max(box, vec2(0.0))) + min(max(box.x, box.y), 0.0) - 0.065;
  float side = x / width;
  float arc = 0.043 * side * side;
  float band = y - arc;
  vec3 glass = mix(c1, c0, 0.2 + 0.7 * smoothstep(-0.9, 0.7, -side));
  float foil = smoothstep(0.36, 0.39, band + 0.14 * abs(side));
  float trim = max(stroke(band - 0.5, 0.035), stroke(band - 0.785, 0.036));
  vec3 metal = mix(c2, c1, 0.4 * smoothstep(-0.15, 0.8, side) + 0.46 * trim);
  vec3 paint = mix(glass, metal, foil);
  float paper = abs(band + 0.44);
  paint = mix(paint, c2, fillw(paper - 0.26, 0.16) * 0.92);
  paint = mix(paint, c1, stroke(paper - 0.215, 0.026));
  vec2 star = abs(vec2(x, band + 0.44));
  paint = mix(paint, c1, fillw(max(star.x, star.y) + 2.15 * min(star.x, star.y) - 0.186, 0.12));
  float shine = stroke(side + 0.61 + 0.11 * p_glint, 0.13) * smoothstep(-0.88, -0.7, y);
  paint = mix(paint, mix(c0, c2, 0.68), 0.82 * shine);
  paint = mix(paint, c1, fillw(length(vec2(x, 3.4 * (y - 0.87))) - 0.108, 0.08));
  return vec4(inked(paint, 1.65 * d), fillw(d, 0.41));
}`,
});

export const bottleCork = defineShape({
  name: 'glitter-bottle-cork',
  about: 'A compressed plug with a broad rounded cap and grain flecks.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 cap = abs(uv - vec2(0.0, 0.43)) - vec2(0.52, 0.22);
  float top = length(max(cap, vec2(0.0))) + min(max(cap.x, cap.y), 0.0) - 0.21;
  float stem = max(abs(uv.x) - 0.445, abs(uv.y + 0.33) - 0.49);
  float d = min(top, stem);
  float grain = smoothstep(0.76, 0.86, vnoise(uv * vec2(8.0, 14.0)));
  vec3 cork = mix(c0, c1, 0.43 * smoothstep(-0.2, 0.5, uv.x) + 0.38 * grain);
  cork = mix(cork, c1, 0.78 * stroke(uv.y - 0.14, 0.14));
  cork = mix(cork, c2, 0.68 * smoothstep(0.48, 0.76, uv.y));
  return vec4(inked(cork, d), fillw(d, 0.6));
}`,
});
