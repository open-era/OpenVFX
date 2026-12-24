// Shapes for a quiet coffee pot: the round ceramic pot holding the brew, the single glossy sphere of floating
// liquid, and the small elliptical ripples that spread across its crown where the pour lands.
import { defineShape } from '../core/define.ts';

/** A round ceramic pot: bellied body, rolled rim round a dark coffee mouth, ear handles and a glazed stripe. */
export const coffeePot = defineShape({
  name: 'coffee-pot',
  about:
    'A round ceramic coffee pot: c0 its glazed body, c1 the rim, handles and glaze highlights, c2 the dark coffee ' +
    'surface visible inside its mouth.',
  params: {},
  glsl: `float potWidth(float y) {
  return mix(0.40, 0.76, smoothstep(-0.86, 0.02, y)) - 0.055 * smoothstep(0.18, 0.60, y);
}
vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float w = potWidth(y);
  float bx = clamp(x / 0.42, -1.0, 1.0);
  float bottom = -0.85 + 0.11 * bx * bx;
  float body = max(max(abs(x) - w, bottom - y), y - 0.60);
  float er = length(vec2(x / 0.80, (y - 0.60) / 0.155));
  float rim = (er - 1.0) * 0.155;
  float em = length(vec2(x / 0.71, (y - 0.605) / 0.105));
  float mouth = (em - 1.0) * 0.105;
  vec2 hc = vec2(abs(x) - 0.74, y - 0.15);
  float eh = length(vec2(hc.x / 0.085, hc.y / 0.155));
  float handle = (eh - 1.0) * 0.085 - 0.034;
  float d = min(body, min(rim, handle));
  // Body glaze: lit from the upper left, shaded to the right and darker at the foot.
  float nx = x / max(w, 0.05);
  vec3 bodyCol = mix(c0, c1, 0.44 * (1.0 - smoothstep(-0.65, 0.55, nx)) * smoothstep(-0.86, 0.32, y));
  bodyCol = mix(bodyCol, c0 * c0 * 0.72, 0.58 * smoothstep(0.10, 0.95, nx));
  bodyCol = mix(bodyCol, c0 * c0 * 0.78, 0.4 * (1.0 - smoothstep(-0.86, -0.46, y)));
  bodyCol = mix(bodyCol, mix(c2, c1, 0.18), 0.82 * fillw(abs(y + 0.44) - 0.064, 0.09));
  bodyCol = mix(bodyCol, c1, 0.5 * fillw(abs(bottom - 0.075 - y) - 0.02, 0.05) * fillw(body, 0.1));
  // Rolled rim: bright lip along the top, a soft lip shadow in front of the mouth.
  vec3 rimCol = mix(c0, c1, 0.5 + 0.4 * smoothstep(0.58, 0.75, y));
  rimCol = mix(rimCol, c0 * c0 * 0.6, 0.6 * (1.0 - smoothstep(0.50, 0.60, y)) * smoothstep(0.44, 0.50, y));
  // Coffee surface inside the mouth, with a crescent of reflected light at the front.
  vec3 mouthCol = mix(c2 * c0 * 0.42, c2, 0.3 + 0.28 * (1.0 - smoothstep(0.52, 0.66, y)));
  float arc = max(abs(em - 0.8) * 0.105 - 0.011, y - 0.59);
  mouthCol = mix(mouthCol, c1, 0.4 * fillw(arc, 0.08));
  // Ear handles: the outer face catches the light, the inner edge falls to shade.
  vec3 handleCol = mix(c0 * c0 * 0.82, c1, 0.42 * (1.0 - smoothstep(-0.02, 0.16, hc.y)) * (1.0 - smoothstep(-0.05, 0.10, hc.x)));
  // Compose by region: body, rim, coffee mouth, handle.
  float mRim = fillw(rim, 0.14);
  float mMouth = fillw(mouth, 0.12);
  float mHandle = fillw(handle, 0.08);
  vec3 col = bodyCol;
  col = mix(col, rimCol, mRim);
  col = mix(col, mouthCol, mMouth);
  col = mix(col, handleCol, mHandle * (1.0 - mMouth));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A single glossy sphere of floating liquid: shaded body, window highlight, rim light and a slow inner sheen. */
export const coffeeOrb = defineShape({
  name: 'coffee-orb',
  about:
    'A clean sphere of liquid: c0 the body, c1 the window highlight and rim light, c2 the deeper edge. radius is the ' +
    'sphere as a share of the quad; phase turns the inner sheen; wobble 0 is a perfect circle; solid 1 bands it flat.',
  params: { radius: 0.8, wobble: 0.35, phase: 0, shade: 1, solid: 0, shine: 1 },
  glsl: `float orbEdge(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float ph = p_phase * 6.2831853;
  float w = sin(2.0 * a + 3.0 * ph + 6.2831853 * PLAY);
  return p_radius * (1.0 + 0.024 * p_wobble * w);
}
vec4 shape(vec2 uv) {
  float re = orbEdge(uv);
  float len = length(uv);
  float d = len - re;
  float rr = clamp(len / max(re, 0.001), 0.0, 1.0);
  float sh = clamp(p_shade * pow(rr, 2.3), 0.0, 1.0);
  float ph = p_phase * 6.2831853;
  float sw = vnoise(uv * 3.0 + vec2(cos(ph), sin(ph)) * 0.7 + PLAY * 7.0) - 0.5;
  sh = mix(clamp(sh + 0.16 * sw * (1.0 - rr * 0.55), 0.0, 1.0), floor(clamp(sh + 0.04 * sw, 0.0, 1.0) * 3.0 + 0.5) / 3.0, p_solid);
  vec3 col = mix(c0, c2, sh);
  // Window highlight at the upper left and a small companion glint.
  vec2 h = (uv - vec2(-0.30, 0.32) * re) / re;
  float hl = fillw((length(vec2(h.x * 0.82, h.y * 1.38)) - 0.21 * p_shine) * re, 0.2);
  vec2 g = (uv - vec2(-0.42, 0.11) * re) / re;
  float gl = fillw((length(g) - 0.055 * p_shine) * re, 0.1);
  // Rim light along the lower right edge.
  vec2 dir = uv / max(len, 0.001);
  float side = dot(dir, vec2(0.68, -0.73));
  float band = fillw(abs(rr - 0.87) * re - 0.04 * re, 0.14) * smoothstep(0.25, 0.70, side);
  float tint = max(hl, max(gl, band * 0.78 * min(p_shine, 1.0)));
  col = mix(col, c1, tint * mix(0.78, 1.0, p_solid));
  return vec4(inked(col, d), fill(d));
}`,
});

/** Elliptical ripple rings spreading over the crown of the sphere, cut off where they meet its edge. */
export const coffeeRipple = defineShape({
  name: 'coffee-ripple',
  about:
    'Elliptical ripple rings spreading from the crown of the sphere, clipped to its outline: c0 the outer ring, c1 ' +
    'its bright crest. front is how far the first ring has spread; the others trail it by gap.',
  params: { front: 0.3, width: 0.07, gap: 0.24, rings: 2, squash: 0.42, centerY: 0.46, clipY: -0.52, clipR: 0.99 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float e = length(vec2(uv.x, (uv.y - p_centerY) / p_squash));
  float cover = 0.0;
  float crest = 0.0;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    if (fi < p_rings - 0.5) {
      float ri = p_front - fi * p_gap;
      float wi = p_width * (1.0 - 0.18 * fi);
      float cv = fillw(abs(e - ri) - wi * 0.5, max(wi, 0.03)) * step(0.0, ri);
      crest = max(crest, cv * (1.0 - clamp(abs(e - ri) / max(wi * 0.5, 0.001), 0.0, 1.0)));
      cover = max(cover, cv);
    }
  }
  float inside = fillw(length(uv - vec2(0.0, p_clipY)) - p_clipR, 0.14);
  return vec4(mix(c0, c1, crest * 0.85), cover * inside);
}`,
});

/** The continuous falling stream of coffee: a glossy wavy column with travelling glints. */
export const coffeeStream = defineShape({
  name: 'coffee-stream',
  about:
    'A continuous falling stream of coffee: c0 the body, c1 its glossy highlight and travelling glints, c2 the shaded ' +
    'side. It rounds to a thin neck at the top and keeps falling.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float wob = 0.07 * sin(y * 4.5 + T * 5.0);
  float cap = (1.0 - smoothstep(0.86, 1.0, y)) * smoothstep(-1.0, -0.78, y);
  float taper = 0.42 + 0.58 * (1.0 - smoothstep(0.26, 0.92, y));
  float w = 0.58 * taper * cap * (0.86 + 0.14 * sin(y * 5.0 - T * 6.0));
  float d = abs(uv.x - wob) - w;
  float nx = clamp((uv.x - wob) / max(w, 0.02), -1.0, 1.0);
  vec3 col = mix(c0, c2, 0.52 * smoothstep(-0.15, 0.95, nx));
  col = mix(col, c1, 0.46 * (1.0 - smoothstep(-0.7, 0.5, nx)));
  float glint = fillw(abs((uv.x - wob) + w * 0.38) - w * 0.16, 0.12);
  col = mix(col, c1, 0.75 * glint);
  float beads = 0.5 + 0.5 * sin(y * 7.5 + T * 6.5);
  col = mix(col, c1, 0.22 * beads * smoothstep(-0.85, 0.15, y));
  return vec4(inked(col, d), fill(d));
}`,
});
