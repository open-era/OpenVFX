// Shapes for the folded toy wheel: the painted face of the folded paper wheel (its two vane sets and its hub),
// the light rays springing from the fold ridges and the pool the glow throws on the floor. The 3D solids in
// effects/ambient/folded-toy-wheel.ts carry the same outline, so the 2D view is the projection of the solid.
import { defineShape } from '../core/define.ts';

// Distances in the wheel's own unit circle (radius 1 at the rim, y up), turned back into the quad's uv units.
const HELPERS = `
float ftwEdge(vec2 p, vec2 a, vec2 b) { return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x); }
vec2 ftwPolar(float a, float r) { return vec2(cos(a), sin(a)) * r; }
float ftwSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float ftwTri(vec2 p, vec2 a, vec2 b, vec2 c) {
  float e = min(min(ftwEdge(p, a, b), ftwEdge(p, b, c)), ftwEdge(p, c, a));
  float d = min(min(ftwSeg(p, a, b), ftwSeg(p, b, c)), ftwSeg(p, c, a));
  return e > 0.0 ? -d : d;
}
`;

export const foldedVanes = defineShape({
  name: 'folded-vanes',
  about: 'One colour set of folded paper wheel blades: swept vanes with a raised fold ridge, glowing hot along the fold and rim.',
  params: { vanes: 5, fold: 0.26, angle: 0, parity: 0, glow: 0, wheel: 0.9 },
  glsl: `${HELPERS}vec4 shape(vec2 uv) {
  float R = clamp(p_wheel, 0.2, 1.0);
  vec2 q = uv / R;
  float r = length(q);
  if (r > 1.1) return vec4(c0, 0.0);
  float n = max(3.0, floor(p_vanes + 0.5));
  float stepA = 6.28318530718 / n;
  float ang = atan(q.y, q.x) + p_angle;
  float sec = floor(ang / stepA);
  float a = ang - sec * stepA;
  float vi = mod(sec, n);
  if (abs(mod(vi, 2.0) - p_parity) > 0.5) return vec4(c0, 0.0);
  vec2 lp = r * vec2(cos(a), sin(a));
  // The same vane as the 3D solid: a hub corner, a rim corner, the raised ridge tip and the swept tail.
  vec2 A0 = ftwPolar(0.02 * stepA, 0.17);
  vec2 A1 = ftwPolar(0.16 * stepA, 0.94);
  vec2 A2 = ftwPolar(0.60 * stepA, 1.0);
  vec2 A3 = ftwPolar(0.98 * stepA, 0.72);
  float d1 = ftwTri(lp, A0, A1, A2);
  float d2 = ftwTri(lp, A0, A2, A3);
  float d = min(d1, d2);
  if (d > 0.3) return vec4(c0, 0.0);
  float duv = d * R;
  float glowK = clamp(p_glow, 0.0, 1.0);
  float foldK = clamp(p_fold, 0.0, 1.0);
  // The facet before the ridge catches the light; the one past it falls into shade that deepens with the fold.
  vec3 lit = mix(c0, c2, 0.30 * glowK * smoothstep(0.24, 1.0, r));
  vec3 shade = mix(mix(c0, c1, 0.36 + 0.5 * foldK), c2, 0.14 * glowK);
  vec3 col = mix(shade, lit, step(d1, d2));
  // A crease line at the ridge, bright when the fold glows.
  float ridge = ftwSeg(lp, A0, A2);
  col = mix(col, mix(c1, c0, 0.45), (1.0 - smoothstep(0.0, 0.09 + 0.22 * foldK, ridge)) * 0.42);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.032, ridge)) * (0.32 + 0.68 * glowK) * 0.85);
  // Rim and hub end heat up as the wheel lights.
  col = mix(col, c2, smoothstep(0.76, 1.0, r) * 0.55 * glowK);
  col = mix(col, c2, (1.0 - smoothstep(0.12, 0.30, r)) * 0.48 * glowK);
  return vec4(inked(col, duv), fillw(duv, 0.34));
}`,
});

export const foldedHub = defineShape({
  name: 'folded-hub',
  about: 'The round paper button and pin that hold the folded wheel together, its pin hot and haloed when it glows.',
  params: { glow: 0, hub: 0.78 },
  glsl: `vec4 shape(vec2 uv) {
  float R = clamp(p_hub, 0.2, 1.0);
  float ru = length(uv);
  float d = ru - R;
  if (d > 0.6 * R) return vec4(c0, 0.0);
  float r = ru / R;
  float glowK = clamp(p_glow, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(1.0 - r * 0.85, 0.0, 1.0));
  // A turned rim round the button face, a ring line and the bright pin at the centre.
  col = mix(col, mix(c1, c0, 0.3), stroke(ru - 0.76 * R, 0.11 * R) * 0.85);
  col = mix(col, c2, stroke(ru - 0.56 * R, 0.045 * R) * (0.35 + 0.65 * glowK) * 0.8);
  col = mix(col, mix(c0, c2, 0.3 + 0.7 * glowK), 1.0 - smoothstep(0.14 * R, 0.34 * R, ru));
  float a = fillw(d, 0.3);
  float haloA = EDGE * 0.62 * glowK * halo(max(d, 0.0), 0.55 * R) * (1.0 - smoothstep(0.86, 1.0, ru));
  vec4 sp = vec4(inked(col, d), a);
  float outA = max(sp.a, haloA);
  return vec4(mix(c1, sp.rgb, sp.a / max(outA, 1e-4)), outA);
}`,
});

export const foldedRays = defineShape({
  name: 'folded-rays',
  about: 'Light springing from the fold ridges of the wheel, one ray per blade, sweeping round as the wheel turns.',
  params: { rays: 5, angle: 0, inner: 0.18, reach: 0.95, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.995) return vec4(c0, 0.0);
  float n = max(3.0, floor(p_rays + 0.5));
  float stepA = 6.28318530718 / n;
  float ang = atan(uv.y, uv.x) + p_angle - 0.60 * stepA;
  float sec = floor(ang / stepA + 0.5);
  float a = ang - sec * stepA;
  float s = abs(a) / (0.5 * stepA);
  float glowK = clamp(p_glow, 0.0, 1.0);
  float inner = clamp(p_inner, 0.05, 0.55);
  float outer = max(inner + 0.12, clamp(p_reach, 0.12, 0.97));
  float t = clamp((r - inner) / (outer - inner), 0.0, 1.0);
  // A tapering wedge from the ridge foot to a point, with its edges kept soft for the light path.
  float width = mix(1.0, 0.16, t);
  float edge = (s - width) * r * (0.5 * stepA) * 0.85;
  float dd = max(max(inner - r, r - outer), edge);
  float fillA = fillw(dd, 0.42);
  vec3 col = mix(c2, c1, smoothstep(0.08, 0.92, t));
  col = mix(col, c0, (1.0 - smoothstep(0.0, 0.42, t)) * 0.6);
  // A tight halo close to each ray only, faded out well before the quad edge so no square or disc edge shows.
  float soft = EDGE * 0.42 * glowK * halo(max(dd, 0.0), 0.085) * (1.0 - smoothstep(0.7, 0.97, r));
  vec4 sp = vec4(inked(col, dd), fillA);
  float outA = max(sp.a, soft);
  return vec4(mix(c1, sp.rgb, sp.a / max(outA, 1e-4)), outA);
}`,
});

export const foldedPool = defineShape({
  name: 'folded-pool',
  about: 'The pool of light a glowing folded wheel throws on the floor, its folded wedges turning with the wheel.',
  params: { rays: 5, angle: 0, glow: 1, spread: 0.94 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.995) return vec4(c0, 0.0);
  float glowK = clamp(p_glow, 0.0, 1.0);
  float spread = clamp(p_spread, 0.3, 0.98);
  float n = max(3.0, floor(p_rays + 0.5));
  float stepA = 6.28318530718 / n;
  float ang = atan(uv.y, uv.x) + p_angle - 0.60 * stepA;
  float a = abs(ang - floor(ang / stepA + 0.5) * stepA);
  float wedge = smoothstep(0.5 * stepA, 0.04, a);
  // A rosette puddle: the light reaches further under each fold ridge than in the shade between them.
  float edgeR = spread * (0.80 + 0.20 * wedge);
  float d = r - edgeR;
  float softK = smoothstep(0.15, 0.35, EDGE);
  float x = clamp(1.0 - r / spread, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.12, 0.86, x) * 0.88);
  col = mix(col, c2, wedge * (0.14 + 0.38 * glowK) * smoothstep(0.08, 0.72, x));
  col = mix(col, c2, stroke(r - spread * 0.86, 0.026) * 0.26 * glowK);
  float flatA = fillw(d, 0.46);
  float softA = pow(x, 1.5) * (0.42 + 0.58 * wedge) * 0.92 * glowK;
  vec4 flatSp = vec4(inked(col, d), flatA);
  return mix(flatSp, vec4(col, softA), softK);
}`,
});
