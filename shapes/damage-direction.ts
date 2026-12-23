// Directional damage indicator shape for fx.post: a curved edge crescent wedge, a bright arrival crest, and an inward arrow notch.
// Rendered across three named parts (part 0 = wedge, part 1 = rim, part 2 = notch) so games can style or toggle each.
import { defineShape } from '../core/define.ts';

/**
 * One-sided screen-edge damage indicator facing `angle` (0 is right +x, pi/2 is top +y).
 * c0 is the main danger role (`bad`), c1 its bright highlight.
 */
export const damageArc = defineShape({
  name: 'damage-arc',
  about: 'A curved screen-edge damage wedge with a bright inner arrival crest and an inward-pointing arrow notch facing the attacker.',
  params: {
    /** Direction toward the attacker in radians (0 is +x right edge). */
    angle: 0,
    /** Angular span of the curved wedge in radians. */
    width: 1.55,
    /** Radial depth inward from the screen edge, as a share of half-screen. */
    depth: 0.34,
    /** Size of the inward-pointing arrow notch, as a share of screen height. */
    notch: 0.17,
    /** Arrival pulse boost 0..2: swells brightness, rim width and inward kick on arrival. */
    pulse: 0,
    /** Softness of the wedge inner feather on soft themes. */
    soft: 1,
    /** Which part this layer draws: 0 = curved wedge, 1 = bright arrival crest, 2 = inward arrow notch. */
    part: 0,
    /** Theme art-pixel size (fx.look.theme.pixel) for crisp whole-pixel silhouettes in pixel themes. */
    px: 0,
    /** 1 when the game recoloured the effect or part, so the 2nd list colour (`c2` = secondary) blends richly into the wedge. */
    recol: 0,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

// Smooth L3 superellipse border radius in direction (ca, sa): 1.0 on cardinal edges, 1.122 at 45-degree corners.
float smoothBorderR(float ca, float sa) {
  return 1.0 / pow(max(ca * ca * ca + sa * sa * sa, 1e-6), 1.0 / 3.0);
}

vec4 shape(vec2 uv) {
  if (p_depth <= 0.004 && p_notch <= 0.004) return vec4(c0, 0.0);
  float hard = step(0.5, p_px);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Portable angle wrap to [-pi, pi] without relying on negative-argument mod().
  float diff = ang - p_angle;
  float da = diff - 6.2831853 * floor((diff + 3.14159265) / 6.2831853);
  float halfSpan = max(0.2, p_width * 0.5);
  float angT = clamp(abs(da) / halfSpan, 0.0, 1.0);
  float arch = cos(angT * 1.5707963);
  float archCurve = pow(max(arch, 1e-5), 0.85) * step(angT, 0.999);

  // Depth-weighted L3 superellipse border reference: kink-free at diagonal corners and never pinches as depth retracts.
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  float ca = abs(cos(ang));
  float sa = abs(sin(ang));
  float actualR = 1.0 / max(max(ca, sa), 0.001);
  float smoothR = smoothBorderR(ca, sa);
  float depthMix = clamp(p_depth / 0.22, 0.0, 1.0);
  float localR = mix(actualR, smoothR, archCurve * depthMix);

  // Subtle per-play organic grain along the arc so repeated plays vary slightly.
  float playS = floor(fract(PLAY) * 83.0);
  float grain = 0.94 + 0.06 * vnoise(vec2(da * 4.0 + playS * 0.31, max(actualR - r, 0.0) * 5.5));

  // Part 0: curved crescent wedge hugging the screen border, deepest and brightest at its middle, tapering cleanly to tips.
  if (p_part < 0.5) {
    if (p_depth <= 0.004) return vec4(c0, 0.0);
    float rInner = localR - p_depth * archCurve;
    float thick = max(actualR - rInner, 0.0);
    float d = rInner - r;
    float feather = max(0.025, p_depth * (0.34 + 0.42 * p_soft) * EDGE);
    float softCover = smoothstep(feather, -feather * 0.45, d) * (1.0 - smoothstep(0.05, 1.0, angT));
    float flatCover = mix(fillw(d, 0.22), step(d, 0.0), hard) * step(0.004, thick);
    float cover = mix(flatCover, softCover, EDGE);
    float rimGrad = clamp((r - rInner) / max(thick, 0.02), 0.0, 1.0);
    float midGlow = arch * (0.30 + 0.70 * rimGrad);
    float alpha = cover * mix(0.96, 0.24 + 0.76 * pow(max(rimGrad, 1e-5), 0.85) * (0.46 + 0.54 * arch), EDGE) * grain;
    float hot = clamp(midGlow * 0.24, 0.0, 0.36);
    float secMix = p_recol * clamp(0.28 + 0.46 * angT + 0.22 * (1.0 - rimGrad), 0.0, 0.78);
    vec3 bodyCol = mix(c0, c2, secMix);
    vec3 col = mix(bodyCol, c1, hot);
    float inkD = d * max(1.0, 0.12 / max(thick, 0.04));
    vec3 flatCol = inked(col, inkD);
    return vec4(mix(flatCol, col, EDGE), clamp(alpha, 0.0, 1.0));
  }

  // Part 1: bright curved arrival pulse crest riding along the wedge's middle arc, tapering to razor points at its tips.
  if (p_part < 1.5) {
    if (p_depth <= 0.004) return vec4(c0, 0.0);
    float spanMask = (1.0 - smoothstep(0.14, 1.0, angT));
    float depthNow = p_depth * (1.0 + 0.14 * p_pulse);
    float localRimR = mix(actualR, smoothR, archCurve * clamp(depthNow / 0.22, 0.0, 1.0));
    float rInner = localRimR - depthNow * archCurve;
    float thick = max(actualR - rInner, 0.0);
    float rBand = mix(rInner, localRimR, 0.54 - 0.08 * p_pulse);
    float rimW = (0.017 + 0.024 * p_pulse) * arch * mix(1.25, 1.0, EDGE);
    float dRim = abs(r - rBand) - rimW;
    float insideWedge = step(rInner + 0.025, r);
    float solid = mix(fillw(dRim, 0.18), step(dRim, 0.0) * insideWedge, hard) * step(0.007, rimW) * step(0.015, thick);
    float glowA = EDGE * (0.46 + 0.54 * p_pulse) * halo(max(dRim, 0.0), rimW * 4.0 + 0.055 * (1.0 + 0.45 * p_pulse)) * spanMask;
    float a = clamp(max(solid * mix(insideWedge, 1.0, EDGE), glowA), 0.0, 1.0) * spanMask;
    float hot = clamp((0.46 + 0.46 * p_pulse) * arch, 0.0, 0.94);
    vec3 col = mix(c0, c1, hot);
    return vec4(col, a);
  }

  // Part 2: crisp inward-pointing arrowhead notch anchored at the middle apex of the curved wedge (exact Euclidean SDF).
  if (p_notch <= 0.006) return vec4(c0, 0.0);
  float dirActual = 1.0 / max(max(abs(dir.x), abs(dir.y)), 0.001);
  float dirSmooth = smoothBorderR(abs(dir.x), abs(dir.y));
  float apexR = mix(dirActual, dirSmooth, depthMix) - p_depth * 0.96;
  float kick = 0.045 * p_pulse;
  vec2 anchorPt = dir * (apexR - kick);
  vec2 delta = (uv - anchorPt) * vec2(ASPECT, 1.0);
  vec2 rawIn = -dir * vec2(ASPECT, 1.0);
  vec2 inDir = rawIn / max(length(rawIn), 1e-4);
  vec2 perp = vec2(-inDir.y, inDir.x);
  vec2 q = vec2(dot(delta, inDir), abs(dot(delta, perp)));

  float sz = max(0.02, p_notch * mix(1.18, 1.0, EDGE) * (1.0 + 0.12 * p_pulse));
  // Sleek notched arrowhead: sharp inward tip, sweeping wings, clean V-notch back.
  vec2 tip = vec2(sz * 0.96, 0.0);
  vec2 wing = vec2(-sz * 0.28, sz * 0.82);
  vec2 back = vec2(sz * 0.08, 0.0);
  float dEdge = min(sdSeg(q, tip, wing), sdSeg(q, wing, back));
  vec2 n1 = normalize(vec2(wing.y - tip.y, tip.x - wing.x));
  vec2 n2 = normalize(vec2(back.y - wing.y, wing.x - back.x));
  float inside = step(dot(q - tip, n1), 0.0) * step(dot(q - back, n2), 0.0);
  float dArrow = mix(dEdge, -dEdge, inside) - 0.025 * sz;

  float body = mix(fillw(dArrow, 0.16), step(dArrow, 0.0), hard);
  float haloA = EDGE * (0.44 + 0.24 * p_pulse) * halo(max(dArrow, 0.0), sz * 0.55 + 0.022);
  float a = clamp(max(body, haloA), 0.0, 1.0);
  float tipHot = smoothstep(-0.15 * sz, 0.85 * sz, q.x);
  vec3 outerCol = mix(c0, c2, p_recol * 0.55);
  vec3 coreCol = mix(outerCol, c1, clamp(0.45 + 0.45 * tipHot, 0.0, 0.92));
  float inkD = dArrow * max(1.0, 0.095 / max(sz, 0.03));
  vec3 flatCol = inked(coreCol, inkD);
  vec3 softCol = mix(outerCol, coreCol, clamp(body, 0.0, 1.0));
  vec3 rgb = mix(flatCol, softCol, EDGE);
  return vec4(rgb, a);
}`,
});
