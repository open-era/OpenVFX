// Shapes for fire.chant-torch-ignition: a row of wall-mounted stone & iron torch sconces that ignite one by one
// as spoken chant syllables land and then burn in a steady periodic glow, plus a warm syllable ignition pop ring.
import { defineShape } from '../core/define.ts';

/**
 * Row of wall-mounted stone & wrought-iron torch sconces with living layered flames.
 * - `torches` (3..5): number of sconces evenly spaced across the hall wall ledge (loop of 5 <= 8 max).
 * - `lit` (0..1): sequential chant ignition progress; torch i catches when `lit` crosses i / cnt with a brief pop.
 * - `phase` (0..1): seamless periodic loop phase (u=0 equals u=1 via integer 2*PI harmonics).
 * - `height` (0.55..1.55): flame tongue height multiplier.
 * - `flicker` (0.1..1.0): living flame sway & rhythmic chant pulse depth.
 * Strictly inside [-0.88, 0.88] x [-0.74, 0.78] with edgeGuard so halo never clips quad borders.
 * Paint with color 'primary' (outer flame), color2 'secondary' (stone ledge & iron sconces), color3 'accent' (inner core & wall halo).
 */
export const chantTorchRow = defineShape({
  name: 'fire-chant-torch-row',
  about: 'A wall row of wrought-iron torch sconces whose flames ignite sequentially on each chant beat and burn steadily.',
  params: { torches: 4, lit: 1, phase: 0, height: 1, flicker: 0.55, cycles: 1, shrink: 1, px: 0 },
  thin: 'shrink',
  glsl: `float sdRBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(c0, 0.0);
  float sc = 1.0 / max(p_shrink, 0.15);
  vec2 p = uv * sc;
  float hard = step(0.5, p_px);
  float soft = smoothstep(0.15, 0.4, EDGE);

  float cnt = clamp(floor(p_torches + 0.5), 3.0, 5.0);
  float fh = clamp(p_height, 0.55, 1.55);
  float flk = clamp(p_flicker, 0.1, 1.0);
  float cyc = clamp(floor(p_cycles + 0.5), 1.0, 3.0);
  float tau = 6.2831853 * p_phase;

  // 1. Carved stone hall wall ledge running horizontally beneath the sconces.
  float dLedge = sdRBox(p - vec2(0.0, -0.44), vec2(0.80, 0.085), 0.03);
  float dTrim = abs(p.y + 0.39) - 0.012;
  float fLedge = mix(fillw(dLedge / sc, 0.1), step(dLedge, 0.0), hard);
  float fTrim = mix(fillw(dTrim / sc, 0.1), step(dTrim, 0.0), hard) * fLedge;

  float dBracketAll = 1.0;
  float dFlameAll = 1.0;
  float fOuter = 0.0;
  float fCore = 0.0;
  float wallGlow = 0.0;
  float cupHeat = 0.0;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, cnt);
    float u = cnt > 1.5 ? fi / (cnt - 1.0) : 0.5;
    float tx = mix(-0.60, 0.60, u);
    vec2 tp = p - vec2(tx, -0.18);

    // Wrought-iron sconce post, wall bracket arm, and flared brazier cup.
    float dPost = sdRBox(tp - vec2(0.0, -0.15), vec2(0.036, 0.14), 0.012);
    float cupW = mix(0.055, 0.105, clamp((tp.y + 0.06) / 0.12, 0.0, 1.0));
    float dCup = sdRBox(tp - vec2(0.0, 0.0), vec2(cupW, 0.062), 0.02);
    float dRim = sdRBox(tp - vec2(0.0, 0.055), vec2(0.115, 0.02), 0.01);
    float dSconce = min(min(dPost, dCup), dRim);

    // Sequential chant ignition: torch i catches when p_lit crosses its syllable mark.
    float startAt = 0.01 + fi / cnt * 0.76;
    float localLit = clamp((p_lit - startAt) / 0.22, 0.0, 1.0);
    // Brief ignition swell pop right when the syllable hits, settling smoothly to 1.0.
    float popSwell = 1.0 + 0.30 * sin(localLit * 3.14159) * step(p_lit, 0.995);
    float litGrow = smoothstep(0.0, 0.65, localLit) * popSwell;

    // Seamless periodic chant flicker using integer multiples of tau (u=0 equals u=1).
    float wave1 = sin(tau * cyc - fi * 1.2566);
    float wave2 = cos(tau * (cyc + 1.0) + fi * 2.0944);
    float pulseScale = 1.0 + flk * (0.15 * wave1 + 0.08 * wave2);
    float sway = flk * 0.065 * sin(tau * cyc + fi * 1.5708);

    // Sculpted crackling torch flame tongue with organic flickering lick along its upper edge.
    float fH = (0.34 + 0.20 * fh) * litGrow * pulseScale;
    float fW = (0.105 + 0.025 * fh) * litGrow * (0.94 + 0.08 * wave2);
    vec2 fp = tp - vec2(0.0, 0.06);
    float yn = clamp(fp.y / max(fH, 0.02), 0.0, 1.0);
    float lick = flk * 0.022 * sin(yn * 8.5 - tau * cyc * 2.0 + fi * 1.9) * yn;
    float bend = sway * yn * yn + lick;
    float edgeRipple = 1.0 + flk * 0.11 * sin(yn * 7.0 - tau * cyc + fi * 2.3) * yn * (1.0 - yn);
    float taper = pow(max(0.0, 1.0 - yn), 0.66) * (0.62 + 0.58 * sin(yn * 3.14159)) * edgeRipple;
    float dx = abs(fp.x - bend);
    float dFlm = max(dx - fW * taper, max(-fp.y - 0.02, fp.y - fH));
    // Inner hot accent flame core nestled inside the outer tongue.
    float coreH = fH * 0.58;
    float coreW = fW * 0.52;
    float cyn = clamp(fp.y / max(coreH, 0.02), 0.0, 1.0);
    float cTaper = pow(max(0.0, 1.0 - cyn), 0.6) * (0.65 + 0.5 * sin(cyn * 3.14159));
    float dCore = max(abs(fp.x - bend * 0.55) - coreW * cTaper, max(-fp.y, fp.y - coreH));

    // Warm wall-light pool behind each burning sconce (soft themes only, kept inside quad).
    float poolDist = length(vec2((tp.x) * 1.1, (tp.y - 0.16 * fh) * 0.95));
    float pool = (1.0 - smoothstep(0.04, 0.46, poolDist)) * litGrow * (0.72 + 0.28 * wave1);

    if (on > 0.5) {
      dBracketAll = min(dBracketAll, dSconce);
      if (litGrow > 0.04) {
        dFlameAll = min(dFlameAll, dFlm);
        fOuter = max(fOuter, mix(fillw(dFlm / sc, 0.12), step(dFlm, 0.0), hard));
        fCore = max(fCore, mix(fillw(dCore / sc, 0.12), step(dCore, 0.0), hard));
        wallGlow = max(wallGlow, pool);
        cupHeat = max(cupHeat, (1.0 - smoothstep(0.0, 0.18, length(tp - vec2(0.0, 0.04)))) * litGrow);
      }
    }
  }

  float fSconce = mix(fillw(dBracketAll / sc, 0.1), step(dBracketAll, 0.0), hard);
  float dMetal = min(dLedge, dBracketAll);
  float dAll = min(dMetal, dFlameAll);

  // Colour painting across all three roles: secondary stone/iron, primary outer flame, accent inner core & rim glow.
  vec3 stoneCol = mix(c1 * 0.78, c1 * 1.08, smoothstep(-0.52, -0.36, p.y));
  stoneCol = mix(stoneCol, c1 * 1.24, fTrim * 0.55);
  vec3 ironCol = mix(c1 * 0.82, c1 * 1.12, smoothstep(-0.32, 0.02, p.y));
  ironCol = mix(ironCol, mix(c0, c2, 0.5), cupHeat * 0.48);

  vec3 flameCol = mix(c0, c2, fCore * 0.88);
  vec3 col = stoneCol;
  float a = fLedge;
  col = mix(col, ironCol, fSconce);
  a = max(a, fSconce);
  col = mix(col, flameCol, fOuter);
  a = max(a, fOuter);
  col = inked(col, dAll / sc);

  float edgeGuard = (1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y))));
  float haloA = soft * EDGE * p_shrink * edgeGuard * max(0.36 * wallGlow, 0.40 * halo(max(dFlameAll / sc, 0.0), 0.14));
  vec3 outCol = mix(mix(c0, c2, 0.55), col, a);
  return vec4(outCol, max(a, haloA));
}`,
});

/**
 * Warm chant-beat ignition pop ring & rhythmic syllable halo flaring on the active torch cup.
 * Strictly inside [-0.86, 0.86] with edgeGuard so halo never clips quad borders.
 * Paint with color 'accent', color2 'core' (or 'accent' when own-recoloured), color3 'primary'.
 */
export const syllablePopRing = defineShape({
  name: 'fire-syllable-pop-ring',
  about: 'A warm expanding chant-syllable ring and soft ignition star flaring when a torch catches light.',
  params: { prog: 0.3, scale: 1, star: 1, shrink: 1, px: 0 },
  thin: 'shrink',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(c0, 0.0);
  float sc = 1.0 / max(p_shrink, 0.15);
  vec2 p = uv * sc;
  float hard = step(0.5, p_px);
  float soft = smoothstep(0.15, 0.4, EDGE);

  float t = clamp(p_prog, 0.0, 1.0);
  float s = clamp(p_scale, 0.5, 1.45);
  float r = length(p);

  // Expanding warm syllable pop ring.
  float ringRad = mix(0.14, 0.66, t) * (0.65 + 0.25 * s);
  float ringW = mix(mix(0.056, 0.022, t), mix(0.044, 0.014, t), soft);
  float dRing = abs(r - ringRad) - ringW;
  float ringFade = sin(t * 3.14159);
  float fRing = mix(fillw(dRing / sc, 0.12), step(dRing, 0.0), hard) * smoothstep(0.0, 0.18, ringFade);

  // Crisp 4-point chant flash star inside the pop ring (on during individual torch ignition, off during wide sustained wave).
  float starOn = clamp(p_star, 0.0, 1.0);
  float starR = 0.36 * (0.68 + 0.24 * s) * ringFade * starOn;
  float starW = 0.058 * (0.7 + 0.2 * s);
  float dH = max(abs(p.x) - starR, abs(p.y) - starW * max(0.0, 1.0 - abs(p.x) / max(starR, 1e-4)));
  float dV = max(abs(p.y) - starR, abs(p.x) - starW * max(0.0, 1.0 - abs(p.y) / max(starR, 1e-4)));
  float dStar = min(dH, dV);
  float fStar = mix(fillw(dStar / sc, 0.12), step(dStar, 0.0), hard) * step(0.06, ringFade) * step(0.1, starOn);

  float edgeGuard = (1.0 - smoothstep(0.74, 0.96, max(abs(uv.x), abs(uv.y))));
  float dGlow = starOn > 0.1 ? min(dRing, dStar) : dRing;
  float glowA = soft * EDGE * 0.44 * p_shrink * edgeGuard * ringFade * halo(max(dGlow / sc, 0.0), 0.15);

  vec3 col = inked(mix(c2, c0, 0.55), dRing / sc);
  float a = fRing;
  col = mix(col, mix(c1, c0, 0.45), fStar);
  a = max(a, fStar);

  vec3 outCol = mix(mix(c0, c2, 0.5), col, clamp(a, 0.0, 1.0));
  return vec4(outCol, max(clamp(a, 0.0, 1.0), glowA));
}`,
});
