// Shapes for a round floor drain seen on the floor: the dark recessed pit (`drainPit`) with a wet spiral
// circling down it, and the cast-iron grate (`drainGrate`) with its flange ring, lugs and parallel slot bars.
import { defineShape } from '../core/define.ts';

export const drainPit = defineShape({
  name: 'drain-pit',
  about: 'The dark recessed pit of a floor drain with a wet swirl circling down its throat. c0 the shadowed depth, c1 the swirl.',
  params: {
    /** Opening edge as a fraction of the quad half-size; leave margin outside for the rim. */
    radius: 0.84,
    /** How tightly the wet spiral winds. */
    swirl: 0.9,
    /** Turns the spiral has made, in whole or partial turns. */
    turn: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(p_radius, 0.001);
  float d = r - rad;
  float ang = atan(uv.y, uv.x);
  float rr = clamp(r / rad, 0.0, 1.0);
  float spin = 6.2831853 * (p_turn + p_swirl * U);
  float spiral = 3.0 * (ang - spin) - 7.0 * log(max(rr, 0.06));
  float band = pow(0.5 + 0.5 * cos(spiral), 2.6);
  float glint = band * smoothstep(0.04, 0.3, rr) * (1.0 - smoothstep(0.62, 0.96, rr));
  vec3 col = mix(c0, c1, glint * 0.6);
  col = mix(col, c1, 0.18 * smoothstep(0.55, 1.0, rr));
  return vec4(inked(col, d), fill(d));
}`,
});

export const drainGrate = defineShape({
  name: 'drain-grate',
  about: 'A round cast-iron floor drain grate: a bolted outer flange ring and parallel slot bars across the opening. c0 lit iron, c1 shaded iron, c2 rim glint.',
  params: {
    /** Grate edge as a fraction of the quad half-size. */
    radius: 0.84,
    /** Number of parallel slot bars across the opening. */
    bars: 4,
    /** Half-width of each bar in uv units; the gap between bars is the dark slot. */
    bar: 0.068,
    /** Width of the outer flange ring and inner frame. */
    rim: 0.105,
    /** Strength of the bright wear glint on the lit edges. */
    glint: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rad = max(p_radius, 0.001);
  float rimW = max(p_rim, 0.001);
  float inner = rad * 0.86;
  float flangeIn = rad * 0.9;
  float flangeOut = rad + rimW;
  float dFlange = max(r - flangeOut, flangeIn - r);
  float seg = 6.2831853 / 6.0;
  float k = floor(ang / seg + 0.5);
  vec2 lc = vec2(cos(k * seg), sin(k * seg)) * (flangeOut - rimW * 0.3);
  float dLug = length(uv - lc) - rimW * 0.46;
  float dRing = abs(r - inner * 0.94) - rimW * 0.3;
  float n = max(1.0, floor(p_bars + 0.5));
  float halfSpan = inner * 0.92;
  float v = clamp(uv.y / max(halfSpan, 0.001), -1.0, 1.0);
  float cell = (v * 0.5 + 0.5) * n;
  float t = abs(fract(cell) - 0.5) * (2.0 * halfSpan / n);
  float dBars = max(t - p_bar, r - inner * 0.98);
  float d = min(min(dFlange, dLug), min(dRing, dBars));
  vec2 dir = uv / max(r, 1e-4);
  float side = dot(dir, vec2(-0.55, 0.75));
  float edge = smoothstep(0.0, 0.06, -d);
  float tone = clamp(0.42 + 0.38 * side + 0.34 * edge, 0.0, 1.0);
  vec3 col = mix(c1, c0, tone);
  float glint = pow(clamp(side, 0.0, 1.0), 3.0) * (1.0 - edge * 0.6) * p_glint;
  col = mix(col, c2, clamp(glint, 0.0, 1.0));
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});
