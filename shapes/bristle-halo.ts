import { defineShape } from '../core/define.ts';

/**
 * Shared shading of the backlit bristle halo: one comb of swept, tapered fibres addressed by polar coordinates
 * (r, a) about the rim centre, its backlight behind the roots and little catches at the tips. `R` is the point in
 * the ring's own coordinates and `keep` the coverage of the piece being shaded.
 */
const haloBody = `
  float r = length(R);
  float a = atan(R.y, R.x + 0.000001);
  float t = p_phase;
  float start = 6.2831853 * p_seed;
  float root = p_radius + p_width * (0.12 * sin(7.0*a + start) + 0.09 * cos(13.0*a - start));
  float h = (r - root) / p_reach;
  float z = clamp(h, 0.0, 1.0);
  float wave = 0.5 + 0.5 * sin(3.0*a - t + start);
  float light = 0.5 + 0.5 * cos(2.0*a + 2.0*t - start + 0.75*sin(5.0*a + t));
  float heat = mix(0.62, 0.68*wave + 0.32*light, p_flutter);
  if (p_pass < 0.5) {
    float w = p_width * (0.74 + 0.68 * heat);
    float d = abs(r - root - w * 0.32);
    float body = fillw(d - w, w);
    float aura = EDGE * (0.34 + 0.54 * heat) * halo(d, w * 3.4);
    vec3 col = mix(c0, c1, smoothstep(0.18, 1.1, d/w));
    col = mix(col, c2, heat * (1.0-smoothstep(0.0, 0.6, d/w)));
    return vec4(col, max(body, aura) * keep);
  }

  // Unbend first, then sample an integer number of tufts around the closed circle.
  float drift = p_lean + 0.065*sin(9.0*a + start) + 0.05*p_flutter*sin(4.0*a-t);
  float base = a - drift * z * (0.45 + 0.55*z) * p_reach / max(r, 0.1);
  float cell = (base / 6.2831853 + p_seed) * p_count + 0.34*sin(11.0*base + start + 1.2*sin(5.0*base));
  float id = mod(floor(cell), p_count);
  float rand = hash21(vec2(id, 13.0*p_seed));
  float salt = hash21(vec2(7.0*p_seed, id + 2.0));
  float tuft = 0.5 + 0.5*cos(11.0*base + start + 1.2*sin(5.0*base));
  float flash = 0.5 + 0.5*sin(6.2831853*salt + 3.0*t + 1.2*sin(t + id));
  float lit = mix(0.63, 0.46*heat + 0.54*flash, p_flutter);
  float len = (0.27 + 0.37*rand + 0.36*tuft) * (0.72 + 0.28*lit);
  float s = clamp(h/len, 0.0, 1.0);
  float offset = (fract(cell) - 0.5 + (salt-0.5)*0.22) * 6.2831853 * r / p_count;
  float breadth = 3.14159265 * mix(root, r, 0.75) / p_count * p_weight * (0.96 + 0.31*rand);
  float halfW = max(0.38*PIXEL, breadth * (1.0-0.73*s*s));
  float endD = (h - len) * p_reach;
  float hair = max(abs(offset) - halfW, max(-h*p_reach, endD));
  if (p_pass < 1.5) {
    vec3 col = mix(c0, c1, smoothstep(0.06, 0.58, s));
    col = mix(col, c2, smoothstep(0.4, 0.96, s) * (0.25 + 0.75*lit));
    return vec4(col, fillw(hair, breadth) * keep);
  }
  float spark = smoothstep(0.46, 0.94, lit) * smoothstep(0.31, 0.85, rand);
  float tip = max(abs(offset) - max(0.46*PIXEL, halfW), max(endD, -endD - 0.28*p_reach*spark));
  float shine = fillw(tip, breadth) * smoothstep(0.02, 0.18, spark);
  float haze = 0.52 * EDGE * spark * halo(max(0.0, tip), 1.25*breadth);
  return vec4(mix(c0, c1, spark), max(shine, haze) * keep);
`;

/**
 * One vertical panel of the halo, addressed to a single facet of the wrap: the shading above in the ring's own
 * coordinates R = (xc + uv.x * hx, uv.y * sy), kept only inside its own strip of the ring (X between xa and xb)
 * so the panels can stand around a body turned back in depth while the 2D projection rebuilds the same ring.
 */
export const bristleHalo = defineShape({
  name: 'bristle-halo',
  about: 'One vertical panel of the backlit bristle halo, carrying its own strip of fibres, backlight and tip catches.',
  params: { radius: 0.5, reach: 0.36, width: 0.045, count: 88, lean: 0.2,
    seed: 0, phase: 0, flutter: 0.8, weight: 0.55, pass: 0,
    xc: 0, hx: 0.4, xa: -0.4, xb: 0.4, sy: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 R = vec2(p_xc + uv.x * p_hx, uv.y * p_sy);
  float keep = step(p_xa, R.x) * (1.0 - step(p_xb, R.x));${haloBody}}`,
});
