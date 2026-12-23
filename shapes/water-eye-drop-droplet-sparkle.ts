// Shapes for water.eye-drop-droplet-sparkle: a curved glass thimble rim with a pendant meniscus,
// a clear refractive falling bead, a focused optical lens caustic, and a convex glass-bead scene warp.
import { defineShape } from '../core/define.ts';

/** Curved glass thimble rim at the top with a hanging liquid meniscus that swells and snaps back on pinch-off. */
export const glassThimbleRim = defineShape({
  name: 'glass-thimble-rim',
  about: 'A curved glass thimble rim with a glossy upper lip and a pendant liquid meniscus that swells and pinches off.',
  params: { bend: 0.34, meniscus: 0.5, tint: 0.55, thick: 0.14, gleam: 0.75 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);

  // Compact curved glass thimble rim: arches upward at the sides like the lower lip of a small glass thimble.
  float x = clamp(uv.x, -0.76, 0.76);
  float xNorm = x / 0.76;
  float curveY = 0.08 + p_bend * (xNorm * xNorm) - 0.14;
  vec2 rimPt = vec2(x, curveY);
  float taper = (1.0 - smoothstep(0.25, 0.82, abs(uv.x)));
  float rimW = max(p_thick * (0.48 + 0.52 * taper), PIXEL * 0.75);
  float dRim = length(uv - rimPt) - rimW;

  // Faint upper glass thimble wall hint (a clean concentric inner rim curve above the lip).
  float xTop = clamp(uv.x, -0.62, 0.62);
  float topNorm = xTop / 0.62;
  float topY = curveY + 0.22 + 0.06 * topNorm * topNorm;
  float dTop = length(uv - vec2(xTop, topY)) - max(rimW * 0.42, PIXEL * 0.65);

  // Hanging liquid meniscus beneath the centre of the rim: stretches smoothly as the drop gathers.
  float m = clamp(p_meniscus, 0.0, 1.0);
  float lobeY = curveY - rimW * 0.35 - m * 0.48;
  vec2 mq = vec2(uv.x / max(0.16 + 0.14 * m, 0.08), (uv.y - lobeY) / max(0.14 + 0.32 * m, 0.08));
  float dMen = (length(mq) - 1.0) * (0.14 + 0.2 * m);
  dMen = mix(1.0, dMen, smoothstep(0.02, 0.12, m));

  // Smooth surface-tension union between the rim lip and the pendant meniscus.
  float k = 0.15;
  float h = clamp(0.5 + 0.5 * (dMen - dRim) / k, 0.0, 1.0);
  float dBody = mix(dMen, dRim, h) - k * h * (1.0 - h);
  float d = min(dBody, dTop);

  // Colour balance across c0 (secondary glass), c1 (primary edge), c2 (accent specular glint).
  float coolMix = clamp(0.18 + 0.68 * p_tint, 0.0, 1.0);
  float rimShade = smoothstep(-0.32, 0.36, uv.y - curveY);
  vec3 glassCol = mix(c0, c1, clamp(rimShade * (1.0 - 0.55 * coolMix) + (1.0 - coolMix) * 0.48, 0.0, 1.0));

  // Crisp glossy specular streak along the left shoulder of the curved thimble rim.
  float dLip = length(uv - vec2(clamp(uv.x, -0.58, 0.16), curveY + rimW * 0.28)) - rimW * 0.46;
  float lipMask = fillw(dLip, 0.24);
  glassCol = mix(glassCol, c2, lipMask * clamp(0.52 + 0.46 * p_gleam, 0.0, 1.0));

  // Bright meniscus tip catch-light where the bead pinches off.
  float tipMask = fillw(length(uv - vec2(0.0, lobeY - 0.04 * m)) - (0.07 + 0.07 * m), 0.2) * smoothstep(0.15, 0.55, m);
  glassCol = mix(glassCol, mix(c1, c2, 0.7), tipMask * 0.85);

  float body = fill(dBody);
  float topCov = fillw(dTop, 0.32) * (soft > 0.2 ? 0.62 : 1.0);
  float solidCov = max(body, topCov);
  float glowA = soft * 0.4 * halo(max(dBody, 0.0), 0.24);
  float a = max(solidCov, glowA);
  vec3 col = body > 0.01 ? inked(glassCol, dBody) : (topCov > 0.01 ? mix(c0, c2, 0.55) : mix(c0, c2, 0.45));
  return vec4(col, a);
}`,
});

/** Clear falling glass/water bead with a true refractive lower caustic crescent and crisp specular window highlight. */
export const lensBead = defineShape({
  name: 'lens-bead',
  about: 'A clear falling teardrop bead that bends light into a luminous lower caustic crescent and crisp upper specular highlight.',
  params: { stretch: 0.26, tint: 0.55, lens: 0.7, gleam: 0.85, scale: 0.8 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float sc = max(p_scale, 0.05);
  vec2 p = uv / sc;

  // Organic teardrop silhouette: tapers smoothly at top when stretched on detach, tightens into a crisp bead as speed builds.
  float st = clamp(p_stretch, 0.0, 0.85);
  float topT = clamp((p.y + 0.12) / 1.12, 0.0, 1.0);
  float pinch = 1.0 - st * 0.46 * topT * topT;
  vec2 q = vec2(p.x / max(pinch, 0.35), p.y / (1.0 + st * 0.4));
  float r = length(q);
  float d = (r - 0.82) * sc;

  // Fresnel rim and cool translucent glass body shading (c0 primary, c1 secondary driven by tint).
  float fresnel = smoothstep(0.3, 0.82, r);
  float cool = clamp(p_tint, 0.0, 1.0);
  float vert = clamp(0.55 - q.y * 0.65, 0.0, 1.0);
  vec3 baseCol = mix(c0, c1, clamp(0.16 + cool * 0.68 * vert + 0.22 * cool, 0.0, 1.0));
  vec3 rimCol = mix(c1, c0, clamp(0.75 - 0.52 * cool, 0.0, 1.0));
  vec3 rgb = mix(baseCol, rimCol, fresnel * 0.65);

  // True convex-lens caustic crescent (lune) nestled along the lower inner belly of the bead:
  // formed by the region inside the lower belly circle and outside a slightly higher shifted inner circle.
  float dOuterBelly = length(q - vec2(0.0, -0.06)) - 0.72;
  float dInnerCut = 0.64 - length(q - vec2(-0.04, 0.16 + 0.06 * clamp(p_lens, 0.0, 1.4)));
  float dCrescent = max(dOuterBelly, dInnerCut);
  float caustic = fillw(dCrescent * sc, 0.26) * (1.0 - smoothstep(-0.22, 0.08, q.y));
  rgb = mix(rgb, c2, caustic * clamp(0.62 + 0.34 * p_lens, 0.0, 1.0));

  // Crisp upper-left curved specular window reflection.
  vec2 sq = rot2(0.54) * (q - vec2(-0.27, 0.27));
  float dSpec = length(vec2(sq.x * 1.05, sq.y * 2.15)) - 0.18;
  float spec = fillw(dSpec * sc, 0.16);
  rgb = mix(rgb, mix(c2, c0, 0.2), spec * clamp(0.55 + 0.45 * p_gleam, 0.0, 1.0));

  // Tiny secondary pinpoint gleam opposite the main window highlight.
  float dPin = length(q - vec2(0.28, -0.34)) - 0.075;
  float pin = fillw(dPin * sc, 0.14);
  rgb = mix(rgb, c2, pin * 0.85 * clamp(p_gleam, 0.0, 1.0));

  float body = fill(d);
  // Crystal clarity in soft themes; completely solid in flat themes (no grey ghosts or pixel checkerboards).
  float crystal = mix(1.0, clamp(0.78 + 0.22 * max(fresnel, max(caustic, spec)), 0.0, 1.0), soft);
  float outerHalo = soft * 0.46 * clamp(p_lens, 0.0, 1.4) * halo(max(d, 0.0), 0.28);
  float a = max(body * crystal, outerHalo);
  vec3 outCol = body > 0.01 ? inked(rgb, d) : mix(c0, c2, 0.55);
  return vec4(outCol, a);
}`,
});

/** Optical light-bending lens caustic: focused lower refraction crescent arc and crisp 4-point star glint. */
export const lensCaustic = defineShape({
  name: 'lens-caustic',
  about: 'A focused optical lens caustic arc and crisp 4-point sparkle glint riding around a clear falling bead.',
  params: { radius: 0.68, ringW: 0.085, rays: 0.78, tint: 0.55, spin: 0.0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float r = length(uv);
  float w = max(p_ringW, PIXEL * 0.85);

  // Two opposing optical refraction arcs (brighter focused caustic arc below, delicate counter-arc above)
  // rather than a heavy closed wireframe circle that would turn all-ink in toon.
  float dCircle = abs(r - p_radius) - w * 0.5;
  float ang = atan(uv.y, uv.x);
  // Lower focal arc centred at -PI/2, upper sheen arc centred at +PI/2.
  float lowerArc = (1.0 - smoothstep(-0.38, 0.18, sin(ang)));
  float upperArc = smoothstep(0.58, 0.88, sin(ang));
  float arcMask = max(lowerArc, upperArc * 0.85);
  float arcCov = fillw(dCircle, 0.3) * step(0.15, arcMask);
  // Taper arc ends smoothly in soft themes while staying crisp in flat themes.
  arcCov *= mix(1.0, arcMask, soft);

  // Crisp 4-point refractive caustic star glint slightly offset to the bead's bright specular shoulder.
  vec2 starCenter = vec2(-0.22, 0.22);
  vec2 q = rot2(p_spin) * (uv - starCenter);
  vec2 aq = abs(q);
  float raySpan = max(0.08, p_rays * 0.72);
  float starE = sqrt(aq.x / raySpan) + sqrt(aq.y / raySpan);
  float dStar = (starE * starE - 1.0) * 0.24 * raySpan;
  float starCov = fillw(dStar, 0.2) * smoothstep(0.05, 0.16, p_rays);

  // Secondary smaller diagonal glint at the lower caustic focal point.
  vec2 q2 = rot2(p_spin + 0.7854) * (uv - vec2(0.18, -0.44));
  vec2 aq2 = abs(q2);
  float span2 = max(0.05, p_rays * 0.36);
  float e2 = sqrt(aq2.x / span2) + sqrt(aq2.y / span2);
  float dStar2 = (e2 * e2 - 1.0) * 0.26 * span2;
  float star2Cov = fillw(dStar2, 0.2) * smoothstep(0.12, 0.28, p_rays);

  float solidCov = max(arcCov, max(starCov, star2Cov));
  float glowA = soft * (
    0.5 * halo(max(dCircle, 0.0), 0.24) * (0.45 + 0.55 * lowerArc) +
    0.45 * halo(max(dStar, 0.0), 0.2) +
    0.35 * halo(max(dStar2, 0.0), 0.16)
  );
  float a = max(solidCov, glowA);

  // Colour split: c0 accent on the caustic stars & focused lower arc, c1 secondary on cool rim arc, c2 primary glint core.
  float cool = clamp(p_tint, 0.0, 1.0);
  vec3 arcCol = mix(c1, c0, clamp(lowerArc * (0.95 - 0.35 * cool) + 0.15, 0.0, 1.0));
  vec3 starCol = mix(c0, c2, (1.0 - smoothstep(0.0, 0.45, length(uv - starCenter))));
  vec3 rgb = mix(arcCol, starCol, clamp(max(starCov, star2Cov), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/** Convex glass-bead scene warp: bends the background picture behind the falling bead into a small lens. */
export const beadLensWarp = defineShape({
  name: 'bead-lens-warp',
  about: 'A small convex glass lens that magnifies and bends the picture behind the falling bead.',
  params: { offsetY: 0.0, radius: 0.65, strength: 0.15 },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001) - vec2(0.0, p_offsetY);
  float rad = max(p_radius, 0.001);
  float r = length(q) / rad;
  if (r >= 1.0) return vec2(0.0);
  float dome = 1.0 - r * r;
  // Convex magnification: pulls samples slightly inward toward the lens centre so the backdrop bulges.
  return -q * dome * dome * p_strength * UNIT * 0.5;
}`,
});
