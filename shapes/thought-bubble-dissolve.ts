import { defineShape } from '../core/index.ts';

/** A puffy comic thought balloon that squishes like jelly and frays away in drifting holes. */
export const thoughtCloud = defineShape({
  name: 'thought-cloud',
  about: 'A scalloped thought balloon with a glossy crown; squish flattens it and dissolve eats it away.',
  params: { radius: 0.82, lobes: 7, puff: 0.32, squish: 0, dissolve: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Jelly deformation: positive squish flattens it wide, negative stretches it tall.
  vec2 q = uv / vec2(1.0 + 0.36 * p_squish, 1.0 - 0.30 * p_squish);
  float r = length(q);
  float a = atan(q.y, q.x);
  // Scalloped rim: rounded puffs of uneven depth between inward cusps.
  float lobePhase = p_lobes * 0.5 * a + p_seed * 6.2831853;
  float lobe = pow(abs(sin(lobePhase)), 0.6);
  float lobeVar = 0.72 + 0.42 * hash21(vec2(floor(lobePhase / 3.14159265), p_seed * 47.0));
  float edge = p_radius * ((1.0 - p_puff) + p_puff * lobeVar * lobe);
  float d = r - edge;
  vec2 v = q / p_radius;
  // Paper-bright crown, deeper underside, and a soft inner shade around the lower rim.
  vec3 body = mix(c0, c1, (1.0 - smoothstep(-0.95, 0.3, v.y)));
  body = mix(body, c1, 0.5 * fillw(max(d + 0.18, 0.0), 0.22));
  // Two glossy highlights at the upper left.
  float hl = length((v - vec2(-0.3, 0.34)) * vec2(0.56, 1.0)) - 0.25;
  body = mix(body, c2, fillw(hl, 0.2));
  float hl2 = length((v - vec2(-0.54, 0.16)) * vec2(0.7, 1.0)) - 0.09;
  body = mix(body, c2, fillw(hl2, 0.08));
  // Dissolve: fbm eats the lower body first, then the crown, leaving drifting holes and scraps.
  float n = fbm(q * 3.3 + vec2(p_seed * 17.0, p_seed * 9.0));
  n -= 0.28 * (1.0 - smoothstep(-0.9, 0.35, v.y));
  n += 0.18 * smoothstep(0.55, 0.97, r / max(edge, 0.001));
  float t = p_dissolve * 1.85 - 0.42;
  float hole = (t - n) * 6.0;
  float sc = max(0.04, EDGE * 0.85);
  float mask = 1.0 - smoothstep(-sc, sc, hole);
  // Ink both the scalloped rim and the torn edges of the holes.
  float inkD = max(d, hole * 0.06);
  return vec4(inked(body, inkD), fillw(d, 0.3) * mask);
}`,
});

/** A thin wavering water ripple crest with a bright outer lip; lay it flat on the water. */
export const rippleCrest = defineShape({
  name: 'ripple-crest',
  about: 'A slender water ripple ring with a bright outer lip and a soft halo in soft styles.',
  params: { radius: 0.7, width: 0.08, wobble: 0.012, glow: 0.35 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  // A slight waver so the ring is not a perfect compass circle.
  float rad = p_radius * (1.0 + p_wobble * (sin(3.0 * a + SEED * 6.2831853) + 0.55 * sin(5.0 * a - SEED * 2.17)));
  float d = r - rad;
  float w = max(p_width, 1e-4);
  // Trough at the inner edge, crest brightening toward the outer lip.
  float across = clamp(d / w + 0.5, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.06, 0.94, across));
  // A crisp glint riding the outer lip.
  float lip = stroke(d - w * 0.3, max(w * 0.13, 0.5 * PIXEL));
  col = mix(col, c2, lip * 0.8);
  float cover = stroke(d, w * 0.5);
  if (EDGE > 0.2) {
    cover = max(cover, p_glow * halo(max(abs(d) - w * 0.5, 0.0), w * 0.95 + 0.02));
  }
  return vec4(col, cover);
}`,
});
