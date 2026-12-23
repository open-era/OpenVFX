// Shapes for water.geyser: the bubbling origin dome and the pressurized vertical water column.
// Every colour comes from c0 (primary), c1 (secondary) and c2 (accent), with inked() for flat outlines.
import { defineShape } from '../core/define.ts';

export const geyserDome = defineShape({
  name: 'geyser-dome',
  about: 'A bubbling mound of water swelling up from the ground before a geyser erupts.',
  params: {
    swell: 1,
    width: 0.68,
    churn: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sw = clamp(p_swell, 0.0, 1.0);
  if (sw < 0.01) return vec4(0.0);
  float base = -0.5;
  float rx = max(0.05, p_width * (0.45 + 0.55 * sw));
  float ry = max(0.05, 0.92 * sw);
  float bumpA = (vnoise(vec2(uv.x * 5.5 + SEED * 13.0, T * 8.0)) - 0.5) * 0.18 * p_churn * sw;
  float bumpB = sin(uv.x * 11.0 - T * 12.0 + SEED * 6.0) * 0.04 * p_churn * sw;
  vec2 q = vec2(uv.x / rx, (uv.y - base) / max(0.06, ry + bumpA + bumpB));
  float dEll = (length(q) - 1.0) * min(rx, ry);
  float dFloor = base - uv.y;
  float d = max(dEll, dFloor);
  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.8, 0.98, max(abs(uv.x), abs(uv.y))));
  float glowA = EDGE * 0.45 * halo(max(d, 0.0), 0.16) * edgeFade;
  float a = max(body, glowA);

  float h = clamp((uv.y - base) / max(ry, 0.05), 0.0, 1.0);
  float foam = vnoise(vec2(uv.x * 8.5 - SEED * 9.0, uv.y * 6.5 - T * 10.0));
  float side = clamp(abs(uv.x) / max(rx, 0.05), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.3, 0.92, side) * 0.72 + (1.0 - h) * 0.34);
  float crest = max(fillw(0.52 - foam, 0.24) * smoothstep(0.2, 0.85, h), smoothstep(0.64, 0.98, h) * 0.9);
  col = mix(col, c2, clamp(crest, 0.0, 1.0));
  return vec4(inked(col, d), a);
}`,
});

export const geyserColumn = defineShape({
  name: 'geyser-column',
  about: 'A straight, pressurized column of rushing water with turbulent edges, vertical foam streaks and a boiling crown.',
  params: {
    rise: 1,
    halfW: 0.34,
    flow: 11,
    churn: 1,
    crown: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rise = clamp(p_rise, 0.0, 1.0);
  if (rise < 0.01) return vec4(0.0);
  float yBot = -0.84;
  float yTop = yBot + 1.64 * rise;
  float span = max(0.01, yTop - yBot);
  float h = clamp((uv.y - yBot) / span, 0.0, 1.0);
  float flow = T * p_flow;

  // Asymmetric turbulent ripples on left and right sides so the jet reads as rushing liquid, not a stiff cylinder.
  float sideKey = uv.x >= 0.0 ? 3.1 : 17.7;
  float edgeN1 = vnoise(vec2(uv.y * 4.8 - flow * 0.9, SEED * 19.0 + sideKey)) - 0.5;
  float edgeN2 = vnoise(vec2(uv.y * 9.5 - flow * 1.45, SEED * 7.0 + sideKey + 5.2)) - 0.5;
  float edgeWave = (edgeN1 * 0.26 + edgeN2 * 0.12) * p_churn;

  // Wide churning base skirt, pressurized core shaft tapering slightly, then a boiling rounded foam crown.
  float baseFlare = 0.56 * pow(1.0 - min(1.0, h * 3.8), 2.0);
  float midPinch = -0.09 * sin(h * 3.14159);
  float crownFlare = 0.36 * p_crown * smoothstep(0.7, 0.94, h);
  float hw = max(0.03, p_halfW * (1.0 + baseFlare + midPinch + crownFlare + edgeWave));

  // Upward-billowing frothy crown dome at the top of the jet (never denting inward into a notch).
  float capWave = vnoise(vec2(uv.x * 6.0 + SEED * 11.0, flow * 0.9)) * 0.06 * p_churn * p_crown;
  float topCap = yTop + capWave * smoothstep(0.65, 1.0, h);

  float rTop = min(hw * 0.72, span * 0.28);
  float rBot = min(hw * 0.32, span * 0.16);
  float topY = topCap - rTop;
  float botY = yBot + rBot;
  vec2 q = vec2(abs(uv.x), uv.y);
  float d;
  if (q.y > topY) {
    d = length(vec2(max(0.0, q.x - (hw - rTop)), q.y - topY)) - rTop;
  } else if (q.y < botY) {
    d = length(vec2(max(0.0, q.x - (hw - rBot)), botY - q.y)) - rBot;
  } else {
    d = q.x - hw;
  }

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y))));
  float glowA = EDGE * 0.48 * halo(max(d, 0.0), 0.15) * edgeFade;
  float a = max(body, glowA);

  // Rushing vertical water striations: deep secondary edges & base, primary body, vivid accent whitewater ribbons.
  float side = clamp(abs(uv.x) / max(hw, 0.05), 0.0, 1.0);
  float s1 = vnoise(vec2(uv.x * 8.5 + SEED * 11.0, uv.y * 2.2 - flow * 1.2));
  float s2 = vnoise(vec2(uv.x * 16.0 - SEED * 7.0, uv.y * 4.4 - flow * 1.9));
  float streaks = s1 * 0.58 + s2 * 0.42;

  float wall = smoothstep(0.42, 0.95, side);
  float deepBase = (1.0 - smoothstep(0.0, 0.26, h)) * 0.5;
  vec3 col = mix(c0, c1, clamp(wall * 0.85 + deepBase + (1.0 - streaks) * 0.25, 0.0, 1.0));

  // Crisp frothy vertical spray ribbons + bright boiling foam crown.
  float foamRibbons = fillw(0.54 - streaks, 0.2) * (1.0 - wall * 0.45);
  float crownFoam = smoothstep(0.68, 0.94, h) * (0.58 + 0.42 * streaks) * p_crown;
  float baseFoam = (1.0 - smoothstep(0.0, 0.16, h)) * fillw(0.56 - s2, 0.22) * 0.7;
  float coreJet = (1.0 - smoothstep(0.0, 0.32, side)) * smoothstep(0.38, 0.7, streaks) * 0.42;
  col = mix(col, c2, clamp(max(max(foamRibbons * 0.88, crownFoam), max(baseFoam, coreJet)), 0.0, 1.0));
  return vec4(inked(col, d), a);
}`,
});
