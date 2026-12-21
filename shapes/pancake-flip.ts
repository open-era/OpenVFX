import { defineShape } from '../core/define.ts';

/** A thick golden pancake turning end over end: toasted top face, pale underside, and a browned crust edge. */
export const pancakeFlip = defineShape({
  name: 'pancake-flip',
  about: 'A round pancake mid-flip, its golden toasted top, pale underside and crisp golden crust turning in perspective.',
  params: { turn: 0, thick: 0.17, brown: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float R = 0.84;
  float c = cos(p_turn);
  float s = sin(p_turn);
  float span = max(abs(c), 0.02);
  float side = p_thick * s;
  float off = p_thick * abs(s);
  float dir = c >= 0.0 ? 1.0 : -1.0;
  float chord = sqrt(max(R * R - uv.x * uv.x, 0.0));
  float d = max(abs(uv.x) - R, abs(uv.y) - (off + abs(c) * chord));
  float faceMask = (1.0 - smoothstep(-0.022, 0.022, abs(uv.y - dir * side) - abs(c) * chord)) * smoothstep(0.04, 0.22, abs(c));
  vec2 q = vec2(uv.x, clamp((uv.y - dir * side) / span, -1.3, 1.3)) / R;
  float rr = length(q);
  float ang = atan(q.y, q.x + 0.0001);
  float blobs = fbm(q * 2.6 + vec2(PLAY * 5.3, PLAY * 2.1));
  float speck = vnoise(q * 7.5 - PLAY * 4.0);
  float toast = smoothstep(0.38, 0.82, blobs) * (0.25 + 0.75 * p_brown);
  float rim = smoothstep(0.62, 0.91, rr);
  float gloss = smoothstep(0.55, 0.95, 0.5 + 0.5 * sin(q.x * 3.2 - q.y * 2.7 + PLAY * 6.0));
  vec3 top = mix(c0, c1, 0.16 + 0.52 * toast);
  top = mix(top, c1, 0.34 * rim * (0.45 + 0.55 * p_brown));
  top = mix(top, c2, 0.26 * smoothstep(0.62, 0.95, speck) * (1.0 - 0.45 * toast));
  top = mix(top, c2, 0.28 * gloss * smoothstep(0.12, 0.72, rr) * (1.0 - rim));
  vec3 under = mix(c2, c0, 0.6);
  under = mix(under, c1, 0.46 * rim * (0.45 + 0.55 * p_brown));
  under = mix(under, c2, 0.22 * smoothstep(0.58, 0.94, speck));
  under = mix(under, c0, 0.24 * (0.5 + 0.5 * cos(ang * 9.0 + PLAY * 4.0)) * smoothstep(0.18, 0.78, rr));
  vec3 crust = mix(c0, c1, 0.22 + 0.30 * (0.5 + 0.5 * sin(uv.x * 17.0 + PLAY * 7.0)));
  crust = mix(crust, c2, 0.22 * smoothstep(0.55, 0.95, sin(uv.x * 23.0 + uv.y * 5.0 + PLAY * 3.0)));
  vec3 paint = mix(crust, c >= 0.0 ? top : under, faceMask);
  return vec4(inked(paint, d * 0.9), fillw(d, 0.4));
}`,
});

/** A shallow iron skillet seen from above the rim: outer wall, inner well and a long handle out to the left. */
export const skilletPan = defineShape({
  name: 'skillet-pan',
  about: 'A shallow round skillet with a bright upper rim, a darker inner well and a long riveted handle to the left.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(uv.x * ASPECT, uv.y);
  vec2 bc = vec2(0.242, 0.0);
  vec2 bo = (a - bc) / vec2(2.016, 0.677);
  float dOuter = (length(bo) - 1.0) * 0.677;
  vec2 bi = (a - vec2(0.242, -0.05)) / vec2(1.694, 0.555);
  float dInner = (length(bi) - 1.0) * 0.555;
  vec2 h0 = vec2(-1.72, 0.03);
  vec2 hb = vec2(-3.24, 0.38) - h0;
  vec2 pa = a - h0;
  float ht = clamp(dot(pa, hb) / dot(hb, hb), 0.0, 1.0);
  vec2 hoff = pa - hb * ht;
  float dHandle = length(hoff) - 0.115;
  float dHole = length(a - vec2(-2.98, 0.32)) - 0.048;
  float d = max(min(dOuter, dHandle), -dHole);
  float sheen = 0.5 + 0.5 * sin(a.x * 1.4 + a.y * 2.6 + PLAY * 3.0);
  float hi = smoothstep(0.15, 0.95, bo.y) * (1.0 - 0.55 * smoothstep(-1.2, 0.4, bo.x));
  vec3 wall = mix(c0, c1, 0.38 + 0.30 * sheen);
  wall = mix(wall, c2, 0.72 * hi);
  vec3 well = mix(c0 * 0.62, c1 * 0.58, 0.28 + 0.30 * sheen);
  well = mix(well, c2, 0.34 * smoothstep(0.25, 0.95, -bi.y) * (0.4 + 0.6 * sheen));
  float oil = smoothstep(0.2, 0.9, bi.x * 0.35 - bi.y * 0.9 + 0.2 * sin(PLAY * 5.0 + bi.x * 3.0));
  vec3 bowl = mix(wall, well, fillw(dInner, 0.35));
  bowl = mix(bowl, c2, 0.68 * fillw(abs(dOuter + 0.045) - 0.028, 0.12) * smoothstep(-0.5, 0.6, bo.y));
  bowl = mix(bowl, c2, 0.24 * oil * fillw(dInner, 0.3));
  float up = smoothstep(-0.15, 0.9, hoff.y / 0.115);
  vec3 handleCol = mix(c0, c1, 0.30 + 0.55 * up);
  handleCol = mix(handleCol, c2, 0.45 * smoothstep(0.45, 0.95, up));
  handleCol = mix(handleCol, c0 * 0.72, 0.4 * (1.0 - smoothstep(0.02, 0.07, abs(ht - 0.10))));
  vec3 paint = mix(bowl, handleCol, fillw(dHandle, 0.22));
  return vec4(inked(paint, d * 0.55), fillw(d, 0.24));
}`,
});
