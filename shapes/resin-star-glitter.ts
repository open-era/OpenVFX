// Shapes for the poured resin mound of star glitter: the translucent body, its sliding surface gloss and the amber
// pool it casts on the ground. All three work in the same uv space (the quad is 2 across) so the body and its gloss
// stay locked together at any size.
import { defineShape } from '../core/define.ts';

/**
 * A glossy, translucent resin mound resting on its flat foot: a rounded dome lit from the upper left, a bright rim
 * along the lit shoulder, a deep pocket seen through the body and a pale glow where the light enters the crown.
 * `wob` makes the outline slightly organic, `bulge` fills the dome out wider, `rim` and `gloss` set the highlights
 * and `deep` how dark the pocket at the foot reads.
 */
export const resinMound = defineShape({
  name: 'resin-mound',
  about: 'A translucent resin mound on a flat foot: lit upper shoulder, bright rim and a deep glowing pocket.',
  params: { wob: 0.048, bulge: 0, rim: 1, gloss: 1, deep: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float ry = 1.44 - 0.12 * p_bulge;
  vec2 c = vec2(0.0, 0.80 - ry);
  // ellipse dome intersected with the ground line at q.y = -0.86, rounded at the foot
  float de = (length((q - c) / vec2(0.86, ry)) - 1.0) * 0.86;
  float db = -(q.y + 0.86);
  float k = 0.12;
  float h = clamp(0.5 + 0.5 * (db - de) / k, 0.0, 1.0);
  float d = mix(de, db, h) + k * h * (1.0 - h);
  // organic edge wobble, fading out at the foot so the mound sits flat
  d += p_wob * (vnoise(q * vec2(2.1, 1.8) + vec2(0.7, 1.3)) - 0.5) * smoothstep(-0.86, -0.42, q.y);
  float rise = clamp((q.y + 0.86) / 1.70, 0.0, 1.0);
  // body light from the upper left
  vec2 lp = q - vec2(-0.34, 0.36);
  float lit = exp(-dot(lp, lp) * 3.0);
  vec3 col = mix(c2, c1, clamp(0.12 + 0.56 * rise + 0.64 * lit, 0.0, 1.0));
  // deep resin pocket near the foot
  vec2 dp = (q - vec2(0.08, -0.30)) * vec2(1.05, 1.25);
  col = mix(col, c2, exp(-dot(dp, dp) * 2.8) * p_deep);
  // crown sheen where the light enters
  vec2 gp = (q - vec2(-0.24, 0.34)) * vec2(1.7, 2.3);
  col = mix(col, c0, exp(-dot(gp, gp) * 2.0) * 0.7 * p_gloss);
  // rim light gathers on the lit shoulder
  float band = 1.0 - smoothstep(0.0, 0.11, -d);
  vec2 rn = normalize(vec2(q.x, q.y - 0.18) + vec2(0.0001, 0.0));
  float side = clamp(0.52 + 0.48 * dot(rn, vec2(-0.58, 0.815)), 0.0, 1.0);
  col = mix(col, mix(c1, c0, side), band * side * p_rim);
  // a faint low bounce along the foot
  float foot = (1.0 - smoothstep(0.0, 0.07, -(q.y + 0.86))) * 0.25;
  col = mix(col, c1, foot);
  float cover = max(fill(d), EDGE * 0.35 * halo(max(d, 0.0), 0.12));
  // solid paint in flat themes, slightly translucent in soft ones so the back of the mound shows through
  float softA = smoothstep(0.2, 0.6, EDGE);
  return vec4(inked(col, d), cover * mix(1.0, 0.86, softA));
}`,
});

/**
 * A curved glossy reflection and a small crown glint sliding over the resin surface, in the mound's uv space.
 * `slide` sweeps the reflection slowly, `shine` sets its size and brightness (0 draws nothing) and `pulse` breathes
 * the glint.
 */
export const resinSheen = defineShape({
  name: 'resin-sheen',
  about: 'A curved surface reflection and a small crown glint sliding over a resin mound.',
  params: { slide: 0, shine: 1, pulse: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float sh = clamp(p_shine, 0.0, 1.6);
  float pu = clamp(p_pulse, 0.4, 1.2);
  // main curved reflection on the upper-left shoulder
  vec2 p = q - vec2(-0.30 + 0.10 * p_slide, 0.38 + 0.03 * p_slide);
  p.y += 0.24 * p.x * p.x + 0.14 * p.x;
  float w = 0.34 * pu * mix(0.7, 1.0, min(1.0, sh));
  float hh = 0.072 * min(1.3, 0.35 + 0.8 * sh);
  float d1 = (length(vec2(p.x / w, p.y / hh)) - 1.0) * hh;
  // small round glint on the crown
  vec2 g = q - vec2(0.10 - 0.08 * p_slide, 0.50 + 0.02 * p_slide);
  float gs = min(1.0, sh);
  float d2 = (length(vec2(g.x / (0.085 * pu * gs), g.y / (0.045 * gs))) - 1.0) * 0.045 * gs;
  float d = min(d1, d2);
  float core = exp(-dot(p * vec2(1.0, 2.0), p * vec2(1.0, 2.0)) * 8.0);
  vec3 col = mix(c1, c0, clamp((0.3 + 0.7 * core) * min(1.0, 0.35 + 0.8 * sh), 0.0, 1.0));
  float cover = max(fill(d), EDGE * 0.35 * halo(max(d, 0.0), 0.14));
  return vec4(col, cover * step(0.001, p_shine));
}`,
});

/**
 * The amber cast glow and caustic ring the resin throws on the ground around its foot, drawn in the ground plane:
 * an ellipse wide across the mound, hot under the body and cooling to the rim, with a bright ring inside.
 * `strength` sets overall brightness, `ring` the radius of the caustic ring as a share of the ellipse.
 */
export const resinPool = defineShape({
  name: 'resin-pool',
  about: 'A glowing cast pool with a caustic ring on the ground beneath a resin mound.',
  params: { strength: 1, ring: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / 0.55);
  float r = length(q);
  float d = (r - 0.86) * 0.86;
  // glowing pool, brightest under the mound and deepening toward the rim
  vec3 col = c0;
  col = mix(col, c1, exp(-r * r * 3.6) * 0.62);
  float ring = fillw(abs(r - p_ring) - 0.055, 0.18);
  col = mix(col, c1, ring * 0.78);
  col *= 1.0 - 0.34 * smoothstep(0.48, 0.95, r);
  col *= 0.78 + 0.22 * clamp(p_strength, 0.0, 1.5);
  float cover = max(fill(d), EDGE * 0.5 * halo(max(d, 0.0), 0.12));
  float softA = smoothstep(0.2, 0.6, EDGE);
  return vec4(inked(col, d), cover * mix(1.0, 0.74, softA));
}`,
});
