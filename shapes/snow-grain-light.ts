import { defineShape } from '../core/define.ts';

// Shared patch outline: the drift layer and the glint layer use the same seeded wobble so the grains stay on the snow.
const DRIFT_EDGE = `float driftEdge(vec2 d, vec2 q) {
  vec2 e = vec2(d.x / (ASPECT * 0.90), d.y / 0.88);
  float wob = 0.17 * (vnoise(1.7 * q + 2.0) - 0.5) + 0.10 * (vnoise(4.3 * q + 3.1) - 0.5)
    + 0.035 * (vnoise(9.5 * q + 1.2) - 0.5);
  return (length(e) - 1.0) * 0.88 + wob;
}`;

/** Wind-smoothed snow drift: a low granular bank with a diagonal band of light sweeping across it. */
export const snowDrift = defineShape({
  name: 'snow-grain-drift',
  about: 'Wind-carved snow drift with a fine grainy surface and a soft diagonal band of light.',
  params: { seed: 0, ripples: 5, sweep: 0, bandw: 0.58 },
  glsl: `${DRIFT_EDGE}
vec4 shape(vec2 uv) {
  vec2 d = uv * vec2(ASPECT, 1.0);
  vec2 q = d + vec2(p_seed, PLAY * 5.7);
  float edgeD = driftEdge(d, q);
  float soft = step(0.2, EDGE);
  // Wind-sculpted ripples rolling across the surface.
  float wind = d.y + 0.30 * d.x + 0.11 * sin(2.7 * d.x + p_seed * 3.0);
  float phase = wind * p_ripples * 3.14159 + 1.5 * (vnoise(2.3 * q + 4.0) - 0.5) + 0.8 * (vnoise(6.1 * q) - 0.5);
  float crest = smoothstep(0.42, 1.0, sin(phase));
  float hollow = smoothstep(0.42, 1.0, -sin(phase));
  float ridge = 0.5 + 0.5 * sin(phase);
  // Soft slope lighting from the upper left, mounds and the fine granular tooth of the snow.
  float mounds = vnoise(1.9 * q + 8.0) - 0.5;
  float litSide = clamp(0.52 + 0.42 * d.x / max(ASPECT, 0.4) + 0.52 * d.y + 0.24 * mounds, 0.0, 1.0);
  float lit = 0.79 + 0.07 * d.x / max(ASPECT, 0.4) + 0.09 * d.y + 0.07 * crest - 0.10 * hollow + 0.10 * mounds;
  float fine = vnoise(21.0 * q) - 0.5;
  float gritty = vnoise(47.0 * q + 5.0) - 0.5;
  lit += fine * mix(0.08, 0.13, soft) + gritty * mix(0.03, 0.06, soft);
  // Broad roles: shadowed side secondary, middle primary, sunward side and ridge catches accent.
  vec3 snow = mix(c1, c0, smoothstep(0.08, 0.52, litSide));
  snow = mix(snow, c2, 0.85 * smoothstep(0.58, 0.94, litSide + 0.10 * (ridge - 0.5)));
  snow *= clamp(lit, 0.30, 1.28);
  // The travelling band of light brightens the drift under it.
  float along = d.x * 0.94 + d.y * 0.34;
  float band = exp(-pow(abs((along - p_sweep) / p_bandw), 2.0));
  snow = mix(snow, mix(c0, c2, 0.7), 0.5 * band);
  snow *= 1.0 + 0.24 * band;
  // Rounded lip: the edge rolls under into shade.
  float lip = smoothstep(-0.16, 0.0, edgeD);
  snow = mix(snow, mix(c1, c0, 0.22) * 0.72, 0.55 * lip);
  return vec4(inked(snow, edgeD * 3.6), fillw(edgeD, 0.11));
}`,
});

/** Dense pin glints of light across the snow: every grain twinkles, and a diagonal band of light flares them up. */
export const snowGrain = defineShape({
  name: 'snow-grain-glints',
  about: 'A fine field of pin glints twinkling over snow, flashing bright inside a travelling band of light.',
  params: { seed: 0, density: 13, sweep: 0, bandw: 0.58, twinkle: 2, sparkle: 1 },
  glsl: `${DRIFT_EDGE}
vec4 shape(vec2 uv) {
  vec2 d = uv * vec2(ASPECT, 1.0);
  vec2 q = d + vec2(p_seed, PLAY * 5.7);
  float edgeD = driftEdge(d, q) - 0.035;
  float inside = fillw(edgeD, 0.11);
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
  vec2 ctr = (vec2(h1, h2) - 0.5) * 0.14;
  vec2 gp = f - ctr;
  float along = d.x * 0.94 + d.y * 0.34;
  float band = exp(-pow(abs((along - p_sweep) / p_bandw), 2.0));
  // Whole twinkle cycles per loop so the seam closes exactly.
  float tw = 0.5 + 0.5 * sin(6.28318 * (U * p_twinkle + h3 * 4.0));
  tw = tw * tw;
  tw = tw * tw;
  float bright = (0.06 + 0.94 * band) * (0.26 + 0.74 * tw) * (0.55 + 0.45 * h4);
  float present = step(h4, 0.10 + 0.86 * band);
  float soft = step(0.2, EDGE);
  float flatT = 1.0 - soft;
  float vis = mix(smoothstep(0.03, 0.30, bright), step(0.26, bright), flatT) * present;
  float sized = mix(1.55, 1.0, soft);
  float arm = min((0.22 + 0.15 * h1) * (0.30 + 1.15 * vis) * p_sparkle * sized, 0.42);
  float rad = arm * 0.48;
  vec2 ag = abs(gp);
  float dotD = length(gp) - rad;
  float plusD = min(max(ag.y - rad * 0.58, ag.x - arm), max(ag.x - rad * 0.58, ag.y - arm));
  float sd = min(dotD, plusD) / p_density;
  float cov = fillw(sd, 0.014) * inside;
  float glowA = soft * EDGE * 0.62 * inside * halo(length(gp), 0.40);
  float rim = clamp(length(gp) / max(arm, 0.001), 0.0, 1.0);
  vec3 rgb = mix(c0, mix(c1, c2, h2 * 0.45), smoothstep(0.22, 1.0, rim));
  return vec4(rgb, clamp(max(cov * vis, glowA * vis), 0.0, 1.0));
}`,
});
