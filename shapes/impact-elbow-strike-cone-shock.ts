// Shapes for impact.elbow-strike-cone-shock: the closing bent elbow wedge, the hanging padded target that dents and
// springs back on contact, and the directional cone-shaped shock front.
import { defineShape } from '../core/define.ts';

/** A bent elbow-shaped wedge of light closing along +x toward the contact point. */
export const elbowWedge = defineShape({
  name: 'elbow-wedge',
  about: 'A bent elbow-shaped wedge of light pointing along +x: c0 main wedge, c1 hot tip and leading edge, c2 trailing bevel.',
  params: { charge: 0.4, open: 1, fold: 0.82 },
  glsl: `float ewSeg(vec2 p, vec2 a, vec2 b, out float t) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * t);
}
float ewSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  if (p_open < 0.05) return vec4(0.0);
  // Keep a wide margin inside the quad so the closing wedge and its glow never clip the quad border.
  vec2 tip = vec2(0.59, 0.0);
  vec2 upper = vec2(-0.50, 0.42 * p_fold);
  vec2 lower = vec2(-0.34, -0.34 * p_fold);

  float t1;
  float t2;
  // Upper arm tapers cleanly into the sharp elbow point; tucked forearm folds beneath at an acute angle.
  float d1 = ewSeg(uv, upper, tip, t1) - mix(0.136, 0.054, t1) * p_open;
  float d2 = ewSeg(uv, tip, lower, t2) - mix(0.054, 0.108, t2) * p_open;

  float d = ewSmin(d1, d2, 0.042 * p_open);

  // Colouring: c2 trailing bevel, c0 luminous wedge body, c1 hot leading elbow tip and inner edge band.
  float tipHot = (1.0 - smoothstep(0.04, 0.56, length(uv - tip)));
  float outerRidge = smoothstep(-0.16, 0.46, uv.x);
  float trail = (1.0 - smoothstep(-0.40, 0.24, uv.x));
  vec3 col = mix(c0, c2, trail * 0.72);
  col = mix(col, c1, clamp(tipHot * (0.56 + 0.42 * p_charge) + outerRidge * 0.22 * p_charge, 0.0, 1.0));

  float a = max(fill(d), EDGE * (0.48 + 0.25 * p_charge) * halo(max(d, 0.0), 0.13));
  float inkD = d * max(1.0, 0.10 / max(0.056 * p_open, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/** A hanging padded striking target on its strap that dents inward on its left face and rebounds elastically. */
export const strikingPad = defineShape({
  name: 'striking-pad',
  about: 'A hanging padded target on its strap: c0 cushion body, c1 dent contact highlight, c2 strap and target band.',
  params: { dent: 0, recoil: 0, glow: 0, open: 1 },
  glsl: `float spSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * t);
}
vec4 shape(vec2 uv) {
  if (p_open < 0.06) return vec4(0.0);
  // Keep a wide margin inside the quad so recoil, top loop and halo never clip the quad border.
  float sc = p_open * 0.76;
  float rec = p_recoil * 0.76;
  float dnt = p_dent * 0.76;
  vec2 padCenter = vec2(rec, -0.06 * 0.76);
  vec2 q = uv - padCenter;

  // Deep smooth Gaussian inward dent on the left striking face at uv.y = 0, with foam compression bulge at the back.
  float ny = uv.y / 0.76;
  float bell = exp(-ny * ny * 9.5);
  float leftMask = smoothstep(0.28 * 0.76, -0.20 * 0.76, q.x);
  float backMask = smoothstep(-0.14 * 0.76, 0.30 * 0.76, q.x);
  vec2 qw = vec2(q.x - dnt * bell * leftMask - dnt * 0.30 * bell * backMask, q.y);

  vec2 b = vec2(0.35, 0.54) * sc;
  float rad = 0.14 * sc;
  vec2 dBox = abs(qw) - (b - vec2(rad));
  float dPad = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0) - rad;

  // Hanging strap anchored at the top ring, swinging smoothly with the pad's recoil.
  vec2 strapTop = vec2(0.0, 0.85 * sc);
  vec2 strapBot = vec2(rec * 0.72, (-0.06 + 0.52) * sc);
  float dStrap = spSeg(uv, strapTop, strapBot) - 0.056 * sc;
  float dLoop = abs(length(uv - vec2(0.0, 0.89 * sc)) - 0.072 * sc) - 0.032 * sc;
  float dRig = min(dStrap, dLoop);
  float d = min(dPad, dRig);

  // Cushion shading: front-to-back foam depth, accent target band and strap, bright compression glow inside the dent.
  float depthShade = mix(1.08, 0.70, smoothstep(-b.x, b.x, qw.x));
  vec3 cushion = clamp(c0 * depthShade, 0.0, 1.0);
  float band = 1.0 - smoothstep(0.095 * sc, 0.14 * sc, abs(uv.y));
  float isRig = step(dRig, dPad + 0.004);
  vec3 col = mix(cushion, c2, max(band * 0.84, isRig));
  // Subtle highlight on the strap/ring so it reads cleanly in neon as well as flat themes.
  col = mix(col, mix(c2, c1, 0.38), isRig * 0.55);

  // Contact dent illumination and curved compression lip along the dented hollow.
  vec2 dentPos = vec2(-b.x + 0.04 * sc, 0.0);
  float dentDist = length(vec2((qw.x - dentPos.x) * 1.05, uv.y * 0.85));
  float dentGlow = smoothstep(0.44 * sc, 0.02, dentDist) * clamp(p_glow, 0.0, 1.0);
  float rimCrease = smoothstep(0.12 * sc, 0.0, abs(qw.x + b.x - 0.03 * sc)) * bell * clamp(abs(p_dent) * 2.8, 0.0, 1.0);
  col = mix(col, c1, clamp(dentGlow * 0.90 + rimCrease * 0.55, 0.0, 1.0));

  float a = max(fill(d), EDGE * (0.28 + 0.32 * clamp(p_glow, 0.0, 1.0)) * halo(max(d, 0.0), 0.14));
  float inkD = d * max(1.0, 0.10 / max(0.045 * sc, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/** A directional cone-shaped shock front bursting forward along +x with a leading arc, echo arc and flank rays. */
export const elbowConeShock = defineShape({
  name: 'elbow-cone-shock',
  about: 'A cone-shaped air shock bursting along +x: c0 leading rim and cone flanks, c1 trailing echo wave, c2 nose crest.',
  params: { radius: 0.6, width: 0.14, angle: 0.95, echo: 0.66 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = EDGE < 0.2 ? 1.5 * px : 0.005;
  if (p_width < minW) return vec4(0.0);

  vec2 p = uv - vec2(-0.26, 0.0);
  float r = length(p);
  float ang = abs(atan(p.y, p.x));
  float halfAng = max(p_angle, 0.08);
  float coneT = clamp(1.0 - ang / halfAng, 0.0, 1.0);
  float taper = smoothstep(0.0, 0.38, coneT);
  float dAng = (ang - halfAng) * max(r, 0.05);

  // Leading curved shock crest inside the cone.
  float w1 = max(p_width * 0.52 * taper, 0.4 * PIXEL * step(0.04, taper));
  float dArc1 = max(abs(r - p_radius) - w1, dAng);

  // Secondary trailing compression arc inside the cone.
  float r2 = p_radius * p_echo;
  float w2 = max(p_width * 0.34 * taper, 0.35 * PIXEL * step(0.06, taper));
  float dArc2 = max(abs(r - r2) - w2, dAng);

  // Bold tapered cone-boundary shock flanks radiating from the contact apex to the leading crest.
  vec2 pm = vec2(p.x, abs(p.y));
  vec2 fDir = vec2(cos(halfAng), sin(halfAng));
  float maxProj = max(0.12, p_radius * 0.96);
  float proj = clamp(dot(pm, fDir), 0.08, maxProj);
  float fFrac = (proj - 0.08) / max(maxProj - 0.08, 0.05);
  float wf = p_width * 0.30 * (1.0 - 0.45 * fFrac);
  float dFlank = length(pm - fDir * proj) - max(wf, 0.4 * PIXEL);

  float d = min(min(dArc1, dArc2), dFlank);

  // Colouring: c0 outer rim & flanks, c1 inner echo arc, c2 hot nose crest.
  float isEcho = step(dArc2, min(dArc1, dFlank) + 0.004);
  float nose = smoothstep(0.50, 1.0, coneT) * smoothstep(p_width * 0.95, 0.0, abs(r - p_radius));
  vec3 col = mix(c0, c1, isEcho * 0.85);
  col = mix(col, c2, clamp(nose * 0.82, 0.0, 1.0));

  float a = max(fill(d), EDGE * 0.55 * halo(max(d, 0.0), p_width * 1.4 + 0.03));
  float inkD = d * max(1.0, 0.11 / max(p_width * 0.5, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
