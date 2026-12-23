// Shapes for ambient.cabin-window-shade: rounded airliner cabin window with sky/horizon, descending ribbed shade panel, and notched slider rails.
import { defineShape } from '../core/define.ts';

/**
 * A classic rounded-pill airliner cabin window opening with sculpted inner bezel and outside high-altitude sky,
 * warm horizon stripe, and sunlit cloud bands.
 * c0 = primary sky & outer frame bevel, c1 = accent warm horizon band, c2 = core cloud crest & glass sheen.
 */
export const cabinWindow = defineShape({
  name: 'cabin-window',
  about: 'A rounded airliner cabin window showing sky (c0), warm horizon stripe (c1), and sunlit cloud sheen (c2).',
  params: {
    slitGlow: 1,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Iconic airliner rounded-stadium window geometry kept well inside [-0.8, 0.8] so soft glow never clips quad border.
  vec2 outerHalf = vec2(0.56, 0.76);
  float radOut = 0.24;
  vec2 qOut = abs(uv) - (outerHalf - vec2(radOut));
  float dOut = length(max(qOut, 0.0)) + min(max(qOut.x, qOut.y), 0.0) - radOut;

  vec2 glassHalf = vec2(0.45, 0.65);
  float radGlass = 0.19;
  vec2 qGlass = abs(uv) - (glassHalf - vec2(radGlass));
  float dGlass = length(max(qGlass, 0.0)) + min(max(qGlass.x, qGlass.y), 0.0) - radGlass;

  float covOut = fillw(dOut, 0.16);
  float covGlass = fillw(dGlass, 0.14);

  // Outer cabin wall moulding & recessed rubber gasket rim.
  float bezelShade = smoothstep(-0.7, 0.7, uv.y - uv.x * 0.25);
  vec3 frameCol = mix(c0 * 0.56, c0 * 0.92, mix(bezelShade, step(0.45, bezelShade), S));
  float gasket = smoothstep(-0.04, 0.015, dGlass) * (1.0 - smoothstep(0.015, 0.06, dGlass));
  frameCol = mix(frameCol, c0 * 0.28, gasket * 0.85);

  // High-altitude sky & sunrise horizon stripe visible through the window glass.
  float skyT = clamp((uv.y + 0.65) / 1.3, 0.0, 1.0);
  float glowAmt = clamp(p_slitGlow, 0.25, 2.0);
  float horizonBand = exp(-pow(abs((skyT - 0.26) / (0.18 + 0.06 * glowAmt)), 2.0));
  float cloudWave = 0.5 + 0.5 * sin(uv.x * 6.5 + 0.8 + sin(uv.y * 5.0) * 0.6);
  float cloudDeck = smoothstep(0.06, 0.22, skyT) * (1.0 - smoothstep(0.24, 0.42, skyT)) * (0.55 + 0.45 * cloudWave);

  vec3 skyCol = mix(c0 * 0.88, c0 * 0.48, skyT);
  skyCol = mix(skyCol, c1, clamp(horizonBand * (0.55 + 0.35 * glowAmt), 0.0, 1.0));
  skyCol = mix(skyCol, c2, clamp(mix(cloudDeck * 0.68, step(0.42, cloudDeck) * 0.8, S) * clamp(glowAmt * 0.75, 0.3, 1.2), 0.0, 1.0));

  // Subtle diagonal cabin glass reflection streak.
  float diag = 1.0 - smoothstep(0.04, 0.16, abs(uv.x * 0.85 - uv.y * 0.45 + 0.12));
  skyCol = mix(skyCol, c2, diag * mix(0.28, 0.2, S));

  vec3 surf = mix(frameCol, skyCol, covGlass);

  float quadFade = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.42 * clamp(glowAmt * 0.65, 0.2, 1.1) * halo(max(dGlass, 0.0), 0.15) * quadFade;
  float aSoft = clamp(max(covOut * 0.97, haloA), 0.0, 1.0);
  float aFlat = covOut * step(2.0 * px, 0.4);

  vec3 softRgb = mix(c1, surf, clamp(covOut / max(aSoft, 1e-4), 0.0, 1.0));
  vec3 outRgb = mix(softRgb, inked(surf, dOut), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});

/**
 * The descending ribbed plastic cabin window shade panel with a sculpted bottom thumb-grip lip
 * and warm backlit horizon spill beneath its lower edge.
 * c0 = secondary moulded plastic shade panel, c1 = primary subtle rib shading, c2 = accent thumb grip & sunlit underside lip.
 */
export const cabinShadePanel = defineShape({
  name: 'cabin-shade-panel',
  about: 'A descending ribbed plastic window shade: c0 shade panel, c1 rib depth, c2 thumb grip lip and light edge.',
  params: {
    drop: 0.5,
    ribs: 4,
    slitGlow: 1,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Clipped cleanly inside the rounded airliner window opening.
  vec2 glassHalf = vec2(0.45, 0.65);
  float radGlass = 0.19;
  vec2 qGlass = abs(uv) - (glassHalf - vec2(radGlass));
  float dGlass = length(max(qGlass, 0.0)) + min(max(qGlass.x, qGlass.y), 0.0) - radGlass;

  // Shade bottom edge slides from y = +0.58 (open) down to y = -0.66 (fully closed).
  float botY = mix(0.56, -0.66, clamp(p_drop, 0.0, 1.0));
  float dPanel = max(dGlass, botY - uv.y);
  float covPanel = fillw(dPanel, 0.12);

  // Moulded horizontal plastic ribs that travel downward with the shade panel.
  float ribCount = max(2.0, floor(p_ribs + 0.5));
  float relY = max(uv.y - botY, 0.0);
  float ribWave = 0.5 + 0.5 * sin(relY * ribCount * 8.5);
  float ribMask = mix(smoothstep(0.35, 0.75, ribWave), step(0.58, ribWave), S);

  // Recessed thumb-grip handle centred along the lower edge of the plastic shade, with crisp underside shadow crease.
  float dGrip = max(abs(uv.x) - 0.17, abs(uv.y - (botY + 0.08)) - 0.038);
  float dGripShadow = max(abs(uv.x) - 0.18, abs(uv.y - (botY + 0.055)) - 0.025);
  float covGrip = fillw(dGrip, 0.08) * covPanel;
  float covGripShad = fillw(dGripShadow, 0.08) * covPanel;

  // Warm backlit light edge hugging the bottom rim of the shade.
  float lipDist = abs(uv.y - (botY + 0.015));
  float lipLight = (1.0 - smoothstep(0.01, 0.055, lipDist)) * clamp(p_slitGlow * 0.75, 0.25, 1.25);

  // Two-tone sculpted plastic panel with strong vivid c0 (secondary) presence across both dark and light backdrops.
  float curveShade = 0.8 + 0.2 * cos(uv.x * 2.6);
  vec3 panelCol = mix(c0 * 0.88, mix(c0, c1, 0.26), ribMask) * curveShade;
  panelCol = mix(panelCol, c2, clamp(lipLight * 0.72, 0.0, 1.0));
  panelCol = mix(panelCol, c0 * 0.42, covGripShad * 0.75);
  panelCol = mix(panelCol, mix(c2, c1, 0.18), covGrip * 0.96);

  // Subtle drop shadow cast just beneath the shade lip inside the window glass on soft themes.
  float quadFade = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float underGlow = (1.0 - S) * EDGE * 0.38 * clamp(p_slitGlow * 0.65, 0.2, 1.0)
    * halo(max(uv.y - botY, 0.0) + max(botY - uv.y, 0.0), 0.09) * fillw(dGlass, 0.12) * quadFade;

  float aSoft = clamp(max(covPanel * 0.98, underGlow), 0.0, 1.0);
  float aFlat = covPanel * step(2.0 * px, 0.4);

  vec3 softRgb = mix(c2, panelCol, clamp(covPanel / max(aSoft, 1e-4), 0.0, 1.0));
  vec3 outRgb = mix(softRgb, inked(panelCol, dPanel), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});

/**
 * The grooved left and right slider rails flanking the cabin window, stamped with even detent notches.
 * As the shade's bottom edge passes each notch, that notch catches the light in a brief luminous glint.
 * c0 = primary rail groove, c1 = core passing notch catch-glint, c2 = accent detent notch ticks.
 */
export const cabinRails = defineShape({
  name: 'cabin-rails',
  about: 'Grooved window slider rails with detent notches that catch the light as the shade passes: c0 rail, c1 glint, c2 notches.',
  params: {
    drop: 0.5,
    notches: 5,
    glint: 1,
    moving: 1,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Twin vertical grooved rails flanking the left and right window edges (x = +/- 0.505).
  float railX = abs(uv.x) - 0.505;
  float dRail = max(abs(railX) - 0.036, abs(uv.y) - 0.56);
  float covRail = fillw(dRail, 0.09);

  // Evenly spaced detent notches along both rails from y = +0.48 down to y = -0.48.
  float N = clamp(floor(p_notches + 0.5), 3.0, 8.0);
  float span = 0.96;
  float pitch = span / max(N - 1.0, 1.0);
  float idx = clamp(floor((0.48 - uv.y) / pitch + 0.5), 0.0, N - 1.0);
  float ny = 0.48 - idx * pitch;

  vec2 nRel = vec2(railX, uv.y - ny);
  float dNotch = max(abs(nRel.x) - 0.055, abs(nRel.y) - 0.024);
  float covNotch = fillw(dNotch, 0.08);

  // Each notch catches a bright specular flash for a moment as the shade's bottom edge glides past it, then settles.
  float botY = mix(0.56, -0.66, clamp(p_drop, 0.0, 1.0));
  float catchDist = abs(ny - botY);
  float catchLit = exp(-pow(catchDist / (0.068 + 0.024 * clamp(p_glint, 0.3, 2.0)), 2.0)) * clamp(p_moving, 0.0, 1.0);
  float glintAmt = clamp(p_glint, 0.3, 2.0);

  // Four-point specular catch-glint right on the active notch.
  float gR = 0.062 * glintAmt * (0.35 + 0.92 * catchLit);
  vec2 ga = abs(nRel);
  float dStar = min(max(ga.x - gR * 1.45, ga.y - gR * 0.28), max(ga.x - gR * 0.28, ga.y - gR * 1.1));
  float covStar = fillw(dStar, 0.06) * step(0.32, catchLit);

  vec3 railCol = c0 * 0.65;
  vec3 notchCol = mix(c2, c1, clamp(catchLit * glintAmt * 0.95, 0.0, 1.0));

  float tot = max(max(covRail, covNotch), covStar);
  vec3 surf = mix(railCol, notchCol, clamp(covNotch / max(max(covRail, covNotch), 1e-4), 0.0, 1.0));
  surf = mix(surf, c1, covStar);

  float quadFade = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float glintHalo = (1.0 - S) * EDGE * 0.65 * catchLit * glintAmt * halo(max(length(nRel) - 0.02, 0.0), 0.13) * quadFade;

  float aSoft = clamp(max(tot * 0.96, glintHalo), 0.0, 1.0);
  float aFlat = tot * step(1.6 * px, 0.4);

  vec3 softRgb = mix(c1, surf, clamp(tot / max(aSoft, 1e-4), 0.0, 1.0));
  float dAll = min(dRail, min(dNotch, dStar));
  vec3 outRgb = mix(softRgb, inked(surf, dAll), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});
