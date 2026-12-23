// An upright crescent of blade light pointing along +x, built from two exact intersecting circles where the inner
// carved circle is always wider than the outer circle so the horns stay open and razor-sharp at any thickness.
import { defineShape } from '../core/define.ts';

/**
 * Solid extruded concave crescent outline matching `crescentBlade` at `scale = 0.86`.
 * Uses `extrude` (not `custom`) so flat WebGL2 hosts draw the true concave crescent
 * silhouette instead of a convex hull. Local axes are [right, away, up].
 */
export function crescentBladeExtrude(
  thick: number,
  sweep = 0.05,
  opts?: { edgeOnly?: boolean; depthScale?: number },
): { kind: 'extrude'; outline: [number, number][]; depth: number; bevel: number } {
  const s = 0.86;
  const edgeOnly = opts?.edgeOnly === true;
  const clampedThick = Math.max(0.06, Math.min(0.56, thick));
  const clampedSweep = Math.max(0.02, Math.min(0.25, sweep));
  const bodyThick = edgeOnly ? Math.max(0.05, clampedThick * 0.44) : clampedThick;
  const thickS = bodyThick * s;

  const r1 = 0.78 * s * (edgeOnly ? 1.018 : 1);
  const cx1 = -0.36 * s;
  const r2 = r1 * (1 + clampedSweep);
  const cx2 = cx1 + r1 - thickS - r2;

  const dc = Math.max(cx1 - cx2, 1e-4);
  const dxH = (r1 * r1 - r2 * r2 + dc * dc) / (-2 * dc);
  const xH = cx1 + dxH;
  const yH = Math.sqrt(Math.max(r1 * r1 - dxH * dxH, 0.01));

  const a1 = Math.atan2(yH, xH - cx1);
  const a2 = Math.atan2(yH, xH - cx2);

  const steps = edgeOnly ? 14 : 16;
  const outline: [number, number][] = [[xH, -yH]];
  for (let i = 1; i < steps; i++) {
    const u = (i / steps) * 2 - 1;
    const ang1 = u * a1;
    outline.push([cx1 + r1 * Math.cos(ang1), r1 * Math.sin(ang1)]);
  }
  outline.push([xH, yH]);
  for (let i = steps - 1; i >= 1; i--) {
    const u = (i / steps) * 2 - 1;
    const ang2 = u * a2;
    outline.push([cx2 + r2 * Math.cos(ang2), r2 * Math.sin(ang2)]);
  }

  const baseDepth = (0.24 + 0.62 * clampedThick) * s;
  const depth = Math.max(0.08, baseDepth * (opts?.depthScale ?? (edgeOnly ? 1.38 : 1)));
  return { kind: 'extrude', outline, depth, bevel: 0 };
}

/**
 * A crescent blade bowed toward +x: c0 main blade body, c1 trailing bevel and horn aura, c2 hot leading edge.
 * On flat themes (bloom 0) it stays solid with banded cel/pixel shading and closes by shrinking `scale` or `thick` to 0.
 */
export const crescentBlade = defineShape({
  name: 'crescent-blade',
  about: 'An upright sword-wave crescent bowed toward +x: c2 razor leading edge, c0 blade body, c1 rear bevel and horns.',
  params: { scale: 0.86, thick: 0.3, sweep: 0.05, bloom: 1, flare: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(p_scale, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float thickS = clamp(p_thick, 0.04, 0.56) * s;
  float shown = step(0.03, s) * step(0.45 * px, thickS * 0.5);

  // Outer convex cutting edge circle shifted slightly left so the concave back meets the origin's wake trail.
  // Inner carved circle always has a larger radius than r1, guaranteeing open sharp horns and never closing into a ring.
  float r1 = 0.78 * s;
  float cx1 = -0.36 * s;
  float r2 = r1 * (1.0 + clamp(p_sweep, 0.02, 0.25));
  float cx2 = cx1 + r1 - thickS - r2;

  float d1 = length(uv - vec2(cx1, 0.0)) - r1;
  float d2 = r2 - length(uv - vec2(cx2, 0.0));
  float d = max(d1, d2);

  // Exact horn position where the two circles meet, for smooth horn shading and open-crescent halo falloff.
  float dc = max(cx1 - cx2, 1e-4);
  float dxH = (r1 * r1 - r2 * r2 + dc * dc) / (-2.0 * dc);
  float xH = cx1 + dxH;
  float yH = sqrt(max(r1 * r1 - dxH * dxH, 0.01));

  float bodyA = fill(d) * shown;
  float rQuad = length(uv);
  float openMask = smoothstep(xH - 0.16 * s, xH + 0.08 * s, uv.x);
  float haloA = EDGE * p_bloom * 0.72 * halo(max(d, 0.0), 0.16 * s + 0.05) * (1.0 - smoothstep(0.86, 1.0, rQuad)) * openMask * shown;
  float cover = max(bodyA, haloA);

  // Position across the crescent thickness: 0 at trailing concave edge, 1 at razor leading cutting edge.
  float lead = clamp(-d2 / max(-d1 - d2, 0.001), 0.0, 1.0);
  float tip = clamp(abs(uv.y) / max(yH, 0.01), 0.0, 1.0);

  // Colour bands: c1 (accent) along the rear bevel and horns, c0 (primary) through the body, c2 (core) on the cutting edge.
  float rearMask = EDGE > 0.2 ? (1.0 - smoothstep(0.08, 0.55, lead)) : step(lead, 0.38);
  float edgeMask = EDGE > 0.2 ? smoothstep(0.58, 0.94, lead) : step(0.72, lead);
  vec3 bladeCol = mix(c0, c1, clamp(rearMask * 0.88 + tip * 0.35 * (1.0 - edgeMask), 0.0, 1.0));
  bladeCol = mix(bladeCol, c2, clamp(edgeMask * (0.82 + 0.18 * EDGE) + p_flare * 0.55, 0.0, 1.0));

  float inkD = d * max(1.0, 0.12 / max(thickS * 0.5, 1e-4));
  vec3 solidRgb = inked(bladeCol, inkD);
  vec3 haloRgb = mix(c0, c1, clamp(0.45 + 0.4 * tip - 0.3 * lead, 0.0, 1.0));
  haloRgb = mix(haloRgb, c2, clamp(edgeMask * 0.5, 0.0, 1.0));
  vec3 finalRgb = mix(haloRgb, solidRgb, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
