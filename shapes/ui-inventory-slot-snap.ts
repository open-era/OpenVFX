// Custom shapes for ui.inventory-slot-snap: a beveled inventory grid slot cell with corner snap brackets
// and a crisp vintage brass key ghost silhouette.
import { defineShape } from '../core/define.ts';

/**
 * Rounded square inventory grid cell with tactile corner bracket ticks and a diagonal gloss sweep.
 * c0 = recessed slot rim (secondary), c1 = active border frame (primary), c2 = corner bracket highlight & sheen (accent).
 */
export const slotCell = defineShape({
  name: 'slot-cell',
  about: 'A rounded inventory slot frame with corner snap brackets and a brief diagonal light sheen.',
  params: { size: 0.72, width: 0.13, corner: 0.16, sheen: 0.5, fillAmt: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  if (p_width < 0.025) return vec4(0.0);
  float hw = p_width * 0.5;

  // Rounded box SDF centered at origin.
  float r = clamp(p_corner, 0.04, 0.3);
  vec2 b = vec2(max(0.12, p_size) - r);
  vec2 q = abs(uv) - b;
  float boxD = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;

  // Frame band + thickened corner snap brackets; guaranteed at least 1.5 art pixels thick in pixel themes.
  float inCorner = step(p_size * 0.40, abs(uv.x)) * step(p_size * 0.40, abs(uv.y));
  float effW = max(hw, 0.85 * PIXEL) * (1.0 + 0.42 * inCorner);
  float frameD = abs(boxD) - effW;

  // Inner recessed socket tint on soft themes.
  float innerFill = soft * p_fillAmt * (1.0 - smoothstep(-0.06, 0.03, boxD));

  // Diagonal gloss sweep across the slot border.
  float sweepPos = mix(-1.2, 1.2, clamp(p_sheen, 0.0, 1.0));
  float sweep = (1.0 - smoothstep(0.0, 0.28, abs((uv.x + uv.y) * 0.7071 - sweepPos)));

  // Strong secondary across outer bevel, primary across inner frame, accent across corner brackets and gloss sweep.
  float rimT = clamp((boxD + effW) / max(2.0 * effW, 1e-4), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.30, 0.65, rimT));
  col = mix(col, c2, clamp(0.70 * inCorner + 0.55 * sweep, 0.0, 1.0));

  float body = fill(frameD);
  float edgeFade = (1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y))));
  float outerHalo = soft * 0.36 * halo(max(frameD, 0.0), 0.12) * edgeFade;
  float a = max(body * edgeFade, max(outerHalo, innerFill * edgeFade));

  float inkD = frameD * max(1.0, 0.12 / max(effW * 2.0, 1e-4));
  vec3 fillCol = mix(c0, c2, clamp(0.45 * inCorner + 0.45 * sweep, 0.0, 1.0));
  vec3 outCol = mix(fillCol, inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});

/**
 * Vintage brass key ghost silhouette: circular ring bow with hole, collared shaft, and notched double-tooth bit.
 * c0 = warm key body (primary), c1 = beveled rim & shadow depth (secondary), c2 = specular glint & crest sheen (accent).
 */
export const brassKey = defineShape({
  name: 'brass-key',
  about: 'A stylized vintage key silhouette with a ring bow, collared shaft and notched bit.',
  params: { scale: 0.78, sheen: 0.5, ghost: 0.82 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.4, EDGE);
  float sc = max(0.01, p_scale);
  if (p_scale < 0.12) return vec4(0.0);
  if (soft < 0.01 && sc < 2.2 * px) return vec4(0.0);

  vec2 p = uv / sc;

  // 1. Key bow (ring handle on the left at x = -0.44) with hollow inner eye.
  vec2 bowP = p - vec2(-0.44, 0.0);
  float bowR = length(bowP);
  float bowHole = mix(0.12, 0.17, 1.0 - clamp(p_ghost, 0.0, 1.0));
  float bowD = max(bowR - 0.31, bowHole - bowR);

  // 2. Central horizontal shaft running from bow edge (-0.18) to tip (+0.66).
  vec2 shP = abs(p - vec2(0.24, 0.0)) - vec2(0.42, 0.080);
  float shaftD = length(max(shP, vec2(0.0))) + min(max(shP.x, shP.y), 0.0) - 0.02;

  // 3. Decorative collar ring near the bow (-0.10).
  vec2 colP = abs(p - vec2(-0.10, 0.0)) - vec2(0.042, 0.135);
  float collarD = length(max(colP, vec2(0.0))) + min(max(colP.x, colP.y), 0.0) - 0.015;

  // 4. Notched two-tooth key bit hanging below the right end of the shaft.
  vec2 t1P = abs(p - vec2(0.35, -0.18)) - vec2(0.072, 0.125);
  float tooth1D = length(max(t1P, vec2(0.0))) + min(max(t1P.x, t1P.y), 0.0) - 0.015;
  vec2 t2P = abs(p - vec2(0.56, -0.20)) - vec2(0.076, 0.150);
  float tooth2D = length(max(t2P, vec2(0.0))) + min(max(t2P.x, t2P.y), 0.0) - 0.015;
  vec2 barP = abs(p - vec2(0.46, -0.115)) - vec2(0.145, 0.052);
  float barD = length(max(barP, vec2(0.0))) + min(max(barP.x, barP.y), 0.0) - 0.01;

  float d = min(min(bowD, shaftD), min(collarD, min(min(tooth1D, tooth2D), barD))) * sc;

  // Bevel shading: lower/outer half carries secondary depth, upper body primary, sweeping glint & bow rim accent.
  float bevel = (1.0 - smoothstep(-0.18, 0.14, p.y));
  float sweepPos = mix(-0.95, 0.95, clamp(p_sheen, 0.0, 1.0));
  float glint = (1.0 - smoothstep(0.0, 0.26, abs((p.x + p.y * 0.6) - sweepPos)));
  float rimHigh = smoothstep(-0.09 * sc, -0.01 * sc, d) * smoothstep(-0.1, 0.25, p.y);

  vec3 col = mix(c0, c1, clamp(0.20 + 0.65 * bevel, 0.0, 1.0));
  col = mix(col, c2, clamp(0.70 * glint * (0.55 + 0.45 * p_ghost) + 0.55 * rimHigh, 0.0, 1.0));

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));
  float ghostHalo = soft * (0.38 + 0.28 * p_ghost) * halo(max(d, 0.0), 0.14) * edgeFade;
  float a = max(body * edgeFade, ghostHalo);

  float inkD = d * max(1.0, 0.12 / max(sc * 0.16, 1e-4));
  vec3 outCol = mix(c0, inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});
