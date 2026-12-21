import { defineShape } from '../core/define.ts';

// Sample the original scene once. The nearest tip owns the sample even if two apertures touch.
export const tipMagnifier = defineShape({
  name: 'claw-tip-magnifier',
  about: 'Sharp magnification under up to four apertures, tapering into the bevel at the edge.',
  warp: true,
  params: { ax: 0, ay: 0, bx: 0, by: 0, cx: 0, cy: 0, dx: 0, dy: 0, radius: 0.5, zoom: 2 },
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 d = q - vec2(p_ax, p_ay);
  vec2 b = q - vec2(p_bx, p_by);
  vec2 c = q - vec2(p_cx, p_cy);
  vec2 e = q - vec2(p_dx, p_dy);
  if (dot(b,b) < dot(d,d)) d = b;
  if (dot(c,c) < dot(d,d)) d = c;
  if (dot(e,e) < dot(d,d)) d = e;
  float r = length(d) / max(0.0001, p_radius);
  float lens = 1.0 - smoothstep(0.79, 0.90, r);
  return -d * (0.5 * UNIT * lens * (1.0 - 1.0 / max(1.0, p_zoom)));
}`,
});

export const tipBezel = defineShape({
  name: 'claw-tip-bezel',
  about: 'A stepped optical rim with a dark lower lip and a bright rolled edge.',
  params: { thickness: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edge = abs(r - 0.85) - 0.5 * p_thickness;
  float lightSide = smoothstep(-0.55, 0.45, uv.y - 0.52 * uv.x);
  vec3 metal = mix(c1, c0, lightSide);
  float rolled = smoothstep(-0.05, 0.17, (r - 0.85) / p_thickness);
  metal = mix(metal, c2, rolled * (0.42 + 0.58 * lightSide));
  return vec4(inked(metal, edge), fillw(edge, 0.18));
}`,
});

export const glassReflex = defineShape({
  name: 'claw-tip-reflex',
  about: 'Two curved window reflections and a smaller point of light inside a clear lens.',
  params: { zoom: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float h = 0.43 + 0.06 * p_zoom;
  float glint = max(abs(r - h) - 0.058, 0.83 * h - dot(uv, vec2(-0.6, 0.8)));
  float dotLight = length(uv - vec2(0.12, h)) - 0.064;
  float lower = max(abs(r - 0.66) - 0.038, 0.57 - dot(uv, vec2(0.60, -0.80)));
  float d = min(min(glint, dotLight), lower);
  vec3 tint = mix(c0, c1, smoothstep(-0.34, 0.27, uv.y));
  float glass = EDGE > 0.2 ? 0.17 * smoothstep(0.22, 0.78, r) * fillw(r - 0.84, 0.1) : 0.0;
  return vec4(mix(c2, tint, fillw(d, 0.08)), max(glass, fillw(d, 0.08)));
}`,
});

export const pinchGuide = defineShape({
  name: 'claw-pinch-guide',
  about: 'Inward pointing focus chevron with short engraved shoulders.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(abs(uv.x), uv.y);
  float tip = max(abs(a.y - a.x * 0.76 + 0.43) - 0.23, a.x - 0.68);
  float shoulder = max(abs(a.y - 0.55) - 0.14, a.x - 0.48);
  float d = min(tip, shoulder);
  return vec4(inked(uv.y > 0.25 ? c1 : c0, d), fillw(d, 0.3));
}`,
});
