// Shapes for the cold-war fence line: rolling ground, a chain-link fence on posts, and floodlights that switch on
// one by one along it. Every shape draws in the same design world (units, y up, 1 unit about one character), so
// they line up: the quad is `halfw` x `halfh` units, centred at height `cy`, and the layers all share the numbers
// below. Time comes from T (seconds since the layer began, which keeps counting across loop periods), so the
// switch-on sequence runs once and then holds; the hum repeats every 3 s, the effect's period.
import { defineShape } from '../core/define.ts';

/** The numbers every shape here shares, so the effect passes one set to all of them. */
const GEO = {
  halfw: 6, halfh: 2, cy: 0.5, half: 5, spacing: 1.6, postH: 1.5, amp: 0.4, ph: 1, sweep: 1.6, shut: 1,
  tilt: 0.3, spread: 0.42, bright: 1, flicker: 0.5, calm: 0,
};

/** GLSL the shapes share: the rolling ground, where each lamp is, and how switched on it is. */
const COMMON = `
float gnd0(float x) {
  return p_amp * (0.6 * sin(x * 0.42 + p_ph) + 0.4 * sin(x * 1.05 + p_ph * 2.1 + 1.3)
    - 0.6 * sin(p_ph) - 0.4 * sin(p_ph * 2.1 + 1.3));
}
float flatTheme() { return 1.0 - step(0.2, EDGE); }
// How lit lamp k is, 0..1: it stutters on (a strike) at its turn along the row, and goes out from the far end in
// the order it came on while the effect closes (shut falls from 1 to 0).
float lampOn(float k) {
  float f = (k * p_spacing + p_half) / (2.0 * p_half);
  float h = hash21(vec2(k, 3.7));
  float t = T - f * p_sweep;
  float strike = clamp(t / 0.3, 0.0, 1.0);
  float flick = mix(step(0.45, fract(t * 8.0 + h)), 1.0, smoothstep(0.5, 1.0, strike));
  float stutter = step(0.0, t) * mix(flick, smoothstep(0.0, 0.3, t), p_calm);
  float off = smoothstep(0.0, 0.14, p_shut * 1.14 - f);
  return stutter * off;
}
// A short bright pop the moment lamp k strikes.
float lampPop(float k) {
  float f = (k * p_spacing + p_half) / (2.0 * p_half);
  float t = T - f * p_sweep;
  return step(0.0, t) * exp(-t * 7.0) * step(0.1, p_shut);
}
// The mains hum: a slow, per-lamp brightness wobble that closes on the 3 s period.
float lampHum(float k) {
  float h = hash21(vec2(k, 9.1));
  float n = 2.0 + floor(h * 4.0);
  return 1.0 - p_flicker * 0.4 * (0.5 + 0.5 * sin(6.2831853 * T * n / 3.0 + h * 6.2831853));
}
float edgeFade(float x) { return smoothstep(p_halfw, p_halfw - 0.7, abs(x)); }
float lampIn(float k) { return step(abs(k * p_spacing), p_half + 0.001); }
vec2 lampHead(float k) { return vec2(k * p_spacing + 0.12, gnd0(k * p_spacing) + p_postH + 0.06); }
// Where lamp k's beam lands on the ground.
float lampHit(float k) { return k * p_spacing + 0.12 + tan(p_tilt) * (p_postH + 0.06); }
`;

const WORLD = `
  float x = uv.x * p_halfw;
  float y = p_cy + uv.y * p_halfh;
  float iy = 1.0 / p_halfh;
  float soft = 1.0 - flatTheme();
`;

/** The far ridge and the near slope under the fence, as two soft bands of dusk. */
export const coldWarHills = defineShape({
  name: 'cold-war-hills',
  about: 'Two rolling hill bands in the fence line design world: a far ridge and the ground under the fence, c0 deep, c1 where the lamps light it.',
  params: { ...GEO },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {${WORLD}
  float farR = gnd0(x * 0.55 + 3.0) * 0.9 + p_postH * 0.62;
  float dFar = y - farR;
  float bandFar = (1.0 - smoothstep(0.0, mix(0.4, 0.1, flatTheme()), -dFar)) * fill(dFar * iy);
  float nearG = gnd0(x);
  float dNear = y - nearG;
  float bandNear = (1.0 - smoothstep(0.0, mix(0.3, 0.2, flatTheme()), -dNear)) * fill(dNear * iy);
  // Lamp-lit ground: where a pool lands the near slope warms toward c1.
  float lit = 0.0;
  float k0 = floor(x / p_spacing + 0.5);
  for (int j = -2; j <= 2; j++) {
    float k = k0 + float(j);
    float hx = lampHit(k);
    lit = max(lit, lampIn(k) * lampOn(k) * exp(-pow(abs((x - hx) / (p_spacing * 0.8)), 2.0)));
  }
  float a = max(bandFar * 0.45, bandNear * 0.6);
  float onNear = step(bandFar * 0.45, bandNear * 0.6);
  vec3 col = mix(c0, c1, onNear * lit * 0.5);
  return vec4(col, (flatTheme() > 0.5 ? step(0.12, a) : a) * edgeFade(x));
}`,
});

/** The chain-link fence: posts, rails, diamond mesh, and the unlit lamp housings. */
export const coldWarFence = defineShape({
  name: 'cold-war-fence',
  about: 'A chain-link fence on posts over rolling ground, with a lamp housing on each post. c0 is the fence, c1 where the lamps light it, c2 its hottest glints.',
  params: { ...GEO, mesh: 0.2 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {${WORLD}
  float k0 = floor(x / p_spacing + 0.5);
  float kl = floor(x / p_spacing);
  float xa = kl * p_spacing;
  float xb = xa + p_spacing;
  float ga = gnd0(xa);
  float gb = gnd0(xb);
  float base = mix(ga, gb, (x - xa) / p_spacing);
  float h = y - base;
  float ink = 0.0;
  float inside = step(abs(x), p_half + 0.03);
  // Posts and their lamp arms.
  float xk = k0 * p_spacing;
  float g0 = gnd0(xk);
  float hp = y - g0;
  float pw = max(0.04, PIXEL * p_halfh * 0.6);
  float dPost = max(abs(x - xk) - pw, max(-hp, hp - (p_postH + 0.02)));
  vec2 hc = lampHead(k0);
  vec2 q = abs(vec2(x, y) - hc) - vec2(0.13, 0.06);
  float dHead = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float dArm = max(abs(y - (g0 + p_postH)) - pw * 0.7, max(xk - x, x - (xk + 0.12)));
  float dHard = min(dPost, min(dHead, dArm)) * lampIn(k0) + (1.0 - lampIn(k0)) * 9.0;
  // Chain link: two sets of diagonal strands, one pitch apart, a top rail and a foot wire.
  float pitch = max(mix(p_mesh, max(p_mesh * 1.4, 0.28), flatTheme()), PIXEL * p_halfh * 4.5);
  float s = (x + h) / pitch;
  float t = (x - h) / pitch;
  float ds = abs(fract(s) - 0.5);
  float dt = abs(fract(t) - 0.5);
  float dStrand = (0.5 - max(ds, dt)) * pitch * 0.7071;
  float strand = max(dStrand, 0.0);
  float w = max(mix(0.012, 0.024, flatTheme()), PIXEL * p_halfh * 0.4);
  float within = step(0.05, h) * step(h, p_postH - 0.03) * inside;
  float dMesh = mix(9.0, min(dStrand, 9.0), within);
  float dRail = min(abs(h - (p_postH - 0.01)), abs(h - 0.04)) - w * 1.3;
  dRail = mix(9.0, dRail, inside * step(-0.02, h) * step(h, p_postH + 0.05));
  // Light on the fence: nearest pools brighten it.
  float lit = 0.0;
  for (int j = -2; j <= 2; j++) {
    float k = k0 + float(j);
    float hx = lampHit(k);
    float n = lampOn(k) * lampHum(k) * lampIn(k) * p_bright;
    lit = max(lit, n * exp(-pow(abs((x - (k * p_spacing + 0.12 + hx) * 0.5) / (p_spacing * 0.9)), 2.0)));
  }
  lit = clamp(lit, 0.0, 1.0);
  vec3 body = mix(c0, c1, lit * 0.75);
  body = mix(body, c2, lit * lit * 0.55);
  float aMesh = stroke(dMesh * iy, w * iy) * mix(0.8, 1.0, 1.0 - soft);
  float aRail = fillw(dRail * iy, 0.05);
  float aHard = fill(dHard * iy);
  float a = max(max(aMesh, aRail), aHard);
  vec3 col = body;
  col = mix(col, mix(mix(c0, c1, 0.5), c2, lit * 0.6), aHard);
  return vec4(col, a * inside);
}`,
});

/** The floodlight beams: soft cones from each lit lamp down to the ground. */
export const coldWarBeams = defineShape({
  name: 'cold-war-beams',
  about: 'A cone of floodlight from each lit lamp down to the ground. c0 is the beam, c1 its hot root at the lamp.',
  params: { ...GEO, reach: 1.6 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {${WORLD}
  float k0 = floor(x / p_spacing + 0.5);
  float fl = flatTheme();
  float sp = mix(p_spread, p_spread * 0.55, fl);
  float tanH = tan(sp);
  vec2 dir = vec2(sin(p_tilt), -cos(p_tilt));
  vec2 nrm = vec2(cos(p_tilt), sin(p_tilt));
  float best = 0.0;
  float rootBest = 0.0;
  float dBest = 9.0;
  float ground = smoothstep(-0.01, 0.05, y - gnd0(x));
  for (int j = -3; j <= 3; j++) {
    float k = k0 + float(j);
    vec2 r = vec2(x, y) - lampHead(k);
    float along = dot(r, dir);
    float perp = dot(r, nrm);
    float reach = (p_postH + 0.1) * p_reach / cos(p_tilt);
    float dc = max((abs(perp) - max(along, 0.0) * tanH) * cos(sp), -along);
    float edgeIn = clamp(-dc / max(max(along, 0.05) * tanH, 0.05), 0.0, 1.0);
    float fa = 1.0 - clamp(along / reach, 0.0, 1.0);
    float on = lampOn(k) * lampHum(k) * lampIn(k);
    float lobe = pow(fa, 1.4) * (0.3 + 0.7 * pow(edgeIn, 0.6));
    float solid = step(along, reach * 0.8);
    float v = on * p_bright * mix(lobe * 0.95, solid, fl);
    float cov = fill(dc * iy);
    best = max(best, v * cov);
    rootBest = max(rootBest, v * cov * (1.0 - smoothstep(0.0, reach * 0.45, along)));
    dBest = min(dBest, mix(dc, 9.0, 1.0 - step(0.001, on)));
  }
  vec3 col = mix(c0, c1, rootBest * 0.9 * (1.0 - fl * 0.5));
  col = inked(col, dBest * iy);
  return vec4(col, best * ground * edgeFade(x));
}`,
});

/** Lamp heads, their hot glow, and the pool of light each makes on the ground. */
export const coldWarLamps = defineShape({
  name: 'cold-war-lamps',
  about: 'The lit lamp heads with a pop as each strikes, and an oval pool of light where each beam lands. c0 is the hot head, c1 the pool, c2 the glow round the head.',
  params: { ...GEO, pool: 0.9 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {${WORLD}
  float k0 = floor(x / p_spacing + 0.5);
  float fl = flatTheme();
  float aHead = 0.0;
  float aGlow = 0.0;
  float aPool = 0.0;
  float dHead = 9.0;
  float dPool = 9.0;
  float poolR = p_spacing * 0.5 * p_pool + 0.1;
  float poolY = 0.1 + 0.08 * p_pool;
  for (int j = -2; j <= 2; j++) {
    float k = k0 + float(j);
    float on = lampOn(k) * lampIn(k);
    float lum = on * lampHum(k) * p_bright;
    vec2 hc = lampHead(k);
    vec2 q = abs(vec2(x, y) - hc) - vec2(0.12, 0.055);
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float pop = lampPop(k) * mix(1.0, 0.4, p_calm);
    aHead = max(aHead, fill(d * iy) * on);
    dHead = min(dHead, mix(9.0, d, step(0.001, on)));
    aGlow = max(aGlow, soft * halo(max(d, 0.0), 0.4 + 0.5 * pop) * lum * (0.55 + 0.8 * pop));
    float hx = lampHit(k);
    vec2 pc = vec2(hx, gnd0(hx) + 0.02);
    vec2 e = (vec2(x, y) - pc) / vec2(poolR, poolY);
    float dp = (length(e) - 1.0) * poolY;
    aPool = max(aPool, fill(dp * iy) * lum * (0.45 + 0.4 * pop) * mix(0.75, 1.0, fl));
    dPool = min(dPool, mix(9.0, dp, step(0.001, on)));
  }
  vec3 col = mix(c1, c2, clamp(aGlow, 0.0, 1.0));
  col = mix(col, c0, step(0.5, aHead) * 0.0 + aHead);
  float a = max(max(aHead, aGlow), aPool);
  float inkD = mix(dPool, dHead, step(0.5, aHead));
  col = inked(col, inkD * iy * 3.0);
  return vec4(col, clamp(a, 0.0, 1.0) * edgeFade(x));
}`,
});

/** The bright seam along the ground where the pools join. */
export const coldWarSeam = defineShape({
  name: 'cold-war-seam',
  about: 'A bright line along the ground that grows brighter and whole as the lamps come on, with a soft haze above it. c0 is the hot line, c1 the haze.',
  params: { ...GEO, line: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {${WORLD}
  float k0 = floor(x / p_spacing + 0.5);
  float fl = flatTheme();
  float b = 0.0;
  for (int j = -2; j <= 2; j++) {
    float k = k0 + float(j);
    float hx = lampHit(k);
    float n = lampOn(k) * lampHum(k) * lampIn(k);
    b = max(b, n * exp(-pow(abs((x - hx) / (p_spacing * 0.75)), 2.0)));
  }
  b = clamp(b * p_bright, 0.0, 1.0);
  float d = abs(y - gnd0(x)) - 0.025 * p_line;
  float lineA = fill(d * iy) * mix(b, step(0.3, b), fl);
  float hazeA = soft * halo(max(abs(y - gnd0(x)) - 0.03, 0.0), 0.5 + 0.2 * p_line) * b * 0.4;
  vec3 col = mix(c1, c0, lineA);
  return vec4(col, clamp(max(lineA, hazeA), 0.0, 1.0) * edgeFade(x));
}`,
});
