// Shapes for earth.hovering-sand-speck: one faceted grain of sand, its hovering aura, and the pool of light it
// leaves on the ground where it lands. Colours come in as c0, c1 and c2 from the layer.
import { defineShape } from '../core/define.ts';

/** The grain itself: an irregular faceted pebble with a lit face, a shaded rim, a hot glint and a soft bloom. */
export const sandSpeck = defineShape({
  name: 'hovering-sand-speck',
  about: 'A faceted grain of sand with a bright face, a hot glint and a soft bloom around it.',
  params: { bloom: 0.8, glint: 0.55, twist: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float turn = p_twist * (PLAY - 0.5) * 2.0;
  float ca = cos(turn), sa = sin(turn);
  vec2 v = vec2(ca * uv.x + sa * uv.y, -sa * uv.x + ca * uv.y);
  float ang = atan(v.y, v.x);
  float lobes = 0.5 + 0.5 * cos(ang * 5.0 + 6.2831853 * PLAY);
  float tall = 0.78 * (0.86 + 0.28 * fract(PLAY * 7.31));
  vec2 q = v / vec2(0.78, tall);
  float r = length(q);
  float edge = 0.45 + 0.11 * lobes;
  float d = (r - edge) * 0.74;
  float plane = v.y * 0.74 - v.x * 0.67 + 0.08 * (PLAY - 0.5);
  vec3 body = mix(c1, c0, smoothstep(-0.08, 0.07, plane));
  body = mix(body, c1, 0.45 * smoothstep(-0.09, 0.0, d));
  vec2 spot = vec2(-0.16, 0.17) + vec2(0.09, -0.07) * (fract(PLAY * 3.17) - 0.5);
  float glint = 1.0 - smoothstep(0.04, 0.18, length(v - spot));
  body = mix(body, c2, glint * p_glint);
  float bloom = EDGE * p_bloom * halo(max(d, 0.0), 0.42);
  return vec4(inked(body, d), max(fill(d), bloom));
}`,
});

/** The round aura around the hovering grain: soft bloom in soft styles, a clean disc in flat ones. */
export const speckHalo = defineShape({
  name: 'speck-halo',
  about: 'A round aura of light around a hovering grain: a soft bloom in soft styles and a clean ring in flat ones.',
  params: { radius: 0.84, power: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float x = clamp(1.0 - r / p_radius, 0.0, 1.0);
  float plated = 1.0 - smoothstep(0.17, 0.24, EDGE);
  float soft = EDGE * 0.95 * pow(x, p_power);
  float band = abs(r - p_radius * 0.76) - 0.085;
  float a = mix(soft, fill(band), plated);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.7, x));
  vec3 ink = inked(c0, band);
  return vec4(mix(col, ink, plated), a);
}`,
});

/** The pool of light left on the ground: hot centre shading out to the rim, soft or solid by style. */
export const landingGlow = defineShape({
  name: 'landing-glow',
  about: 'A pool of light on the ground where a grain lands, hot at the centre, soft in soft styles and a solid disc in flat ones.',
  params: { radius: 0.86, core: 0.5, power: 1.35 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float x = clamp(1.0 - r / p_radius, 0.0, 1.0);
  float d = r - p_radius;
  float plated = 1.0 - smoothstep(0.17, 0.24, EDGE);
  float soft = EDGE * 1.35 * pow(x, p_power);
  float a = mix(min(soft, 1.0), fill(d), plated);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.85, x));
  float hot = 1.0 - smoothstep(p_core * 0.2, p_core, r);
  col = mix(col, c2, hot);
  return vec4(inked(col, d), a);
}`,
});
