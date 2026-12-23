import { defineShape } from '../core/define.ts';

/**
 * Fine grain sparkle across a gill fan: a dense jittered lattice of pin glints that flare
 * inside a soft travelling band of refracted light, with wavy water-light lanes tinting them.
 */
export const gillShimmer = defineShape({
  name: 'gill-shimmer',
  about: 'A dense field of tiny grain glints inside a soft fan, flaring where a band of refracted light sweeps across.',
  params: { seed: 0, density: 9, sweep: 0, bandw: 0.65, twinkle: 2, sparkle: 1.2, laneCycles: 2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 d = uv * vec2(ASPECT, 1.0);
  vec2 q = d + vec2(p_seed, PLAY * 5.7);
  // Soft fan patch with a gently scalloped rim, clipped as a rounded ellipse.
  vec2 e = d / vec2(0.94, 0.86);
  float wob = 0.09 * (vnoise(2.6 * q + 1.7) - 0.5) + 0.045 * (vnoise(6.2 * q + 3.4) - 0.5);
  float edgeD = (length(e) - 1.0) * 0.84 + wob;
  float inside = fillw(edgeD, 0.10);
  // Jittered brick lattice of grains.
  vec2 g = d * p_density;
  float row = floor(g.y);
  g.x += 0.5 * step(0.5, fract(row * 0.5));
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 hs = vec2(p_seed * 17.0, p_seed * 11.0);
  float h1 = hash21(id + hs + vec2(0.7, 1.3));
  float h2 = hash21(id + hs + vec2(4.7, 9.2));
  float h3 = hash21(id + hs + vec2(11.1, 2.4));
  float h4 = hash21(id + hs + vec2(15.7, 6.9));
  vec2 ctr = (vec2(h1, h2) - 0.5) * 0.15;
  vec2 gp = f - ctr;
  // The travelling band of light across the gill fan.
  float band = exp(-pow(abs((d.x - p_sweep) / p_bandw), 2.0));
  // Wavy water-light lanes tint the grains and give the band its shimmer.
  float lane = 0.5 + 0.5 * sin(6.28318 * (d.y * 1.35 + 0.55 * d.x + h3 * 2.0 + U * p_laneCycles));
  // Whole twinkle cycles per loop so the seam closes exactly.
  float tw = 0.5 + 0.5 * sin(6.28318 * (U * p_twinkle + h3 * 4.0));
  tw = tw * tw;
  tw = tw * tw;
  float bright = (0.07 + 0.93 * band) * (0.24 + 0.76 * tw) * (0.55 + 0.45 * h4);
  float present = step(h4, 0.14 + 0.82 * band);
  float soft = step(0.2, EDGE);
  float flatT = 1.0 - soft;
  float vis = mix(smoothstep(0.03, 0.26, bright), step(0.22, bright), flatT) * present;
  float sized = mix(1.55, 1.0, soft);
  float arm = min((0.30 + 0.18 * h1) * (0.35 + 1.15 * vis) * p_sparkle * sized, 0.44);
  float rad = arm * 0.54;
  vec2 ag = abs(gp);
  float dotD = length(gp) - rad;
  float plusD = min(max(ag.y - rad * 0.58, ag.x - arm), max(ag.x - rad * 0.58, ag.y - arm));
  float sd = min(dotD, plusD) / p_density;
  float cov = fillw(sd, 0.014) * inside;
  float glowA = soft * EDGE * 0.95 * inside * halo(length(gp), 0.48);
  float rim = clamp(length(gp) / max(arm, 0.001), 0.0, 1.0);
  vec3 tint = mix(c1, c2, 0.25 + 0.65 * lane * band);
  vec3 rgb = mix(c0, tint, smoothstep(0.18, 1.0, rim));
  return vec4(rgb, clamp(max(cov * vis, glowA * vis), 0.0, 1.0));
}`,
});
