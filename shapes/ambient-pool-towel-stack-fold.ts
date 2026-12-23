// Shapes for ambient.pool-towel-stack-fold: a plump, striped cabana terry-cloth towel stack whose corner lifts
// and tucks neatly across a real reflected diagonal crease, plus a sunlit cloth sheen & woven hem trim overlay.
import { defineShape } from '../core/define.ts';

/**
 * A thick, rounded cabana terry-cloth towel stack with classic resort stripes, visible lower stacked layers,
 * and an exact geometric corner tuck: the cut top corner reflects cleanly across the diagonal crease line into
 * a real folded-over rounded terry flap with 90-degree turned stripes and a fading soft under-flap shadow.
 */
export const towelFold = defineShape({
  name: 'towel-fold',
  about:
    'A plush striped cabana terry towel stack with a true reflected corner tuck, soft crease shadow and stacked lower layers.',
  params: {
    /** Progress of the corner tuck 0..1 (0 flat open corner, 1 neatly tucked across the crease). */
    fold: 0.5,
    /** How deep across the towel the corner tucks (0.35..1.75). */
    depth: 1.0,
    /** 1 tucks the top-right corner, 2 tucks both top corners symmetrically. */
    corners: 1.0,
    /** Number of thick folded layers shown along the lower front stack edge (1..5). */
    layers: 3.0,
    /** Strength of the soft crease shadow beneath the tucked corner (fades as the cloth settles flat). */
    shadow: 0.8,
    /** Overall envelope scale 0..1.15. */
    scale: 1.0,
    /** 1 for flat themes (fx.look.solid > 0), 0 for soft-light themes. */
    solid: 0,
    /** 1 on light soft backdrops so dark core stays crisp. */
    onLight: 0,
  },
  glsl: `float sdRoundRectTowel(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.15);
  if (sc < 0.01) return vec4(0.0);
  vec2 p = uv / sc;

  float foldP = clamp(p_fold, 0.0, 1.0);
  float depth = clamp(p_depth, 0.35, 1.75);
  float nLayers = clamp(floor(p_layers + 0.5), 1.0, 5.0);
  float twoCorners = step(1.5, p_corners);

  float hw = 0.72;
  float hh = 0.42;
  float stackH = 0.062 * (nLayers - 1.0);
  vec2 topCenter = vec2(0.0, stackH * 0.48);
  vec2 qTop = p - topCenter;

  float dTopRect = sdRoundRectTowel(qTop, vec2(hw, hh), 0.10);

  // Lower stacked folded towels sit tucked neatly below the top towel (never poking behind the folded top corner!).
  vec2 stackCenter = vec2(0.0, -stackH * 0.52 - 0.06);
  float dStackRaw = sdRoundRectTowel(p - stackCenter, vec2(hw * 0.99, max(0.18, hh - 0.06 + stackH * 0.48)), 0.10);
  float dStack = max(dStackRaw, qTop.y - (hh - 0.16));

  // True 45-degree diagonal crease line across the top-right (and mirrored top-left when corners >= 2).
  vec2 fc = vec2(twoCorners > 0.5 ? abs(qTop.x) : qTop.x, qTop.y);
  vec2 nCrease = vec2(0.70710678, 0.70710678);
  float cornerReach = dot(vec2(hw, hh), nCrease); // ~0.806
  float tuckDist = (0.14 + 0.24 * depth) * foldP;
  float creaseOff = cornerReach - tuckDist;
  float dPastCrease = dot(fc, nCrease) - creaseOff;

  // Top towel with the tucked corner cleanly folded away behind the crease!
  float dCutTop = max(dTopRect, dPastCrease);

  // Exact geometric reflection of the cut-off corner across the crease line -> true folded triangular terry flap INSIDE the towel!
  vec2 qRefl = fc - 2.0 * nCrease * dPastCrease;
  float dReflRect = sdRoundRectTowel(qRefl, vec2(hw, hh), 0.10);
  float dFlap = foldP > 0.03 ? max(dReflRect, dPastCrease) : 10.0;
  float inFlap = step(dFlap, 0.0);

  float dBody = min(dStack, min(dCutTop, dFlap));
  float cov = fillw(dBody, 0.28);

  // Cabana stripes: vertical on the top towel, rotated 90 degrees (horizontal) on the turned-over folded corner flap!
  float stripeCoord = inFlap > 0.5 ? (qRefl.x * 5.0) : (qTop.x * 5.0);
  float stripe = step(0.55, fract(stripeCoord + 0.25));
  float terryNap = 0.92 + 0.08 * vnoise(p * 28.0);

  // Horizontal fold-layer pleat bands along the lower stacked front edge.
  float inLowerEdge = step(0.0, dTopRect) * step(dStack, 0.0);
  float pleatLine = (1.0 - smoothstep(0.0, 0.10, abs(fract((p.y + hh + stackH) / max(0.088, 0.01)) - 0.5) - 0.36));

  // Soft drop shadow cast beneath the folded triangular flap onto the towel face, fading as it settles flat.
  float flapShadow = (1.0 - smoothstep(0.0, 0.14, max(dFlap, 0.0))) * step(0.0, dFlap) * step(dCutTop, 0.0) * clamp(p_shadow, 0.0, 1.2) * step(0.06, foldP);

  // Crisp sunlit crease ridge highlight along the fold line.
  float dCreaseSeg = max(abs(dPastCrease), dTopRect + 0.01);
  float creaseHi = (1.0 - smoothstep(0.0, 0.034, dCreaseSeg)) * step(0.04, foldP);

  if (p_solid > 0.5) {
    if (cov < 0.002) return vec4(0.0);
    vec3 col = mix(c0, c2, stripe * 0.72);
    // Slightly brighten the underside of the folded flap so the tucked corner pops cleanly in toon & pixel!
    col = mix(col, c1, inFlap * 0.26);
    col = mix(col, c2, clamp(inLowerEdge * (0.46 + 0.4 * pleatLine) + flapShadow * 0.7, 0.0, 0.92));
    col = mix(col, c1, clamp(creaseHi * 0.85, 0.0, 1.0));
    float dFlapEdge = foldP > 0.04 ? abs(dFlap) : 10.0;
    float dInk = min(dBody, min(dFlapEdge, dCreaseSeg + 0.008));
    return vec4(inked(col, dInk), cov);
  }

  float quadGuard = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float aura = EDGE * 0.28 * halo(max(dBody, 0.0), 0.14) * quadGuard;
  float alpha = clamp(max(cov * 0.94, aura), 0.0, 1.0);

  vec3 cloth = mix(c0, c2, stripe * 0.72) * terryNap;
  float hiAmt = mix(0.82, 0.34, step(0.5, p_onLight));
  cloth = mix(cloth, c1, inFlap * 0.22 * hiAmt);
  cloth = mix(cloth, c2, clamp(inLowerEdge * (0.48 + 0.36 * pleatLine) + flapShadow * 0.78, 0.0, 0.92));
  cloth = mix(cloth, c1, clamp(creaseHi * hiAmt, 0.0, 1.0));
  vec3 col = mix(mix(c0, c2, 0.45), cloth, clamp(cov / max(alpha, 0.001), 0.0, 1.0));
  return vec4(col, alpha);
}`,
});

/**
 * The sunlit poolside cloth sheen, woven cabana accent hem band, and luminous diagonal crease highlight gliding across
 * the folded towel. Painted in c0 (accent), c1 (core), c2 (secondary) so accent holds a crisp, generous share.
 */
export const towelSheen = defineShape({
  name: 'towel-sheen',
  about:
    'A sunlit cloth sheen band, woven cabana accent hem and glowing fold-crease highlight sliding across the tucked towel.',
  params: {
    /** Progress of the corner tuck 0..1 (syncs the crease highlight to towelFold). */
    fold: 0.5,
    /** Fold depth (0.35..1.75). */
    depth: 1.0,
    /** 1 or 2 tucked corners. */
    corners: 1.0,
    /** Number of stack layers (matches towelFold vertical placement). */
    layers: 3.0,
    /** Position of the sweeping sunlight sheen band across the towel (-1.2..1.2). */
    sweep: 0.0,
    /** Brightness/width multiplier of the cloth sheen (0.3..2.0). */
    sheen: 1.0,
    /** Overall envelope scale 0..1.15. */
    scale: 1.0,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
    /** 1 on light soft backdrops so dark core stays crisp. */
    onLight: 0,
  },
  glsl: `float sdRoundRectSheen(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.15);
  if (sc < 0.01) return vec4(0.0);
  vec2 p = uv / sc;

  float foldP = clamp(p_fold, 0.0, 1.0);
  float depth = clamp(p_depth, 0.35, 1.75);
  float nLayers = clamp(floor(p_layers + 0.5), 1.0, 5.0);
  float twoCorners = step(1.5, p_corners);
  float sh = clamp(p_sheen, 0.3, 2.0);

  float hw = 0.72;
  float hh = 0.42;
  float stackH = 0.062 * (nLayers - 1.0);
  vec2 topCenter = vec2(0.0, stackH * 0.48);
  vec2 qTop = p - topCenter;

  float dTopRect = sdRoundRectSheen(qTop, vec2(hw, hh), 0.10);
  vec2 fc = vec2(twoCorners > 0.5 ? abs(qTop.x) : qTop.x, qTop.y);
  vec2 nCrease = vec2(0.70710678, 0.70710678);
  float cornerReach = dot(vec2(hw, hh), nCrease);
  float tuckDist = (0.14 + 0.24 * depth) * foldP;
  float creaseOff = cornerReach - tuckDist;
  float dPastCrease = dot(fc, nCrease) - creaseOff;
  float dCutTop = max(dTopRect, dPastCrease);

  // Decorative woven cabana accent trim band along the lower hem of the top towel.
  float trimH = max(0.056 * (0.75 + 0.25 * sh), 0.85 * PIXEL);
  float dTrim = max(abs(qTop.y + hh * 0.64) - trimH, dCutTop + 0.02);

  // Diagonal crease glow ribbon running right along the freshly tucked fold crease.
  float creaseW = max(0.036 * (0.72 + 0.28 * sh), 0.78 * PIXEL);
  float dCrease = foldP > 0.04 ? max(abs(dPastCrease) - creaseW, dTopRect + 0.018) : 10.0;

  // Sweeping diagonal sunlight sheen bar gliding smoothly across the plush terry surface.
  float swW = max(0.11 * (0.62 + 0.38 * sh), 0.9 * PIXEL);
  float dSweep = max(abs((qTop.x * 0.75 - qTop.y * 0.65) - p_sweep) - swW, dCutTop + 0.025);

  float dAll = min(min(dTrim, dCrease), dSweep);

  if (p_solid > 0.5) {
    float cov = fillw(dAll, 0.24);
    if (cov < 0.002) return vec4(0.0);
    float inSweep = fillw(dSweep, 0.2);
    float inCrease = fillw(dCrease, 0.2);
    vec3 col = mix(c0, c2, step(0.5, inSweep) * 0.22);
    col = mix(col, c1, clamp(inCrease * 0.65 + inSweep * 0.45, 0.0, 0.85));
    float inkD = dAll * max(1.0, 0.09 / max(creaseW, 0.01));
    return vec4(inked(col, inkD), cov);
  }

  float trimCov = max(fillw(dTrim, 0.2), EDGE * 0.55 * halo(max(dTrim, 0.0), 0.06));
  float creaseCov = foldP > 0.04 ? max(fillw(dCrease, 0.18), EDGE * 0.82 * halo(max(dCrease, 0.0), 0.11 * (0.7 + 0.3 * sh))) : 0.0;
  float sweepCov = max(fillw(dSweep, 0.24), EDGE * 0.62 * halo(max(dSweep, 0.0), 0.12)) * 0.72 * clamp(sh * 0.75, 0.35, 1.0);

  float alpha = clamp(max(max(trimCov * 0.92, creaseCov), sweepCov), 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(trimCov * 0.22, 0.0, 0.3));
  float coreW = mix(clamp(creaseCov * 0.72 + sweepCov * 0.62, 0.0, 1.0), clamp(creaseCov * 0.32, 0.0, 0.38), step(0.5, p_onLight));
  col = mix(col, c1, coreW);
  return vec4(col, alpha);
}`,
});
