// The stadium roof canopy seen from above as an oval: a rim band, radial roof ribs, a membrane of panels between
// them and an open inner ring. At open 0 the ribs and panels are folded away so only the rim and inner ring draw,
// which lets the same shape serve as the countdown gauge ring before it unfolds into the full roof.
import { defineShape } from '../core/define.ts';

export const stadiumRoof = defineShape({
  name: 'stadium-roof',
  about:
    'An oval stadium roof seen from above: c0 rim and radial ribs, c1 membrane panels between the ribs, c2 rim ' +
    'lamps and bright edges. open 0 shows only the rim and inner ring, 1 unfolds the full ribbed canopy.',
  params: {
    /** 0 bare oval gauge rings, 1 ribs and panels fully unfolded out to the rim. */
    open: 0,
    /** Number of radial roof ribs; rounded to an integer. */
    ribs: 16,
    /** Width of each rib in quad units. */
    truss: 0.05,
    /** Width of the outer rim band. */
    rim: 0.11,
    /** Radius of the open inner ring as a share of the roof. */
    oculus: 0.34,
    /** How far the membrane panels fill between the ribs: 0 for none, 1 for the whole canopy. */
    panel: 0.72,
    /** Size of the floodlight lamps set round the rim; 0 for none. */
    lamp: 1,
    /** Horizontal position (-1.3..1.3) of a glint sweep across the canopy; outside that is no glint. */
    shine: -2,
    /** 1 for flat stepped themes with no translucent paint, 0 for glowing themes. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float n = max(floor(p_ribs + 0.5), 2.0);
  float oc = clamp(p_oculus, 0.05, 0.8);
  float rimW = clamp(p_rim, 0.02, 0.32);
  float trW = max(p_truss, 0.012);
  float rimOut = 0.9;
  float rimIn = max(rimOut - rimW, oc + 0.06);
  float open = clamp(p_open, 0.0, 1.0);
  float grow = mix(oc + 0.002, rimIn + 0.012, open);
  float edgeFade = (1.0 - smoothstep(0.82, 1.0, r));

  // Radial ribs: triangular wave in angle, active between the inner ring and the unfolding front.
  float ang = a / TAU * n;
  float ua = (fract(ang + 0.5) - 0.5) * (TAU / n);
  float alt = mod(floor(ang + 0.5), 2.0);
  float dRib = max(abs(ua) * r - trW * (0.5 + 0.5 * r), max(oc - r, r - grow));
  float aRib = fillw(dRib, 0.16) * step(0.012, grow - oc);

  // Outer rim band, inner ring and the bright outer edge line.
  float dRim = max(r - rimOut, rimIn - r);
  float aRim = fillw(dRim, 0.18);
  float dOc = abs(r - oc) - trW * 0.62;
  float aOc = fillw(dOc, 0.16);
  float rMid = mix(oc, rimIn, 0.52);
  float dMid = abs(r - rMid) - trW * 0.42;
  float aMid = fillw(dMid, 0.14) * step(0.012, grow - rMid);
  float dEdge = abs(r - rimOut) - max(trW * 0.15, 0.85 * px);
  float aEdge = fillw(dEdge, 0.12);

  // Roof membrane between the ribs, filled outward from the inner ring by panel.
  float pEnd = mix(oc, min(grow, rimIn), clamp(p_panel, 0.0, 1.0));
  float dPanel = max(r - pEnd, oc - r);
  float aPanel = fillw(dPanel, 0.28) * step(0.01, pEnd - oc) * step(0.004, p_panel);
  aPanel *= mix(0.6, 1.0, S);
  float rTier = mix(oc, max(pEnd, oc + 0.001), 0.74);
  vec3 innerCol = mix(c1, c0, 0.07 * alt + 0.09 * smoothstep(oc, max(pEnd, oc + 0.01), r));
  vec3 outerCol = mix(c2, c1, 0.4 * alt);
  vec3 panelCol = mix(innerCol, outerCol, step(rTier, r));

  // A glint band sweeping horizontally across the canopy.
  float glint = clamp(1.0 - abs(uv.x - p_shine) / 0.24, 0.0, 1.0);
  glint *= glint;
  vec3 goldCol = mix(c0, c2, 0.72 * glint);

  // Eight floodlight lamps on the rim and the soft glow around rim and lamps in glowing themes.
  float rLamp = (rimOut + rimIn) * 0.5;
  float uL = (fract(a / TAU * 8.0 + 0.5) - 0.5) * (TAU / 8.0);
  float lampR = clamp(rimW * 0.46, trW * 1.0, 0.11) * clamp(p_lamp, 0.0, 1.8);
  float lampOn = step(0.002, lampR);
  float dLamp = length(vec2(r - rLamp, uL * rLamp)) - lampR;
  float aLamp = fillw(dLamp, 0.18) * lampOn;
  float lampGlow = (1.0 - S) * EDGE * 0.9 * halo(max(dLamp, 0.0), lampR * 2.6 + 0.05) * lampOn * edgeFade;
  float rimGlow = (1.0 - S) * EDGE * 0.35 * halo(max(dRim, 0.0), rimW * 0.8 + 0.05) * edgeFade;

  // Ink outline, kept proportional on the thin ribs and rings so they are not swallowed by it.
  float inkScale = max(1.0, 0.12 / max(trW, 0.005));
  float dGoldInk = min(dRim, min(dOc, min(dMid * inkScale, dRib * inkScale)));
  vec3 goldInk = inked(goldCol, dGoldInk);
  vec3 panelInk = inked(panelCol, dPanel * max(1.0, 0.12 / max(pEnd - oc, 0.01)));
  vec3 lampInk = inked(c2, dLamp * inkScale);

  vec3 col = panelInk;
  float alpha = clamp(aPanel, 0.0, 1.0);
  float ag = clamp(max(max(aRib, aRim), max(max(aOc, aMid), rimGlow)), 0.0, 1.0);
  col = mix(col, goldInk, ag);
  alpha = ag + alpha * (1.0 - ag);
  float al = clamp(max(aLamp, lampGlow), 0.0, 1.0);
  col = mix(col, lampInk, al);
  alpha = al + alpha * (1.0 - al);
  float ae = clamp(aEdge, 0.0, 1.0);
  col = mix(col, c2, ae);
  alpha = ae + alpha * (1.0 - ae);
  return vec4(col, alpha);
}`,
});
