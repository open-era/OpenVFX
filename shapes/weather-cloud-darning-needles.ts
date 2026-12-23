// Custom shapes for weather.cloud-darning-needles: a frayed tearing cumulus cloud seam with curling vapour fringes,
// a luminous sky-rift backlight, criss-cross darning stitches with lock beads, and a weaving darning needle.
// Every shader reads U (0..1) and p_phase (from fx.rand) rather than T or SEED so loops close seamlessly, uses
// only c0/c1/c2 for colour so recolouring reaches everything, and stays strictly WGSL-portable.
import { defineShape } from '../core/define.ts';

const SEAM_GLSL = `
float cloudSeamY(float x, float phase) {
  // Gentle diagonal S-curve tear so the split feels organic rather than a flat horizontal cut.
  return 0.13 * x
       + 0.065 * sin(x * 3.14159265 + phase * 6.2831853)
       + 0.028 * sin(x * 6.2831853 - phase * 4.0);
}
float cloudSdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float cloudSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
`;

export const cloudTearSeam = defineShape({
  name: 'cloud-tear-seam',
  about:
    'Two billowing cumulus cloud halves pulled apart along a frayed diagonal seam, with curling vapour fringes along both lips. ' +
    'c0 paints the curling fringes and sunlit crowns, c1 the cloud mass, and c2 the luminous inner torn hem.',
  params: {
    /** Half-width of the tear opening in UV units; 0 seals the cloud whole. */
    gap: 0.19,
    /** Length of the frayed curling vapour fringes along the tear lips. */
    fringe: 0.7,
    /** Tightness of the vapour fringe curls: low = broad scallops, high = tight coils. */
    curl: 0.65,
    /** Edge softness and cumulus puff fullness. */
    soft: 0.7,
    /** Whole curling wave cycles per loop period; 0 holds still for reduced motion. */
    wave: 1,
    /** Per-play random phase in 0..1, matched to the seam ribbons and needles. */
    phase: 0,
  },
  glsl: `${SEAM_GLSL}
float cumulusUpper(vec2 p, float puffGrow, float phase) {
  // Asymmetric billowing cumulus tops: tall central-left crown, broad right turret, soft flanking puffs.
  float j = 0.03 * sin(phase * 6.2831853);
  float d0 = length(p - vec2(-0.08 + j, 0.22)) - (0.31 + puffGrow);
  float d1 = length(p - vec2(0.24 - j * 0.6, 0.19)) - (0.26 + puffGrow * 0.9);
  float d2 = length(p - vec2(-0.38, 0.12)) - (0.22 + puffGrow * 0.8);
  float d3 = length(p - vec2(0.50, 0.11)) - (0.19 + puffGrow * 0.75);
  float d4 = length(p - vec2(-0.62, 0.03)) - (0.145 + puffGrow * 0.55);
  float d5 = length(p - vec2(0.68, 0.04)) - (0.135 + puffGrow * 0.55);
  float d = cloudSmin(d0, d1, 0.09);
  d = cloudSmin(d, d2, 0.08);
  d = cloudSmin(d, d3, 0.08);
  d = cloudSmin(d, d4, 0.065);
  d = cloudSmin(d, d5, 0.065);
  return d;
}

float cumulusLower(vec2 p, float puffGrow, float phase) {
  // Billowing lower cloud belly with distinct staggered puffs so upper & lower never read like symmetric buns.
  float j = 0.03 * cos(phase * 6.2831853);
  float d0 = length(p - vec2(0.09 + j, -0.18)) - (0.28 + puffGrow);
  float d1 = length(p - vec2(-0.24 - j * 0.5, -0.16)) - (0.24 + puffGrow * 0.85);
  float d2 = length(p - vec2(0.39, -0.10)) - (0.20 + puffGrow * 0.75);
  float d3 = length(p - vec2(-0.50, -0.08)) - (0.18 + puffGrow * 0.7);
  float d4 = length(p - vec2(0.62, -0.02)) - (0.13 + puffGrow * 0.5);
  float d = cloudSmin(d0, d1, 0.09);
  d = cloudSmin(d, d2, 0.08);
  d = cloudSmin(d, d3, 0.075);
  d = cloudSmin(d, d4, 0.065);
  return d;
}

vec4 shape(vec2 uv) {
  float sy = cloudSeamY(uv.x, p_phase);
  float dy = abs(uv.y - sy);
  float sSign = clamp((uv.y - sy) / max(0.09, p_gap * 0.65), -1.0, 1.0);
  float side = uv.y >= sy ? 1.0 : -1.0;

  // Separate upper and lower cumulus cloud banks pushed apart along the tear.
  float puffGrow = 0.036 * (p_soft - 0.7);
  float sep = p_gap * 0.72;
  float dUpper = cumulusUpper(vec2(uv.x, uv.y - sy - sep), puffGrow, p_phase);
  float dLower = cumulusLower(vec2(uv.x, uv.y - sy + sep), puffGrow, p_phase);
  float dOuter = cloudSmin(dUpper, dLower, 0.075);

  // Taper the tear cleanly inside the cloud ends so outer wisps remain linked.
  float endTaper = clamp(1.0 - pow(abs(uv.x) / 0.74, 2.2), 0.0, 1.0);
  float openMask = smoothstep(0.002, 0.028, p_gap);
  float ph = 6.2831853 * p_wave * U;

  // Pronounced curling frayed vapour fringes peeling outward along both torn cloud lips.
  float curlFreq = 6.5 + 11.5 * p_curl;
  float wp = uv.x * curlFreq + side * 1.9 + p_phase * 6.2831853;
  // Strong trochoid skew creates unmistakable hooked vapour curls peeling back along the rent.
  float hook = sin(wp + (0.65 + 0.78 * p_curl) * sin(wp - side * ph));
  float curlTip = sin(wp * 2.0 + side * ph + 1.0);
  float fringeDepth = p_fringe * 0.155 * endTaper * openMask;
  float lip = p_gap * (0.16 + 0.84 * endTaper)
            - fringeDepth * (0.32 + 0.58 * (0.5 + 0.5 * hook) + 0.22 * curlTip);
  float dTear = (lip - dy) * openMask - (1.0 - openMask) * 1.0;

  float dCloud = max(dOuter, dTear);

  // Smooth painterly cloud shading across all three theme roles:
  // c1 = plush shaded cumulus belly, c0 = bright curling fringes & sunlit upper billows, c2 = glowing torn hem.
  float intoLip = max(0.0, dy - lip);
  float fringeSpan = 0.13 + 0.16 * p_fringe + 0.055 * p_soft;
  float fringeBand = (1.0 - smoothstep(0.0, fringeSpan, intoLip)) * (0.28 + 0.72 * endTaper) * (0.35 + 0.65 * openMask);
  float scrollCrest = smoothstep(0.12, 0.84, 0.5 + 0.5 * hook) * fringeBand;
  float hemRim = (1.0 - smoothstep(0.0, 0.052 + 0.045 * p_soft, intoLip)) * endTaper * openMask;

  float billow = fbm(uv * 3.4 + vec2(p_phase * 4.7, sSign * 1.2));
  float skyTop = clamp(0.45 + 0.75 * (uv.y - sy), 0.0, 1.0);
  vec3 bodyCol = c1 * (0.86 + 0.20 * billow + 0.08 * skyTop);
  float crownBlend = clamp(0.16 + 0.36 * skyTop * smoothstep(-0.24, 0.0, dOuter), 0.0, 0.46);
  vec3 col = mix(bodyCol, c0, clamp(crownBlend + fringeBand * 0.54 + scrollCrest * 0.50, 0.0, 1.0));
  col = mix(col, c2, clamp(hemRim * 0.86, 0.0, 1.0));

  // Keep the interior solidly filled (edgeScale <= 0.62) so overlapping cumulus puffs fuse into one velvety cloud,
  // while p_soft drives the feathery outer vapour mist halo and cloud puff fullness.
  float edgeScale = 0.20 + 0.32 * p_soft;
  float bodyA = fillw(dCloud, edgeScale);
  float mistA = EDGE * (0.18 + 0.44 * p_soft) * halo(max(dCloud, 0.0), 0.06 + 0.135 * p_soft);
  float a = max(bodyA, mistA);
  vec3 finalCol = mix(c0, inked(col, dCloud), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

export const seamBacklight = defineShape({
  name: 'seam-backlight',
  about:
    'A luminous sky-rift glowing along the torn cloud seam, pulsing with stitch tension and flashing shut on seal.',
  params: {
    /** Half-width of the backlit rift opening in UV units. */
    gap: 0.16,
    /** Core slit thickness in UV units; animate to 0 to vanish cleanly on flat themes. */
    width: 0.042,
    /** Whole shimmer pulses per period; 0 holds steady for reduced motion. */
    wave: 1,
    /** Per-play random phase in 0..1. */
    phase: 0,
  },
  glsl: `${SEAM_GLSL}
vec4 shape(vec2 uv) {
  float sy = cloudSeamY(uv.x, p_phase);
  float dy = abs(uv.y - sy);
  float taper = clamp(1.0 - pow(abs(uv.x) / 0.72, 2.2), 0.0, 1.0);
  float halfW = max(p_width, p_gap * 0.52) * taper;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = step(0.65 * px, max(p_width, p_gap * 0.52));

  float dSlit = max(dy - halfW, abs(uv.x) - 0.73);
  float shimmer = 0.5 + 0.5 * cos(uv.x * 14.0 - 6.2831853 * p_wave * U + p_phase * 6.2831853);
  float coreBand = 1.0 - smoothstep(0.0, max(halfW * 0.48, 0.015), dy);

  float solidA = fillw(dSlit, 0.35) * vis;
  float haloA = EDGE * 0.58 * halo(max(dSlit, 0.0), 0.11 + p_gap * 0.7) * taper * vis;
  float a = max(solidA, haloA);
  vec3 base = mix(c2, c0, 0.55 + 0.35 * shimmer);
  vec3 rgb = mix(base, c1, coreBand * (0.65 + 0.35 * shimmer));
  return vec4(rgb, a);
}`,
});

export const cloudStitches = defineShape({
  name: 'cloud-stitches',
  about:
    'A neat row of luminous criss-cross darning stitches and lock beads lacing two torn cloud lips together.',
  params: {
    /** Half-span of the tear gap each stitch bridges in UV units. */
    gap: 0.19,
    /** Number of cross-stitches along the seam (rounded to a whole number). */
    count: 6,
    /** Half-thickness of the luminous stitch threads in UV units. */
    width: 0.017,
    /** Whole tension-wave cycles per period; 0 holds steady for reduced motion. */
    wave: 1,
    /** Per-play random phase in 0..1. */
    phase: 0,
  },
  glsl: `${SEAM_GLSL}
vec4 shape(vec2 uv) {
  float n = max(2.0, floor(p_count + 0.5));
  float span = 1.24;
  float stepX = span / n;
  float xi = uv.x + span * 0.5;
  float idx = clamp(floor(xi / stepX), 0.0, n - 1.0);
  float cx = -span * 0.5 + (idx + 0.5) * stepX;
  float cy = cloudSeamY(cx, p_phase);
  vec2 p = vec2(uv.x - cx, uv.y - cy);

  float taper = clamp(1.0 - pow(abs(cx) / 0.74, 2.2), 0.0, 1.0);
  float halfH = (p_gap * 0.84 + 0.042) * (0.38 + 0.62 * taper);
  float halfW = min(stepX * 0.28, 0.072);

  float d1 = cloudSdSeg(p, vec2(-halfW, -halfH), vec2(halfW, halfH));
  float d2 = cloudSdSeg(p, vec2(-halfW, halfH), vec2(halfW, -halfH));
  float dCross = min(d1, d2);

  // Glowing lock beads pinning each stitch cleanly into the upper and lower curled lips.
  vec2 q = abs(p);
  float beadR = p_width * 1.75;
  float dBead = length(q - vec2(halfW, halfH)) - beadR;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = step(0.55 * px, p_width);
  float lineW = max(p_width, 0.65 * PIXEL);

  float tension = 0.5 + 0.5 * cos((idx / n - U * p_wave) * 6.2831853);
  float threadA = stroke(dCross, lineW) * vis;
  float beadA = fillw(dBead, 0.16) * vis;
  float glowA = EDGE * 0.54 * halo(min(dCross, max(dBead, 0.0)), p_width * 3.0 + 0.022) * (0.65 + 0.35 * tension) * vis;
  float a = max(max(threadA, beadA), glowA);

  float centerHot = 1.0 - smoothstep(0.0, lineW * 1.15, dCross);
  vec3 threadCol = mix(c2, c0, 0.5 + 0.45 * tension);
  threadCol = mix(threadCol, c1, centerHot * 0.55);
  vec3 beadCol = mix(c0, c1, 0.78);
  vec3 rgb = mix(threadCol, beadCol, clamp(beadA, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

export const darningNeedle = defineShape({
  name: 'darning-needle',
  about:
    'A sleek luminous weather-mender darning needle pointing along +x, with a distinct glowing thread eye and delicate diamond tip glint.',
  params: {
    /** Half-thickness of the needle shaft in UV units. */
    thick: 0.115,
    /** Size of the delicate diamond glint at the needle tip. */
    glint: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Sleek tapered needle shaft well inside the quad: x = -0.64 (rounded head) to x = +0.66 (sharp point),
  // leaving generous room for the tip glint and soft halo without ever touching the quad edge.
  float t = clamp((uv.x + 0.64) / 1.30, 0.0, 1.0);
  float headRound = smoothstep(0.0, 0.07, t);
  float eyeSwell = 0.62 * exp(-pow(abs((t - 0.18) / 0.11), 2.0));
  float tipTaper = clamp(1.0 - pow(max(0.0, (t - 0.24) / 0.76), 1.25), 0.0, 1.0);
  float halfW = p_thick * headRound * (0.68 + eyeSwell) * (0.06 + 0.94 * tipTaper);
  float dxEnd = max(-0.64 - uv.x, uv.x - 0.66);
  float dShaft = max(abs(uv.y) - halfW, dxEnd);

  // Distinct luminous cutout needle eye near the head where the sewing thread threads through.
  vec2 eyeP = (uv - vec2(-0.39, 0.0)) / vec2(0.14, max(p_thick * 0.56, 0.04));
  float dEye = (length(eyeP) - 1.0) * min(0.14, max(p_thick * 0.56, 0.04));

  // Delicate diamond tip spark right at the sharp needle point, comfortably inside the quad border.
  vec2 gp = abs(uv - vec2(0.63, 0.0));
  float gRad = 0.105 * p_glint;
  float dGlint = (gp.x + gp.y * 1.25) - gRad;

  float shaftA = fillw(dShaft, 0.24);
  float glintA = fillw(dGlint, 0.18) * step(0.05, p_glint);
  float eyeGlow = fillw(dEye, 0.15);
  float glowA = EDGE * 0.65 * halo(max(min(dShaft, dGlint), 0.0), 0.12);
  float a = max(max(shaftA, glintA), glowA);

  float sheen = 1.0 - smoothstep(0.0, max(halfW, 0.02), abs(uv.y));
  vec3 bodyCol = mix(c1, c0, 0.35 + 0.65 * sheen);
  bodyCol = mix(bodyCol, c2, eyeGlow * 0.95);
  vec3 shaded = inked(bodyCol, dShaft);
  vec3 rgb = mix(shaded, mix(c2, c0, 0.82), clamp(glintA * (1.0 - shaftA * 0.5), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
