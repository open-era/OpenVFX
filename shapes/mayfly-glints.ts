import { defineShape } from '../core/define.ts';

export const mayflyRay = defineShape({
  name: 'mayfly-ray',
  about: 'A widening shaft split into bright ribbons by gaps in the canopy.',
  params: { breadth: 0.25, slope: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float h = 0.5 - 0.5 * uv.y;
  float w = p_breadth * (0.72 + 0.52 * h);
  float x = (uv.x + p_slope * uv.y) / w;
  float endFade = 1.0 - smoothstep(0.47, 0.99, abs(uv.y));
  float light = max(0.0, 1.0 - abs(x));
  float bands = 0.3 + 0.41 * smoothstep(0.0, 0.19, abs(x - 0.16)) + 0.29 * smoothstep(0.24, 0.42, x);
  float a = endFade * bands * light * (1.0 - h * 0.55);
  if (EDGE < 0.2) {
    float d = min(abs(x + 0.32) - 0.16, min(abs(x - 0.38) - 0.07, abs(x + 0.72) - 0.035));
    a = fillw(max(d + 0.17 * (1.0 - endFade), abs(uv.y) - 0.96) * w, 0.05);
  }
  return vec4(mix(c0, c1, 0.32 + 0.45 * h + 0.17 * x), a);
}`,
});

export const mayfly = defineShape({
  name: 'mayfly',
  about: 'Upright veined forewings above a jointed abdomen with two long tail threads.',
  params: { spread: 0.8, sheen: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 wing = vec2(q.x / p_spread, q.y - 0.04);
  float t = dot(wing, vec2(0.69, 0.724));
  float crossWing = dot(wing, vec2(-0.724, 0.69));
  float arc = crossWing - 0.14 * t * (1.0 - t);
  float edge = abs(arc) - 0.22 * sqrt(max(0.0, 1.0 - pow(clamp(abs(t - 0.49) / 0.45, 0.0, 1.0), 2.0))) * (0.44 + t);
  float fore = max(edge, abs(t - 0.49) - 0.45);
  float hind = length((wing - vec2(0.31, 0.05)) * vec2(0.5, 1.0)) - 0.117;
  float d = min(fore, hind);
  float vein = stroke(arc + 0.04 * t, 0.026) + stroke(arc - 0.27 * (t - 0.35), 0.017);
  vec3 film = mix(c0, c1, clamp(0.23 + 0.62 * t + 0.18 * vein, 0.0, 1.0));
  film = mix(film, c2, p_sheen * smoothstep(0.2, 0.8, t));
  float body = length(vec2(q.x, max(0.0, abs(q.y + 0.12) - 0.235))) - clamp(0.078 + 0.098 * q.y, 0.035, 0.086);
  float head = length(q - vec2(0.0, 0.2)) - 0.103;
  float tail = max(abs(q.x + 0.38 * (q.y + 0.34)) - max(0.032, PIXEL * 0.48), abs(q.y + 0.635) - 0.285);
  float spine = min(head, min(body, tail));
  vec3 stalk = mix(c0, c1, smoothstep(0.25, 0.67, -q.y));
  vec3 paint = mix(inked(film, d * 2.7), stalk, fillw(spine, 0.06));
  float cover = max(fillw(spine, 0.08), fillw(d, 0.22) * (1.0 - EDGE * 0.32 * (1.0 - p_sheen)));
  return vec4(paint, cover);
}`,
});

export const wingGlint = defineShape({
  name: 'wing-glint',
  about: 'A narrow four-point reflection with a bright centre and long vertical rays.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = abs(uv) * vec2(1.82, 1.4);
  float d = p.x + p.y + 5.8 * p.x * p.y - 0.86;
  float r = length(p);
  float a = max(fillw(d, 0.36), EDGE * halo(r, 0.49));
  return vec4(mix(c1, c0, smoothstep(0.06, 0.49, r)), a * (1.0 - smoothstep(0.73, 1.12, r)));
}`,
});
