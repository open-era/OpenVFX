// Shapes for pickup.ammo: a multi-round cartridge emblem and a tactical notched lock-on ring.
import { defineShape } from '../core/define.ts';

/**
 * 1 to 4 upright bullet cartridges arranged side by side in a clip.
 * c0 is the brass casing body, c1 is the pointed bullet tip and metallic highlight,
 * c2 is the extractor rim base, crimp collar and shadow edge.
 * Scales cleanly via p_size so flat themes shrink shut without alpha ghosts or checkerboards.
 */
export const ammoMark = defineShape({
  name: 'ammo-mark',
  about: 'Upright bullet cartridges (1 to 4 rounds) with pointed tips, casing bands and metallic sheen.',
  params: { size: 0.82, rounds: 3, gloss: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_size <= 0.015) return vec4(0.0);
  float s = max(p_size, 0.015);
  vec2 q = uv / s;
  float n = clamp(floor(p_rounds + 0.5), 1.0, 4.0);

  // Per-count proportions so 1 heavy shell, 2 shotgun shells, 3 clip rounds and 4 rifle rounds all read crisply.
  float w = 0.27;
  float stepX = 0.0;
  if (n > 3.5) {
    w = 0.118;
    stepX = 0.34;
  } else if (n > 2.5) {
    w = 0.148;
    stepX = 0.43;
  } else if (n > 1.5) {
    w = 0.195;
    stepX = 0.54;
  }

  float y0 = -0.58;
  float yS = 0.14;
  float y1 = 0.62;
  float rimH = 0.065;
  float bodyMid = 0.5 * (y0 + yS);
  float bodyHalfH = 0.5 * (yS - y0);
  float r1 = w * 0.94;
  float r2 = w * 0.28;
  float tipH = max(y1 - yS - r2, 0.05);
  float bSlope = clamp((r1 - r2) / tipH, 0.0, 0.95);
  float aSlope = sqrt(max(1.0 - bSlope * bSlope, 0.0001));

  float dMin = 1e5;
  float bestX = 0.0;
  float bestY = 0.0;

  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < n) {
      float cx = (fi - 0.5 * (n - 1.0)) * stepX;
      // Slight centre lift on 3-round clip for a dynamic silhouette.
      float lift = (n > 2.5 && n < 3.5 && abs(fi - 1.0) < 0.1) ? 0.055 : 0.0;
      vec2 p = q - vec2(cx, lift);

      // Casing cylinder body (slightly rounded rectangle).
      float corner = w * 0.16;
      vec2 bp = abs(p - vec2(0.0, bodyMid)) - vec2(w - corner, bodyHalfH - corner);
      float dBody = length(max(bp, 0.0)) + min(max(bp.x, bp.y), 0.0) - corner;

      // Bottom extractor rim flange.
      vec2 rp = abs(p - vec2(0.0, y0 + rimH)) - vec2(w * 1.13 - 0.02, rimH - 0.02);
      float dRim = length(max(rp, 0.0)) + min(max(rp.x, rp.y), 0.0) - 0.02;

      // Pointed ogive bullet tip (exact uneven capsule from shoulder yS to tip y1).
      vec2 ucp = vec2(abs(p.x), p.y - yS);
      float k = dot(ucp, vec2(-bSlope, aSlope));
      float dTip;
      if (k < 0.0) {
        dTip = length(ucp) - r1;
      } else if (k > aSlope * tipH) {
        dTip = length(ucp - vec2(0.0, tipH)) - r2;
      } else {
        dTip = dot(ucp, vec2(aSlope, bSlope)) - r1;
      }

      float dOne = min(min(dBody, dRim), dTip);
      if (dOne < dMin) {
        dMin = dOne;
        bestX = p.x;
        bestY = p.y;
      }
    }
  }

  float d = dMin * s;
  float body = fill(d);
  float bound = (1.0 - smoothstep(0.78, 0.98, length(uv)));
  float glowA = EDGE * 0.55 * halo(max(d, 0.0), 0.18 * s + 0.02) * bound;

  // Crisp 3-role colouring: c0 casing, c1 warhead tip + sheen, c2 rim base + crimp collar + shade.
  float bandSoft = mix(0.008, 0.032, clamp(EDGE, 0.0, 1.0));
  float isTip = smoothstep(yS - bandSoft, yS + bandSoft, bestY);
  float isRim = 1.0 - smoothstep(y0 + rimH * 2.1 - bandSoft, y0 + rimH * 2.1 + bandSoft, bestY);
  float isCollar = 1.0 - smoothstep(0.035, 0.035 + bandSoft, abs(bestY - yS));
  float isShade = smoothstep(w * 0.22, w * 0.72, bestX) * (1.0 - isTip * 0.4);
  float sheenBand = 1.0 - smoothstep(w * 0.14, w * 0.34 + bandSoft, abs(bestX + w * 0.34));
  float isSheen = sheenBand * smoothstep(y0 + rimH * 2.2, y0 + rimH * 3.0, bestY) * smoothstep(y1 - 0.06, y1 - 0.22, bestY) * p_gloss;

  vec3 col = mix(c0, c1, isTip);
  col = mix(col, c2, clamp(max(max(isRim, isCollar * 0.9), isShade * 0.55), 0.0, 1.0));
  col = mix(col, c1, clamp(isSheen * (1.0 - isTip * 0.35), 0.0, 0.85));

  float a = max(body, glowA);
  return vec4(inked(col, d), a);
}`,
});

/**
 * A tactical lock-on ring with four cardinal reticle ticks.
 * c0 is the ring body, c1 is the bright cardinal ticks, c2 is the inner core sheen.
 * Thinning p_width to 0 closes the ring cleanly without alpha ghosts in flat themes.
 */
export const tacticalRing = defineShape({
  name: 'tactical-ring',
  about: 'Expanding tactical lock ring with four cardinal aiming ticks.',
  params: { radius: 0.72, width: 0.12, ticks: 0.18, bloom: 0.8 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.004) return vec4(0.0);
  float halfW = p_width * 0.5;
  if (EDGE < 0.2 && halfW < max(PIXEL * 0.85, 0.024)) return vec4(0.0);
  float r = length(uv);
  float dCircle = abs(r - p_radius) - halfW;

  // Four cardinal ticks folded onto +x via 4-fold symmetry.
  vec2 aq = abs(uv);
  vec2 tq = (aq.x > aq.y) ? aq : aq.yx;
  float tickScale = clamp(p_width / 0.065, 0.0, 1.0);
  float tickHalfLen = max(0.001, p_ticks * 0.52 * tickScale);
  float tickHalfW = p_width * 0.62;
  vec2 tb = abs(tq - vec2(p_radius - tickHalfLen * 0.35, 0.0)) - vec2(tickHalfLen, tickHalfW);
  float dTick = length(max(tb, 0.0)) + min(max(tb.x, tb.y), 0.0);

  float d = min(dCircle, dTick);
  float a = max(fill(d), EDGE * 0.52 * p_bloom * halo(max(d, 0.0), p_width * 1.4 + 0.02));

  // Keep ink outline proportional when the ring thins so toon does not turn it all-ink.
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  float innerMix = clamp(1.0 - abs(r - p_radius) / max(halfW, 0.001), 0.0, 1.0);
  vec3 ringCol = mix(c0, c2, innerMix * 0.45);
  float tickMask = (1.0 - smoothstep(-0.015, 0.015, dTick - dCircle));
  vec3 col = mix(ringCol, c1, tickMask);

  return vec4(inked(col, inkD), a);
}`,
});
