// The watering can prop seen from the side, and the damp patch it leaves on the ground.
import { defineShape } from '../core/define.ts';

/**
 * A classic side-view watering can, painted with c0 on its lit body, c1 in the shading and handles and c2 on the
 * rose, rim and highlight. The spout and rose point up and to the right; turn the layer to tip it and pour.
 * In shape uv the rose face sits at (0.718, 0.349) and the can fills about x -0.88..0.95, y -0.51..0.77.
 */
export const wateringCan = defineShape({
  name: 'watering-can',
  about: 'A side-view metal watering can with a long spout, a sprinkler rose with holes, and top and back handles; c0 lit body, c1 shade, c2 rim and rose.',
  params: { sheen: 0.55, solid: 0 },
  glsl: `float boxRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float tube(vec2 p, vec2 a, vec2 b, float ra, float rb, out float across) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  across = (ba.x * pa.y - ba.y * pa.x) / length(ba);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  // Body: a rounded can, a little narrower at its foot.
  vec2 bc = vec2(-0.20, -0.06);
  float narrow = 0.055 * clamp((bc.y - p.y) / 0.5, 0.0, 1.0);
  float body = boxRound(p - bc, vec2(0.39 - narrow, 0.45), 0.10);
  // Open top rim: a raised lip across the mouth.
  float rim = boxRound(p - vec2(-0.20, 0.40), vec2(0.35, 0.055), 0.04);
  // Spout: tapered tube from low on the front of the body up to the rose neck.
  vec2 sA = vec2(0.16, -0.32);
  vec2 sB = vec2(0.66, 0.28);
  float across = 0.0;
  float spout = tube(p, sA, sB, 0.135, 0.068, across);
  // Rose: the sprinkler head, an ellipse set across the spout axis.
  vec2 axis = normalize(sB - sA);
  vec2 perp = vec2(-axis.y, axis.x);
  vec2 dq = p - vec2(0.718, 0.349);
  vec2 q = vec2(dot(dq, perp), dot(dq, axis));
  float rose = (length(q / vec2(0.24, 0.082)) - 1.0) * 0.082;
  // Holes in the rose face: five small circles along its long axis.
  float slot = clamp(floor(q.x / 0.078 + 0.5), -2.0, 2.0);
  float holes = length(q - vec2(slot * 0.078, 0.0)) - 0.026;
  // Back carry handle: a D-loop bulging off the left of the body.
  vec2 hc = p - vec2(-0.46, -0.02);
  float handleBack = max(abs(length(hc) - 0.36) - 0.055, p.x + 0.54);
  // Top handle: an arch over the lid.
  vec2 tc = p - vec2(-0.20, 0.37);
  float handleTop = max(abs(length(tc) - 0.34) - 0.055, 0.30 - p.y);

  float d = body;
  vec3 col = c0;
  {
    float lit = clamp(0.5 - (p.x + 0.20) * 0.55 + (p.y + 0.06) * 0.78, 0.0, 1.0);
    col = mix(c1, c0, smoothstep(0.05, 0.86, lit));
    float sheen = fillw(length((p - vec2(-0.42, 0.10)) / vec2(0.06, 0.25)) - 1.0, 0.2) * p_sheen;
    col = mix(col, c2, sheen * 0.85);
  }
  if (rim < d) {
    d = rim;
    col = mix(c0, c2, 0.68);
  }
  if (spout < d) {
    d = spout;
    vec3 sc = mix(c1, c0, smoothstep(-0.34, 0.26, p.y));
    sc = mix(sc, c2, smoothstep(0.012, 0.055, across) * 0.55);
    col = sc;
  }
  if (rose < d) {
    d = rose;
    col = mix(c2, c0, 0.22);
  }
  if (handleBack < d) {
    d = handleBack;
    col = mix(c1, c0, 0.28);
  }
  if (handleTop < d) {
    d = handleTop;
    col = mix(c1, c2, 0.28);
  }
  // Punch the rose holes into the face.
  float onRose = 1.0 - step(0.0, rose);
  col = mix(col, c1, fillw(holes, 0.2) * onRose);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * An irregular damp patch spreading on the ground: c0 wet in the middle, c1 at the soaked rim, c2 highlights the
 * glossy edge. Grow `radius` from 0 to 1 and fade the layer to dry away.
 */
export const dampPatch = defineShape({
  name: 'damp-patch',
  about: 'A ragged soaked patch on the ground, c0 in the wet middle, c1 at the rim and c2 on the glossy edge; grow radius from 0 to 1.',
  params: { radius: 0.92, ragged: 0.8, edge: 0.6, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.075 * sin(ang * 2.0 + SEED * 9.0) + 0.05 * sin(ang * 4.0 + 2.1 + SEED * 4.0)
    + 0.032 * sin(ang * 7.0 + 0.6 + SEED * 13.0) + 0.018 * sin(ang * 11.0 + 1.7 + SEED * 7.0);
  float rr = max(0.05, p_radius * (1.0 + wob * p_ragged));
  float d = (r - rr) * 0.62;
  float core = smoothstep(rr, rr * 0.2, r);
  vec3 col = mix(c1, c0, core);
  float lip = smoothstep(0.62, 0.92, r / rr);
  col = mix(col, c2, lip * p_edge);
  // Small damp speckles scattered near the soaked edge, as if the fine mist splattered outward.
  float speck = vnoise(uv * 8.0 + vec2(SEED * 21.0, 3.7));
  float rimBand = smoothstep(0.5, 0.9, r / rr) * (1.0 - smoothstep(0.94, 1.05, r / rr));
  col = mix(col, c0, smoothstep(0.62, 0.78, speck) * rimBand * 0.65);
  return vec4(inked(col, d), fill(d));
}`,
});
