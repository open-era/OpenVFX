// Shapes for energy.gas-net-cinch: the billowing gas cloud that fills the net, the glowing
// contact pool and ring on the floor, and the bright gathered knot at the cinch point.
import { defineShape } from '../core/define.ts';

/** Billowing tinted gas cloud: soft lumps pinching tighter as the net closes, tearing apart at the end.
 * Colours follow the thinning law: c0 body, c1 lighter swirl streaks, c2 hot core. */
export const gasCloud = defineShape({
  name: 'gas-cloud',
  about: 'A billowing gas cloud with a glowing core; raise squeeze to compress it and age to tear it apart.',
  params: { squeeze: 0, phase: 0, age: 0, light: 1.1 },
  glsl: `float cloudField(vec2 q) {
  vec2 p = q * 2.05 + vec2(4.3, 1.7);
  float n = fbm(p + vec2(0.0, p_phase * 0.21));
  float n2 = vnoise(rot2(0.9) * p * 1.9 - vec2(p_phase * 0.34, 0.6));
  return 0.66 * n + 0.34 * n2;
}
vec4 shape(vec2 uv) {
  float sq = clamp(p_squeeze, 0.0, 1.0);
  float a = clamp(p_age, 0.0, 1.0);
  float ang = atan(uv.y, uv.x + 1e-5);
  vec2 q = rot2(p_phase * 0.13) * uv;
  float r = length(q);
  float n = cloudField(q);
  float bil = 0.055 * cos(3.0 * ang + p_phase * 0.8) + 0.04 * sin(5.0 * ang - p_phase * 1.3);
  float rad = (0.835 - 0.24 * sq + 0.14 * (n - 0.5) + bil * (1.0 - 0.5 * sq)) * (1.0 - 0.58 * a);
  float d = (r - rad) * 1.15;
  float cut = n * 0.48 + 0.20 * r - (0.47 - 0.60 * a);
  d = max(d, cut * 1.8);
  float core = exp(-r * r * (5.2 + 5.0 * sq));
  float flow = 0.5 + 0.5 * sin(2.0 * ang + p_phase * 1.7 - 6.5 * r + n * 3.2);
  float wisp = smoothstep(0.30, 0.82, n * 0.7 + 0.3 * flow);
  float streak = smoothstep(0.80, 0.98, 0.55 * flow + 0.45 * n);
  vec3 rgb = mix(c0, c2, clamp(0.85 * core * p_light + 0.34 * wisp * (0.35 + 0.5 * sq), 0.0, 1.0));
  rgb = mix(rgb, c1, clamp(streak * (0.42 + 0.42 * sq) * (1.0 - 0.55 * core), 0.0, 1.0));
  float soft = clamp(EDGE * 1.6, 0.0, 1.0);
  float aa = mix(0.012, 0.10, soft);
  float cov = clamp(-d / aa + 0.5, 0.0, 1.0);
  cov = cov * cov * (3.0 - 2.0 * cov);
  return vec4(inked(rgb, d * 1.2), max(cov, EDGE * 0.30 * p_light * halo(max(d, 0.0), 0.16)));
}`,
});

/** Pool of light under the cloud with a contracting contact ring and inward suction arms. */
export const cinchFloor = defineShape({
  name: 'gas-net-floor',
  about: 'A glowing pool on the floor with a contact ring and inward suction arms where the net pinches the gas down.',
  params: { ring: 0.8, ringW: 0.15, pool: 0.85, swirl: 0, grip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  float rad = clamp(p_ring, 0.18, 0.92);
  float w = max(p_ringW, 0.05);
  float dR = abs(r - rad) - w * 0.5;
  float gr = clamp(p_grip, 0.0, 1.0);
  float inner = smoothstep(rad * 1.04, rad * 0.06, r);
  float sa = a + p_swirl * 0.45 + r * 2.6;
  float fr = fract(sa * 6.0 / 6.2831853) - 0.5;
  float armD = abs(fr) * 6.2831853 / 6.0 * r - 0.09 * rad;
  float armR = max(rad * 0.24 - r, r - rad * 0.86);
  float arms = fillw(max(armD, armR), 0.24) * (0.62 + 0.38 * gr);
  float pool = inner * p_pool * clamp(EDGE * 1.7, 0.0, 1.0);
  float ring = fillw(dR, 0.34);
  vec3 rgb = mix(c2, c1, inner);
  rgb = mix(rgb, c1, ring * 0.7);
  rgb = mix(rgb, c0, clamp(ring + 0.65 * arms, 0.0, 1.0));
  float alpha = max(ring, max(pool, arms));
  return vec4(rgb, alpha);
}`,
});

/** Bright gathered knot of crossed cords and short rays that flashes as the net pulls shut. */
export const cinchKnot = defineShape({
  name: 'gas-net-knot',
  about: 'A bright tangled knot of crossed cords with a hot core and short rays, tightening as the net cinches.',
  params: { tight: 0, flare: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  float tight = clamp(p_tight, 0.0, 1.0);
  float flare = clamp(p_flare, 0.0, 1.0);
  vec2 p1 = rot2(0.6 + p_phase * 0.25) * uv;
  vec2 p2 = rot2(-0.7 + p_phase * 0.25) * uv;
  vec2 p3 = rot2(1.57 + p_phase * 0.2) * uv;
  float loopA = abs(length(p1 * vec2(1.0, 1.9)) - (0.48 - 0.10 * tight)) - 0.07;
  float loopB = abs(length(p2 * vec2(1.9, 1.0)) - (0.48 - 0.10 * tight)) - 0.07;
  float loopC = abs(length(p3 * vec2(1.0, 1.35)) - (0.36 - 0.08 * tight)) - 0.055;
  float loops = min(min(loopA, loopB), loopC);
  float rays = 0.5 + 0.5 * cos(6.0 * a + p_phase * 1.4);
  float ray = smoothstep(0.88, 0.995, rays) * (1.0 - smoothstep(0.26, 0.76, r)) * flare;
  float core = r - (0.15 + 0.11 * tight);
  float d = min(min(loops, core), r - 0.84);
  vec3 rgb = mix(c1, c0, clamp(0.16 + 0.62 * fillw(loops, 0.24) + 0.84 * fillw(core, 0.3) * (0.7 + 0.3 * tight) + 0.55 * ray, 0.0, 1.0));
  float alpha = max(fillw(d, 0.28), EDGE * 0.35 * (0.35 + 0.65 * flare) * halo(max(d, 0.0), 0.12));
  return vec4(rgb, alpha);
}`,
});
