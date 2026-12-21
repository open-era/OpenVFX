// Shapes for thick oil paint under a moving lamp (liquid.painterly). Both draw the same daub of brushed ridges in a
// square of -1..1 and read the same height field, so the paint and the highlights on its crests always agree.
import { defineShape } from '../core/define.ts';

/**
 * The daub's outline (a rounded block with a ragged edge) and the height of its brushed ridges. Ridges run along the
 * brush angle in strokes that break and wander; each stroke has its own height. The normal comes from differences of
 * the height, and the lamp is a point a little above the paint, so a crest facing it is bright and its far side falls
 * into shadow.
 */
const PAINT = `float daub(vec2 q) {
  vec2 b = abs(q) - vec2(0.84, 0.58);
  float box = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.1;
  return box + (vnoise(q * 5.0 + PLAY * 9.0) - 0.5) * 0.07;
}
float ridgeH(vec2 q) {
  float ca = cos(p_angle);
  float sa = sin(p_angle);
  vec2 r = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
  float bend = p_wave * (vnoise(vec2(r.x * 1.6, r.y * 0.8 + PLAY * 7.0)) - 0.5);
  float s = (r.y + bend * 0.5) * p_ridges * 0.5;
  float id = floor(s);
  float prof = sin(fract(s) * 3.14159265);
  float amp = 0.55 + 0.45 * hash21(vec2(id, floor(PLAY * 50.0)));
  float run = mix(0.35, 1.0, smoothstep(0.15, 0.5, vnoise(vec2(r.x * 1.3 + id * 3.7, id * 1.9))));
  return amp * run * pow(prof, 1.2);
}
// Lamp light on the paint at q: x diffuse, y highlight. p_lx, p_ly is the lamp, p_on how bright it is.
vec2 lampOn(vec2 q) {
  float e = 0.012;
  vec2 g = vec2(ridgeH(q + vec2(e, 0.0)) - ridgeH(q - vec2(e, 0.0)), ridgeH(q + vec2(0.0, e)) - ridgeH(q - vec2(0.0, e))) / (2.0 * e);
  vec3 n = normalize(vec3(-g * 0.06 * p_relief, 1.0));
  vec3 to = vec3(vec2(p_lx, p_ly) - q, 0.5);
  float dist = length(to);
  vec3 l = to / dist;
  float att = p_on / (1.0 + 0.9 * dist * dist * (1.4 / max(p_reach, 0.3)));
  float diff = max(dot(n, l), 0.0) * att;
  float spec = pow(max(dot(n, normalize(l + vec3(vec2(0.0), 1.0))), 0.0), mix(8.0, 70.0, clamp(p_gloss / 1.5, 0.0, 1.0))) * att;
  return vec2(diff, spec);
}
`;

/**
 * The paint: troughs in c1, crests in c0, lit by the lamp with c2's warm light, and darker where the ridges leave
 * shadow. Flat themes shade in three steps.
 */
export const impastoPaint = defineShape({
  name: 'impasto-paint',
  about: 'A daub of thick brushed paint under a moving lamp: c0 the crests, c1 the troughs, c2 the lamp\'s warm light.',
  params: { angle: 0.2, ridges: 8, wave: 0.6, relief: 1, shade: 0.65, lx: 0, ly: 0.8, on: 1, reach: 1, gloss: 0.8, level: 0 },
  glsl: `${PAINT}
vec4 shape(vec2 q) {
  float d = daub(q);
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  float h = ridgeH(q);
  vec3 col = mix(c1, c0, smoothstep(0.1, 0.8, h));
  // Troughs sit in their own shadow.
  col *= mix(1.0 - 0.6 * p_shade, 1.0, smoothstep(0.0, 0.55, h));
  vec2 lit = lampOn(q);
  float diff = mix(lit.x, floor(lit.x * 3.0 + 0.5) / 3.0, cel);
  col = col * (0.58 + 0.5 * diff) + c2 * (0.85 * diff);
  // The thick edge of the daub catches a little of the lamp's colour too.
  col = mix(col, c2, 0.35 * (1.0 - smoothstep(0.0, 0.07, -d)) * (0.3 + 0.7 * p_on));
  // The first coat fills the whole daub. Higher coats follow only raised pigment.
  float coat = p_level <= 0.0 ? 1.0 : smoothstep(p_level - 0.06, p_level + 0.06, h) * smoothstep(0.0, 0.025, -d);
  return vec4(inked(col, d), fillw(d, 0.1) * coat);
}`,
});

/** The highlights the lamp leaves on the crests: c0 the glint, c1 its hot centre. Nothing is drawn where it does not catch. */
export const impastoGloss = defineShape({
  name: 'impasto-gloss',
  about: 'The bright glints the lamp leaves along paint crests, cut to the daub: c0 the glint, c1 its hot centre.',
  params: { angle: 0.2, ridges: 8, wave: 0.6, relief: 1, shade: 0.65, lx: 0, ly: 0.8, on: 1, reach: 1, gloss: 0.8 },
  glsl: `${PAINT}
vec4 shape(vec2 q) {
  float d = daub(q + vec2(0.0));
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  float s = lampOn(q).y * (1.1 + 1.0 * p_gloss);
  float a = mix(smoothstep(0.1, 0.5, s), step(0.22, s), cel);
  float hot = mix(smoothstep(0.5, 1.2, s), step(0.6, s), cel);
  return vec4(mix(c0, c1, hot), a * fillw(d + 0.02, 0.1));
}`,
});
