// Shapes for earth.marble-gray-from-eyes: a carved oval marble face medallion with painted lips,
// rouge, rim band and veining; the same carving washed to ash grey from the eyes outward; the
// painted eyelids that close as the colour drains; and a field of stars that open into small
// glowing eyes.
import { defineShape } from '../core/define.ts';

const FACE_COMMON = `
#define MR_EX 0.265
#define MR_EY 0.135

// Approximate signed distance to the oval medallion silhouette (negative inside), uv units.
float medSd(vec2 uv) {
  vec2 p = uv - vec2(0.0, 0.02);
  float taper = 1.0 - 0.13 * clamp(-p.y / 0.92, 0.0, 1.0);
  vec2 r = vec2(0.73 * taper, 0.90);
  float k = length(p / r);
  return (k - 1.0) * min(r.x, r.y);
}
// Smooth dome: 1 at d = 0, fading to 0 at d = w.
float softBump(float d, float w) {
  float x = clamp(1.0 - d / w, 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}
// Neutral ash tone worked out from a role colour, lifted so the grey reads over dark and light.
vec3 ashTone(vec3 rgb) {
  float l = dot(rgb, VFX_LUMA);
  float g = clamp(0.16 + 0.74 * l, 0.0, 1.0);
  return vec3(g);
}
// Sculpted height of the carved face relief.
float faceHeight(vec2 uv) {
  vec2 p = uv;
  float x = abs(p.x);
  float h = 0.0;
  // Broad dome of the whole face.
  h += 0.50 * softBump(length((p - vec2(0.0, 0.10)) / vec2(0.80, 0.92)), 1.25);
  // Forehead plane.
  h += 0.14 * softBump(length((p - vec2(0.0, 0.50)) / vec2(0.44, 0.22)), 1.0);
  // Arched brow ridge over each eye.
  float arch = (x - 0.265) / 0.22;
  float browY = 0.305 + 0.055 * (1.0 - clamp(arch * arch, 0.0, 1.0));
  h += 0.11 * softBump(length(vec2(x - 0.265, p.y - browY) / vec2(0.215, 0.062)), 1.0);
  // Recessed eye sockets.
  h -= 0.20 * softBump(length(vec2(x - MR_EX, p.y - MR_EY) / vec2(0.185, 0.118)), 1.0);
  // Cheekbones.
  h += 0.10 * softBump(length(vec2(x - 0.365, p.y + 0.075) / vec2(0.20, 0.17)), 1.0);
  // Nose bridge widening toward the tip.
  float widen = mix(0.042, 0.078, (1.0 - smoothstep(-0.085, 0.22, p.y)));
  h += 0.24 * softBump(length(vec2(p.x / widen, (p.y - 0.065) / 0.185)), 1.0);
  // Nostril wings.
  h += 0.075 * softBump(length(vec2(x - 0.070, p.y + 0.080) / vec2(0.042, 0.036)), 1.0);
  // Philtrum groove.
  h -= 0.035 * softBump(length(vec2(p.x / 0.035, (p.y + 0.185) / 0.075)), 1.0);
  // Lips: upper bow and fuller lower lip, with a carved mouth line.
  h += 0.10 * softBump(length((p - vec2(0.0, -0.300)) / vec2(0.135, 0.048)), 1.0);
  h += 0.13 * softBump(length((p - vec2(0.0, -0.385)) / vec2(0.115, 0.060)), 1.0);
  h -= 0.075 * softBump(length(vec2(p.x / 0.155, (p.y + 0.345) / 0.016)), 1.0);
  // Chin.
  h += 0.12 * softBump(length((p - vec2(0.0, -0.565)) / vec2(0.16, 0.105)), 1.0);
  // Temple hollows and the plane of each jaw.
  h -= 0.055 * softBump(length(vec2(x - 0.545, p.y - 0.30) / vec2(0.13, 0.24)), 1.0);
  h -= 0.05 * softBump(length(vec2(x - 0.40, p.y + 0.52) / vec2(0.22, 0.14)), 1.0);
  return h;
}
// The carved marble surface in three tones (t0 lit stone, t1 shade, t2 paint and veins).
vec3 marbleSurface(vec2 uv, float veins, float phase, float shade, vec3 t0, vec3 t1, vec3 t2) {
  float x = abs(uv.x);
  float y = uv.y;
  float d = medSd(uv);
  // Thin winding marble veins: the contours of two warped noise fields.
  float n1 = fbm(uv * 1.55 + vec2(phase * 4.3, phase * 2.1));
  float r1 = abs(n1 - 0.50);
  float n2 = fbm(uv * 2.7 + vec2(-phase * 3.7, phase * 5.3) + 7.0);
  float r2 = abs(n2 - 0.47);
  float vein = max((1.0 - smoothstep(0.003, 0.026, r1)), (1.0 - smoothstep(0.002, 0.016, r2)) * 0.66) * veins;
  vein = clamp(vein, 0.0, 1.0);
  // Sculpted relief lit from the upper left.
  float e = 0.014;
  float h0 = faceHeight(uv);
  float hx = faceHeight(uv + vec2(e, 0.0)) - faceHeight(uv - vec2(e, 0.0));
  float hy = faceHeight(uv + vec2(0.0, e)) - faceHeight(uv - vec2(0.0, e));
  float light = clamp(0.47 + shade * (hx * 0.42 - hy * 0.64) / e * 0.20 + (h0 - 0.55) * 0.44, 0.0, 1.0);
  vec3 col = mix(t1, t0, smoothstep(0.16, 0.74, light));
  // Carved shadows: eye sockets, brow line, nostrils, nose side, under nose and lip, jaw.
  float sock = softBump(length(vec2(x - MR_EX, y - MR_EY - 0.020) / vec2(0.185, 0.112)), 1.0);
  col = mix(col, t1 * 0.58, sock * 0.68);
  float browShade = softBump(length(vec2(x - MR_EX, y - 0.285) / vec2(0.205, 0.038)), 1.0);
  col = mix(col, t1 * 0.62, browShade * 0.58);
  float nostril = softBump(length(vec2(x - 0.070, y + 0.086) / vec2(0.032, 0.024)), 1.0);
  col = mix(col, t1 * 0.42, nostril * 0.78);
  float noseSide = softBump(length(vec2(x - 0.088, y - 0.055) / vec2(0.026, 0.105)), 1.0);
  col = mix(col, t1 * 0.55, noseSide * 0.62);
  float underNose = softBump(length(vec2(uv.x, y + 0.122) / vec2(0.085, 0.024)), 1.0);
  col = mix(col, t1 * 0.58, underNose * 0.62);
  float underLip = softBump(length(vec2(uv.x, y + 0.448) / vec2(0.105, 0.034)), 1.0);
  col = mix(col, t1 * 0.62, underLip * 0.58);
  float jaw = softBump(length(vec2(x - 0.36, y + 0.50) / vec2(0.26, 0.17)), 1.0);
  col = mix(col, t1 * 0.68, jaw * 0.45);
  // Hair cap and painted diadem.
  float hairY = 0.665 - 0.92 * x * x;
  float inner = 1.0 - smoothstep(-0.135, -0.108, d);
  float hair = smoothstep(-0.008, 0.014, y - hairY) * inner;
  float strands = 0.5 + 0.5 * sin((uv.x + 0.055 * sin(y * 11.0 + phase * 6.0)) * 40.0);
  col = mix(col, mix(t1 * 0.74, t0 * 0.95, 0.20 + 0.62 * strands), hair * 0.86);
  // Contact shade toward the rim and the carved groove inside the border.
  col *= 0.74 + 0.26 * smoothstep(-1.0, 0.35, d + 0.16);
  float groove = softBump((d + 0.048) / 0.012, 1.0);
  col = mix(col, t1 * 0.52, groove * 0.85);
  // Crisp sheen on the lit planes.
  float sheen = smoothstep(0.70, 1.0, light);
  col = mix(col, t0, sheen * sheen * 0.30);
  // Painted pigment laid over the carving: lips, cheek rouge, lids, brows, diadem, rim beads and marble veins.
  float lip = softBump(length((uv - vec2(0.0, -0.350)) / vec2(0.160, 0.070)), 1.0);
  float rouge = softBump(length(vec2(x - 0.365, y + 0.115) / vec2(0.195, 0.150)), 1.0);
  float lidPaint = softBump(length(vec2(x - MR_EX, y - 0.218) / vec2(0.185, 0.052)), 1.0);
  float browPaint = softBump(length(vec2(x - MR_EX, y - 0.312) / vec2(0.205, 0.036)), 1.0);
  float diadem = softBump(abs(y - (hairY + 0.028)) / 0.032, 1.0) * inner * step(x, 0.58);
  float band = smoothstep(-0.120, -0.104, d) * (1.0 - smoothstep(-0.070, -0.054, d));
  float beads = 0.55 + 0.45 * sin(atan(y, uv.x) * 34.0);
  float diad = diadem * (0.55 + 0.45 * sin(uv.x * 44.0 + phase * 6.0));
  float paintD = clamp(max(max(lip * 0.95, rouge * 0.38), max(lidPaint * 0.34, browPaint * 0.64)) * 0.90
    + max(diad * 0.72, band * beads * 0.68) + vein * 0.64, 0.0, 1.0);
  col = mix(col, t2, paintD * 0.82);
  // A darker accent line between the painted lips.
  float mouth = softBump(length(vec2(uv.x / 0.160, (y + 0.348) / 0.010)), 1.0);
  col = mix(col, t2 * 0.35, mouth * 0.80);
  return col;
}
// Coverage kept while the stone crumbles from the bottom up into dust.
float erodeKeep(vec2 uv, float erode, float phase) {
  float nz = fbm(uv * 4.2 + vec2(phase * 6.3, phase * 2.1));
  float n2 = vnoise(uv * 11.0 + phase * 13.0);
  float h = clamp((uv.y + 0.9) / 1.8, 0.0, 1.0);
  float val = nz * 0.62 + n2 * 0.14 + h * 0.50;
  float th = erode * 1.75 - 0.30;
  return fillw(th - val, 0.16);
}
`;

export const marbleGrayFace = defineShape({
  name: 'marble-gray-face',
  about: 'A carved oval marble face medallion with painted lips, rouge, a bead border and veining.',
  params: { veins: 1, phase: 0, erode: 0, shade: 1 },
  glsl: `${FACE_COMMON}
vec4 shape(vec2 uv) {
  float d = medSd(uv);
  float cov = fillw(d, 0.35);
  if (cov < 0.002) return vec4(0.0);
  float keep = erodeKeep(uv, p_erode, p_phase);
  vec3 col = marbleSurface(uv, p_veins, p_phase, p_shade, c0, c1, c2);
  return vec4(inked(col, d), cov * keep);
}`,
});

export const marbleGrayWash = defineShape({
  name: 'marble-gray-wash',
  about: 'The same carved marble face washed to ash grey in a ragged front spreading out from the eyes.',
  params: { veins: 1, phase: 0, erode: 0, shade: 1, front: 0, mottle: 0.45 },
  glsl: `${FACE_COMMON}
vec4 shape(vec2 uv) {
  float d = medSd(uv);
  float cov = fillw(d, 0.35);
  if (cov < 0.002) return vec4(0.0);
  // The carved marble as painted, then drained to neutral ash with its relief and veins kept.
  vec3 paint = marbleSurface(uv, p_veins, p_phase, p_shade, c0, c1, c2);
  float lum = dot(paint, VFX_LUMA);
  float g = clamp(0.03 + 1.12 * lum, 0.0, 1.0);
  // Mostly ash, with a little of the drained paint still in it.
  vec3 col = mix(vec3(g), paint, 0.30);
  // Distance from the nearer eye, roughened by marble grain so the front creeps unevenly.
  float dist = min(length(uv - vec2(-MR_EX, MR_EY)), length(uv - vec2(MR_EX, MR_EY)));
  float wob = fbm(uv * 3.1 + vec2(p_phase * 4.7, -p_phase * 2.9)) - 0.5;
  float lump = vnoise(uv * 6.8 + p_phase * 11.0) - 0.5;
  float fine = vnoise(uv * 14.0 + p_phase * 17.0) - 0.5;
  float front = p_front;
  float dn = dist + p_mottle * (wob * 0.50 + lump * 0.20 + fine * 0.08);
  float mask = fillw(dn - front, 0.11);
  // A dark tide line just behind the edge and a pale crest at the edge itself.
  col = mix(col, col * 0.62, fillw(abs(dn - front + 0.032) - 0.016, 0.030) * 0.78);
  col = mix(col, clamp(col * 1.2 + 0.08, 0.0, 1.0), fillw(abs(dn - front) - 0.009, 0.025) * 0.62);
  float keep = erodeKeep(uv, p_erode, p_phase);
  float a = cov * mask * keep;
  // A soft wash of light at the front in soft themes.
  float glowA = EDGE * 0.50 * halo(abs(dn - front), 0.075) * step(0.0, front);
  a = max(a, cov * keep * glowA);
  if (a < 0.002) return vec4(0.0);
  return vec4(inked(col, d), a);
}`,
});

export const marbleGrayEyes = defineShape({
  name: 'marble-gray-eyes',
  about: 'Twin painted marble eyes whose lids close as their colour drains to grey.',
  params: { open: 1, drain: 0, erode: 0, phase: 0 },
  glsl: `${FACE_COMMON}
vec3 eyePigment(vec3 t0, vec3 t1, vec3 t2, float mOpen, float mIris, float mPupil, float mGlint) {
  vec3 col = mix(t1, t0, 0.25 + 0.75 * mOpen);
  col = mix(col, t1, mIris);
  col = mix(col, t2, mPupil);
  col = mix(col, t0, mGlint);
  return col;
}
vec4 shape(vec2 uv) {
  float cov = fillw(medSd(uv), 0.35);
  if (cov < 0.002) return vec4(0.0);
  float keep = erodeKeep(uv, p_erode, p_phase);
  vec2 e = vec2(abs(uv.x) - MR_EX, uv.y - MR_EY);
  float w = 0.175;
  float h = 0.100 * p_open;
  float ux = clamp(e.x / w, -1.0, 1.0);
  float curve = 1.0 - ux * ux;
  float yU = h * curve;
  float yL = -0.60 * h * curve;
  float openSd = max(abs(e.x) - w, max(e.y - yU, yL - e.y));
  float mOpen = fillw(openSd, 0.13);
  // Painted iris, pupil and a small glint, shifted slightly outward by the side of the face.
  vec2 ic = e - vec2(0.012 * sign(uv.x), -0.004);
  float mIris = fillw(length(ic) - 0.055, 0.09) * mOpen;
  float mPupil = fillw(length(ic) - 0.027, 0.07) * mOpen;
  float mGlint = fillw(length(ic - vec2(-0.019, 0.021)) - 0.013, 0.06) * mOpen;
  // Lash line along the lid and a crease above it.
  float lashSd = max(abs(e.y - (yU - 0.010)) - (0.014 + 0.008 * p_open), abs(e.x) - w - 0.010);
  float mLash = fillw(lashSd, 0.08);
  float creaseSd = max(abs(e.y - (yU + 0.034)) - 0.006, abs(e.x) - w * 0.90);
  float mCrease = fillw(creaseSd, 0.08) * smoothstep(0.0, 0.35, p_open);
  // Painted eye and its grey drained version.
  float drain = clamp(p_drain, 0.0, 1.0);
  vec3 colC = eyePigment(c0, c1, c2, mOpen, mIris, mPupil, mGlint);
  vec3 colG = eyePigment(ashTone(c0), ashTone(c1), ashTone(c2), mOpen, mIris, mPupil, mGlint);
  vec3 col = mix(colC, colG, drain);
  // A thinner ink rim than the medallion so the painted lid and lash stay visible in flat themes.
  col = inked(col, openSd * 2.0);
  vec3 lash = mix(c2 * 0.65, ashTone(c2) * 0.62, drain);
  col = mix(col, lash, max(mLash, mCrease * 0.55));
  float a = max(mOpen, max(mLash, mCrease * 0.55));
  a = max(a, EDGE * 0.34 * halo(max(openSd, 0.0), 0.15) * p_open);
  a *= cov * keep;
  if (a < 0.002) return vec4(0.0);
  return vec4(col, a);
}`,
});

export const marbleGrayStars = defineShape({
  name: 'marble-gray-stars',
  about: 'Small twinkling stars scattered over the face that open into little glowing eyes.',
  params: { count: 0, open: 0, erode: 0, phase: 0 },
  glsl: `${FACE_COMMON}
vec4 shape(vec2 uv) {
  float cov = fillw(medSd(uv), 0.35);
  if (cov < 0.002) return vec4(0.0);
  float keep = erodeKeep(uv, p_erode, p_phase);
  // A 4x4 grid across the inner face oval.
  vec2 q = uv / vec2(0.58, 0.74);
  vec2 g = (q * 0.5 + 0.5) * 4.0;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float r1 = hash21(id + vec2(p_phase * 7.3, 1.7));
  float r2 = hash21(id + vec2(3.9, p_phase * 5.1));
  // Skip cells that would sit on the main eyes.
  vec2 cuv = ((id + 0.5) / 4.0 * 2.0 - 1.0) * vec2(0.58, 0.74);
  float nearEye = min(length(cuv - vec2(-MR_EX, MR_EY)), length(cuv - vec2(MR_EX, MR_EY)));
  float on = (1.0 - step(p_count, r1 * 16.0)) * step(0.20, nearEye);
  vec2 c = (vec2(r2, r1) - 0.5) * 0.36;
  vec2 v = f - c;
  // Each star opens at its own moment across the layer's life.
  float start = r2 * 0.40;
  float prog = clamp((p_open - start) / 0.50, 0.0, 1.0);
  // --- Four-point sparkle, slowly twinkling.
  float tw = 0.86 + 0.14 * sin(T * 5.0 + r1 * 6.2832);
  vec2 av = abs(v) + vec2(0.004);
  float sdStar = pow(av.x, 0.54) + pow(av.y, 0.54) - 0.52 * tw * (0.72 + 0.28 * smoothstep(0.0, 0.30, prog));
  float starFade = 1.0 - smoothstep(0.40, 0.85, prog);
  float starA = fillw(sdStar, 0.16) * starFade;
  // --- Almond eye that grows in as the star fades.
  float grow = smoothstep(0.08, 0.80, prog);
  float ew = 0.30 * grow;
  float eh = 0.155 * grow;
  float vx = v.x / max(ew, 0.001);
  float eyeSd = max(abs(v.x) - ew, abs(v.y) - eh * (1.0 - vx * vx));
  float eyeA = fillw(eyeSd, 0.13) * smoothstep(0.10, 0.35, prog);
  float mIris = fillw(length(v) - eh * 0.70, 0.10) * eyeA;
  float mPupil = fillw(length(v) - eh * 0.32, 0.07) * eyeA;
  float glint = fillw(length(v - vec2(-0.04 * grow, 0.04 * grow)) - 0.03 * grow, 0.06) * eyeA;
  vec3 col = c0;
  col = mix(col, c1, clamp(mIris, 0.0, 1.0));
  col = mix(col, c2, clamp(mPupil, 0.0, 1.0));
  col = mix(col, c1, clamp(glint, 0.0, 1.0) * 0.8);
  float hot = fillw(sdStar + 0.10, 0.12) * starFade;
  col = mix(col, c1, hot * 0.85);
  vec3 outCol = mix(col, inked(col, eyeSd), smoothstep(0.15, 0.55, prog));
  float haloA = EDGE * (0.75 * halo(max(sdStar, 0.0), 0.26) * starFade
    + 0.60 * halo(max(eyeSd, 0.0), 0.22) * smoothstep(0.10, 0.50, prog));
  float a = max(max(starA, eyeA), haloA) * on * cov * keep;
  if (a < 0.002) return vec4(0.0);
  return vec4(outCol, a);
}`,
});
