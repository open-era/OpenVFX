import { defineShape } from '../core/define.ts';

// Shared helpers: a rounded box distance and the curved snow line the village sits on.
const HELP = `float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
float globeGround(float x) {
  return -0.30 - 0.10 * cos(clamp(x / 0.5, -1.0, 1.0) * 1.5707963);
}
`;

/** The glass sphere and its turned pedestal: a tinted globe with a rim, on a shaded base. */
export const snowGlobeGlass = defineShape({
  name: 'snow-globe-glass',
  about: 'A glass globe with a tinted interior and a shaded pedestal base.',
  params: { tint: 0.26 },
  glsl: `${HELP}vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, 0.16);
  float r = length(uv - c);
  float sphere = r - 0.72;
  float hard = 1.0 - smoothstep(0.18, 0.22, EDGE);
  float ty = clamp((-0.58 - uv.y) / 0.38, 0.0, 1.0);
  float halfW = mix(0.42, 0.58, ty);
  float bd = max(abs(uv.x) - halfW, max(uv.y + 0.60, -0.96 - uv.y));
  float hi = smoothstep(-0.96, -0.60, uv.y);
  vec3 basePaint = mix(c1 * 0.55, c0 * 0.92, hi);
  basePaint = mix(basePaint, c0, 0.22 * hi * (1.0 - smoothstep(0.0, 0.34, abs(uv.x + 0.20))));
  basePaint = mix(basePaint, c1 * 0.80, fillw(max(abs(uv.y + 0.895) - 0.03, bd), 0.03) * 0.8);
  basePaint = mix(basePaint, c2, fillw(max(abs(uv.y + 0.655) - 0.016, bd), 0.02) * 0.9);
  float inside = fill(sphere);
  float gyv = clamp((uv.y - 0.16) / 1.44 + 0.5, 0.0, 1.0);
  vec3 tint = mix(c1, c0, gyv * 0.5);
  float tintA = inside * p_tint * (1.0 - hard);
  float rimD = abs(sphere + 0.026) - 0.026;
  float rimC = fill(rimD);
  float rimA = rimC * mix(0.85, 1.0, hard);
  vec3 rimPaint = mix(c1, c0, 0.45);
  float hl = max(length(uv - vec2(-0.33, 0.52)) - 0.17, -(length(uv - vec2(-0.26, 0.47)) - 0.16));
  float hlC = fillw(hl, 0.07);
  float hlA = hlC * mix(0.55, 1.0, hard);
  float innerC = hard * fill(abs(r - 0.665) - 0.014);
  vec3 gp = tint;
  gp = mix(gp, c1, innerC * 0.9);
  gp = mix(gp, rimPaint, rimC * mix(0.85, 1.0, hard));
  gp = mix(gp, c2, hlC * mix(0.55, 1.0, hard));
  float ga = hard > 0.5 ? max(max(rimC, hlC), innerC) : max(max(tintA, rimA), hlA);
  vec3 bp = inked(basePaint, bd);
  float ba = fill(bd);
  return vec4(mix(gp, bp, ba), max(ga, ba));
}`,
});

/** The front glass sheen: rim arc, crescent reflection, small glint and the base trim line. */
export const snowGlobeSheen = defineShape({
  name: 'snow-globe-sheen',
  about: 'Front reflection of a glass globe: rim arc, crescent highlight and pedestal trim.',
  params: { bright: 1 },
  glsl: `${HELP}vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, 0.16);
  float r = length(uv - c);
  float sphere = r - 0.72;
  float hard = 1.0 - smoothstep(0.18, 0.22, EDGE);
  float rimD = abs(sphere) - 0.022;
  float ang = atan(uv.y - 0.16, uv.x);
  float arc = 0.5 + 0.5 * cos(ang + 0.6);
  float rimC = fill(rimD) * (0.45 + 0.55 * arc);
  float hl = max(length(uv - vec2(-0.33, 0.52)) - 0.17, -(length(uv - vec2(-0.26, 0.47)) - 0.16));
  float hlC = fillw(hl, 0.07);
  float dotD = length(uv - vec2(0.38, 0.40)) - 0.04;
  float dotC = fillw(dotD, 0.03);
  float ty = clamp((-0.58 - uv.y) / 0.38, 0.0, 1.0);
  float halfW = mix(0.42, 0.58, ty);
  float bd = max(abs(uv.x) - halfW, max(uv.y + 0.60, -0.96 - uv.y));
  float trimC = fillw(max(abs(uv.y + 0.655) - 0.016, bd), 0.02);
  float top = max(max(rimC, hlC), max(dotC, trimC));
  float cover = top * p_bright;
  float a = hard > 0.5 ? step(0.22, cover) : cover * 0.78;
  vec3 paint = c0;
  paint = mix(paint, c1, max(max(rimC, trimC), dotC) / max(top, 1e-4) * 0.55);
  return vec4(paint, a);
}`,
});

/** Thick snow lying on a gabled roof and chimney, matching the gabled-house shape's layout. */
export const roofSnow = defineShape({
  name: 'roof-snow',
  about: 'A rounded blanket of snow growing along a pitched roof and its chimney cap.',
  params: { cover: 0.8, side: 1 },
  glsl: `${HELP}vec4 shape(vec2 uv) {
  vec2 local = uv * 1.35;
  float x = local.x * p_side;
  float a = abs(x);
  float y = local.y;
  float slope = y + 0.76 * a;
  float cv = clamp(p_cover, 0.0, 1.0);
  float t = 0.035 + cv * (0.115 + 0.040 * sin(x * 11.0 + 3.1) + 0.022 * sin(x * 23.0 + 7.0));
  vec2 q = vec2(a - 0.47, slope - (0.78 + t * 0.5));
  vec2 hb = vec2(0.49, t * 0.5 + 0.015);
  float rr = min(hb.x, hb.y) * 0.6;
  float bandD = length(max(abs(q) - hb + rr, vec2(0.0))) - rr;
  float capTop = 0.79 + t * 1.5;
  float chim = sdBox2(vec2(x + 0.53, y - (capTop + 0.72) * 0.5), vec2(0.155, (capTop - 0.72) * 0.5));
  float d = min(bandD, chim);
  float h = clamp((slope - 0.76) / max(t + 0.02, 0.001), 0.0, 1.0);
  vec3 paint = mix(c2, c1, smoothstep(0.0, 0.5, h));
  paint = mix(paint, c0, smoothstep(0.35, 0.85, h));
  float capH = clamp((y - 0.72) / max(t * 1.5, 0.001), 0.0, 1.0);
  paint = chim < bandD ? mix(c2, c0, smoothstep(0.1, 0.8, capH)) : paint;
  return vec4(inked(paint, d), fillw(d, 0.08));
}`,
});

/** Snow piled over the curved ground of the village and filling the bottom of the globe. */
export const globeGroundSnow = defineShape({
  name: 'globe-ground-snow',
  about: 'A growing snowfield filling the bottom of a globe around its houses.',
  params: { cover: 0.8 },
  glsl: `${HELP}vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, 0.16);
  float sphere = length(uv - c) - 0.705;
  float x = uv.x;
  float gy = globeGround(x);
  float cv = clamp(p_cover, 0.0, 1.0);
  float t = 0.028 + cv * (0.045 + 0.013 * sin(x * 21.0 + 1.3) + 0.007 * sin(x * 43.0 - 2.0));
  float top = gy + t;
  float d = max(uv.y - top, sphere);
  float h = clamp((uv.y + 0.56) / max(top + 0.56, 0.001), 0.0, 1.0);
  vec3 paint = mix(c2, c1, smoothstep(0.0, 0.45, h));
  paint = mix(paint, c0, smoothstep(0.35, 0.85, h));
  float fl = hash21(floor(uv * 46.0 + 3.0));
  paint = mix(paint, c0, step(0.94, fl) * 0.5 * cv);
  return vec4(inked(paint, d), fillw(d, 0.08));
}`,
});
