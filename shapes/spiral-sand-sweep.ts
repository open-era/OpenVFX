import { defineShape } from '../core/define.ts';

export const spiralSandSweep = defineShape({
  name: 'spiral-sand-sweep',
  about: 'Spiral-carved sand mosaic, its curling cast shadow, or a raking band of light across it.',
  params: {
    layer: 0, phase: 0, arms: 3, twist: 1.15, band: 0.34, turn: 0, reach: 1,
    sweep: -1.42, width: 0.3, angle: 0.45, mosaic: 8, rays: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float seed = fract(p_phase);
  float edge = 0.9 + 0.022 * sin(7.0 * a + seed * 6.2831853) + 0.012 * sin(3.0 * a - seed * 9.4);
  float dd = r - edge;
  float disc = fillw(dd, 0.34);
  if (disc < 0.002) return vec4(0.0);

  float arms = max(p_arms, 0.5);
  float sp = (a + p_twist * r) * arms / 6.2831853 + seed;
  float f = fract(sp);
  float armDist = abs(f - 0.5) * r * 6.2831853 / arms;
  float along = uv.x * cos(p_angle) + uv.y * sin(p_angle);
  float bandD = along - p_sweep;

  if (p_layer < 0.5) {
    // Carved spiral mosaic: raised spiral ridges, radial ring seams, a lit crest under the band.
    float ridgeW = 0.05 + 0.11 * p_band;
    float ridge = 1.0 - smoothstep(ridgeW * 0.3, ridgeW, armDist);
    float seam = 1.0 - smoothstep(0.0, 0.16, min(f, 1.0 - f));
    float ringF = fract(r * p_mosaic + seed * 3.0);
    float ringSeam = 1.0 - smoothstep(0.0, 0.13, min(ringF, 1.0 - ringF));
    float cell = hash21(vec2(floor(sp), floor(r * p_mosaic + seed * 3.0)) + seed * 11.0);
    float lit = 1.0 - smoothstep(p_width * 0.7, p_width * 1.45, abs(bandD));
    float grain = hash21(floor(uv * 78.0) + seed * 5.0);
    vec3 sand = mix(c0, c1, 0.14 + 0.3 * (1.0 - cell) + 0.62 * max(seam, ringSeam) + 0.38 * (1.0 - ridge));
    sand = mix(sand, c2, 0.28 * ridge + 0.72 * lit * (0.3 + 0.7 * ridge));
    sand *= 0.93 + 0.14 * grain;
    sand = mix(sand, c1, 0.32 * smoothstep(0.8, 0.99, r / edge));
    return vec4(inked(sand, dd), disc);
  }

  if (p_layer < 1.5) {
    // Curling spiral cast shadow: an umbra ribbon thrown from the ridges, turning with the sweep.
    float spS = sp + p_turn;
    float fS = fract(spS);
    float armS = abs(fS - 0.5) * r * 6.2831853 / arms;
    float w = max(p_band * r * (0.55 + 0.45 * r), 0.075);
    float reachR = edge * p_reach;
    float d = max(armS - w, r - reachR);
    float cov = max(fillw(d, 0.3), EDGE * 0.3 * halo(max(d, 0.0), 0.14));
    float t = clamp(-d / max(w, 0.03), 0.0, 1.0);
    vec3 umbra = mix(c1 * 0.55, c0 * 0.42, 0.2 + 0.8 * t);
    float rib = 0.5 + 0.5 * sin(armDist * 64.0 + r * 17.0 + seed * 6.2831853);
    umbra = mix(umbra, c2 * 0.75, 0.15 * smoothstep(0.68, 1.0, rib) * t);
    return vec4(inked(umbra, d), cov);
  }

  // Raking band of light with a few trailing rays.
  float dMain = abs(bandD) - p_width;
  float mainCov = fillw(dMain, 0.5);
  float d1 = abs(bandD + p_width * 1.8) - p_width * 0.24;
  float d2 = abs(bandD + p_width * 2.75) - p_width * 0.17;
  float d3 = abs(bandD + p_width * 3.6) - p_width * 0.11;
  float dRay = min(d1, min(d2, d3));
  float rayCov = fillw(dRay, 0.35) * clamp(p_rays, 0.0, 1.0);
  float cov = min(max(mainCov, rayCov), disc);
  float headT = clamp(1.0 - abs(bandD) / max(p_width, 0.001), 0.0, 1.0);
  vec3 lightC = mix(c2, c1, smoothstep(0.1, 0.55, headT));
  lightC = mix(lightC, c0, smoothstep(0.55, 0.95, headT));
  vec3 rayC = mix(c2, c1, 0.55);
  vec3 col = mix(rayC, inked(lightC, dMain), mainCov);
  return vec4(col, cov);
}`,
});
