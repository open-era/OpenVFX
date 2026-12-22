// Shapes for a band of sunlight sweeping across a skyline of towering cumulus clouds:
// cloudTower is the ordinary-shape fallback of each ray-marched cloud tower volume, cloudBank is the rolling deck
// at their feet and deckGlow is the light the band throws on the floor. Each carries p_band, p_half, p_slant and
// p_side so the lit flank and the bright rim follow the sweeping band of light.
import { defineShape } from '../core/define.ts';

/** One tall billowing cumulus tower, its flank and rim lit by the passing band of light. */
export const cloudTower = defineShape({
  name: 'cts-cloud-tower',
  about: 'A tall lumpy cumulus tower with a broad crown. The light band (band, half, slant) sweeps across its relief and side picks the lit flank.',
  params: { band: 0, half: 0.3, slant: 0, side: -1, relief: 0.7, seed: 0, lit: 1, power: 2.2 },
  glsl: `float ctsLump(vec2 q, float s) {
  vec2 c = q * 1.45 + vec2(9.1 * s, 4.3 * s + 1.7);
  float a = fbm(c);
  float ridge = 1.0 - abs(2.0 * vnoise(rot2(0.73) * c * 1.35 + vec2(3.1, -2.2 + s)) - 1.0);
  float fine = vnoise(rot2(0.87) * c * 3.2 + vec2(5.7 - s, 8.3));
  return 0.50 * a + 0.32 * ridge + 0.18 * fine;
}
float ctsTower(vec2 r, float s) {
  float d = length(r - vec2(0.0, -0.74)) - 0.36;
  d = min(d, length(r - vec2(-0.22, -0.46)) - 0.34);
  d = min(d, length(r - vec2(0.22, -0.44)) - 0.33);
  d = min(d, length(r - vec2(0.0, -0.22)) - 0.34);
  d = min(d, length(r - vec2(-0.16, -0.12)) - 0.32);
  d = min(d, length(r - vec2(0.18, 0.04)) - 0.31);
  d = min(d, length(r - vec2(-0.24, 0.24)) - 0.34);
  d = min(d, length(r - vec2(0.22, 0.36)) - 0.34);
  d = min(d, length(r - vec2(0.0, 0.40)) - 0.32);
  d = min(d, length(r - vec2(-0.36, 0.52)) - 0.30);
  d = min(d, length(r - vec2(0.34, 0.56)) - 0.31);
  d = min(d, length(r - vec2(0.0, 0.68)) - 0.32);
  d += (ctsLump(r, s) - 0.5) * 0.17 * p_relief;
  d = max(d, -(r.y + 0.94));
  d = max(d, abs(r.x) - 0.96);
  return d;
}
vec4 shape(vec2 uv) {
  float s = p_seed;
  vec2 q = uv * vec2(1.0, 1.55) + vec2((s - 0.5) * 0.16, 0.0);
  float e = 0.025;
  float d = ctsTower(q, s);
  float dx = ctsTower(q + vec2(e, 0.0), s) - d;
  float dy = ctsTower(q + vec2(0.0, e), s) - d;
  vec2 nrm = normalize(vec2(dx, dy) + vec2(0.0001, 0.0001));
  float n = ctsLump(q, s);
  float bx = p_band + p_slant * uv.y;
  float off = (uv.x - bx) / max(p_half, 0.03);
  float bandLit = exp(-off * off * 1.5);
  vec2 dirB = normalize(vec2(p_side, 0.55));
  float facing = clamp(dot(nrm, dirB) * 0.5 + 0.5, 0.0, 1.0);
  float flank = 0.08 + 0.92 * smoothstep(0.05, 0.90, facing);
  float top = clamp(0.5 + 0.42 * uv.y, 0.0, 1.0);
  float relief = clamp(0.5 + (n - 0.5) * 1.3 * p_relief, 0.0, 1.0);
  float amb = 0.08 + 0.26 * top + 0.16 * relief;
  float lit = clamp(amb + bandLit * p_power * flank * (0.55 + 0.60 * relief), 0.0, 1.0);
  lit *= 0.55 + 0.45 * p_lit;
  float soft = 0.05 + EDGE * 0.20;
  vec3 rgb = mix(c2, c1, smoothstep(0.22 - soft, 0.48 + soft, lit));
  rgb = mix(rgb, c0, smoothstep(0.66 - soft, 0.90 + soft, lit));
  float rim = smoothstep(-0.16, -0.015, d) * smoothstep(0.40, 0.85, lit);
  rgb = mix(rgb, c0, rim * 0.75);
  return vec4(inked(rgb, d), fillw(d, 0.82));
}`,
});

/** A wide rolling deck of cloud along the floor, lit by the passing band. */
export const cloudBank = defineShape({
  name: 'cts-cloud-bank',
  about: 'A low rolling bank of cumulus cloud made of rounded billows. The passing band (band, half, slant) and side brighten its crests.',
  params: { band: 0, half: 0.3, slant: 0, side: -1, relief: 0.7, seed: 0, lit: 1, power: 1.8 },
  glsl: `float ctsBank(vec2 q, float s) {
  float d = length(q - vec2(-0.80, -0.60)) - 0.36;
  d = min(d, length(q - vec2(-0.52, -0.50)) - 0.40);
  d = min(d, length(q - vec2(-0.14, -0.56)) - 0.38);
  d = min(d, length(q - vec2(0.20, -0.48)) - 0.42);
  d = min(d, length(q - vec2(0.54, -0.56)) - 0.36);
  d = min(d, length(q - vec2(0.82, -0.62)) - 0.32);
  d = min(d, length(q - vec2(-0.34, -0.66)) - 0.34);
  d = min(d, length(q - vec2(0.36, -0.66)) - 0.36);
  d += (0.50 * fbm(q * 2.4 + vec2(3.1 * s, 2.7)) + 0.50 * vnoise(q * 4.2 + vec2(7.3 - s, 1.9)) - 0.5) * 0.16 * p_relief;
  return d;
}
vec4 shape(vec2 uv) {
  float s = p_seed;
  vec2 q = uv * vec2(1.0, 1.55);
  float e = 0.025;
  float sd = ctsBank(q, s);
  float d = sd;
  d = max(d, -(q.y + 0.92));
  d = max(d, abs(q.x) - 0.96);
  float dx = ctsBank(q + vec2(e, 0.0), s) - sd;
  float dy = ctsBank(q + vec2(0.0, e), s) - sd;
  vec2 nrm = normalize(vec2(dx, dy) + vec2(0.0001, 0.0001));
  float n = 0.5 * fbm(q * 2.4 + vec2(3.1 * s, 2.7)) + 0.5 * vnoise(q * 4.2 + vec2(7.3 - s, 1.9));
  float slope = clamp(0.5 + (n - 0.5) * 1.1 * p_relief, 0.0, 1.0);
  float bx = p_band + p_slant * uv.y;
  float off = (uv.x - bx) / max(p_half, 0.03);
  float bandLit = exp(-off * off * 1.25);
  vec2 dirB = normalize(vec2(p_side * 0.9, 0.8));
  float facing = clamp(dot(nrm, dirB) * 0.5 + 0.5, 0.0, 1.0);
  float flank = 0.10 + 0.90 * smoothstep(0.10, 0.92, facing);
  float lit = 0.10 + 0.24 * slope + bandLit * p_power * flank * (0.55 + 0.50 * slope);
  lit = clamp(lit * (0.55 + 0.45 * p_lit), 0.0, 1.0);
  float soft = 0.05 + EDGE * 0.20;
  vec3 rgb = mix(c2, c1, smoothstep(0.24 - soft, 0.50 + soft, lit));
  rgb = mix(rgb, c0, smoothstep(0.68 - soft, 0.92 + soft, lit));
  float rim = smoothstep(-0.14, -0.02, d) * smoothstep(0.45, 0.90, lit);
  rgb = mix(rgb, c0, rim * 0.65);
  return vec4(inked(rgb, d), fillw(d, 0.85));
}`,
});

/** The bright pool of light the band throws on the floor as it passes. */
export const deckGlow = defineShape({
  name: 'cts-deck-glow',
  about: 'An irregular pool of light on the floor, hot in the centre and spoked at the rim, dragged along by the sweep.',
  params: { rays: 0.72, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.82, 1.18);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float n = vnoise(vec2(ang * 4.0 + SEED * 9.0, r * 1.3 - T * p_motion * 0.5));
  float rays = 0.66 + 0.34 * p_rays * n;
  float d = r / max(rays, 0.35) - 0.76;
  float soft = step(0.2, EDGE);
  float aFlat = fillw(d, 0.88);
  float core = clamp(1.0 - r / 0.90, 0.0, 1.0);
  float aSoft = pow(core, 1.8) * 0.36;
  vec3 rgb = mix(c2, c1, smoothstep(0.10, 0.55, core));
  rgb = mix(rgb, c0, smoothstep(0.60, 0.95, core));
  return vec4(inked(rgb, d), mix(aFlat, aSoft, soft));
}`,
});
