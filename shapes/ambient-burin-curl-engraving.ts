// Shapes for ambient.burin-curl-engraving: a turned mushroom hardwood burin handle with brass ferrule
// whose grain and highlights visibly roll around its axis, and a faceted lozenge-section steel shank
// with an angled cutting bevel and sliding specular highlight.
import { defineShape } from '../core/define.ts';

/**
 * Classic engraver's mushroom/pear hardwood handle with a turned metallic ferrule collar on its right end.
 * `roll` rotates the wood grain bands, palm-polished specular band, and ferrule notches around the cylinder.
 * `shine` scales the warm palm/lamp reflection; `open` scales cleanly to 0 for flat themes.
 * c0 = hardwood grip body, c1 = brass ferrule & polished rim, c2 = grain contrast & lamp reflection.
 */
export const burinHandle = defineShape({
  name: 'burin-handle',
  about: 'A mushroom-shaped hardwood engraving handle with a brass ferrule whose wood grain visibly rolls as it turns.',
  params: { roll: 0, shine: 1, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float live = step(0.02, op);
  vec2 sz = max(SIZE, vec2(0.01));
  vec2 p = uv * sz / max(op, 0.02);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Handle spans x in [-hx, hx] with generous quad margin so soft halos never clip the quad border.
  float hx = sz.x * 0.76;
  float hy = sz.y * 0.70;
  float tx = clamp((p.x + hx) / max(2.0 * hx, 1e-4), 0.0, 1.0);

  // Classic burin profile: rounded bulb (tx 0..0.42), tapered waist (0.42..0.78), metallic ferrule collar (0.78..1.0).
  float bulb = sqrt(max(1.0 - pow(clamp((0.28 - tx) / 0.28, 0.0, 1.0), 2.0), 0.0));
  float taper = mix(1.0, 0.34, smoothstep(0.26, 0.82, tx));
  float collarStep = mix(1.0, 0.92, smoothstep(0.76, 0.82, tx));
  float halfH = hy * bulb * taper * collarStep;

  // Flat underside characteristic of a real engraving burin grip so it clears the copper plate.
  float flatBottom = -hy * 0.62;
  float topY = halfH;
  float botY = max(-halfH, flatBottom);
  float midY = 0.5 * (topY + botY);
  float spanH = max(0.5 * (topY - botY), 0.01);

  // Smooth signed distance to the turned grip silhouette.
  float dx = abs(p.x) - hx;
  float dy = abs(p.y - midY) - spanH;
  float dBody = max(dx, dy);
  if (dx > 0.0 && dy > 0.0) dBody = length(vec2(dx, dy));
  // Soften the left palm dome slightly into a clean round cap.
  float capR = hy * 0.76;
  float dCap = length(p - vec2(-hx + capR * 0.85, midY * 0.4)) - capR;
  float dShape = tx < 0.22 ? min(dBody, max(dCap, flatBottom - p.y)) : dBody;
  float dNorm = dShape / sz.y;
  float bodyA = fill(dNorm) * live;

  // Cylindrical azimuth coordinate across the grip height so rolling visibly wraps grain around the handle.
  float yn = clamp((p.y - midY) / max(spanH, 1e-4), -0.98, 0.98);
  float cylAng = asin(yn) + p_roll;

  // Hardwood grain ribbons wrapping smoothly around the rolling grip with strong visual contrast.
  float grain1 = 0.5 + 0.5 * sin(cylAng * 3.5 + tx * 2.0);
  float grain2 = 0.5 + 0.5 * sin(cylAng * 8.0 - tx * 1.4);
  float grainMix = smoothstep(0.20, 0.84, grain1 * 0.72 + grain2 * 0.28);
  vec3 wood = mix(mix(c0, INK, 0.28), mix(c0, c2, 0.52), grainMix);

  // Cylindrical shading & palm-rubbed lamp sheen rolling visibly across the curved grip.
  float lampFace = clamp(0.50 + 0.50 * cos(yn * 1.5 - 0.55), 0.0, 1.0);
  float sheenBand = smoothstep(0.72, 0.98, cos(yn * 1.75 - 0.52 + 0.25 * sin(p_roll))) * clamp(0.42 * p_shine, 0.0, 0.80);
  wood = mix(wood * (0.74 + 0.32 * lampFace), c2, sheenBand);

  // Gleaming brass ferrule collar at the right end (tx > 0.71) with rotating grip notches.
  float inFerrule = smoothstep(0.70, 0.73, tx);
  float knurl = 0.5 + 0.5 * cos(cylAng * 5.0);
  vec3 ferruleRgb = mix(mix(c1, c0, 0.22), c1, 0.42 + 0.58 * smoothstep(0.22, 0.84, knurl));
  float ferruleSpec = smoothstep(0.68, 0.96, cos(yn * 1.7 - 0.45)) * clamp(0.48 * p_shine, 0.0, 0.88);
  ferruleRgb = mix(ferruleRgb, c2, ferruleSpec);

  vec3 col = mix(wood, ferruleRgb, inFerrule);

  // Crisp seam ring where hardwood meets brass ferrule.
  float seam = fill((abs(p.x - (-hx + 2.0 * hx * 0.715)) - max(0.020, 0.65 * px * sz.y)) / sz.y);
  col = mix(col, mix(c0, INK, 0.52), seam * 0.76);

  vec3 rgb = inked(col, dNorm);
  float glowA = EDGE * 0.28 * halo(max(dNorm, 0.0), 0.18) * live;
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c1, 0.5), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});

/**
 * A lozenge-section steel engraving shank tapering to an angled diamond cutting bevel at the right tip.
 * `roll` shifts the longitudinal facet ridge across the shank profile and rotates the tip bevel specular.
 * `glintPos` (0..1) slides a tight lamp highlight from the ferrule along the shank to settle on the cutting edge.
 * `shine` scales specular brightness; `open` scales cleanly to 0 for flat themes.
 * c0 = upper lit steel facet, c1 = shaded lower steel facet, c2 = sliding lamp highlight and cutting edge bevel.
 */
export const lozengeShank = defineShape({
  name: 'lozenge-shank',
  about: 'A lozenge-section steel burin shank with a rotating facet ridge, sliding lamp highlight, and bevelled cutting edge.',
  params: { roll: 0, glintPos: 0, shine: 1, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float live = step(0.02, op);
  vec2 sz = max(SIZE, vec2(0.01));
  vec2 p = uv * sz / max(op, 0.02);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Shank spans x in [-hx, hx] with generous quad margin for soft halos and ink outlines.
  float hx = sz.x * 0.86;
  float hy = sz.y * 0.66;
  float tx = clamp((p.x + hx) / max(2.0 * hx, 1e-4), 0.0, 1.0);

  // Subtle lozenge steel profile: sturdy tang entering ferrule, broad lozenge blade, crisp angled bevel cut at tip.
  float bladeH = hy * mix(0.72, 1.0, smoothstep(0.0, 0.30, tx)) * mix(1.0, 0.90, smoothstep(0.65, 0.82, tx));
  // Diagonal cutting bevel slices cleanly from top-left (tx=0.76, +bladeH) down to the sharp cutting point (tx=1.0, -bladeH*0.58).
  float tipT = clamp((tx - 0.76) / 0.24, 0.0, 1.0);
  float bevelTop = mix(bladeH, -bladeH * 0.56, tipT);
  float topY = tx > 0.76 ? bevelTop : bladeH;
  float botY = -bladeH * mix(0.72, 0.60, tipT);
  float midY = 0.5 * (topY + botY);
  float halfH = max(0.5 * (topY - botY), 0.01);

  float dx = abs(p.x) - hx;
  float dy = abs(p.y - midY) - halfH;
  float dBar = max(dx, dy);
  if (dx > 0.0 && dy > 0.0) dBar = length(vec2(dx, dy));
  float dNorm = dBar / sz.y;
  float bodyA = fill(dNorm) * live;

  // Longitudinal lozenge facet ridge shifts vertically as the handle rolls the steel point to a new angle.
  float ridgeShift = sin(p_roll) * 0.56;
  float yn = clamp((p.y - midY) / max(halfH, 1e-4), -1.0, 1.0);
  float aboveRidge = smoothstep(ridgeShift - 0.10, ridgeShift + 0.10, yn);
  // Strong contrast between lit upper facet and shaded lower facet so rotation reads clearly in every theme.
  float tiltLight = 0.5 + 0.5 * cos(p_roll - 0.60);
  vec3 upperFacet = mix(c0, mix(c0, c2, 0.42), tiltLight);
  vec3 lowerFacet = mix(c1, c0, 0.18 * (1.0 - tiltLight));
  vec3 steel = mix(lowerFacet, upperFacet, aboveRidge);

  // Crisp bright centre ridge line along the steel shank.
  float ridgeDist = abs(yn - ridgeShift) * halfH;
  float ridgeLine = fill((ridgeDist - max(0.020, 0.65 * px * sz.y)) / sz.y) * step(tx, 0.80);
  steel = mix(steel, c2, ridgeLine * clamp(0.58 * p_shine, 0.0, 0.92));

  // Sliding lamp highlight travelling from ferrule (0) to the cutting edge (0.94).
  float shineAmt = clamp(p_shine, 0.0, 2.2);
  float slideDist = abs(tx - p_glintPos);
  float slideBand = exp(-slideDist * slideDist * 30.0) * (1.0 - smoothstep(0.0, 0.78, abs(yn - ridgeShift * 0.65))) * clamp(0.78 * shineAmt, 0.0, 1.0);
  steel = mix(steel, c2, slideBand);

  // Bevelled cutting face at the tip (tx > 0.76): catches the lamp brightly once the highlight settles there.
  float inBevel = smoothstep(0.75, 0.80, tx);
  float settled = smoothstep(0.65, 0.93, p_glintPos);
  float bevelGleam = inBevel * mix(0.36, 0.98, settled) * clamp(0.58 + 0.36 * shineAmt, 0.0, 1.0);
  steel = mix(steel, c2, bevelGleam);

  // Scale ink distance slightly near the slender tip so the cutting point keeps its bright colour.
  float inkScale = max(1.0, 0.15 / max(halfH / sz.y, 0.02));
  vec3 rgb = inked(steel, dNorm * inkScale);
  float glowA = EDGE * (0.28 + 0.42 * settled * inBevel) * clamp(0.5 + 0.3 * shineAmt, 0.0, 1.0) * halo(max(dNorm, 0.0), 0.20) * live;
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c2, 0.55), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});
