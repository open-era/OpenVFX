// Shapes for the life of a star: a column of dark gas lit from its tip, and the glowing haze it stands in.
import { defineShape } from '../core/define.ts';

/**
 * A dark pillar of gas standing in the quad, its tip at `tip` (-1 bottom .. 1 top), seen against a haze. One shape, two
 * jobs by `mode`: 0 draws the dark body (c0 darkened; it eats away from the tip as `erode` goes 0 to 1, and builds
 * itself back up as it goes 1 to 0), 1 draws only the bright rim a star at the tip carves into the near edge
 * (c1, hot toward c2). `lit` is how bright that star is, `reach` how far its light carries down the column in the
 * quad's own units.
 */
export const gasPillar = defineShape({
  name: 'gas-pillar',
  about: 'A dark, ragged column of gas that a young star at its tip lights along one edge and eats away: mode 0 the body, mode 1 the bright rim.',
  params: { mode: 0, tip: 0.6, girth: 0.34, rough: 0.2, grain: 2.6, erode: 0, lit: 0, reach: 0.8, rimw: 0.09, rim: 1, back: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float tipR = p_girth * 0.5;
  vec2 a = vec2(0.0, -1.4);
  vec2 b = vec2(0.0, p_tip - tipR);
  vec2 ba = b - a;
  float h = clamp(dot(uv - a, ba) / dot(ba, ba), 0.0, 1.0);
  float sway = 0.05 * sin(h * 5.0 + PLAY * 6.2831853);
  float bulge = 1.0 + 0.16 * sin(h * 9.0 + PLAY * 12.0) * (1.0 - h);
  float r = mix(p_girth * 1.25, tipR, pow(h, 0.7)) * bulge;
  float d = length(uv - a - ba * h - vec2(sway, 0.0)) - r;

  vec2 np = uv * p_grain + vec2(PLAY * 9.0, 0.0);
  float n = fbm(np);
  float n2 = vnoise(np * 2.7 + 5.0);
  d += p_rough * (n - 0.5);
  // The foot of the column dissolves into the haze, so it never ends on the quad's edge.
  d += (1.0 - smoothstep(-1.0, -0.4, uv.y)) * (0.5 + 0.9 * (1.0 - n));

  vec2 star = vec2(0.0, p_tip - 0.1);
  float ds = length(uv - star);
  float prox = exp(-ds * ds / max(p_reach * p_reach, 0.01));
  // The column crumbles: ragged holes open fastest where the star's light is strongest.
  d += p_erode * (0.06 + 0.55 * (1.0 - n)) * (0.5 + 0.9 * prox) + smoothstep(0.7, 1.0, p_erode) * 1.6;

  // back is a faint light from the haze behind, on the upper column, so the pillar's edge is drawn before the star lights.
  float lit = p_lit * prox + p_back * smoothstep(-0.8, 0.2, uv.y);
  float cov = fill(d);
  if (p_mode > 0.5) {
    float band = cov * (1.0 - fill(d + p_rimw));
    float rimA = band * lit * (0.55 + 0.9 * n2);
    float bloom = EDGE * 0.5 * halo(max(d, 0.0), 0.22) * lit;
    // A flat style has no see-through paint: its rim is on or off.
    float a1 = mix(step(0.3, rimA), clamp(rimA + bloom, 0.0, 1.0), step(0.2, EDGE)) * min(1.0, p_rim);
    vec3 rimC = mix(c1, c2, clamp(prox * 1.4 - 0.15, 0.0, 1.0));
    return vec4(rimC, a1);
  }
  vec3 body = c0 * (mix(0.62, 0.26, step(0.2, EDGE)) + 0.3 * clamp(lit, 0.0, 1.2) * n) * (0.5 + 0.5 * smoothstep(-1.0, 0.2, uv.y));
  return vec4(inked(body, d), cov);
}`,
});

/**
 * A cloud of glowing gas filling the quad and fading out toward its edge: c0 the main body, c1 its wisps, c2
 * its banks of a third colour. `cover` is how much of the quad the cloud fills (0 clear, 1 dense); in a flat style it is cut
 * into solid banks instead of drawn see-through, and `cover` thins them. `drift` slides the cloud slowly across.
 */
export const hazeCloud = defineShape({
  name: 'haze-cloud',
  about: 'A drifting cloud of glowing gas that thins out toward the edge of its quad; flat styles draw it as solid banks.',
  params: { cover: 1, grain: 2.2, drift: 0.08 },
  thin: 'cover',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(0.97, 0.9));
  float fall = 1.0 - smoothstep(0.3, 1.0, r);
  vec2 np = uv * p_grain + vec2(PLAY * 13.0 + T * p_drift, T * p_drift * 0.4);
  float c = fbm(np);
  float k = fbm(np * 1.9 + 7.0);
  float dens = (0.6 * c + 0.4 * k) * fall * 1.6;
  float thr = 1.0 - 0.72 * clamp(p_cover, 0.0, 1.2);
  float soft = smoothstep(thr - 0.2, thr + 0.35, dens) * 0.9;
  float dF = (thr - dens) * 0.35;
  float a = mix(fill(dF), soft, step(0.2, EDGE));
  vec3 col = mix(c0, c1, smoothstep(0.25, 0.7, k));
  col = mix(col, c2, smoothstep(0.4, 0.8, c) * 0.75);
  return vec4(inked(col, dF * 3.0), a);
}`,
});
