// Shapes for an arcane ghost hand pressing into tarmac: the rippled asphalt plate, the glowing handprint, and the
// expanding ground ripple crests. Shared hand distance functions are interpolated into both the plate and the print
// so the pressed depression and the spectral print line up exactly.
import { defineShape } from '../core/define.ts';

const HAND_SDF = `float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float handFinger(vec2 p, vec2 base, vec2 tip, float rb, float rt, float fan, float bend) {
  vec2 t2 = vec2(base.x + (tip.x - base.x) * (1.0 + fan), tip.y);
  vec2 m2 = mix(base, t2, 0.56) + vec2(bend, 0.0);
  return smin(sdCapsule(p, base, m2, rb), sdCapsule(p, m2, t2, rt), 0.032);
}
float handSDF(vec2 p, float fan) {
  float d = sdRoundBox(p - vec2(0.02, -0.14), vec2(0.31, 0.25), 0.12);
  d = smin(d, sdCapsule(p, vec2(0.02, -0.31), vec2(0.02, -0.42), 0.165), 0.06);
  d = smin(d, handFinger(p, vec2(-0.195, 0.045), vec2(-0.285, 0.60), 0.090, 0.066, fan, -0.018), 0.035);
  d = smin(d, handFinger(p, vec2(-0.025, 0.075), vec2(-0.015, 0.73), 0.096, 0.071, fan, 0.0), 0.035);
  d = smin(d, handFinger(p, vec2(0.145, 0.055), vec2(0.215, 0.63), 0.092, 0.069, fan, 0.018), 0.035);
  d = smin(d, handFinger(p, vec2(0.285, -0.005), vec2(0.45, 0.43), 0.080, 0.059, fan, 0.024), 0.035);
  d = smin(d, handFinger(p, vec2(-0.245, -0.20), vec2(-0.62, 0.03), 0.102, 0.078, fan * 0.45, -0.018), 0.04);
  return d;
}`;

/**
 * The road surface: a ragged slab of worn tarmac with aggregate speckle, a tar seam, a faded dashed lane mark, radial
 * fractures, and the hand-shaped depression and ring ripples that the ghost press drives through it. c0 is the dark
 * base, c1 the lighter aggregate and ridge light, c2 the lane paint and glowing fracture lines.
 */
export const tarmacPlate = defineShape({
  name: 'arcane-tarmac-ghost-hand-plate',
  about: 'A ragged tarmac slab whose aggregate, lane paint and cracks bend into rings around a pressed hand-shaped dent.',
  params: { grain: 1, press: 1, handR: 0.3, fan: 0.2, wave: 0, rings: 4, thick: 0.45, amp: 0, crack: 0.84, seed: 0, solid: 0 },
  glsl: `${HAND_SDF}
vec4 shape(vec2 uv) {
  vec2 palm = vec2(0.02, -0.08) * 0.90 * p_handR;
  float r = length(uv - palm);
  // Ripple train driving the surface: crests shear the aggregate and light its slopes.
  float lam = 0.624 / max(p_rings + 0.6, 1.6);
  float x = (p_wave - r) / lam;
  float behind = smoothstep(p_wave + 0.02, p_wave - 0.09, r);
  float radFade = 1.0 - 0.42 * clamp(r / 0.95, 0.0, 1.0);
  float wav = sin(x * 6.2831853) * behind * radFade;
  vec2 dirP = normalize(uv - palm + vec2(1e-4, 0.0));
  vec2 duv = uv - dirP * (wav * p_amp);
  // Aggregate speckle sampled in the displaced coordinates.
  float cell = 72.0 - 30.0 * clamp(p_grain, 0.3, 1.8);
  float fleck = hash21(floor(duv * cell) + p_seed * 17.0);
  float clump = vnoise(duv * (cell * 0.21) + p_seed * 9.0);
  float fine = vnoise(duv * (cell * 0.58) - p_seed * 5.0);
  float agg = clamp(0.28 + 0.44 * clump + 0.30 * fine, 0.0, 1.0);
  float contrast = 0.55 + 0.55 * clamp(p_grain, 0.3, 1.8);
  vec3 road = c0 * (0.24 + 0.26 * agg * contrast);
  road = mix(road, c1, smoothstep(0.66, 0.95, fleck) * (0.14 + 0.14 * contrast));
  road *= 0.90 + 0.18 * hash21(vec2(floor(duv.x * 26.0), floor(duv.y * 9.0)) + p_seed * 3.0);
  // Worn tar seam across the slab.
  float seam = (1.0 - smoothstep(0.004, 0.024, abs(uv.y - 0.30 + 0.035 * sin(uv.x * 3.1 + p_seed * 8.0))));
  road *= 1.0 - 0.30 * seam;
  // Faded dashed lane paint near one edge.
  float dash = step(0.34, fract(uv.y * 0.82 + 0.22 + p_seed * 0.37));
  float wear = smoothstep(0.30, 0.72, vnoise(duv * 17.0 + p_seed * 23.0) + 0.28 * fleck);
  float paint = fillw(abs(uv.x - 0.58) - 0.062, 0.08) * dash * wear;
  road = mix(road, c2, paint * 0.60);
  // Crest light and shadow on the rippling surface.
  float shade = cos(x * 6.2831853) * behind * radFade * clamp(p_amp * 24.0, 0.0, 1.4);
  road += c1 * max(shade, 0.0) * 0.20;
  road *= 1.0 - 0.30 * max(-shade, 0.0);
  // Hand-shaped depression pressed into the road, with a raised lip.
  vec2 hq = uv / max(p_handR * 0.90, 0.04);
  float hd = handSDF(hq, p_fan) * p_handR * 0.90;
  float dent = fillw(hd, 0.35);
  road *= 1.0 - 0.46 * dent * clamp(p_press, 0.0, 1.4);
  road *= 1.0 - 0.22 * halo(max(hd, 0.0), 0.13) * clamp(p_press, 0.0, 1.2);
  road = mix(road, c1, fillw(abs(hd + 0.030) - 0.026, 0.06) * 0.45 * clamp(p_press, 0.0, 1.3));
  // Spectral fractures radiating from the palm.
  vec2 pd = uv - palm;
  float a = atan(pd.y, pd.x);
  if (a < 0.0) a += 6.2831853;
  float sector = 9.0;
  float seg = floor(a / 6.2831853 * sector);
  float ang = (seg + 0.5) / sector * 6.2831853;
  ang += (hash21(vec2(seg, 4.0) + p_seed * 13.0) - 0.5) * 0.46;
  vec2 ax = vec2(cos(ang), sin(ang));
  float along = dot(pd, ax);
  float lat = pd.x * ax.y - pd.y * ax.x;
  float len = clamp(p_crack, 0.0, 0.9);
  float pres = smoothstep(0.03, 0.10, along) * smoothstep(len, len - 0.16, along);
  float wob = (vnoise(vec2(along * 17.0, seg * 5.0 + p_seed * 11.0)) - 0.5) * 0.085 * clamp(along * 2.2, 0.0, 1.0);
  float cw = (0.010 + 0.009 * vnoise(vec2(along * 14.0, seg * 3.0 + p_seed))) * (0.65 + 0.6 * len) * (1.0 - 0.55 * clamp(along / max(len, 0.05), 0.0, 1.0));
  float cd = abs(lat - wob) - cw;
  float crackLine = fillw(cd, 0.055) * pres;
  road *= 1.0 - 0.72 * crackLine;
  road = mix(road, c2, crackLine * 0.70);
  road += c1 * fillw(abs(cd - 0.020) - 0.010, 0.045) * pres * 0.35;
  // Ragged rounded slab edge.
  vec2 q = abs(uv);
  vec2 bb = q - vec2(0.75) + 0.12;
  float box = length(max(bb, 0.0)) + min(max(bb.x, bb.y), 0.0) - 0.12;
  float rag = (vnoise(uv * 3.6 + p_seed * 21.0) - 0.5) * 0.14 + (vnoise(uv * 10.5 - p_seed * 9.0) - 0.5) * 0.05;
  float edge = box + rag;
  float cov = fillw(edge, 0.12);
  float margin = 1.0 - smoothstep(0.90, 0.995, max(q.x, q.y));
  return vec4(inked(road, edge), cov * margin);
}`,
});

/**
 * The spectral handprint pressed flat on the road: a solid glowing palm with five fanned fingers, a bright contour,
 * concentric bands rippling across it, a hot press flash, and a noise dissolve from the edges inward. `solid` swaps
 * the soft halo for a crisp flat fill. c0 is the body, c1 the hot centre and rim, c2 the edges and fingertips.
 */
export const ghostHandPrint = defineShape({
  name: 'arcane-tarmac-ghost-hand-print',
  about: 'A glowing spectral handprint flattened onto a surface: palm, five fanned fingers, bright rim and concentric ripple bands that dissolve away.',
  params: { width: 0.068, glow: 0.55, erode: 0, spread: 0.09, pulse: 0, solid: 0, flash: 0, phase: 0 },
  thin: '',
  glsl: `${HAND_SDF}
vec4 shape(vec2 uv0) {
  vec2 q = uv0 / 0.90;
  float fan = p_spread * 2.2;
  float d = handSDF(q, fan);
  vec2 palm = vec2(0.02, -0.08);
  float rc = length(q - palm);
  float inside = fill(d);
  float coreAmt = pow(clamp(1.0 - rc / 0.86, 0.0, 1.0), 1.8);
  float bands = 0.5 + 0.5 * cos(rc * 27.0 - p_pulse * 6.2831853 + p_phase * 6.2831853);
  float bodyTone = 0.84 + 0.2 * bands;
  vec3 body = mix(c0, c1, clamp(coreAmt * 0.9, 0.0, 1.0)) * bodyTone;
  body = mix(body, c2, 0.66 * smoothstep(-0.19, -0.015, d) * (0.55 + 0.45 * (1.0 - coreAmt)));
  float rimD = abs(d) - max(p_width, 0.004) * 0.5;
  float rim = fill(rimD);
  vec3 col = mix(body, mix(c1, c0, 0.18), rim * 0.9);
  float fl = clamp(p_flash, 0.0, 1.5) * pow(clamp(1.0 - rc / 0.85, 0.0, 1.0), 2.0);
  col = mix(col, c1, clamp(fl * 0.75, 0.0, 0.9));
  // Noise dissolve that thins the print from the rim and fingers inward.
  float n = clamp(0.64 * fbm(q * 3.4 + vec2(7.0 + p_phase * 19.0)) + 0.36 * vnoise(q * 11.0 - vec2(p_phase * 9.0)), 0.0, 1.0);
  float dis = clamp(n * (0.62 + 0.38 * (1.0 - clamp(rc / 0.85, 0.0, 1.0))), 0.0, 1.0);
  float thr = p_erode * 1.08 - 0.06;
  float cut = p_erode <= 0.001 ? 1.0 : smoothstep(thr, thr + 0.14, dis);
  float soft = 1.0 - clamp(p_solid, 0.0, 1.0);
  float glowA = soft * p_glow * (halo(max(d, 0.0), 0.30) * 0.72 + halo(max(rimD, 0.0), 0.10) * 0.5);
  float bodyA = inside * mix(0.84, 1.0, clamp(p_solid, 0.0, 1.0));
  float a = clamp(bodyA + rim * 0.92 + glowA * 0.55, 0.0, 1.0);
  float margin = 1.0 - smoothstep(0.88, 0.99, max(abs(uv0.x), abs(uv0.y)));
  return vec4(col, a * cut * margin);
}`,
});

/**
 * Concentric ripple crests spreading over the ground from the pressed palm: a train of raised bands behind an outward
 * front, each band bright on its leading edge and shaded toward its trailing edge, fading with distance and age.
 * c1 is the bright leading edge, c0 the band body, c2 the trailing shadow.
 */
export const tarmacRipple = defineShape({
  name: 'arcane-tarmac-ghost-hand-ripple',
  about: 'Ground ripple crests spreading in rings from a pressed point, with bright leading edges, shaded trailing slopes and decay over reach.',
  params: { cx: 0, cy: 0, start: 0.16, progress: 0, rings: 4, thick: 0.45, amp: 1, solid: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(p_cx, p_cy);
  float ang = atan(p.y, p.x);
  float r = length(p);
  r += (sin(ang * 3.0 + p_seed * 6.2831853) * 0.012 + sin(ang * 5.0 - p_seed * 4.1) * 0.006) * smoothstep(0.06, 0.30, r);
  float front = mix(p_start, 0.84, clamp(p_progress, 0.0, 1.0));
  float lam = 0.78 / max(p_rings + 0.6, 1.6);
  float x = (front - r) / lam;
  float kf = clamp(floor(x + 0.5), 0.0, 8.0);
  float off = x - kf;
  float bh = 0.14 + 0.40 * clamp(p_thick, 0.05, 1.2);
  float halfW = 0.5 * lam * bh;
  float dR = abs(off) * lam - halfW;
  float band = fillw(dR, 0.10);
  float ahead = smoothstep(front + lam * 0.5, front, r);
  float kOk = 1.0 - step(p_rings - 0.5, kf);
  float trail = 1.0 - 0.55 * clamp(kf / max(p_rings, 1.0), 0.0, 1.0);
  float radFade = 1.0 - 0.30 * clamp(r / 0.95, 0.0, 1.0);
  float env = clamp(p_amp, 0.0, 1.5) * ahead * kOk * trail * radFade * smoothstep(0.015, 0.06, r);
  float grain = mix(1.0, 0.80 + 0.30 * vnoise(uv * 26.0 + p_seed * 7.0), 1.0 - clamp(p_solid, 0.0, 1.0));
  float across = clamp(off / max(bh * 0.5, 0.02) * 0.5 + 0.5, 0.0, 1.0);
  vec3 rc = mix(c1, c0, smoothstep(0.0, 0.42, across));
  rc = mix(rc, c2, smoothstep(0.58, 1.0, across));
  rc = mix(rc, c1, fillw(abs(off) * lam - halfW * 0.28, 0.05) * 0.55);
  float soft = 1.0 - clamp(p_solid, 0.0, 1.0);
  float gl = soft * env * halo(max(dR, 0.0), lam * 0.65) * 0.45;
  float a = clamp(band * env * grain + gl, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.86, 0.98, length(uv));
  return vec4(rc, a * edgeFade);
}`,
});
