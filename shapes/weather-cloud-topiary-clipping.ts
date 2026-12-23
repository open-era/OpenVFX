// Custom WGSL-portable shapes for weather.cloud-topiary-clipping:
//  - cumulusHedge: a plump, multi-lobed cumulus cloud bank whose wild overgrown upper tufts are cleanly pared away
//    into a razor-crisp formal topiary hedge edge as the shear cut sweeps left to right.
//  - gardenShears: a pair of bold silver topiary garden shears with broad scissoring steel blades,
//    sculpted accent handles, a central pivot rivet, and a sweeping metallic cut glint.
import { defineShape } from '../core/define.ts';

export const cumulusHedge = defineShape({
  name: 'weather-topiary-cumulus-hedge',
  about:
    'A cumulus cloud bank being trimmed into a formal topiary hedge: c0 bright cumulus body, ' +
    'c1 cool underside shadow and terrace fold, and c2 sunlit puff domes plus a luminous freshly sheared top edge.',
  params: {
    /** Progress of the scissor trim sweeping left to right across the overgrown cloud crest, 0..1. */
    cut: 0.0,
    /** Normalized vertical height of the crisp topiary trim line in quad UV. */
    trimY: 0.14,
    /** Radiance of the fresh-cut vapour seam along the trimmed top edge. */
    rimGlow: 0.9,
  },
  glsl: `
vec4 cloudOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float sminCloud(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float flatMode = (uStyle.x > 0.5 || EDGE < 0.08) ? 1.0 : 0.0;
  float cutProg = clamp(p_cut, 0.0, 1.0);
  float ty = clamp(p_trimY, -0.25, 0.36);
  float glowAmt = clamp(p_rimGlow, 0.0, 2.0);

  // Scalloped, unmistakably cloud-like cumulus bank base (100% solid across ty = 0.14 with zero top-edge dimples).
  float dLeft = length(uv - vec2(-0.50, -0.06)) - 0.30;
  float dMidL = length(uv - vec2(-0.22, -0.06)) - 0.33;
  float dMidR = length(uv - vec2( 0.22, -0.06)) - 0.33;
  float dRight = length(uv - vec2( 0.50, -0.06)) - 0.30;
  float dCore = length(uv - vec2( 0.00,  0.00)) - 0.36;
  float dBase = sminCloud(sminCloud(dLeft, dMidL, 0.06), sminCloud(dMidR, dRight, 0.06), 0.06);
  dBase = sminCloud(dBase, dCore, 0.06);
  // Crisp formal cloud-bank flat base beneath the fluffy lower puffs.
  float dBaseTrim = max(dBase, -(uv.y + 0.38));

  // Tall, wild overgrown cumulus tufts billowing above the topiary trim line.
  float dWild1 = length(uv - vec2(-0.36, ty + 0.18)) - 0.24;
  float dWild2 = length(uv - vec2( 0.02, ty + 0.26)) - 0.28;
  float dWild3 = length(uv - vec2( 0.38, ty + 0.16)) - 0.23;
  float dWild = sminCloud(sminCloud(dWild1, dWild2, 0.05), dWild3, 0.05);

  float dFull = sminCloud(dBaseTrim, dWild, 0.05);

  // Sweeping horizontal shear plane: to the left of cutX, overgrown puffs above ty are cleanly sheared flat.
  float cutX = mix(-0.84, 0.84, cutProg);
  float shearedZone = smoothstep(cutX + 0.05, cutX - 0.04, uv.x);
  float dCutPlane = uv.y - ty;
  float dTrimmed = max(dFull, dCutPlane);
  float dCloud = mix(dFull, dTrimmed, shearedZone);

  // Soft sunlit outer cloud halo on glowing themes, fading cleanly inside quad bounds.
  float edgeMask = 1.0 - smoothstep(0.74, 0.94, length(uv));
  float auraA = EDGE * 0.38 * halo(max(dCloud, 0.0), 0.17) * edgeMask;
  vec4 outCol = vec4(mix(c0, c2, 0.48), clamp(auraA, 0.0, 1.0));

  // Three-tone cumulus volume shading: c1 shaded underside, c0 main cloud body, c2 sunlit crown & fresh-cut rim.
  float puffTex = fbm(uv * 3.6 + vec2(1.4, -0.7));
  float shadeRaw = (1.0 - smoothstep(-0.34, 0.02, uv.y + 0.11 * (puffTex - 0.5)));
  float lightRaw = smoothstep(-0.08, 0.26, uv.y + 0.14 * (puffTex - 0.45));
  float underMask = mix(shadeRaw, step(0.46, shadeRaw), flatMode);
  float crownMask = mix(lightRaw * 0.72, step(0.52, lightRaw) * 0.80, flatMode);

  // Freshly sheared gleaming topiary rim right along uv.y = ty inside the cut zone.
  float cutEdge = stroke(uv.y - ty, mix(0.024, 0.032, flatMode)) * shearedZone * fillw(dFull + 0.02, 0.35);
  float seamHot = cutEdge * clamp(0.60 + 0.40 * glowAmt, 0.40, 1.0);

  vec3 body = mix(c0, c1, underMask);
  body = mix(body, c2, clamp(max(crownMask, seamHot), 0.0, 1.0));
  body = inked(body, dCloud);

  // Tight fillw(0.36) keeps the cumulus cloud plush and solid even in high-EDGE neon themes.
  float cloudA = fillw(dCloud, 0.36);
  outCol = cloudOver(vec4(body, cloudA), outCol);

  // Extra luminous vapour gleam along the freshly sheared hedge top on glowing themes.
  float seamHalo = EDGE * 0.58 * glowAmt * halo(abs(uv.y - ty), 0.085) * shearedZone * step(dFull, 0.06) * edgeMask;
  outCol = cloudOver(vec4(c2, clamp(seamHalo, 0.0, 1.0)), outCol);
  return outCol;
}`,
});

export const gardenShears = defineShape({
  name: 'weather-topiary-garden-shears',
  about:
    'A pair of bold silver topiary garden shears pivoting around (0, 0): c0 gleaming bevelled steel blades and glint, ' +
    'c1 sculpted garden handles and brass pivot bolt, and c2 shaded lower blade spine and handle ferrules.',
  params: {
    /** Opening half-angle of the scissoring blades in radians (0 = snapped shut, 0.52 = wide open). */
    open: 0.35,
    /** Metallic click glint intensity sweeping along the cutting edge as the blades snap shut, 0..1.8. */
    glint: 0.8,
  },
  glsl: `
vec4 shearOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec3 shearInk(vec3 rgb, float d) {
  if (uStyle.z <= 0.0) return rgb;
  if (uStyle.x > 0.5) return mix(rgb, INK, step(-uStyle.z * 0.16, d));
  float o = uStyle.z * 0.14;
  float aa = fwidth(d) * 0.75 + 0.0008;
  return mix(rgb, INK, smoothstep(-o - aa, -o + aa, d));
}

// Signed distance to one half of a pair of garden shears (blade extending +x, handle extending -x).
vec3 evalHalf(vec2 p, float side) {
  // Broad, iconic tapered steel shear blade: x in [-0.08, 0.74].
  float bx = clamp((p.x + 0.06) / 0.80, 0.0, 1.0);
  float bladeH = mix(0.145, 0.024, pow(bx, 1.15));
  float bladeCenterY = side * bladeH * 0.46;
  float dyBlade = abs(p.y - bladeCenterY) - bladeH * 0.54;
  float dxBlade = max(-0.08 - p.x, p.x - 0.74);
  float dBlade = max(dxBlade, dyBlade);
  // Crisp cutting-edge bevel along the inner y = 0 side of each blade.
  float isBevel = (1.0 - smoothstep(0.018, 0.075, abs(p.y)));

  // Tang neck + plump sculpted garden-shear handle: x in [-0.74, -0.06].
  float hx = clamp((-p.x - 0.06) / 0.68, 0.0, 1.0);
  float handleCurveY = -side * (0.045 + 0.15 * sin(hx * 1.95));
  float handleHalfW = mix(0.050, 0.086, smoothstep(0.15, 0.52, hx)) * (1.0 - 0.22 * smoothstep(0.84, 1.0, hx));
  float dyH = abs(p.y - handleCurveY) - handleHalfW;
  float dxH = max(-0.74 - p.x, p.x + 0.06);
  float dHandle = max(dxH, dyH) - 0.014;
  return vec3(dBlade, dHandle, isBevel);
}

vec4 shape(vec2 uv) {
  float flatMode = (uStyle.x > 0.5 || EDGE < 0.08) ? 1.0 : 0.0;
  float ang = clamp(p_open, 0.0, 0.65);
  float glintAmt = clamp(p_glint, 0.0, 2.0);

  // Core rot2(a) rotates clockwise: rot2(-ang) opens upper blade CCW, rot2(+ang) opens lower blade CW.
  vec2 pUpper = rot2(-ang) * uv;
  vec2 pLower = rot2( ang) * uv;

  vec3 up = evalHalf(pUpper, 1.0);
  vec3 lo = evalHalf(pLower, -1.0);

  float dBlades = min(up.x, lo.x);

  // Luminous metallic aura around the blades & handles on glowing themes.
  float edgeMask = 1.0 - smoothstep(0.74, 0.94, length(uv));
  float snapGlow = EDGE * 0.52 * clamp(0.45 + glintAmt * 0.75, 0.35, 1.8) * halo(max(dBlades, 0.0), 0.18) * edgeMask;
  vec4 outCol = vec4(mix(c1, c0, 0.55), clamp(snapGlow, 0.0, 1.0));

  // Lower half first (tight fillw(0.28) keeps shears razor-crisp in neon!).
  float loBladeA = fillw(lo.x, 0.28);
  vec3 loBladeCol = mix(c2, c0, mix(lo.z * 0.76, step(0.42, lo.z) * 0.80, flatMode));
  loBladeCol = shearInk(loBladeCol, lo.x);
  outCol = shearOver(vec4(loBladeCol, loBladeA), outCol);

  float loHandA = fillw(lo.y, 0.28);
  float loFerrule = smoothstep(-0.22, -0.13, pLower.x);
  vec3 loHandCol = mix(c1, c2, loFerrule * 0.82);
  loHandCol = shearInk(loHandCol, lo.y);
  outCol = shearOver(vec4(loHandCol, loHandA), outCol);

  // Upper half on top.
  float upBladeA = fillw(up.x, 0.28);
  vec3 upBladeCol = mix(mix(c2, c1, 0.55), c0, mix(up.z * 0.78, step(0.45, up.z) * 0.82, flatMode));
  float glintBand = (1.0 - smoothstep(0.0, 0.24, abs(pUpper.x - 0.34))) * glintAmt * 0.7;
  upBladeCol = mix(upBladeCol, c0, clamp(glintBand, 0.0, 1.0));
  upBladeCol = shearInk(upBladeCol, up.x);
  outCol = shearOver(vec4(upBladeCol, upBladeA), outCol);

  float upHandA = fillw(up.y, 0.28);
  float upFerrule = smoothstep(-0.22, -0.13, pUpper.x);
  vec3 upHandCol = mix(mix(c1, c0, 0.16), c2, upFerrule * 0.82);
  upHandCol = shearInk(upHandCol, up.y);
  outCol = shearOver(vec4(upHandCol, upHandA), outCol);

  // Central pivot rivet.
  float dBolt = length(uv) - 0.082;
  float boltA = fillw(dBolt, 0.28);
  vec3 boltCol = shearInk(mix(c1, c0, (1.0 - smoothstep(0.01, 0.06, length(uv)))), dBolt);
  outCol = shearOver(vec4(boltCol, boltA), outCol);

  // Crisp 4-point metallic snap star right at the blade crossing on click.
  vec2 sUv = uv - vec2(0.20, 0.0);
  float starR = 0.05 + 0.18 * clamp(glintAmt - 0.40, 0.0, 1.2);
  float dStar = min(
    max(abs(sUv.x) - starR, abs(sUv.y) - 0.025),
    max(abs(sUv.y) - starR * 0.85, abs(sUv.x) - 0.025)
  );
  float starA = fillw(dStar, 0.30) * smoothstep(0.42, 0.92, glintAmt);
  outCol = shearOver(vec4(c0, starA), outCol);

  return outCol;
}`,
});
