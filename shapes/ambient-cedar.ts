// Shapes for a giant cedar in morning light: a fan of sun shafts, a drifting band of mist that the shafts light, the
// drooping fringe of the crown and the fluted trunk. All four are drawn in one square quad (the picture is -1..1, y up),
// and the shafts and the mist share one layout so the mist is brightest exactly where a shaft crosses it.
import { defineShape } from '../core/define.ts';

/**
 * The shared fan of shafts. Returns vec3(coverage, hot, bloom): the shaft's own coverage (soft in a soft style, a hard
 * tapering band in a flat one), how close to its hot centre the point is, and a wide soft halo for soft styles. Every
 * motion is a whole number of cycles per layer period, so a loop closes exactly.
 */
const RAYS = `
vec3 cedarRay(vec2 uv, float count, float slant, float fan, float sway, float wScale, float reach) {
  float dep = clamp(0.95 - uv.y, 0.0, 2.2);
  float t = clamp(dep / 1.9, 0.0, 1.0);
  float xs = (uv.x - slant * dep) / (1.0 + fan * dep);
  float cw = 2.4 / max(count, 1.0);
  float k0 = floor(xs / cw);
  float cov = 0.0;
  float hot = 0.0;
  float bloom = 0.0;
  float seed = 3.0 + floor(PLAY * 61.0);
  for (int i = -1; i <= 1; i++) {
    float k = k0 + float(i);
    float h1 = hash21(vec2(k, seed));
    float h2 = hash21(vec2(k + 17.0, seed));
    float h3 = hash21(vec2(k + 41.0, seed));
    float h4 = hash21(vec2(k + 73.0, seed));
    float present = step(0.12, h3);
    float c = (k + 0.2 + 0.6 * h1) * cw + sway * sin(6.2831853 * (U + h4));
    float w = cw * (0.06 + 0.11 * h2) * wScale * mix(1.6, 1.0, clamp(EDGE * 1.25, 0.0, 1.0));
    float breathe = 0.78 + 0.22 * sin(6.2831853 * (U * 2.0 + h1));
    float vis = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.45 * reach, reach, t)) * (0.7 + 0.3 * h4);
    // Soft styles fade a shaft with distance; flat ones have no see-through paint, so the shaft narrows to a point.
    float taper = clamp(vis * 1.5, 0.0, 1.0);
    float soft = clamp(EDGE * 1.25, 0.0, 1.0);
    float we = mix(w * (0.3 + 0.7 * taper), w * (0.55 + 0.45 * taper), soft);
    float minw = 0.9 * PIXEL / (1.0 + fan * dep);
    we = we > 0.5 * minw ? max(we, minw) : -1.0;
    float off = abs(xs - c);
    float d = (off - we) * (1.0 + fan * dep);
    float strength = mix(1.0, breathe * vis * (0.75 + 0.45 * h1), soft) * present * mix(step(0.05, vis), 1.0, soft);
    float a = fill(d) * strength * step(0.0, we);
    float h = mix(step(off, 0.38 * we), 1.0 - smoothstep(0.0, we, off), soft);
    float b = EDGE * halo(max(d, 0.0), 0.12 + 1.2 * w) * breathe * vis * present * (0.4 + 0.4 * h2);
    hot = a > cov ? h : hot;
    cov = max(cov, a);
    bloom = max(bloom, b);
  }
  return vec3(cov, hot, bloom);
}
`;

/** A fan of slanting sun shafts that grow out of gaps in the crown and thin away downward. */
export const cedarShafts = defineShape({
  name: 'cedar-shafts',
  about: 'A fan of slanted sun shafts: c0 the beam, c1 its hot centre. Soft in a soft style, narrowing flat bands in a flat one.',
  params: { count: 5, slant: 0.3, fan: 0.3, sway: 0.1, width: 1, reach: 0.85, bloom: 1 },
  glsl: `${RAYS}
vec4 shape(vec2 uv) {
  vec3 r = cedarRay(uv, p_count, p_slant, p_fan, p_sway, p_width, p_reach);
  float soft = clamp(EDGE * 1.25, 0.0, 1.0);
  float edge = mix(step(abs(uv.x), 0.94) * step(abs(uv.y), 0.97), (1.0 - smoothstep(0.7, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.99, abs(uv.y))), soft);
  float a = max(r.x, r.z * p_bloom * 0.7) * edge;
  return vec4(mix(c0, c1, r.y * mix(1.0, 0.85, soft)), a * mix(1.0, 0.8, soft));
}`,
});

/**
 * A band of mist that drifts sideways. Where a shaft (the same layout as cedarShafts, given the same parameters)
 * crosses it, the mist is brighter and takes the shaft's hot colour: c0 the body, c1 the lit mist, c2 its dense heart.
 */
export const cedarMist = defineShape({
  name: 'cedar-mist',
  about: 'A drifting band of mist lit by the shafts: c0 body, c1 lit by a shaft, c2 the dense heart. drift is whole cycles of travel per layer period.',
  params: { count: 5, slant: 0.3, fan: 0.3, sway: 0.1, width: 1, reach: 0.85, y: -0.4, thick: 0.45, dens: 1, drift: 1, lit: 1 },
  thin: '',
  glsl: `${RAYS}
float mistField(vec2 q, float shift) {
  return fbm(q + vec2(shift, 0.0)) * 0.75 + 0.25 * vnoise(q * 2.3 + vec2(shift * 1.4, 7.0));
}
vec4 shape(vec2 uv) {
  float soft = clamp(EDGE * 1.25, 0.0, 1.0);
  vec2 q = vec2(uv.x * 1.7, uv.y * 3.2) + vec2(PLAY * 9.0, 0.0);
  float span = 4.0;
  float sh = U * span * p_drift;
  float n = mix(mistField(q, -sh), mistField(q, -sh + span * p_drift), U);
  float wob = 0.07 * sin(uv.x * 3.1 + PLAY * 6.0) + 0.05 * sin(uv.x * 7.3 + 2.0);
  float band = 1.0 - smoothstep(0.0, p_thick, abs(uv.y - p_y - wob));
  float rim = (1.0 - smoothstep(0.62, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.6, 0.93, abs(uv.y)));
  float field = n * 1.5 * band * p_dens * rim;
  vec3 r = cedarRay(uv, p_count, p_slant, p_fan, p_sway, p_width, p_reach);
  float lit = clamp(r.x * p_lit, 0.0, 1.0);
  float body = mix(fill((0.56 - field) * 0.5), smoothstep(0.12, 0.85, field) * 0.62, soft);
  float glowIn = soft * lit * smoothstep(0.05, 0.5, field) * 0.5;
  float a = clamp(body + glowIn, 0.0, 1.0);
  vec3 rgb = mix(c0, c2, smoothstep(0.75, 1.3, field) * mix(0.9, 0.55, soft));
  rgb = mix(rgb, c1, mix(step(0.35, lit), lit * 0.9, soft));
  return vec4(rgb, a);
}`,
});

/**
 * The drooping fringe of a cedar crown: two layers of hanging fronds along the top. c0 the near fronds, c1 the layer
 * behind, c2 the sunlit tips. `fronds` is how many hang across the quad.
 */
export const cedarCrown = defineShape({
  name: 'cedar-crown',
  about: 'The drooping fringe of a cedar crown along the top: c0 near fronds, c1 the layer behind, c2 sunlit tips. fronds is how many hang across; drop is how far.',
  params: { fronds: 8, drop: 0.3, top: 0.8, sway: 0.02, dark: 0.6 },
  thin: '',
  glsl: `float cedarEdge(float x, float n, float ph, float seed, float drop, float sway, float top) {
  float xs = (x * 0.5 + 0.5) * n + ph;
  float k = floor(xs);
  float f = fract(xs);
  float h = hash21(vec2(k, seed));
  float tri = 1.0 - abs(2.0 * f - 1.0);
  float xs2 = (x * 0.5 + 0.5) * n * 2.3 + ph + 3.1;
  float h2 = hash21(vec2(floor(xs2), seed + 31.0));
  float tri2 = 1.0 - abs(2.0 * fract(xs2) - 1.0);
  float len = max(drop * (0.35 + 0.65 * h) * pow(tri, 0.75), drop * 0.55 * (0.3 + 0.7 * h2) * pow(tri2, 0.9));
  float swing = sway * sin(6.2831853 * (U + h)) * tri;
  return top - len + swing;
}
vec4 shape(vec2 uv) {
  float seed = 5.0 + floor(PLAY * 53.0);
  float e1 = cedarEdge(uv.x, p_fronds, 0.5, seed, p_drop, p_sway, p_top);
  float e2 = cedarEdge(uv.x, p_fronds * 0.8, 0.0, seed + 9.0, p_drop * 1.15, p_sway, p_top + 0.04);
  float d1 = (e1 - uv.y) * 0.8;
  float d2 = (e2 - uv.y) * 0.8;
  float near = fill(d1);
  float far = fill(d2);
  float soft = clamp(EDGE * 1.25, 0.0, 1.0);
  float box = mix(step(abs(uv.x), 0.95) * step(uv.y, 0.97), (1.0 - smoothstep(0.78, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.9, 0.99, uv.y)), soft);
  near *= box;
  far *= box;
  float a = max(near, far);
  // Sunlit tips: the lowest part of each near frond.
  float tip = step(d1, 0.0) * smoothstep(-0.07, -0.01, d1);
  vec3 back = c1 * p_dark;
  vec3 front = mix(c0 * p_dark, c2, tip * mix(0.8, 0.55, soft));
  vec3 rgb = near > 0.5 ? inked(front, d1) : inked(back, d2);
  return vec4(rgb, a);
}`,
});

/** A fluted trunk: a column that flares at its foot, with vertical grooves and a sunlit edge. */
export const cedarTrunk = defineShape({
  name: 'cedar-trunk',
  about: 'A fluted cedar trunk that flares at its foot: c0 the bark, c1 its grooves, c2 the sunlit edge. x is where it stands; width its half-width.',
  params: { x: -0.3, width: 0.17, flutes: 6, dark: 0.55, lit: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float foot = (1.0 - smoothstep(-1.0, -0.35, uv.y));
  float hw = p_width * (1.0 + 0.7 * foot * foot);
  float dx = uv.x - p_x - 0.03 * sin(uv.y * 2.0 + 1.0);
  float d = max(abs(dx) - hw, abs(uv.y) - 0.93);
  float s = dx / max(hw, 0.001);
  float wav = sin((s + 0.12 * vnoise(vec2(uv.y * 1.6, dx * 5.0))) * p_flutes * 1.5707963 * 1.0 + 1.0);
  float groove = smoothstep(0.35, 0.8, wav);
  float edgeLit = smoothstep(0.35, 0.95, s) * p_lit;
  vec3 rgb = mix(c0 * p_dark, c1 * p_dark * 0.8, groove * 0.65);
  rgb = mix(rgb, c2, edgeLit * mix(0.85, 0.5, clamp(EDGE * 1.25, 0.0, 1.0)));
  float ground = mix(1.0, 1.0 - smoothstep(0.72, 0.93, -uv.y), clamp(EDGE * 1.25, 0.0, 1.0));
  return vec4(inked(rgb, d), fill(d) * ground);
}`,
});
