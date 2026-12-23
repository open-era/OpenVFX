// Custom shapes for tech.insulation-curl-strip: a horizontal insulated cable whose outer PVC jacket peels rightward
// to reveal a gleaming braided metallic core, plus a pair of bevelled bench stripper jaws clamping the cut line.
import { defineShape } from '../core/define.ts';

const ROUND_BOX_GLSL = `
float icsRoundBox(vec2 p, vec2 b, float r) {
  vec2 k = abs(p) - b + r;
  return length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - r;
}`;

export const wireCable = defineShape({
  name: 'wire-cable',
  about:
    'A horizontal insulated cable: c0 glossy PVC outer jacket to the left of the cut line and ahead of the sliding peel, ' +
    'c2 gleaming twisted bare metallic core revealed in between, and c1 deep cylindrical shading and strand grooves.',
  params: {
    /** Half-thickness of the outer PVC jacket in vertical uv units (leaves >= 0.35 vertical margin). */
    thick: 0.32,
    /** Cut line x coordinate in isotropic q.x coordinates. */
    cutX: -0.65,
    /** Current peel front x coordinate in isotropic q.x coordinates (travels rightward from cutX to cable end). */
    peelX: -0.65,
    /** Sweeping lamp sheen position along isotropic q.x across the bared core. */
    sheenX: 0,
    /** 1 for flat themes (crisp opaque shading, no soft halo); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ROUND_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float asp = max(ASPECT, 1.0);
  vec2 q = vec2(uv.x * asp, uv.y);
  // Generous quad margin (>= 0.34 in isotropic uv units) so soft glows and ink outlines never clip.
  float halfLen = asp - 0.34;
  float jR = clamp(p_thick, 0.16, 0.48);
  float cR = max(jR * 0.58, 0.90 * PIXEL);

  // Outer jacket covers left of p_cutX AND right of p_peelX (until peelX passes the right end).
  float dLeftJacket = icsRoundBox(
    q - vec2(0.5 * (-halfLen + p_cutX), 0.0),
    vec2(max(0.06, 0.5 * (p_cutX + halfLen)), jR),
    min(0.09, jR * 0.42)
  );
  float rightSpan = max(0.0, halfLen - p_peelX);
  float dRightJacket = rightSpan > 0.05
    ? icsRoundBox(
        q - vec2(0.5 * (p_peelX + halfLen), 0.0),
        vec2(0.5 * rightSpan, jR),
        min(0.09, jR * 0.42)
      )
    : 1e4;
  float dJacket = min(dLeftJacket, dRightJacket);

  // Bare stranded metallic core spans the entire length underneath (visible wherever jacket has peeled away).
  float dCore = icsRoundBox(q, vec2(halfLen - 0.02, cR), min(0.06, cR * 0.45));

  float jacketA = fillw(dJacket, 0.35);
  float coreA = fillw(dCore, 0.35);
  float dUnion = min(dJacket, dCore);
  float bodyA = max(jacketA, coreA);

  // Cylindrical shading across the glossy PVC jacket (c0 primary with c1 underside shadow and bright upper specular).
  float jNormY = clamp(q.y / max(jR, 1e-3), -1.0, 1.0);
  float jGloss = mix(
    exp(-pow(abs((jNormY - 0.42) * 3.0), 2.0)),
    step(0.26, jNormY) * step(jNormY, 0.66),
    S
  );
  vec3 jacketCol = mix(c1 * 0.68, c0, smoothstep(-0.85, 0.25, jNormY));
  jacketCol = mix(jacketCol, c0 * 1.24 + c2 * 0.16, jGloss * 0.65);

  // Crisp cut lip bevel right at p_cutX and p_peelX so the scored incision reads clearly.
  float cutLip = max(
    stroke(q.x - p_cutX, max(0.036, 0.75 * PIXEL)),
    step(0.05, rightSpan) * stroke(q.x - p_peelX, max(0.036, 0.75 * PIXEL))
  );
  jacketCol = mix(jacketCol, c1 * 0.50, cutLip * 0.72);

  // Bare stranded metallic conductor in gleaming c2 (accent), with twisted diagonal strand ridges & moving lamp sheen.
  float cNormY = clamp(q.y / max(cR, 1e-3), -1.0, 1.0);
  float strand = 0.5 + 0.5 * sin(q.x * 14.0 + q.y * 20.0);
  float strandShade = mix(0.72 + 0.28 * strand, 0.78 + 0.22 * step(0.45, strand), S);
  float sheenBand = exp(-pow(abs((q.x - p_sheenX) * 1.8), 2.0));
  vec3 coreCol = mix(c1 * 0.70, c2 * strandShade, smoothstep(-0.9, 0.25, cNormY));
  coreCol = mix(coreCol, c2 * 1.32 + c0 * 0.26, clamp(sheenBand * 0.68 + (1.0 - abs(cNormY - 0.35)) * 0.25, 0.0, 1.0));

  // Jacket sits over the bare core wherever intact.
  vec3 rgb = mix(coreCol, jacketCol, jacketA);

  float inkD = dUnion * max(1.0, 0.09 / max(cR, 0.055));
  float haloA = (1.0 - S) * EDGE * 0.32 * halo(max(dUnion, 0.0), 0.16);
  float a = max(bodyA, haloA);
  vec3 outRgb = mix(mix(c2, c0, jacketA), inked(rgb, inkD), bodyA);
  return vec4(outRgb, clamp(a, 0.0, 1.0));
}`,
});

export const stripperJaws = defineShape({
  name: 'stripper-jaws',
  about:
    'A pair of bevelled bench wire-stripper jaws clamping above and below the cable cut line: ' +
    'c1 machined steel body, c0 sharp cutting bevels, and c2 calibrated gauge notch ticks.',
  params: {
    /** Vertical half-gap between upper and lower jaw tips in uv units (shrinks as jaws bite down). */
    gap: 0.12,
    /** Semi-circular wire gauge notch radius cut into each jaw tip. */
    notch: 0.13,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ROUND_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  // Symmetric upper and lower steel jaw cheeks around y = 0, staying well inside +-0.72 so halos never clip.
  vec2 p = vec2(uv.x, abs(uv.y));
  float tipY = clamp(p_gap, 0.04, 0.32);
  float jawH = 0.26;
  float jawW = 0.34;

  // Tapered steel jaw profile: narrower bevelled cutting nose near the wire, wider shoulder away from it.
  float tY = clamp((p.y - tipY) / max(jawH * 2.0, 0.1), 0.0, 1.0);
  float localW = mix(jawW * 0.68, jawW * 1.12, tY);
  float dJaw = icsRoundBox(vec2(p.x, p.y - (tipY + jawH)), vec2(localW, jawH), 0.055);

  // Semicircular wire-stripping U-notch carved into the jaw tip at (0, tipY) to clear the copper core.
  float dNotch = length(vec2(p.x, p.y - tipY)) - p_notch;
  float d = max(dJaw, -dNotch);
  float body = fillw(d, 0.35);

  // Machined steel body in c1 (secondary), gleaming bevelled cutting edge in c0 (primary).
  float nearTip = 1.0 - smoothstep(0.0, 0.15, p.y - tipY);
  float nearEdge = 1.0 - smoothstep(0.0, max(0.068, 1.0 * PIXEL), -d);
  vec3 steel = c1 * mix(0.72, 1.08, tY);
  vec3 rgb = mix(steel, c0 * 1.14, clamp(max(nearTip * 0.85, nearEdge * 0.72), 0.0, 1.0));

  // Crisp calibrated gauge-mark stripe in c2 (accent) stamped across each jaw cheek.
  float dMark = icsRoundBox(vec2(p.x, p.y - (tipY + jawH * 1.15)), vec2(localW * 0.54, max(0.038, 0.8 * PIXEL)), 0.016);
  rgb = mix(rgb, c2, fillw(dMark, 0.25) * 0.95);

  // Pivot rivet dot on the jaw shoulder in c0.
  float dRivet = length(vec2(p.x, p.y - (tipY + jawH * 1.62))) - max(0.044, 0.8 * PIXEL);
  rgb = mix(rgb, c0, fillw(dRivet, 0.22) * 0.92 * step(PIXEL, 0.1));

  float haloA = (1.0 - S) * EDGE * 0.32 * halo(max(d, 0.0), 0.15);
  float a = max(body, haloA);
  vec3 outRgb = mix(c0, inked(rgb, d), body);
  return vec4(outRgb, clamp(a, 0.0, 1.0));
}`,
});
