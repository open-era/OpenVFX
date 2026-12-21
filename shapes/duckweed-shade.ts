import { defineShape } from '../core/define.ts';

// Helpers shared by the frond layer and its cast shade, inserted into each shape's GLSL by name.
const FROND = `
vec4 frondHash(float i, float seed) {
  return vec4(
    hash21(vec2(i * 1.73 + 3.1, seed * 13.7 + 1.9)),
    hash21(vec2(i * 3.41 + 7.7, seed * 7.3 + 4.3)),
    hash21(vec2(i * 5.17 + 1.3, seed * 3.7 + 8.1)),
    hash21(vec2(i * 7.31 + 5.9, seed * 11.1 + 6.7))
  );
}
vec2 frondSpot(float i, float seed, float count, float cluster, float size, float sway, float motion, float u) {
  vec4 h = frondHash(i, seed);
  float a = (i + 0.5) / max(count, 1.0) * 6.2831853 + (h.x - 0.5) * 1.9;
  float r = cluster * sqrt(0.06 + 0.94 * h.y);
  float ph = h.z * 6.2831853;
  vec2 drift = vec2(cos(6.2831853 * u + ph), sin(6.2831853 * u + ph)) * (sway * size * motion);
  return vec2(cos(a), sin(a)) * r + drift;
}
float frondTurn(float i, float seed, float motion, float u) {
  vec4 h = frondHash(i, seed);
  float ph = h.z * 6.2831853;
  return h.x * 4.39823 + 0.24 * motion * sin(6.2831853 * u + ph * 1.3);
}
// Signed distance (uv units, negative inside) to one frond around local offset q.
float frondSdf(vec2 q, float i, float seed, float size, float bite, float turn) {
  vec4 h = frondHash(i, seed);
  vec2 radii = vec2(size * (0.90 + 0.20 * h.w), size * (0.74 + 0.20 * h.z));
  float c = cos(turn);
  float s = sin(turn);
  vec2 lp = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
  vec2 n = lp / radii;
  float mn = min(radii.x, radii.y);
  float d = (length(n) - 1.0) * mn;
  // The cleft that splits one side of the frond from the centre out to its rim.
  float aperture = 0.16 + 0.12 * bite;
  float cleft = min(n.x, -(abs(n.y) * cos(aperture) - n.x * sin(aperture)));
  d = max(d, cleft * mn);
  // Two or three crescent bites nibbled out of the rim.
  float count = 2.0 + floor(h.x * 2.0);
  float base = h.z * 6.2831853;
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float hb = hash21(vec2(i * 2.9 + fk * 1.7, seed * 5.3 + 2.3 + fk));
    float a = base + fk * 2.0944 + 0.35 * (hb - 0.5);
    float rim = 0.98 - 0.05 * bite;
    float cutR = min((0.30 + 0.24 * hash21(vec2(i * 4.3 + fk * 2.1, seed * 3.1 + 5.7 + fk))) * bite, 0.55);
    cutR *= step(fk, count - 0.5);
    vec2 ctr = vec2(cos(a), sin(a)) * rim;
    d = max(d, (cutR - length(n - ctr)) * mn);
  }
  return d;
}
`;

/** Sunlit shallow pond bottom: rippled silt with a soft bank edge and a few wet grains. */
export const pondBed = defineShape({
  name: 'duckweed-pond-bed',
  about: 'A sunlit pond bottom of rippled silt inside a soft oval bank, painted from the layer roles.',
  params: { ripples: 5, seed: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.03 * sin(ang * 3.0 + p_phase) + 0.018 * cos(ang * 5.0 - p_phase * 1.7);
  float border = r + wob - 0.90;
  float mask = EDGE > 0.2 ? (1.0 - smoothstep(-0.05, 0.04, border)) : fillw(border * 2.0, 0.3);
  float w = uv.y + 0.12 * sin(2.9 * uv.x + p_phase) + 0.05 * sin(5.3 * uv.x + 1.7 * uv.y - p_phase);
  float ridge = 3.141593 * p_ripples * w;
  float slope = 0.5 + 0.5 * sin(ridge + 0.62 * sin(ridge * 0.5));
  float grain = hash21(floor(uv * 130.0) + p_seed * 23.0);
  float fleck = hash21(floor(uv * 43.0) + p_seed * 7.0);
  float tone = 0.18 + 0.58 * slope + 0.08 * (grain - 0.5);
  vec3 bed = mix(c1, c0, tone);
  bed = mix(bed, c2, 0.10 + 0.30 * slope * slope + 0.34 * step(0.972, fleck));
  bed *= 1.0 - 0.20 * smoothstep(0.40, 0.92, r);
  return vec4(inked(bed, border * 2.2), mask);
}`,
});

/** Floating bitten duckweed fronds: oval pads with a cleft and crescent bites nibbled from the rim. */
export const bittenFronds = defineShape({
  name: 'duckweed-bitten-fronds',
  about: 'A clump of floating duckweed pads, each split by a cleft and nibbled into crescent bites.',
  params: { count: 6, size: 0.17, bites: 0.75, sway: 0.3, cluster: 0.42, motion: 1, seed: 0 },
  glsl: `${FROND}
vec4 shape(vec2 uv) {
  float best = 9.0;
  float id = 0.0;
  vec2 spot = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      vec2 s = frondSpot(fi, p_seed, p_count, p_cluster, p_size, p_sway, p_motion, U);
      float turn = frondTurn(fi, p_seed, p_motion, U);
      float d = frondSdf(uv - s, fi, p_seed, p_size, p_bites, turn);
      if (d < best) {
        best = d;
        id = fi;
        spot = s;
      }
    }
  }
  if (best > 0.4) return vec4(c0, 0.0);
  vec4 h = frondHash(id, p_seed);
  vec2 q = uv - spot;
  vec3 paint = mix(c0, c1, 0.22 + 0.50 * h.w);
  float lit = 0.5 + 0.5 * dot(q, vec2(0.55, 0.83)) / max(length(q), 1e-4);
  float rim = smoothstep(-0.11 * p_size, 0.0, best);
  paint = mix(paint, c2, 0.10 + 0.42 * rim * lit);
  return vec4(inked(paint, best * 3.6), fillw(best, 0.16));
}`,
});

/** Cast shade of the bitten fronds, sliding across the pond bottom as the light shifts. */
export const frondShade = defineShape({
  name: 'duckweed-frond-shade',
  about: 'Soft cast shadows of the bitten fronds, their notched outlines sliding over the sunlit bed.',
  params: { count: 6, size: 0.17, bites: 0.75, sway: 0.3, offset: 0.95, softness: 1, cluster: 0.42, motion: 1, seed: 0 },
  glsl: `${FROND}
vec4 shape(vec2 uv) {
  float phase = p_seed * 6.2831853;
  float a = 6.2831853 * U + phase;
  vec2 swirl = vec2(cos(a), sin(a)) * (0.62 + 0.38 * cos(2.0 * a + 0.8));
  vec2 still = vec2(cos(phase), sin(phase)) * 0.82;
  vec2 shift = mix(still, swirl, p_motion) * (p_offset * p_size);
  float best = 9.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      vec2 spot = frondSpot(fi, p_seed, p_count, p_cluster, p_size, p_sway, p_motion, U) + shift;
      float turn = frondTurn(fi, p_seed, p_motion, U);
      float d = frondSdf(uv - spot, fi, p_seed, p_size, p_bites, turn);
      if (d < best) best = d;
    }
  }
  if (best > 0.35) return vec4(c0, 0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.03 * sin(ang * 3.0 + phase) + 0.018 * cos(ang * 5.0 - phase * 1.7);
  float border = r + wob - 0.90;
  float bankMask = EDGE > 0.2 ? (1.0 - smoothstep(-0.05, 0.04, border)) : fillw(border * 2.0, 0.3);
  float rimW = max(p_size * p_softness * 0.17, 0.004);
  float body = fillw(best, 0.18);
  float rim = fillw(best - rimW, 0.14);
  float fringe = halo(max(best, 0.0), rimW * 1.8);
  float cover = EDGE > 0.2 ? mix(rim, max(body, fringe), 0.55) : rim;
  vec3 deep = mix(c1, c0, 0.15) * 0.24;
  vec3 edgeTone = mix(c1, c2, 0.32) * 0.50;
  vec3 rgb = mix(edgeTone, deep, body);
  return vec4(rgb, cover * bankMask);
}`,
});
