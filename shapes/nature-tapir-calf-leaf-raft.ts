// Shapes for a tapir calf riding a raft of floating leaves on a pond: the rippling water sheet, the broad floating
// leaf used for the raft and for the loose drifting leaves, and the tapir calf drawn in separate upright pieces
// (far legs and tail, body, near legs, head and trunk) so it can stand in space with depth between its parts.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float cEll(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
float cEllR(vec2 p, vec2 c, vec2 r, float a) {
  vec2 d = rot2(a) * (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
float cSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float cSm(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
`;

export const pondWater = defineShape({
  name: 'pond-water',
  about: 'A scalloped pond seen from above and on the floor, with moving ripple rings rolling out from the raft, broken sky bands and bright glints. c0 is the deep water, c1 the ripple crests and shoreline, c2 the glints.',
  params: { ring: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float ang = atan(q.y, q.x);
  float r = length(q);
  float ph = p_phase * 6.2832;
  float wob = 0.028 * sin(ang * 5.0 + ph) + 0.016 * sin(ang * 9.0 - ph * 1.7);
  float edgeR = 0.948 + wob;
  float d = r - edgeR;
  // Deep water, a little deeper at the far rim.
  vec3 col = mix(c0 * 0.78, c0, (1.0 - smoothstep(0.25, 0.88, r)));
  // Broken bands of reflected sky sliding across the surface.
  float bw = sin(q.y * 7.5 + 0.7 * sin(q.x * 3.6 + U * 6.2832 + ph) + ph * 1.3);
  float bands = smoothstep(0.42, 0.96, bw) * (1.0 - smoothstep(0.35, 0.9, abs(q.x))) * (1.0 - smoothstep(0.45, 0.86, r));
  // Ripple rings rolling out from the raft.
  float rp = r * 11.0 - U * 12.566 + 0.55 * sin(ang * 3.0 + ph) - ph * 0.9;
  float rings = smoothstep(0.80, 0.98, sin(rp)) * smoothstep(0.18, 0.34, r) * (1.0 - smoothstep(0.86, 0.94, r));
  rings *= max(0.0, p_ring);
  col = mix(col, c1, clamp(0.62 * bands + 0.60 * rings, 0.0, 1.0));
  // Small bright glints on the wavelets.
  float gl = smoothstep(0.90, 0.995, sin(q.x * 16.0 + U * 12.566 + ph * 2.0) * sin(q.y * 12.0 - U * 6.2832 + 1.7 + ph));
  gl *= (1.0 - smoothstep(0.52, 0.90, r)) * smoothstep(0.10, 0.30, r);
  col = mix(col, c2, 0.85 * gl);
  // Lighter lip along the shore.
  col = mix(col, c1, 0.85 * stroke(r - edgeR, 0.045));
  return vec4(inked(col, d * 2.6), fillw(d, 0.5));
}`,
});

export const raftLeaf = defineShape({
  name: 'raft-leaf',
  about: 'A broad floating leaf with a curved midrib, four side veins, a paler rim and a small notch cut at its stem. c0 is the blade, c1 its shaded underside, c2 the veins and rim.',
  params: { bend: 0, phase: 0, notch: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y += p_bend * 0.11 * (q.x * q.x - 0.32);
  float xr = abs(q.x / 0.88);
  float wob = 1.0 + 0.055 * sin(q.x * 8.0 + p_phase * 6.2832) + 0.035 * sin(q.y * 9.5 - p_phase * 9.0);
  float w = 0.74 * wob * pow(max(0.0, 1.0 - pow(min(xr, 1.0), 2.05)), 0.58);
  float d = max(abs(q.y) - w, (xr - 1.0) * 0.86);
  // A little notch cut where the stem meets the blade.
  float cut = (length((q - vec2(-0.895, 0.0)) / vec2(0.20, 0.13)) - 1.0) * 0.13;
  d = max(d, -cut * p_notch);
  // Blade colour: lighter along the upper half, shaded toward the rim and the underside.
  float rimShade = smoothstep(-0.34, -0.02, d);
  float under = (1.0 - smoothstep(-0.52, 0.06, q.y));
  vec3 col = mix(c0, c1, 0.10 + 0.62 * rimShade + 0.30 * under);
  float sheen = smoothstep(0.10, 0.34, q.y - 0.30 * q.x) * (1.0 - smoothstep(0.18, 0.62, q.y - 0.30 * q.x));
  col = mix(col, c0, 0.26 * sheen);
  // Midrib and four mirrored side veins, never thinner than one art pixel.
  float yl = abs(q.y);
  float wid = 0.5 * PIXEL;
  float ribW = (0.046 + wid) * (1.0 - 0.58 * smoothstep(0.0, 0.84, q.x)) * smoothstep(-0.86, -0.70, q.x);
  float dMid = yl - ribW;
  float dSide = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float bx = -0.56 + 0.31 * fi;
    dSide = min(dSide, cSeg(vec2(q.x, yl), vec2(bx, -0.03), vec2(bx + 0.20, 0.55 - 0.06 * fi), 0.038 + wid, 0.018 + wid));
  }
  float vein = fillw(min(dMid, dSide), 0.10);
  col = mix(col, c2, 0.82 * vein);
  col = mix(col, c2, 0.80 * stroke(d, 0.034));
  return vec4(inked(col, d * 1.8), fillw(d, 0.35));
}`,
});

export const tapirCalfBody = defineShape({
  name: 'tapir-calf-body',
  about: 'The barrel torso of a tapir calf in side view: rounded back and belly, cream flank stripes and a row of spots along the back. c0 is the lit coat, c1 the shaded belly, c2 the cream markings.',
  params: {},
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float isFlat = 1.0 - smoothstep(0.15, 0.35, EDGE);
  float d = cEll(q, vec2(-0.16, 0.02), vec2(0.50, 0.32));
  d = cSm(d, cEll(q, vec2(-0.44, 0.05), vec2(0.25, 0.29)), 0.11);
  d = cSm(d, cEll(q, vec2(0.12, 0.04), vec2(0.25, 0.30)), 0.10);
  // Coat: lighter along the back, shaded on the belly.
  float sh = smoothstep(-0.34, 0.20, q.y + 0.10 * q.x);
  float cel = mix(sh, step(0.42, sh), isFlat);
  vec3 col = mix(c1, c0, 0.25 + 0.75 * cel);
  // Two wavy cream stripes across the flank.
  float tA = clamp((q.x + 0.56) / 0.66, 0.0, 1.0);
  float dA = abs(q.y - (0.130 + 0.026 * sin(8.5 * q.x + 1.1) + 0.030 * q.x)) - 0.048 * pow(max(0.0, sin(3.14159 * tA)), 0.5);
  dA = max(dA, max(-0.57 - q.x, q.x - 0.10));
  float tB = clamp((q.x + 0.50) / 0.64, 0.0, 1.0);
  float dB = abs(q.y - (-0.040 + 0.024 * sin(8.0 * q.x + 2.5) + 0.025 * q.x)) - 0.043 * pow(max(0.0, sin(3.14159 * tB)), 0.5);
  dB = max(dB, max(-0.51 - q.x, q.x - 0.14));
  // A row of cream spots over the back and rump.
  float dS = 1e3;
  dS = min(dS, cEllR(q, vec2(-0.50, 0.225), vec2(0.050, 0.034), -0.5));
  dS = min(dS, cEllR(q, vec2(-0.385, 0.285), vec2(0.052, 0.035), -0.35));
  dS = min(dS, cEllR(q, vec2(-0.245, 0.310), vec2(0.054, 0.036), -0.15));
  dS = min(dS, cEllR(q, vec2(-0.095, 0.312), vec2(0.052, 0.035), -0.05));
  dS = min(dS, cEllR(q, vec2(-0.565, 0.085), vec2(0.042, 0.030), -0.9));
  dS = min(dS, cEllR(q, vec2(-0.545, -0.060), vec2(0.038, 0.028), -0.9));
  float mark = fillw(min(dA, min(dB, dS)), 0.13) * fillw(d, 0.3);
  col = mix(col, c2, 0.95 * mark);
  return vec4(inked(col, d * 1.9), fillw(d, 0.35));
}`,
});

export const tapirCalfLegs = defineShape({
  name: 'tapir-calf-legs',
  about: 'The near-side hind and fore legs of the tapir calf, with dark hooves, toe cuts and cream leg spots. c0 is the lit coat, c1 the shade and hooves, c2 the cream spots.',
  params: {},
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float isFlat = 1.0 - smoothstep(0.15, 0.35, EDGE);
  // Near hind leg.
  float h1 = cSeg(q, vec2(-0.400, -0.150), vec2(-0.435, -0.500), 0.155, 0.125);
  float h2 = cSeg(q, vec2(-0.435, -0.500), vec2(-0.415, -0.765), 0.125, 0.100);
  float h3 = cEll(q, vec2(-0.395, -0.835), vec2(0.135, 0.085));
  float hind = min(min(h1, h2), h3);
  // Near fore leg.
  float f1 = cSeg(q, vec2(0.140, -0.160), vec2(0.155, -0.500), 0.150, 0.120);
  float f2 = cSeg(q, vec2(0.155, -0.500), vec2(0.175, -0.765), 0.120, 0.098);
  float f3 = cEll(q, vec2(0.195, -0.835), vec2(0.130, 0.085));
  float fore = min(min(f1, f2), f3);
  float d = cSm(hind, fore, 0.06);
  float sh = smoothstep(-0.88, -0.28, q.y);
  float cel = mix(sh, step(0.40, sh), isFlat);
  vec3 col = mix(c1, c0, 0.18 + 0.72 * cel);
  // Dark hooves at the bottom of each foot.
  float hoof = fillw(max(min(h3, f3), q.y + 0.845), 0.10);
  col = mix(col, c1 * 0.55, hoof);
  // Two toe cuts in each hoof.
  float toes = fillw(abs(abs(q.x + 0.395) - 0.045) - 0.013, 0.06) * fillw(max(h3, q.y + 0.80), 0.08);
  toes += fillw(abs(abs(q.x - 0.195) - 0.043) - 0.013, 0.06) * fillw(max(f3, q.y + 0.80), 0.08);
  col = mix(col, c1 * 0.38, clamp(toes, 0.0, 1.0) * 0.85);
  // Cream spots on the legs.
  float dS = cEllR(q, vec2(-0.425, -0.345), vec2(0.050, 0.036), 0.15);
  dS = min(dS, cEllR(q, vec2(-0.420, -0.560), vec2(0.042, 0.031), 0.10));
  dS = min(dS, cEllR(q, vec2(0.145, -0.350), vec2(0.048, 0.035), -0.12));
  dS = min(dS, cEllR(q, vec2(0.162, -0.565), vec2(0.040, 0.030), -0.08));
  col = mix(col, c2, 0.95 * fillw(dS, 0.13) * fillw(d, 0.3));
  return vec4(inked(col, d * 1.9), fillw(d, 0.35));
}`,
});

export const tapirCalfBack = defineShape({
  name: 'tapir-calf-back',
  about: 'The far-side legs, the short tail and the far ear of the tapir calf, painted in deep shade so they sit behind the lit body. c0 is the lit coat, c1 the shade, c2 the cream ear tip and tail tip.',
  params: {},
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Far legs.
  float bh1 = cSeg(q, vec2(-0.505, -0.170), vec2(-0.545, -0.500), 0.145, 0.115);
  float bh2 = cSeg(q, vec2(-0.545, -0.500), vec2(-0.535, -0.755), 0.115, 0.092);
  float bh3 = cEll(q, vec2(-0.525, -0.830), vec2(0.120, 0.078));
  float bf1 = cSeg(q, vec2(0.010, -0.170), vec2(-0.005, -0.500), 0.140, 0.110);
  float bf2 = cSeg(q, vec2(-0.005, -0.500), vec2(-0.018, -0.755), 0.110, 0.090);
  float bf3 = cEll(q, vec2(-0.022, -0.830), vec2(0.116, 0.076));
  float dLegs = min(min(min(bh1, bh2), bh3), min(min(bf1, bf2), bf3));
  // Short tail with a pale tip.
  float t1 = cSeg(q, vec2(-0.625, 0.120), vec2(-0.735, 0.040), 0.070, 0.052);
  float t2 = cSeg(q, vec2(-0.735, 0.040), vec2(-0.790, -0.120), 0.052, 0.038);
  float tip = cEll(q, vec2(-0.800, -0.150), vec2(0.044, 0.056));
  float dTail = min(min(t1, t2), tip);
  // Far ear peeking behind the near one.
  vec2 ec = vec2(0.215, 0.705);
  float earD = cEllR(q, ec, vec2(0.088, 0.155), -0.18);
  float d = min(min(dLegs, dTail), earD);
  // Deep shade coat for the far side.
  float sh = smoothstep(-0.88, -0.25, q.y);
  vec3 col = mix(c1 * 0.82, mix(c1, c0, 0.32), sh);
  // Dark hooves.
  float hoof = fillw(max(min(bh3, bf3), q.y + 0.840), 0.10);
  col = mix(col, c1 * 0.48, hoof);
  // Ear: inner shade and cream tip.
  vec2 eq = rot2(-0.18) * (q - ec);
  col = mix(col, c1 * 0.62, fillw(cEll(eq, vec2(-0.012, -0.020), vec2(0.052, 0.100)), 0.16) * fillw(earD, 0.3));
  col = mix(col, c2, fillw(eq.y - 0.012, 0.12) * fillw(earD, 0.3));
  // Pale tail tip.
  col = mix(col, c2, fillw(tip + 0.008, 0.2) * 0.9);
  return vec4(inked(col, d * 1.9), fillw(d, 0.35));
}`,
});

export const tapirCalfHead = defineShape({
  name: 'tapir-calf-head',
  about: 'The tapir calf head in side view: rounded skull and jaw, tall ear with a pale tip, small eye with a glint, cheek and brow spots, and the long flexible trunk hanging forward that sways with trunk. c0 is the lit coat, c1 the shade and eye, c2 the cream markings and ear tip.',
  params: { trunk: 0, blink: 0, ear: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float isFlat = 1.0 - smoothstep(0.15, 0.35, EDGE);
  // Neck joining the shoulder.
  float neck = cSeg(q, vec2(0.18, 0.14), vec2(0.40, 0.34), 0.225, 0.205);
  // Skull, brow and jaw.
  float head = cEll(q, vec2(0.46, 0.43), vec2(0.270, 0.255));
  head = cSm(head, cEll(q, vec2(0.40, 0.515), vec2(0.195, 0.165)), 0.08);
  head = cSm(head, cEll(q, vec2(0.52, 0.315), vec2(0.205, 0.165)), 0.07);
  float dHead = cSm(neck, head, 0.09);
  // Near ear, with a small flick.
  float ea = 0.26 + 0.16 * p_ear;
  vec2 ec = vec2(0.335, 0.695) + vec2(0.010, 0.006) * p_ear;
  float earD = cEllR(q, ec, vec2(0.105, 0.175), ea);
  dHead = cSm(dHead, earD, 0.05);
  // The flexible trunk: root at the muzzle, curving down and forward.
  float tr = p_trunk;
  vec2 root = vec2(0.635, 0.360);
  vec2 tip = root + rot2(-tr) * vec2(0.210, -0.275);
  vec2 mid = root + rot2(-tr * 0.5) * vec2(0.115, -0.140);
  float dTrunk = min(cSeg(q, root, mid, 0.132, 0.104), cSeg(q, mid, tip, 0.104, 0.078));
  dTrunk = min(dTrunk, length(q - tip) - 0.078);
  float d = cSm(dHead, dTrunk, 0.05);
  // Coat shading: lighter on the forehead and cheek, shaded under the jaw.
  float sh = smoothstep(0.16, 0.56, q.y + 0.12 * (q.x - 0.5));
  float cel = mix(sh, step(0.42, sh), isFlat);
  vec3 col = mix(c1, c0, 0.15 + 0.85 * cel);
  // Trunk underside shaded, following the sway.
  float trShade = smoothstep(0.06, 0.26, q.y);
  col = mix(col, mix(c1, c0, 0.55 * mix(trShade, step(0.45, trShade), isFlat)), fillw(dTrunk + 0.02, 0.3));
  // Cream cheek spot, brow spot and neck band.
  float dM = cEllR(q, vec2(0.415, 0.350), vec2(0.095, 0.050), -0.30);
  dM = min(dM, cEllR(q, vec2(0.440, 0.565), vec2(0.048, 0.032), -0.22));
  dM = min(dM, cEllR(q, vec2(0.255, 0.300), vec2(0.060, 0.128), 0.55));
  col = mix(col, c2, 0.95 * fillw(dM, 0.14) * fillw(dHead, 0.3));
  // Ear: inner shade and pale tip.
  vec2 eq = rot2(ea) * (q - ec);
  col = mix(col, c1 * 0.62, fillw(cEll(eq, vec2(-0.010, -0.020), vec2(0.060, 0.112)), 0.16) * fillw(earD, 0.3));
  col = mix(col, c2, fillw(eq.y - 0.022, 0.12) * fillw(earD, 0.3));
  // Eye and glint; a blink flattens it.
  float blink = clamp(p_blink, 0.0, 1.0);
  float ey = 0.052 * (1.0 - 0.82 * blink);
  col = mix(col, c1 * 0.30, fillw(cEllR(q, vec2(0.475, 0.470), vec2(0.052, ey), 0.0), 0.16));
  col = mix(col, c2, fillw(length(q - vec2(0.492, 0.488)) - 0.016, 0.12) * (1.0 - 0.85 * blink));
  // Nostril on the trunk tip.
  vec2 nq = rot2(-tr) * (q - (tip + vec2(-0.030, -0.030)));
  col = mix(col, c1 * 0.32, fillw(length(nq / vec2(0.026, 0.020)) - 1.0, 0.12) * 0.9);
  // Short smiling mouth line.
  col = mix(col, c1 * 0.42, fillw(cSeg(q, vec2(0.575, 0.285), vec2(0.640, 0.268), 0.012, 0.009), 0.10) * (1.0 - smoothstep(0.0, 0.6, blink)));
  return vec4(inked(col, d * 1.9), fillw(d, 0.35));
}`,
});
