import { defineShape } from '../core/index.ts';

// Shared distance helpers for the brass clockwork lamp. Distances are in uv units so theme ink and edge softness
// read evenly around every part.
const SDF = `
float clwBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float clwSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float clwGear(vec2 q, float R, float N, float A) {
  float ang = atan(q.y + 0.0001, q.x + 0.0001) + A;
  float t = abs(fract(ang * N / 6.2831853) - 0.5) * 2.0;
  float prof = smoothstep(0.28, 0.62, t);
  return length(q) - R * (0.80 + 0.20 * (1.0 - prof));
}
float clwHoles(vec2 q, float R, float A) {
  float r0 = R * 0.50;
  float h0 = R * 0.17;
  float d = length(q - r0 * vec2(cos(A), sin(A))) - h0;
  d = min(d, length(q - r0 * vec2(cos(A + 1.5707963), sin(A + 1.5707963))) - h0);
  d = min(d, length(q - r0 * vec2(cos(A + 3.1415926), sin(A + 3.1415926))) - h0);
  d = min(d, length(q - r0 * vec2(cos(A + 4.7123890), sin(A + 4.7123890))) - h0);
  return d;
}
`;

/** The rounded glass globe: luminous while lit, deepening to dark glass as the spring runs out. */
export const lampGlass = defineShape({
  name: 'clockwork-lamp-glass',
  about: 'A rounded glass lamp globe shaded by its filament: bright and warm when lit, dark glass as it dies.',
  params: { level: 1, globe: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, 0.28);
  vec2 q = (uv - c) * vec2(1.0, 0.92);
  float R = 0.44 * clamp(p_globe, 0.5, 1.6);
  float r = length(q);
  float d = (r - R) * 0.92;
  float lvl = clamp(p_level, 0.0, 1.15);
  float rn = clamp(r / R, 0.0, 1.2);
  // deep secondary glass when dim, bright primary glass when lit, with a hot core rising inside
  vec3 dim = mix(c1, c0, 0.10);
  vec3 lit = mix(c1, c0, 0.72 + 0.28 * (1.0 - smoothstep(0.10, 0.90, rn)));
  vec3 col = mix(dim, lit, clamp(0.10 + 0.90 * lvl, 0.0, 1.0));
  float inner = 1.0 - smoothstep(0.05, 0.78, rn);
  col = mix(col, c2, inner * (0.18 + 0.56 * clamp(lvl, 0.0, 1.0)));
  // thick glass rim
  float rim = smoothstep(0.66, 0.98, rn);
  col = mix(col, mix(c1, c0, 0.14), rim * (0.76 - 0.28 * lvl));
  // single bright curved highlight on the upper-left shoulder
  vec2 hq = uv - vec2(c.x - 0.14 * p_globe, c.y + 0.16);
  float hi = fillw(length(hq * vec2(0.85, 1.55)) - 0.085, 0.16) * (1.0 - smoothstep(0.55, 0.96, rn));
  col = mix(col, c2, hi * (0.34 + 0.50 * clamp(lvl, 0.0, 1.0)));
  return vec4(inked(col, d), fillw(d, 0.55));
}`,
});

/** The brass cap, finial, collar and baluster stem that holds the globe above the clockwork drum. */
export const lampFrame = defineShape({
  name: 'clockwork-lamp-frame',
  about: 'Brass cap, finial, collar and baluster stem of the lamp, catching the warm light of the globe.',
  params: { level: 1 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  float dCap = max(length(uv - vec2(0.0, 0.72)) - 0.195, 0.72 - uv.y);
  float dBand = clwBox(uv - vec2(0.0, 0.715), vec2(0.225, 0.030), 0.028);
  float dNeck = clwBox(uv - vec2(0.0, 0.860), vec2(0.028, 0.030), 0.020);
  float dBall = length(uv - vec2(0.0, 0.905)) - 0.038;
  float dCollar = clwBox(uv - vec2(0.0, -0.115), vec2(0.240, 0.075), 0.050);
  float dLip = clwBox(uv - vec2(0.0, -0.185), vec2(0.150, 0.030), 0.025);
  float dStem = clwSeg(uv, vec2(0.0, -0.40), vec2(0.0, -0.14)) - 0.045;
  float dBulge = length(uv - vec2(0.0, -0.265)) - 0.085;
  float dRing = clwBox(uv - vec2(0.0, -0.37), vec2(0.110, 0.026), 0.022);
  float dFlange = clwBox(uv - vec2(0.0, -0.44), vec2(0.195, 0.040), 0.030);
  float d = min(min(min(dCap, dBand), min(dNeck, dBall)), min(min(dCollar, dLip), min(dStem, min(dBulge, min(dRing, dFlange)))));
  float lvl = clamp(p_level, 0.0, 1.15);
  float sheen = 0.48 + 0.30 * uv.x + 0.10 * sin(uv.y * 150.0 + uv.x * 55.0) + 0.10 * sin(uv.y * 61.0);
  vec3 metal = mix(c1, c0, clamp(sheen, 0.0, 1.0));
  metal = mix(metal, c2, clamp(0.20 - 0.34 * uv.x + 0.16 * (uv.y - 0.2), 0.0, 0.44) * (0.46 + 0.44 * clamp(lvl, 0.0, 1.0)));
  metal *= mix(0.72, 1.02, clamp(0.30 + 0.55 * lvl, 0.0, 0.88));
  metal = mix(metal, c2, (1.0 - smoothstep(0.0, 0.055, abs(d + 0.022))) * (0.22 + 0.30 * lvl));
  metal = mix(metal, c2, fillw(length(uv - vec2(-0.014, 0.913)) - 0.015, 0.05));
  return vec4(inked(metal, d), fillw(d, 0.10));
}`,
});

/** The brass drum: two high-contrast gears step one tooth per tick and a wing key unwinds on its face. */
export const clockworkDrum = defineShape({
  name: 'clockwork-lamp-drum',
  about: 'A brass clockwork drum with two meshing gears that step tooth by tooth and a wing key that unwinds.',
  params: { crank: 0, key: 0.4, teeth: 12, level: 1 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 C = vec2(0.0, -0.73);
  float dDrum = clwBox(uv - C, vec2(0.64, 0.26), 0.085);
  float lvl = clamp(p_level, 0.0, 1.15);
  // dark brass plate with a brushed gradient, an inset face, and four corner rivets
  float plate = clamp(0.5 + 0.30 * (uv.y - C.y) / 0.26 - 0.22 * (uv.x / 0.64), 0.0, 1.0);
  vec3 col = c1 * (0.46 + 0.26 * plate);
  float inset = clwBox(uv - C, vec2(0.585, 0.205), 0.060);
  col = mix(col, c1 * 0.34, fillw(inset, 0.35) * 0.90);
  vec2 rq = abs(uv - C) - vec2(0.555, 0.175);
  col = mix(col, mix(c0, c2, 0.35), fillw(length(rq) - 0.026, 0.12));
  // two meshing gears with dark wells behind them
  float T1 = max(6.0, floor(p_teeth + 0.5));
  float T2 = max(5.0, floor(p_teeth * 0.62 + 0.5));
  vec2 P1 = vec2(-0.305, -0.73);
  vec2 P2 = vec2(0.115, -0.73);
  float R1 = 0.235;
  float R2 = 0.150;
  float a1 = p_crank;
  float a2 = -p_crank * T1 / T2 + 0.5;
  vec2 q1 = uv - P1;
  vec2 q2 = uv - P2;
  col = mix(col, c1 * 0.24, fillw(length(q1) - R1 - 0.032, 0.2));
  col = mix(col, c1 * 0.24, fillw(length(q2) - R2 - 0.030, 0.2));
  float d1 = max(clwGear(q1, R1, T1, a1), -clwHoles(q1, R1, a1));
  float d2 = max(clwGear(q2, R2, T2, a2), -clwHoles(q2, R2, a2));
  float hub1 = length(q1) - 0.058;
  float hub2 = length(q2) - 0.042;
  vec3 gcol1 = mix(c0, c2, clamp(0.10 + 0.34 * dot(normalize(q1 + vec2(0.0001, 0.0001)), vec2(-0.55, 0.83)), 0.0, 0.55));
  vec3 gcol2 = mix(c0, c2, clamp(0.10 + 0.34 * dot(normalize(q2 + vec2(0.0001, 0.0001)), vec2(-0.55, 0.83)), 0.0, 0.55));
  gcol1 *= 0.80 + 0.22 * lvl;
  gcol2 *= 0.80 + 0.22 * lvl;
  col = mix(col, gcol1, fillw(d1, 0.14));
  col = mix(col, gcol2, fillw(d2, 0.14));
  col = mix(col, c2, max(fillw(hub1, 0.08), fillw(hub2, 0.08)));
  col = mix(col, c1 * 0.35, max(fillw(length(q1) - 0.022, 0.04), fillw(length(q2) - 0.017, 0.04)));
  // wing key at the right of the drum face
  vec2 qk = rot2(p_key) * (uv - vec2(0.47, -0.73));
  float lobe = min(length(qk - vec2(0.062, 0.0)) - 0.066, length(qk + vec2(0.062, 0.0)) - 0.066);
  float khole = min(length(qk - vec2(0.062, 0.0)), length(qk + vec2(0.062, 0.0))) - 0.030;
  float dKey = max(lobe, -khole);
  float keyStem = clwSeg(qk, vec2(-0.12, 0.0), vec2(0.0, 0.0)) - 0.024;
  col = mix(col, mix(c0, c2, 0.25), max(fillw(dKey, 0.14), fillw(keyStem, 0.10)));
  col = mix(col, c2, fillw(length(qk) - 0.024, 0.06));
  float bevel = 1.0 - smoothstep(0.0, 0.05, abs(dDrum + 0.03));
  col = mix(col, mix(c2, c0, 0.45), bevel * (0.30 + 0.25 * lvl));
  return vec4(inked(col, dDrum), fillw(dDrum, 0.45));
}`,
});

/** The halo cast around the glass globe: soft radial light in glowing themes, crisp cel bands in flat ones. */
export const lampHalo = defineShape({
  name: 'clockwork-lamp-halo',
  about: 'A warm halo around the glass globe, soft in glowing styles and cel-banded in flat ones.',
  params: { level: 1, pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lvl = clamp(p_level, 0.0, 1.15);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float soft = step(0.2, EDGE);
  // soft themes: hot centre into primary, cooling into the outer secondary halo
  float x = clamp(1.0 - r / 0.97, 0.0, 1.0);
  float softA = clamp(pow(x, 2.40) * (0.16 + 0.78 * lvl) * (1.0 + 0.10 * pulse), 0.0, 1.0);
  vec3 softCol = mix(c2, c0, smoothstep(0.06, 0.50, r));
  softCol = mix(softCol, c1, smoothstep(0.50, 0.94, r));
  // flat themes: a compact crisp halo made of a warm outer band, a primary body and a hot inner ring
  float R = 0.34 + 0.50 * smoothstep(0.0, 1.0, lvl) + 0.04 * pulse;
  float R2 = R * 0.70;
  float covOuter = fillw(r - R, 0.5);
  float covInner = fillw(r - R2, 0.5);
  vec3 flatCol = mix(c1, c0, covInner);
  flatCol = mix(flatCol, c2, fillw(r - R2 * 0.58, 0.4));
  return vec4(mix(flatCol, softCol, soft), mix(covOuter, softA, soft));
}`,
});

/** The pool of lamplight cast onto the floor around the lamp. */
export const lampPool = defineShape({
  name: 'clockwork-lamp-pool',
  about: 'A pool of lamplight cast onto the floor around the clockwork lamp, soft or cel-banded.',
  params: { level: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lvl = clamp(p_level, 0.0, 1.15);
  float soft = step(0.2, EDGE);
  float softA = clamp(pow(clamp(1.0 - r, 0.0, 1.0), 1.75) * (0.10 + 0.62 * lvl), 0.0, 1.0);
  vec3 softCol = mix(c0, c1, smoothstep(0.08, 0.55, r));
  softCol = mix(softCol, c2, smoothstep(0.55, 0.95, r));
  float R = 0.36 + 0.58 * smoothstep(0.0, 1.0, lvl);
  float cov = fillw(r - R, 0.5);
  vec3 flatCol = mix(c1, c0, fillw(r - R * 0.72, 0.45));
  flatCol = mix(flatCol, c2, fillw(r - R * 0.42, 0.35));
  return vec4(mix(flatCol, softCol, soft), mix(cov, softA, soft));
}`,
});

/** The hot heart of the lamp: a bright bead of light that swells when lit and shrinks to an ember. */
export const lampCore = defineShape({
  name: 'clockwork-lamp-core',
  about: 'The hot filament heart of the lamp: a bright bead with a warm bloom that shrinks as the spring runs out.',
  params: { level: 1, pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float lvl = clamp(p_level, 0.0, 1.15);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float soft = step(0.2, EDGE);
  float grow = (0.40 + 0.60 * smoothstep(0.0, 1.0, lvl)) * (1.0 + 0.09 * pulse);
  float r = length(uv);
  float bead = r - 0.40 * grow;
  float bloom = r - 0.86 * grow;
  float x = clamp(1.0 - r / 0.98, 0.0, 1.0);
  float softA = clamp(pow(x, 2.1) * (0.20 + 0.78 * lvl) + fillw(bead, 0.2) * (0.30 + 0.65 * lvl), 0.0, 1.0);
  vec3 softCol = mix(c2, c0, smoothstep(0.06, 0.62, r));
  softCol = mix(softCol, c1, smoothstep(0.62, 0.96, r));
  vec3 flatCol = mix(c2, c1, fillw(bloom, 0.5));
  flatCol = mix(flatCol, c0, fillw(bead, 0.35));
  float flatA = fillw(bead, 0.35);
  return vec4(mix(flatCol, softCol, soft), mix(flatA, softA, soft));
}`,
});

/** Tapered starlight rays radiating from outside the globe, shrinking with the falling light. */
export const lampRays = defineShape({
  name: 'clockwork-lamp-rays',
  about: 'Tapered starlight rays shining from the glass globe, shrinking as the lamp dims.',
  params: { level: 1, rays: 6, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lvl = clamp(p_level, 0.0, 1.15);
  float soft = step(0.2, EDGE);
  float n = max(3.0, floor(p_rays + 0.5));
  float sector = 6.2831853 / n;
  float ang = atan(uv.y + 0.0001, uv.x + 0.0001) - p_tilt;
  float idx = floor(ang / sector + 0.5);
  float aoff = ang - idx * sector;
  float perp = r * abs(sin(aoff));
  float alt = 0.80 + 0.20 * cos(idx * 2.3 + 0.7);
  float len = (0.34 + 0.46 * smoothstep(0.0, 1.0, lvl)) * alt;
  float t = clamp(r / max(len, 0.02), 0.0, 1.0);
  float wid = (0.016 + 0.030 * smoothstep(0.0, 1.0, lvl)) * (1.0 - t * 0.72);
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, r);
  float innerCut = smoothstep(0.58, 0.78, r);
  float spike = exp(-(perp * perp) / max(wid * wid, 0.00005)) * (1.0 - smoothstep(0.55, 1.0, t)) * innerCut;
  float softA = clamp(spike * edgeFade * (0.18 + 0.78 * lvl), 0.0, 1.0);
  vec3 softCol = mix(c0, c1, smoothstep(0.35, 0.62, t));
  softCol = mix(softCol, c2, smoothstep(0.62, 0.96, t));
  float px = max(PIXEL, 0.004);
  float halfW = max(wid * 1.20, px * 1.05);
  float dNeedle = max(max(perp - halfW, r - len), 0.62 - r);
  float flatA = fillw(dNeedle, 0.12) * edgeFade;
  vec3 flatCol = mix(c0, c1, smoothstep(0.40, 0.66, t));
  flatCol = mix(flatCol, c2, smoothstep(0.66, 0.96, t));
  return vec4(mix(flatCol, softCol, soft), mix(flatA, softA, soft));
}`,
});

/** The ring pulse that leaves each tick and widens around the clockwork base. */
export const tickRing = defineShape({
  name: 'clockwork-tick-ring',
  about: 'A thin ring pulse that leaves the clockwork on each tick, widening and thinning out.',
  params: { beat: 1, radius: 0.45, width: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float b = clamp(p_beat, 0.0, 1.0);
  float d = abs(r - p_radius) - p_width * 0.5;
  float soft = step(0.2, EDGE);
  float softA = clamp(max(fillw(d, 0.35) * 0.85, halo(max(d, 0.0), 0.15) * 0.38) * b, 0.0, 1.0);
  vec3 softCol = mix(c0, c1, smoothstep(p_radius - p_width, p_radius + p_width, r));
  float flatA = fillw(d, 0.35) * step(0.07, b);
  vec3 flatCol = mix(c0, c1, smoothstep(p_radius - p_width * 0.5, p_radius + p_width * 0.5, r));
  return vec4(mix(flatCol, softCol, soft), mix(flatA, softA, soft));
}`,
});
