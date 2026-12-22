// Shapes for liquid.syrup-refracted-stripes: the swirling syrup surface with refracted stripe bands spiralling
// into a dark central funnel, the top-down glass rim of the bowl that flat hosts draw in place of the solid bowl,
// and the refracted caustic fringes the syrup throws on the floor around it.
import { defineShape } from '../core/define.ts';

/** A round syrup surface seen from above: refracted stripes wind into a deep central funnel well with a gloss lip. */
export const syrupSwirl = defineShape({
  name: 'syrup-swirl',
  about: 'A circular syrup surface with luminous refracted stripe bands spiralling into a dark funnel with a bright lip.',
  params: { turn: 2, span: 2.4, refract: 1, bands: 6, funnel: 0.34, depth: 0.7, gloss: 1, phase: 0, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float rr = length(uv);
  float disc = fillw(rr - 0.97, 0.5);
  if (disc <= 0.001) return vec4(0.0);
  float ang = atan(uv.y, uv.x);
  float spin = U * p_turn * 6.2831853;
  float fm = max(0.08, p_funnel);
  float sCoord = clamp((0.90 - rr) / 0.80, 0.0, 1.2);
  float sEff = pow(sCoord, 1.45);
  float wob = p_refract * 0.42 * sin(rr * 6.5 - spin * 2.0 + p_phase * 6.2831853);
  float coord = ang - spin - p_span * sEff - wob;
  float bands = max(1.0, p_bands);
  float c = cos(bands * (coord - p_offset));
  float stripe = smoothstep(0.50, 0.94, c);
  float hot = smoothstep(0.85, 0.995, c);
  float throat = 1.0 - smoothstep(0.0, fm, rr);
  float lipT = (rr - fm) / (0.07 + 0.02 * fm);
  float lip = exp(-lipT * lipT);
  float deep = smoothstep(0.02, 0.85, 1.0 - rr);
  vec3 body = mix(c0, c1, 0.22 + 0.68 * deep);
  vec3 lit = mix(mix(c0, c2, 0.25), c2, 0.30 + 0.35 * hot);
  vec3 col = mix(body, lit, stripe * (0.62 - 0.30 * throat));
  vec3 well = mix(c1, c0, 0.10) * (0.38 + 0.30 * clamp(rr / fm, 0.0, 1.0));
  col = mix(col, well, throat * (0.50 + 0.35 * min(1.2, p_depth)));
  float glintC = cos(bands * 2.0 * (ang - spin) - rr * 26.0 + p_phase * 6.2831853);
  col = mix(col, c2, throat * smoothstep(0.55, 0.98, glintC) * 0.5 * p_gloss);
  col = mix(col, c2, lip * (0.20 + 0.30 * p_gloss));
  float arc = smoothstep(0.55, 0.98, cos(ang - 0.9 - p_phase * 6.2831853));
  col = mix(col, c2, arc * smoothstep(0.78, 0.93, rr) * (1.0 - smoothstep(0.93, 0.97, rr)) * 0.4 * p_gloss);
  return vec4(inked(col, rr - 0.97), disc);
}`,
});

/** The glass rim ring of the bowl seen from above, used by flat hosts in place of the solid bowl mesh. */
export const glassRim = defineShape({
  name: 'syrup-glass-rim',
  about: 'A top-down glass rim ring around the syrup with bright highlights caught on its lip.',
  params: { inner: 0.855, outer: 0.985 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a0 = p_inner;
  float a1 = p_outer;
  float d = max(r - a1, a0 - r);
  float cov = fillw(d, 0.35);
  if (cov <= 0.001) return vec4(0.0);
  float ang = atan(uv.y, uv.x);
  float t = clamp((r - a0) / max(0.001, a1 - a0), 0.0, 1.0);
  vec3 col = mix(c2, c0, t);
  float hi = smoothstep(0.40, 0.98, cos(ang - 0.9)) + 0.65 * smoothstep(0.50, 0.98, cos(ang + 2.25));
  col = mix(col, c1, clamp(hi, 0.0, 1.0) * (0.45 + 0.45 * t));
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.20, t)) * 0.5);
  return vec4(inked(col, d), cov);
}`,
});

/** Refracted light stripes thrown across the floor around the bowl in wavy fringes. */
export const causticFringes = defineShape({
  name: 'syrup-caustic-fringes',
  about: 'Bent refracted light fringes radiating over the floor around the bowl.',
  params: { turn: 2, bands: 8, bend: 1, width: 0.19, inner: 0.70, phase: 0, wave: 5.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float inner = max(0.2, p_inner);
  float outer = 0.87;
  float spin = U * p_turn * 6.2831853;
  float wave = sin(r * p_wave - spin * 2.0 + p_phase * 6.2831853);
  float a = ang - spin + p_bend * 0.65 * wave;
  float bands = max(1.0, p_bands);
  float cell = a * bands / 6.2831853;
  float f = fract(cell) - 0.5;
  float span = clamp((r - inner) / max(0.001, outer - inner), 0.0, 1.0);
  float halfW = p_width * (0.5 + 0.5 * span);
  float dist = (abs(f) - halfW) * (6.2831853 / bands) * r;
  float d = max(dist, max(r - outer, inner - r));
  float cov = fillw(d, 0.3);
  cov = max(cov, step(0.2, EDGE) * EDGE * 0.55 * halo(max(d, 0.0), 0.03));
  if (cov <= 0.001) return vec4(0.0);
  float across = clamp(-d / 0.06 + 0.5, 0.0, 1.0);
  vec3 col = mix(c1, c0, across);
  col = mix(col, c2, across * across * span * 0.8);
  return vec4(inked(col, d), cov);
}`,
});
