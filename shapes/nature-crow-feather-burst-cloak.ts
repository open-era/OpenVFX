// Custom shapes for nature.crow-feather-burst-cloak: a flaring draped spell-caster bell sleeve
// cuff opening toward +x, and a radial fan of overlapping glossy crow feathers bursting outward.
import { defineShape } from '../core/define.ts';

/**
 * Flaring spell-caster cloak sleeve cuff opening toward +x:
 * - c0 (`primary`): glossy iridescent outer cuff sheen and burst aperture glow
 * - c1 (`secondary`): draped heavy cloak cloth body and shadow folds
 * - c2 (`accent`): embroidered cuff trim band and scalloped spell-hem edge
 */
export const cloakSleeveFlare = defineShape({
  name: 'cloak-sleeve-flare',
  about:
    'A flaring spell-caster bell sleeve cuff opening toward +x: c1 draped cloth, c0 glossy sheen and aperture glow, c2 embroidered cuff trim.',
  params: { open: 0.85, sheen: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.015) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  // Asymmetric fantasy bell sleeve: fitted upper forearm seam, dramatic weighted lower cloth drape!
  float xMin = -0.82;
  float xMax = mix(-0.14, 0.34, op);
  float t = clamp((uv.x - xMin) / max(xMax - xMin, 0.05), 0.0, 1.0);

  float scallop = sin(uv.y * 13.0 + op * 3.0) * 0.028 * smoothstep(0.55, 1.0, t);
  float yTop = mix(0.22, 0.40 * (0.55 + 0.45 * op), pow(t, 1.15));
  float yBot = -mix(0.16, 0.78 * (0.42 + 0.58 * op), pow(t, 1.30));
  float midY = 0.5 * (yTop + yBot);
  float halfH = max(0.5 * (yTop - yBot), 0.08);

  // Curved open cuff rim arcs gracefully outward at xMax, draping slightly forward at the lower tip.
  float ny = (uv.y - midY) / halfH;
  float rimCurve = xMax - 0.14 * (ny * ny) + 0.08 * (1.0 - smoothstep(-1.0, 0.0, ny)) * op + scallop;
  float dVert = max(uv.y - yTop, yBot - uv.y);
  float dSleeve = max(max(xMin - uv.x, uv.x - rimCurve), dVert);
  float sleeveMask = fillw(dSleeve, 0.38);

  // Glossy open bell-mouth ellipse facing +x where the crow feathers burst forth.
  vec2 mouthC = vec2(xMax - 0.04, midY);
  vec2 mouthQ = vec2((uv.x - mouthC.x) / max(0.15 * op, 0.03), (uv.y - mouthC.y) / max(halfH * 0.86, 0.06));
  float dMouth = (length(mouthQ) - 1.0) * 0.14;
  float mouthMask = fillw(dMouth, 0.35) * step(0.16, op);

  // Draped diagonal cloth pleats flowing from wrist down into the flared lower hem.
  float foldWave = 0.5 + 0.5 * sin((ny * 5.2 - t * 2.2) * 2.4);
  float foldShade = mix(foldWave, step(0.46, foldWave), flatMode);
  vec3 clothRgb = mix(c1 * 0.72, mix(c1 * 1.05, c0 * 0.92, 0.34 * p_sheen), foldShade);

  // Glossy iridescent sheen sweep across the outer bell flare (strongly shows primary c0).
  float sheenBand = 1.0 - smoothstep(0.0, 0.16, abs(t - (0.34 + 0.44 * p_sheen)) - 0.13);
  clothRgb = mix(clothRgb, c0 * 1.12, mix(sheenBand * 0.76, step(0.45, sheenBand) * 0.86, flatMode));

  // Embroidered decorative trim band hugging the draped cuff rim (strongly shows accent c2).
  float dRim = abs(uv.x - (rimCurve - 0.095));
  float trimBand = (1.0 - smoothstep(0.0, 0.022, dRim - 0.052)) * step(0.38, t);
  float trimMask = mix(trimBand, step(0.45, trimBand), flatMode);
  clothRgb = mix(clothRgb, c2 * (0.96 + 0.14 * foldShade), trimMask);

  // Luminous burst confined cleanly to the open cuff mouth (never bleeds above/below the sleeve rim).
  float mouthCore = clamp(1.0 - length(mouthQ), 0.0, 1.0);
  vec3 mouthRgb = mix(c0 * 0.88, c2 * 1.12, pow(mouthCore, 1.4));
  float mouthClip = smoothstep(halfH * 1.04, halfH * 0.68, abs(uv.y - midY)) * smoothstep(-0.08, 0.10, uv.x - (xMax - 0.16));
  float mouthGlow = halo(max(dMouth, 0.0), 0.18 * op) * op * mouthClip * (1.0 - flatMode);

  float solidA = max(sleeveMask, mouthMask);
  vec3 rgb = mix(clothRgb, mouthRgb, mouthMask);
  rgb = inked(rgb, min(dSleeve, dMouth));
  if (solidA < 0.01) rgb = mix(c0, c2, 0.45);

  float a = clamp(solidA + mouthGlow * 0.48, 0.0, 1.0);
  a = mix(a, step(0.5, solidA), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * Radial fan of overlapping glossy crow feathers bursting outward in a wide arc (+x):
 * - c0 (`primary`): main glossy feather vanes
 * - c1 (`secondary`): deeper under-plumage and vane edges
 * - c2 (`accent`): iridescent sheen across the barbs and bright central quill spines
 */
export const featherFanBurst = defineShape({
  name: 'feather-fan-burst',
  about:
    'A fanning arc of overlapping glossy crow feathers: c0 feather vanes, c1 shaded under-plumes, c2 iridescent sheen and central quill spines.',
  params: { reach: 0.7, spread: 1.55, open: 1, sheen: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  float reach = clamp(p_reach, 0.0, 0.84);
  if (open <= 0.015 || reach <= 0.04) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  // Shift origin slightly left so the forward (+x) feather fan fills the quad richly.
  vec2 p = uv + vec2(0.32, 0.0);
  float r = length(p);
  float ang = atan(p.y, p.x);

  // Clamp to the active fan cone [-halfSpread .. +halfSpread] around +x.
  float halfSpread = clamp(p_spread * 0.5, 0.25, 1.35);
  float fanPos = ang / max(halfSpread, 0.01);

  // Seven distinct overlapping feather blades across the fan arc.
  float blades = 7.0;
  float idx = floor((fanPos * 0.5 + 0.5) * blades);
  float inFan = step(0.0, idx) * step(idx, blades - 0.5);
  float bladeCenter = ((idx + 0.5) / blades - 0.5) * 2.0 * halfSpread;

  // Local feather coordinates along the blade's length (along) and across its vane (across).
  float ca = cos(-bladeCenter);
  float sa = sin(-bladeCenter);
  vec2 q = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);

  // Slight natural length variation per feather (longest near centre of the fan).
  float edgeTaper = 1.0 - 0.22 * pow(abs((idx + 0.5) / blades - 0.5) * 2.0, 1.6);
  float innerR = mix(0.04, 0.34, 1.0 - open) * edgeTaper;
  float outerR = reach * 1.18 * edgeTaper;
  float fLen = max(outerR - innerR, 0.08);
  float uLen = (q.x - innerR) / fLen;

  // Sleek pointed crow-feather vane profile: narrow quill base, broad curved mid-vane, sharp tapered tip.
  float profile = sin(clamp(uLen, 0.0, 1.0) * 3.14159) * (0.62 + 0.38 * smoothstep(0.0, 0.45, uLen));
  float vaneW = (0.085 + 0.045 * open) * profile * clamp(p_spread / 1.4, 0.65, 1.25);

  // Subtle barb notch detail along the vane edges.
  float notch = 0.014 * sin(uLen * 22.0 + idx * 1.7) * smoothstep(0.15, 0.85, uLen);
  float dVane = max(max(innerR - q.x, q.x - outerR), abs(q.y) - max(vaneW - notch, 0.004));
  float vaneMask = fillw(dVane, 0.30) * inFan * step(abs(ang), halfSpread + 0.14);

  // Crisp central quill spine (rachis) + diagonal iridescent sheen band sweeping across the barbs.
  float quillMask = stroke(q.y, mix(0.014, 0.016, flatMode)) * step(innerR, q.x) * step(q.x, outerR * 0.94) * vaneMask;
  float glossBand = 1.0 - smoothstep(0.0, 0.16, abs(uLen - (0.32 + 0.46 * p_sheen)) - 0.10);
  glossBand = mix(glossBand, step(0.45, glossBand), flatMode);

  // Alternate slightly between outer primary blades and deeper secondary under-feathers.
  float isUnder = step(0.5, fract(idx * 0.5 + 0.25));
  vec3 vaneRgb = mix(c0 * (0.86 + 0.22 * uLen), c1 * (0.82 + 0.22 * uLen), isUnder * 0.68);
  vaneRgb = mix(vaneRgb, c2 * 1.12, clamp(glossBand * 0.72 + quillMask * 0.88, 0.0, 1.0));
  vaneRgb = inked(vaneRgb, dVane);

  // Soft burst halo at the sleeve mouth origin on soft themes only.
  float burstGlow = halo(r, 0.32 * reach) * open * (1.0 - flatMode);
  vec3 rgb = vaneMask > 0.01 ? vaneRgb : mix(c0, c2, 0.5);

  float a = clamp(vaneMask * open + burstGlow * 0.38, 0.0, 1.0);
  a = mix(a, step(0.5, vaneMask) * step(0.18, open), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});
