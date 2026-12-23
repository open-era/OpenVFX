// Shapes for arcane.solar-rune-mirrors: a recognisable sun glyph rune (disc, spiral sigil, notched ring
// and alternating corona rays) and an upright mirror slab used as the 3D mirror pillar's 2D projection.
import { defineShape } from '../core/define.ts';

/** A sun rune: hot core disc with a spiral sigil, a ring broken by one gap, and alternating long and short rays. */
export const solarRune = defineShape({
  name: 'solar-rune',
  about: 'A sun glyph with a spiral core, a notched ring and alternating corona rays; the gap makes its turn read.',
  params: { radius: 1, rays: 8, core: 0.3, ringR: 0.45, ringW: 0.085, longRay: 0.88, shortRay: 0.64, spiral: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float rr = p_radius;
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  // Corona: alternating long and short triangular rays radiating from the ring.
  float sec = a / 6.2831853 * p_rays;
  float d = abs(fract(sec) - 0.5);
  float idx = mod(floor(sec + 0.5), 2.0);
  float tip = mix(p_longRay, p_shortRay, idx) * rr;
  float base = (p_ringR + p_ringW * 0.5) * rr;
  float w = 0.44 * clamp((tip - r) / max(tip - base, 1e-3), 0.0, 1.0);
  float dAng = (d - w) * (6.2831853 / max(p_rays, 1.0)) * max(r, 0.14);
  float dRay = max(dAng, max(base - r, r - tip));
  // Ring with one narrow notch at angle 0 so the rune's turn is visible.
  float dRing = max(abs(r - p_ringR * rr) - p_ringW * rr, (0.22 - abs(a)) * r);
  // Core disc.
  float dDisc = r - p_core * rr;
  float dOuter = min(dRay, dRing);
  float dRune = min(dOuter, dDisc);
  // Spiral sigil inside the core (continuous across the angle seam).
  float arms = fract(r * 4.6 * p_spiral - a / 6.2831853);
  float dSpiral = (abs(arms - 0.5) - 0.17) / 4.6;
  float inSpiral = fill(max(dSpiral, r - p_core * rr * 0.86));
  // Colour: accent (c1) near the ring to primary (c0) at the ray tips; core (c2) in the hot disc.
  float rn = clamp(r / max(rr, 0.01), 0.0, 1.0);
  vec3 rayCol = mix(c1, c0, smoothstep(0.42, 0.86, rn));
  vec3 discCol = mix(c1, c2, (1.0 - smoothstep(0.04, 0.30, rn)));
  discCol = mix(discCol, mix(c1, c0, 0.55), inSpiral * 0.9);
  float isDisc = step(dDisc, dOuter);
  vec3 col = mix(rayCol, discCol, isDisc);
  float inkD = dRune * max(1.0, 0.22 / max(p_ringW * rr, 0.02));
  float body = fill(dRune);
  float haloA = EDGE * 0.5 * halo(max(dRune, 0.0), 0.16);
  return vec4(inked(col, inkD), max(body, haloA));
}`,
});

/** An upright standing mirror slab: a bright frame around a glassy face with a diagonal sheen. */
export const mirrorSlab = defineShape({
  name: 'mirror-slab',
  about: 'An upright framed mirror panel with a glassy face, for the 2D projection of the mirror pillars.',
  params: { face: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Rounded outer frame and inner glass face.
  vec2 ao = abs(uv) - vec2(0.72, 0.84);
  float outer = length(max(ao, 0.0)) + min(max(ao.x, ao.y), 0.0) - 0.14;
  vec2 ai = abs(uv) - vec2(0.50, 0.68);
  float inner = length(max(ai, 0.0)) + min(max(ai.x, ai.y), 0.0) - 0.10;
  float frameD = max(outer, -inner);
  float d = min(frameD, inner);
  float isFrame = step(frameD, inner);
  // Glass face: dark reflective pane with bright diagonal sheen streaks and a corner glint.
  float band = uv.x * 0.8 + uv.y * 0.55;
  float streak = abs(fract(band * 0.75 + 0.2) - 0.5);
  float sheen = (1.0 - smoothstep(0.0, 0.11, streak)) * (1.0 - smoothstep(0.42, 0.6, abs(uv.x)));
  float sheen2 = (1.0 - smoothstep(0.0, 0.035, abs(fract(band * 0.75 + 0.34) - 0.5))) * (1.0 - smoothstep(0.34, 0.56, abs(uv.x)));
  float glint = (1.0 - smoothstep(0.0, 0.08, abs(inner + 0.05))) * smoothstep(-0.3, 0.7, uv.y);
  vec3 frameCol = mix(c1, c2, smoothstep(-0.6, 0.7, uv.y));
  vec3 faceCol = mix(c0, c1, 0.38 + 0.3 * smoothstep(-0.8, 0.8, uv.y));
  faceCol = mix(faceCol, c2, clamp(sheen + sheen2, 0.0, 1.0) * 0.9);
  faceCol = mix(faceCol, c2, glint * 0.55);
  vec3 col = mix(faceCol, frameCol, isFrame);
  float inkD = d * 1.6;
  float a = max(fill(d), EDGE * 0.4 * halo(max(d, 0.0), 0.16));
  return vec4(inked(col, inkD), a);
}`,
});
