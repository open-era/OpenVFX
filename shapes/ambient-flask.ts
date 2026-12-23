// A round-bottomed laboratory flask, drawn as two shapes that share one outline: `flaskGlass` is the glass (a thin wall,
// a lip and a sheen) and `flaskLiquid` is what is inside it (clear liquid, with a dye that floods in and swirls). Give both
// layers the same quad. The flask is a body circle with a neck, in -1..1 of the quad, standing on y = -0.85.

import { defineShape } from '../core/define.ts';

// Shared GLSL: the flask's distance field (negative inside the glass's outer edge).
const FLASK_GLSL = `
const vec2 BODY = vec2(0.0, -0.3);
const float BODY_R = 0.55;
float flaskDist(vec2 uv) {
  float dB = length(uv - BODY) - BODY_R;
  vec2 q = abs(uv - vec2(0.0, 0.47)) - vec2(0.16, 0.31);
  float dN = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float k = 0.12;
  float h = clamp(0.5 + 0.5 * (dN - dB) / k, 0.0, 1.0);
  return mix(dN, dB, h) - k * h * (1.0 - h);
}`;

export const flaskGlass = defineShape({
  name: 'flask-glass',
  about:
    'The glass of a round-bottomed flask: a wall and a lip in c0, a curved sheen on the body in c1. Draw it over flaskLiquid with the same quad.',
  params: {
    /** Wall thickness, as a fraction of the quad half-size. */
    wall: 0.05,
    /** Brightness of the sheen, 0..1. */
    sheen: 1,
  },
  glsl: `${FLASK_GLSL}
vec4 shape(vec2 uv) {
  float d = flaskDist(uv);
  float w = max(p_wall, 1.5 * PIXEL);
  float dWall = abs(d + w) - w;
  // The lip: a rounded bar across the top of the neck.
  vec2 ql = abs(uv - vec2(0.0, 0.8)) - vec2(0.235, 0.025);
  float dLip = length(max(ql, 0.0)) + min(max(ql.x, ql.y), 0.0) - 0.02;
  float a = fill(min(dWall, dLip));
  // The sheen: a short bright arc on the left of the round body.
  vec2 v = uv - BODY;
  float ang = atan(v.y, v.x);
  float inArc = smoothstep(2.35, 2.55, ang) * (1.0 - smoothstep(3.0, 3.2, ang));
  float dS = abs(length(v) - (BODY_R - 0.13)) - max(0.022, 0.8 * PIXEL);
  float sh = fill(dS) * inArc * p_sheen;
  vec3 col = sh > a ? c1 : c0;
  return vec4(col, max(a, sh));
}`,
});

export const flaskLiquid = defineShape({
  name: 'flask-liquid',
  about:
    'The liquid in a flask: clear (c0 thinned toward white) up to a level, with a dye of c0 that floods in from the middle (front) and swirls in ' +
    'spiral arms, whose crests are shaded toward c2, with a flash of c1 (hot). tint says how deep the dye is, calm how much of the swirl is left.',
  params: {
    /** Height of the surface in the quad, -1..1. */
    level: -0.08,
    /** How far the dye has spread from the middle of the body, in body radii: 0 none, 1.8 the whole body. */
    front: 0,
    /** Turns the arms have made. Whole turns draw alike. */
    spin: 0,
    /** How tightly the arms wind round the middle. */
    twist: 4,
    /** Spiral arms. Rounded to a whole number. */
    arms: 2,
    /** 1 shows the whole swirl, 0 an even liquid. */
    calm: 1,
    /** Depth of the dye: 1 is full c0, 0 is as clear as the liquid. */
    tint: 1,
    /** How far out the swirl has reached, in body radii. */
    reach: 0,
    /** Wall thickness the liquid keeps clear of, as in flaskGlass. */
    wall: 0.05,
    /** A hot flash of c1 in the middle of the dye, 0..1. */
    hot: 0,
  },
  glsl: `${FLASK_GLSL}
vec4 shape(vec2 uv) {
  float d = flaskDist(uv);
  float w = max(p_wall, 1.5 * PIXEL);
  float dIn = max(d + 1.2 * w, uv.y - p_level);
  float cover = fill(dIn);
  vec2 v = uv - BODY;
  float rr = length(v) / BODY_R;
  float ang = atan(v.y, v.x);
  float arms = max(1.0, floor(p_arms + 0.5));
  float wave = 0.5 + 0.5 * cos(arms * ang - p_twist * rr - 6.2831853 * p_spin);
  // The dye's edge is ragged with the arms while the swirl lasts, and smooth once it has calmed.
  float edge = p_front * (1.0 - 0.45 * p_calm * (1.0 - wave));
  float dye = fill((rr - edge) * 0.28);
  // Arm crests shade toward c2, inside the radius the swirl has reached.
  float inside = 1.0 - smoothstep(p_reach - 0.15, p_reach + 0.35, rr);
  float crest = smoothstep(0.55, 0.95, wave) * inside * p_calm * dye;
  float n = fbm(rot2(p_spin * 3.0) * v * 3.2 + 1.7);
  // Clear liquid is the dye colour thinned right out, so it reads on any backdrop and in any recolour.
  vec3 clear = mix(c0, vec3(1.0), 0.82);
  vec3 dyed = mix(clear, c0, clamp(p_tint, 0.0, 1.0));
  // The dye deepens toward c2 at the glass and low in the flask, and keeps doing so after the swirl has calmed.
  float deep = smoothstep(0.1, 0.8, rr) * 0.8 + (1.0 - smoothstep(-0.85, -0.1, uv.y)) * 0.6;
  dyed = mix(dyed, mix(clear, c2, clamp(p_tint + 0.45, 0.0, 1.0)), clamp(deep, 0.0, 0.95));
  dyed = mix(dyed, c2, crest * 0.85 * p_tint);
  dyed *= 1.0 + (n - 0.5) * 0.22 * p_calm * dye;
  vec3 col = mix(clear, dyed, dye);
  col = mix(col, c1, p_hot * dye * (1.0 - smoothstep(0.0, 1.4, rr)) * 0.75);
  return vec4(col, cover);
}`,
});
