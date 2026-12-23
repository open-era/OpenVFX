// Shapes for ribbons binding a bent limb: the bent arm silhouette (`bentLimb`) and the helical ribbons that wrap
// around it, following the bend at the elbow (`coilingRibbons`).
//
// Both shapes share one geometry: an upper arm rising from the elbow joint and a forearm bent aside, with coils that
// are real helices around each limb segment, projected onto its front surface so they visibly pass over the limb
// and disappear behind its silhouette. Ribbons animate from U only (whole-number cycles per layer period), so
// sustained and looping plays repeat seamlessly.
import { defineShape } from '../core/define.ts';

const COIL_GEOM = `
const float TAU = 6.2831853;
vec2 spinv(vec2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}
float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec2 limbJoint() { return vec2(-0.164, -0.3264); }
vec2 limbShoulder() { return vec2(-0.4016, 0.4304); }
float limbUpperRadius(float girth) { return 0.1452 * girth; }
float limbForeRadius(float girth) { return 0.1232 * girth; }
vec2 limbForeDir(float bend) { return spinv(normalize(vec2(0.61, 0.38)), radians(bend - 75.5)); }
vec2 limbWrist(float bend) { return limbJoint() + limbForeDir(bend) * 0.63244; }
vec2 limbHand(float bend) { return limbWrist(bend) + limbForeDir(bend) * 0.0748; }
float limbHandRadius(float girth) { return 0.1430 * girth; }
`;

export const bentLimb = defineShape({
  name: 'coiled-bent-limb',
  about:
    'A bent arm silhouette (upper arm, forearm and fist meeting at a bent elbow), shaded from c0 with a c1 highlight, ' +
    'a c2 rim accent, an elbow crease and a wrist band. bend is the elbow angle in degrees; girth scales its thickness.',
  params: {
    /** Elbow bend angle in degrees: small is nearly straight, large folds the forearm back. */
    bend: 75,
    /** Thickness multiplier around 1. */
    girth: 1,
  },
  glsl: `${COIL_GEOM}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 J = limbJoint();
  vec2 S = limbShoulder();
  vec2 fDir = limbForeDir(p_bend);
  vec2 W = limbWrist(p_bend);
  vec2 Hd = limbHand(p_bend);
  float r1 = limbUpperRadius(p_girth);
  float r2 = limbForeRadius(p_girth);
  float rh = limbHandRadius(p_girth);
  // Nearest limb surface and its outward normal, for soft shading across the arm.
  float best = 1e5;
  vec2 nrm = vec2(0.0, 1.0);
  vec2 pa = p - J;
  vec2 abU = S - J;
  float tU = clamp(dot(pa, abU) / max(dot(abU, abU), 1e-5), 0.0, 1.0);
  vec2 qU = pa - abU * tU;
  float dU = length(qU) - r1;
  if (dU < best) { best = dU; nrm = normalize(qU + vec2(1e-4, 0.0)); }
  vec2 abF = W - J;
  float tF = clamp(dot(pa, abF) / max(dot(abF, abF), 1e-5), 0.0, 1.0);
  vec2 qF = pa - abF * tF;
  float dF = length(qF) - r2;
  if (dF < best) { best = dF; nrm = normalize(qF + vec2(1e-4, 0.0)); }
  vec2 qH = p - Hd;
  float dH = length(qH) - rh;
  if (dH < best) { best = dH; nrm = normalize(qH + vec2(1e-4, 0.0)); }
  float d = best;

  float light = dot(nrm, normalize(vec2(-0.55, 0.82)));
  float shade = (1.0 - smoothstep(-0.5, 0.55, light));
  vec3 body = mix(c0 * 0.92, c0 * 0.42, shade);
  body = mix(body, c1, smoothstep(0.15, 0.9, light) * 0.52);
  // Rim accent along the shadow side.
  float rim = smoothstep(-0.055, 0.0, d) * (1.0 - smoothstep(-0.25, 0.25, light));
  body = mix(body, c2, rim * 0.5);
  // Elbow crease: a short arc on the inner bend, and a band across the wrist.
  vec2 fromJ = p - J;
  float creaseD = abs(length(fromJ) - r1 * 0.5) - 0.007;
  vec2 inner = normalize(fDir - normalize(S - J) + vec2(1e-4, 0.0));
  float creaseSide = smoothstep(0.35, 0.85, dot(normalize(fromJ + vec2(1e-4, 0.0)), inner));
  body = mix(body, c0 * 0.42, (1.0 - smoothstep(-0.005, 0.005, creaseD)) * creaseSide * 0.55);
  vec2 wDir = fDir;
  float wAlong = dot(p - W, wDir);
  float wPerp = dot(p - W, vec2(-wDir.y, wDir.x));
  float cuff = smoothstep(0.0, 0.012, wAlong + 0.012) * smoothstep(0.0, 0.012, 0.03 - wAlong);
  float cuffMask = step(abs(wPerp), r2 * 0.96) * (1.0 - smoothstep(0.0, 0.02, d));
  body = mix(body, c2, cuff * cuffMask * 0.7);

  float border = (1.0 - smoothstep(0.9, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.9, 0.995, abs(uv.y)));
  float cov = fill(d) * border;
  float hglow = EDGE * 0.34 * halo(max(d, 0.0), 0.11) * border;
  float a = max(cov, hglow);
  if (a < 0.002) return vec4(0.0);
  vec3 inkCol = inked(body, d);
  vec3 rgb = mix(inkCol, c2, clamp(hglow - cov, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

export const coilingRibbons = defineShape({
  name: 'coiling-ribbons',
  about:
    'Helical ribbons wrapped around a bent limb, passing over its front and vanishing behind its sides. c0 to c1 runs ' +
    'along each coil, c2 lights the centre sheen; turns, strands, ribbonWidth, spin (whole turns per period) and ' +
    'writhe shape the coils. Pair with the same bend and girth as bentLimb.',
  thin: 'ribbonWidth',
  params: {
    /** Elbow bend angle in degrees; match the limb. */
    bend: 75,
    /** Thickness multiplier around 1; match the limb. */
    girth: 1,
    /** Whole coils each ribbon makes along one limb segment. */
    turns: 2.4,
    /** How many ribbon strands wrap around the limb. */
    strands: 3,
    /** Ribbon width multiplier around 1. */
    ribbonWidth: 1,
    /** Whole slides of the coils along the limb per layer period; 0 holds them still. */
    spin: 1,
    /** How much the coils writhe as they wind; 0 keeps the helix rigid. */
    writhe: 1,
  },
  glsl: `${COIL_GEOM}
vec4 coilSeg(vec2 p, vec2 A, vec2 B, float r, float turns, float halfAng) {
  vec2 ab = B - A;
  float L = max(length(ab), 1e-4);
  vec2 dir = ab / L;
  vec2 prp = vec2(-dir.y, dir.x);
  vec2 pa = p - A;
  float t = dot(pa, dir) / L;
  float b = dot(pa, prp);
  float cap = r / L;
  float inside = step(abs(b), r) * step(-cap, t) * step(t, 1.0 + cap);
  float theta = asin(clamp(b / max(r, 1e-4), -1.0, 1.0));
  float drift = floor(p_spin + 0.5) * U;
  float best = 10.0;
  float bestQ = 0.0;
  float bestC = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_strands) * inside;
    float wob = 0.16 * p_writhe * sin(TAU * (2.0 * t - U) + fi * 1.7);
    float phi = TAU * (turns * t + drift + 0.37) + TAU * fi / max(p_strands, 1.0) + wob;
    float dang = theta - phi;
    dang = dang - TAU * floor(dang / TAU + 0.5);
    float d = (abs(dang) - halfAng) * r;
    d = mix(10.0, d, on);
    if (d < best) {
      best = d;
      bestQ = 0.5 + 0.5 * sin(phi);
      bestC = 1.0 - clamp(abs(dang) / max(halfAng, 1e-4), 0.0, 1.0);
    }
  }
  float shade = smoothstep(0.0, 0.55, 1.0 - abs(b) / max(r, 1e-4));
  return vec4(best, bestQ, bestC, shade);
}

vec4 shape(vec2 uv) {
  if (p_ribbonWidth < 0.02) return vec4(0.0);
  vec2 p = uv;
  vec2 J = limbJoint();
  vec2 S = limbShoulder();
  vec2 W = limbWrist(p_bend);
  vec2 Hd = limbHand(p_bend);
  float r1 = limbUpperRadius(p_girth);
  float r2 = limbForeRadius(p_girth);
  float rh = limbHandRadius(p_girth);
  float dU = sdCapsule(p, J, S, r1);
  float dF = sdCapsule(p, J, W, r2);
  float dH = length(p - Hd) - rh;
  float dLimb = min(min(dU, dF), dH);
  float hw = p_ribbonWidth * 0.12;
  vec4 cu = coilSeg(p, J, S, r1, p_turns, hw / (2.0 * max(r1, 1e-4)));
  vec4 cf = coilSeg(p, J, W, r2, p_turns, hw / (2.0 * max(r2, 1e-4)));
  float pick = step(cu.x, cf.x);
  vec4 cc = mix(cf, cu, pick);
  float dRib = cc.x;
  float q = cc.y;
  float c = cc.z;
  float depthShade = cc.w;
  float border = (1.0 - smoothstep(0.9, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.9, 0.995, abs(uv.y)));
  float d = max(dRib, dLimb);
  float cov = fillw(d, 0.12) * border;
  float nearLimb = 1.0 - smoothstep(0.0, 0.095, dLimb);
  float glow = EDGE * 0.55 * halo(max(dRib, 0.0), 0.085) * nearLimb * border;
  float a = max(cov, glow);
  if (a < 0.002) return vec4(0.0);
  float qq = clamp(q, 0.0, 1.0);
  float two = EDGE > 0.2 ? smoothstep(0.3, 0.72, qq) : step(0.45, qq);
  vec3 base = mix(c0, c1, two);
  base = mix(base, c1, smoothstep(0.6, 1.0, 1.0 - c) * 0.9);
  base = base * mix(0.78, 1.0, depthShade);
  base = mix(base, c2, smoothstep(0.66, 1.0, c) * 0.85);
  base = mix(base, base * 0.6, smoothstep(0.5, 1.0, 1.0 - c) * 0.3);
  vec3 rgb = inked(base, d);
  rgb = mix(rgb, c2, clamp(glow - cov, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
