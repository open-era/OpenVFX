// Shapes for the blistering dough effect: the top-down dough cushion and its swelling gas blisters (the flat
// silhouette each solid mesh stands in for), the floury contact ring at the foot, and the floury steam puff.
import { defineShape } from '../core/define.ts';

/** A low rounded cushion of dough seen from above: shaded outer rim, lit crown and a glossy shoulder band. */
export const doughCushion = defineShape({
  name: 'dough-cushion',
  about: 'A low rounded cushion of dough from above, lit from the upper left with a bright glossy streak on its crown.',
  params: { bulge: 1, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + 0.022 * sin(ang * 3.0 + PLAY * 6.28) + 0.013 * sin(ang * 5.0 + 1.7 + PLAY * 3.1);
  float r = length(uv) / wob;
  float d = (r - 1.0) * 0.55;
  float lit = clamp(0.50 + 0.46 * (uv.y - uv.x), 0.0, 1.0);
  vec3 body = mix(c1, c0, 0.18 + 0.82 * lit);
  float rim = smoothstep(0.70, 1.0, r);
  body = mix(body, c1, 0.50 * rim);
  float crown = halo(abs(length(uv - vec2(-0.18, 0.22)) - 0.62 * p_bulge), 0.30);
  body = mix(body, c2, 0.42 * crown);
  float sheen = length(vec2((uv.x + 0.34) * 0.95, (uv.y - 0.30) * 1.85));
  float band = fillw((abs(sheen - 0.36) - 0.100) * 0.60, 0.14) * p_sheen;
  body = mix(body, c2, clamp(0.90 * band, 0.0, 1.0));
  return vec4(inked(body, d), fill(d));
}`,
});

/** A gas blister lifting the dough skin: a round dome from above with a bright curved gloss and a pin glint. */
export const blisterCap = defineShape({
  name: 'blister-cap',
  about: 'A swelling gas blister seen from above, shaded toward its foot with a glossy curved streak and a pin glint.',
  params: { gloss: 1, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + 0.030 * sin(ang * 2.0 + PLAY * 6.28 + p_tilt);
  float r = length(uv) / wob;
  float d = (r - 1.0) * 0.55;
  float lit = clamp(0.52 + 0.52 * (uv.y - uv.x), 0.0, 1.0);
  vec3 body = mix(c1, c0, 0.14 + 0.86 * lit);
  body = mix(body, c2, 0.34 * smoothstep(0.62, 0.98, lit));
  float rim = smoothstep(0.72, 1.0, r);
  body = mix(body, c1, 0.44 * rim);
  float hl = length(vec2((uv.x + 0.28) * 0.95, (uv.y - 0.34) * 1.30));
  float streak = fillw((abs(hl - 0.32) - 0.062) * 0.85, 0.14) * p_gloss;
  body = mix(body, c2, clamp(0.92 * streak, 0.0, 1.0));
  float pin = length((uv - vec2(-0.04, 0.54)) * vec2(1.0, 1.25));
  body = mix(body, c2, clamp(0.90 * fillw((pin - 0.070) * 0.90, 0.09) * p_gloss, 0.0, 1.0));
  return vec4(inked(body, d), fill(d));
}`,
});

/** The floury contact ring on the floor around the foot of the dough cushion. */
export const doughFoot = defineShape({
  name: 'dough-foot',
  about: 'A thin raised floury ring on the floor round the dough foot, lit on its upper-left edge.',
  params: { radius: 0.9, width: 0.055 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + 0.028 * sin(ang * 2.0 + PLAY * 6.28) + 0.016 * sin(ang * 5.0 - PLAY * 4.1);
  float r = length(uv) / wob;
  float ring = abs(r - p_radius) - p_width;
  float band = ring * 0.62;
  vec3 rgb = mix(c1, c0, smoothstep(p_radius - p_width, p_radius + p_width, r));
  float lip = fillw((abs(r - (p_radius - p_width * 0.5)) - p_width * 0.22) * 0.62, 0.09);
  rgb = mix(rgb, c2, 0.85 * lip * (1.0 - smoothstep(-0.35, 0.35, uv.x - uv.y)));
  return vec4(inked(rgb, band), fill(band));
}`,
});

/** A soft rounded puff of warm floury steam with a lit top and shaded belly, the flat fallback of the volume. */
export const steamPuff = defineShape({
  name: 'steam-puff',
  about: 'A soft rounded puff of floury steam made of joined lobes with a lit crown and a shaded belly.',
  params: { lift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float e1 = length(uv / vec2(0.82, 0.72)) - 0.86;
  float e2 = length((uv - vec2(-0.34, -0.10)) / vec2(0.56, 0.50)) - 0.86;
  float e3 = length((uv - vec2(0.36, -0.06)) / vec2(0.58, 0.52)) - 0.86;
  float e4 = length((uv - vec2(0.06, 0.40 + 0.07 * p_lift)) / vec2(0.50, 0.44)) - 0.86;
  float d = min(min(e1, e2), min(e3, e4)) * 0.42;
  float lit = clamp(0.50 + 0.54 * (uv.y - 0.30 * uv.x), 0.0, 1.0);
  vec3 body = mix(c2, c1, smoothstep(0.16, 0.55, lit));
  body = mix(body, c0, smoothstep(0.56, 0.92, lit));
  return vec4(inked(body, d), fill(d));
}`,
});
