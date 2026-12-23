// Custom shape for ambient.brochure-rack-spin: a tall revolving multi-tier wire carousel brochure rack
// with foreshortened orbiting leaflet cards properly occluding the central spindle, bold header bands and wire shelves.
import { defineShape } from '../core/define.ts';

/**
 * Tall revolving wire brochure carousel with stacked tiers of orbiting leaflets sliding past a light sheen.
 * - c0: primary glossy brochure panels and sunlit rack faces (primary)
 * - c1: alternating brochure panels and shaded rack structure/pedestal (secondary)
 * - c2: brochure title header banners, chrome wire rails, finial and light-catching sheen (accent)
 * Clean on flat themes (EDGE < 0.2): crisp inked silhouette, solid glossy cards, clean release cutoff.
 */
export const brochureRack = defineShape({
  name: 'brochure-rack',
  about: 'A tall revolving wire carousel rack with stacked tiers of orbiting brochure leaflets (c0/c1) and header/wire accents (c2).',
  params: {
    spin: 0.0,
    tiers: 4.0,
    width: 0.84,
    sheen: 1.0,
    open: 1.0,
    bloom: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float scale = clamp(p_open, 0.0, 1.2);
  float rackR = 0.68 * clamp(p_width, 0.45, 1.25) * scale;
  float topY = 0.75 * scale;
  float botY = -0.72 * scale;

  // Central chrome spindle pole, top finial cap and pedestal base foot.
  vec2 spQ = abs(uv - vec2(0.0, 0.02 * scale)) - vec2(0.055 * scale, 0.82 * scale);
  float dSpindle = length(max(spQ, vec2(0.0))) + min(max(spQ.x, spQ.y), 0.0);

  vec2 footQ = abs(uv - vec2(0.0, -0.82 * scale)) - vec2(rackR * 0.72, 0.055 * scale);
  float dFoot = length(max(footQ, vec2(0.0))) + min(max(footQ.x, footQ.y), 0.0) - 0.02 * scale;

  float dKnob = length(uv - vec2(0.0, 0.85 * scale)) - 0.075 * scale;
  float dFrame = min(dSpindle, min(dFoot, dKnob));

  // Stacked leaflet tiers along [botY, topY].
  float tiers = clamp(floor(p_tiers + 0.5), 2.0, 6.0);
  float spanY = max(topY - botY, 0.1);
  float yNorm = (uv.y - botY) / spanY;
  float inStack = step(0.0, yNorm) * step(yNorm, 1.0);
  float tierIdx = clamp(floor(yNorm * tiers), 0.0, tiers - 1.0);
  float tierLocalY = fract(yNorm * tiers) - 0.5;
  float tierH = spanY / tiers;

  // Horizontal wire shelf bar holding the bottom of each leaflet tier.
  vec2 wireQ = vec2(abs(uv.x) - rackR * 1.04, abs((tierLocalY + 0.39) * tierH) - 0.022 * scale);
  float dWire = length(max(wireQ, vec2(0.0))) + min(max(wireQ.x, wireQ.y), 0.0);
  if (inStack < 0.5) dWire = 1.0;

  // Evaluate the 4 orbiting brochure leaflets on this tier, keeping the front-most hit (largest cos(ang)).
  float bestD = 1.0;
  float bestZ = -2.0;
  float bestIdx = 0.0;
  float bestCardX = 0.0;
  float bestCardY = 0.0;

  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    // Slight per-tier phase stagger so the four tiers slide past the window light one after another;
    // still exact periodic for every whole-turn increment of p_spin.
    float ang = p_spin * 6.2831853 + fi * 1.5707963 + tierIdx * 0.36;
    float cz = cos(ang);
    float sx = sin(ang);
    float cx = sx * rackR * 0.7;
    float cardHW = max(0.04 * scale, abs(cz) * rackR * 0.46);
    float cardHH = tierH * 0.4;
    vec2 rel = vec2(uv.x - cx, tierLocalY * tierH - 0.02 * tierH);
    vec2 cq = abs(rel) - vec2(cardHW, cardHH);
    float dCard = length(max(cq, vec2(0.0))) + min(max(cq.x, cq.y), 0.0) - 0.015 * scale;
    if (inStack > 0.5 && cz > -0.35 && dCard < 0.02 && cz > bestZ) {
      bestZ = cz;
      bestD = dCard;
      bestIdx = fi;
      bestCardX = rel.x / max(cardHW, 1e-4);
      bestCardY = rel.y / max(cardHH, 1e-4);
    } else if (inStack > 0.5 && cz > -0.35 && dCard < bestD && bestZ < -1.5) {
      bestD = dCard;
    }
  }

  float dAll = min(min(dFrame, dWire), bestD);

  // Clean cutoff on flat themes during release close so no 1px spindle stub remains.
  // Use fillw() sized to a brochure tier so individual cards and wire shelves stay crisp even in soft themes.
  float flatAlive = step(max(0.75 * px, 0.07), rackR);
  float alive = mix(flatAlive, 1.0, step(0.2, EDGE));
  float bodyCov = fillw(dAll, 0.22) * alive;

  // Soft sunlit lobby aura on soft themes only, strongest along the front light-catching face.
  float outerFade = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.92, 1.0, abs(uv.y)));
  float frontLight = exp(-pow(abs(uv.x / max(rackR * 0.8, 0.1)), 2.0) * 1.5);
  float haloAmt = EDGE * p_bloom * (0.2 + 0.36 * frontLight * clamp(p_sheen, 0.3, 1.8)) * halo(max(dAll, 0.0), 0.12) * outerFade * step(0.04, rackR);
  float cover = max(bodyCov, haloAmt);

  // Colouring:
  // - Wire frame / spindle / pedestal: metallic blend of c1 and c2
  // - Front brochure leaflets properly occlude the central spindle behind them!
  vec3 frameCol = mix(c1 * 0.82, c2, 0.42 + 0.36 * smoothstep(-0.3, 0.6, uv.y));
  float isOdd = mod(bestIdx + tierIdx, 2.0);
  vec3 panelBase = mix(c0, c1, isOdd * 0.85);
  // Top 36% brochure header banner in c2 (accent) + crisp printed text rules below it.
  float headerBand = smoothstep(0.2, 0.32, bestCardY);
  float copyLines = (1.0 - smoothstep(0.04, 0.15, abs(fract(bestCardY * 3.0) - 0.5))) * (1.0 - headerBand) * step(abs(bestCardX), 0.72);
  vec3 cardCol = mix(panelBase, c2, headerBand * 0.94);
  cardCol = mix(cardCol, mix(c0, c2, 0.55), copyLines * 0.42);

  // Crisp window-light sheen sliding across each glossy leaflet as it faces the viewer.
  float facing = clamp(bestZ * 0.5 + 0.5, 0.32, 1.0);
  float cardSheen = exp(-pow(abs((bestCardX - (1.0 - facing) * 0.75) * 1.7), 2.0)) * smoothstep(0.28, 0.95, bestZ) * clamp(p_sheen, 0.3, 1.8);
  vec3 litCard = cardCol * (0.8 + 0.25 * facing);
  vec3 sheenTint = clamp(mix(c2, c0, 0.4) * (1.2 + 0.22 * EDGE), vec3(0.0), vec3(1.0));
  litCard = mix(litCard, sheenTint, clamp(cardSheen * 0.62, 0.0, 0.82));

  // Front-facing cards occlude the spindle; horizontal wire shelf bar sits in front of the card's bottom lip.
  float onCard = fillw(bestD, 0.18) * step(-0.2, bestZ);
  float onWire = fillw(dWire, 0.12) * (1.0 - step(0.1, bestCardY + 0.85) * onCard);
  vec3 bodyRgb = mix(frameCol, litCard, onCard);
  bodyRgb = mix(bodyRgb, frameCol, onWire * 0.85);

  float inkScale = max(1.0, 0.075 / max(rackR * 0.45, 1e-4));
  vec3 inkedRgb = inked(bodyRgb, dAll * inkScale);

  vec3 haloCol = mix(c0, c2, 0.45);
  vec3 finalRgb = mix(haloCol, inkedRgb, clamp(bodyCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
