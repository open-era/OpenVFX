// Shapes for shield.sunscreen-shield-glow: the expanding circular wet-to-satin shield glaze, the initial spiral-peaked
// cream dollop sheared into swirling streaks, and the sunlit protective outer rim. All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * The expanding circular lotion glaze that spreads wherever the fingers pass and settles into an even satin sheen.
 * Padded inside r <= 0.75 so soft glow never clips the quad border.
 * c0: wet gloss & spiral rub bands (primary), c1: satin protective base coat (secondary), c2: sunlight sheen & rim (accent).
 */
export const glazeSheen = defineShape({
  name: 'shield-sunscreen-shield-glow-glaze-sheen',
  about: 'An expanding circular wet gloss field with swirling massage bands, curved wet crescent and sunlit sheen sweep.',
  params: {
    radius: 0.72,
    swirl: 0,
    gloss: 1,
    sheen: 0,
    settle: 0,
    spin: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rad = clamp(p_radius, 0.0, 0.75);
  float alive = step(0.05, rad);
  float r = length(uv);
  float rn = r / max(rad, 0.04);
  float dDisc = r - rad;

  // Circular massage spiral bands that smooth into an even satin finish as p_settle approaches 1.
  float dir = p_spin < 0.0 ? -1.0 : 1.0;
  float ang = atan(uv.y, uv.x);
  float spiral = 0.5 + 0.5 * sin(rn * 11.0 - dir * ang * 2.0 - p_swirl * 6.2831853);
  float setU = clamp(p_settle, 0.0, 1.0);
  float rubVis = (1.0 - 0.68 * setU) * smoothstep(0.06, 0.90, rn);

  // Diagonal wet specular gloss band sweeping smoothly across the shield face.
  float diag = (dir * uv.x * 0.74 + uv.y * 0.67) / max(rad, 0.08);
  float sweepCenter = mix(-1.25, 1.25, clamp(p_sheen, 0.0, 1.0));
  float glossW = 0.24 + 0.14 * clamp(p_gloss, 0.2, 1.8);
  float sweepBand = smoothstep(glossW, 0.0, abs(diag - sweepCenter)) * clamp(p_gloss * 0.78, 0.25, 1.0);

  // Persistent curved liquid specular crescent near upper-left/right so the settled shield always reads glossy.
  vec2 cresUv = vec2(uv.x * dir, uv.y) / max(rad, 0.08);
  float dCres = abs(length(cresUv - vec2(0.08, -0.06)) - 0.66) - (0.075 + 0.025 * clamp(p_gloss, 0.2, 1.8));
  float cresArc = (1.0 - smoothstep(-0.04, 0.04, dCres)) * smoothstep(-0.15, 0.55, cresUv.y - cresUv.x * 0.55);
  // Secondary soft bounce crescent on opposite rim.
  float dBounce = abs(length(cresUv + vec2(0.06, -0.04)) - 0.74) - 0.045;
  float bounceArc = (1.0 - smoothstep(-0.04, 0.04, dBounce)) * smoothstep(0.05, 0.65, -cresUv.y + cresUv.x * 0.55);

  float wetHighlight = clamp(
    (cresArc * 0.85 + bounceArc * 0.45 + sweepBand * 0.95) * (0.52 + 0.48 * clamp(p_gloss, 0.2, 1.8)),
    0.0,
    1.0
  );

  // Outer satin protective border ring.
  float borderW = max(0.052 * rad, 0.9 * PIXEL);
  float dBorder = abs(r - rad * 0.90) - borderW;
  float borderMask = fillw(dBorder, max(borderW * 2.2, 0.05));

  // Colour balance: rich secondary satin field, primary swirling wet coat, accent sunlit crescent/sweep/rim.
  vec3 col = mix(c1, c0, 0.26 + 0.46 * spiral * rubVis + 0.20 * smoothstep(0.18, 0.86, rn));
  col = mix(col, c2, clamp(0.76 * wetHighlight + 0.60 * borderMask, 0.0, 1.0));

  float body = fillw(dDisc, 0.05);
  // In soft themes gently lower interior opacity as it settles into an even translucent low sheen; flat themes stay 100% solid.
  float softRim = clamp(borderMask + wetHighlight * 0.85, 0.0, 1.0);
  float softFill = mix(1.0, mix(0.68, 1.0, softRim), setU * step(0.2, EDGE));
  float softGlow = step(0.2, EDGE) * EDGE * 0.30 * halo(max(dDisc, 0.0), 0.09);
  float a = max(body * softFill, softGlow) * alive;
  return vec4(inked(col, dDisc), a);
}`,
});

/**
 * A plump spiral-peaked dollop of cream that lands in the center and shears into twin curved lotion swirls
 * as the fingers work it into the skin. Padded inside r <= 0.74 so glow never clips the quad border.
 * c0: pale cream peak (core or primary), c1: cream body & fold (primary), c2: glossy spiral crest & rim (accent).
 */
export const creamDollop = defineShape({
  name: 'cream-dollop',
  about: 'A plump piped-cream dollop that lands and shears into twin curling smears as it is rubbed outward.',
  params: {
    spread: 0,
    reveal: 1,
    spin: 1,
    gloss: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_reveal, 0.0, 1.0);
  float alive = step(0.05, sc);
  float sp = clamp(p_spread, 0.0, 1.0);
  float dir = p_spin < 0.0 ? -1.0 : 1.0;

  vec2 q = rot2(dir * sp * 3.1) * (uv / max(sc, 0.05));
  float r = length(q);
  float ang = atan(q.y, q.x);

  // Smooth rounded cream drop with a soft piped teardrop peak (no sharp 3-point triangle!).
  float baseR = mix(0.42, 0.62, sp);
  float teardrop = (0.045 * (1.0 - 0.6 * sp)) * cos(ang - dir * r * 3.2);
  float dDrop = r - (baseR + teardrop);

  // As fingers rub it in (sp > 0.35), shear the dollop into twin curling comma smears sweeping outward.
  float smearU = smoothstep(0.32, 0.96, sp);
  float spiralPhase = sin(ang * 2.0 - dir * r * 5.2);
  float bandR = mix(0.18, 0.56, smearU);
  float bandW = mix(0.24, 0.10, smearU);
  float dSwirl = max(abs(r - bandR) - bandW, (0.18 - spiralPhase) * 0.28);

  float dBody = mix(dDrop, dSwirl, smoothstep(0.38, 0.82, sp));

  // Coiled piped-cream crest on top of the fresh dollop.
  float curlSpiral = abs(r - baseR * 0.45 * (0.45 + 0.55 * fract(dir * ang / 6.2831853 + 0.5))) - max(0.042, 0.85 * PIXEL);
  float curlMask = fillw(curlSpiral, 0.05) * (1.0 - smearU * 0.85);

  // Glossy wet crescent on upper-left of the fresh dollop.
  float spec = (1.0 - smoothstep(0.0, 0.22, length(q - vec2(-0.12 * baseR * dir, 0.14 * baseR)))) * (1.0 - smearU * 0.75);

  vec3 col = mix(c1, c0, 0.45 + 0.45 * smoothstep(baseR, 0.04, r));
  col = mix(col, c2, clamp(0.62 * curlMask + 0.45 * smoothstep(0.55, 1.0, r / max(baseR, 0.1)), 0.0, 1.0));
  col = mix(col, c0, clamp(spec * (0.55 + 0.35 * clamp(p_gloss, 0.2, 1.8)), 0.0, 0.88));

  float body = fillw(dBody, 0.05);
  float softGlow = step(0.2, EDGE) * EDGE * 0.34 * halo(max(dBody, 0.0), 0.08);
  float a = max(body, softGlow) * alive;
  float inkD = dBody * max(1.0, 0.13 / max(bandW * 1.4, 0.08));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Sunlit protective outer shield rim that sweeps out and seals the even low sheen.
 * Padded inside r <= 0.74 so glow never clips the quad border.
 * c0: bright outer seal crest (accent), c1: inner satin ring (primary), c2: outer sun-deflect ticks (secondary).
 */
export const glazeRim = defineShape({
  name: 'glaze-rim',
  about: 'A sunlit protective outer ring with curved sheen arcs that seals the settled lotion shield.',
  params: {
    radius: 0.70,
    width: 0.08,
    rot: 0,
    sheen: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float wBase = p_width;
  float minVis = mix(0.015, 0.005, step(0.2, EDGE));
  float alive = step(minVis, wBase);
  float w = max(wBase, 0.90 * PIXEL);

  vec2 q = rot2(p_rot) * uv;
  float r = length(q);
  float rad = clamp(p_radius, 0.08, 0.72);
  float ang = atan(q.y, q.x);

  // Primary continuous satin shield ring.
  float dRing = abs(r - rad) - w * 0.5;

  // Twin curved outer sun-deflection sheen arcs sitting just outside the main rim.
  float arcSector = abs(sin(ang * 2.0));
  float arcCut = (0.48 - arcSector) * rad * 0.7;
  float dArc = max(abs(r - (rad + w * 0.95)) - w * 0.34, arcCut);

  float dAll = min(dRing, dArc);
  float isArc = step(dArc, dRing);
  float glossWave = 0.5 + 0.5 * cos(ang * 2.0 - 1.2);
  vec3 ringCol = mix(c1, c0, 0.45 + 0.45 * glossWave * clamp(p_sheen, 0.2, 1.5));
  vec3 arcCol = mix(c2, c0, 0.55);
  vec3 col = mix(ringCol, arcCol, isArc);

  float body = fillw(dAll, max(w * 2.2, 0.05));
  float softGlow = step(0.2, EDGE) * EDGE * 0.42 * halo(max(dAll, 0.0), w * 1.2 + 0.025);
  float a = max(body, softGlow) * alive;
  float inkD = dAll * max(1.0, 0.13 / max(w * 1.5, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
