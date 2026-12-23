// Shapes for light.breakfast-buffet-chafers: overhead row of warming buffet heat lamps with downward light cones,
// and the polished steel chafing dish whose rim lights up section by section.
import { defineShape } from '../core/define.ts';

/**
 * Overhead buffet rail holding 2 to 5 domed heat lamps that ignite left-to-right and cast overlapping
 * warm conical beams down toward the chafing dish.
 * c0 is the warm lamp glow & beam, c1 is the brushed steel rail/hoods & deep warm-up tone, c2 is the bright bulb filament & catchlight.
 */
export const buffetHeatLamps = defineShape({
  name: 'buffet-heat-lamps',
  about: 'A row of overhead domed heat lamps flickering on left to right and casting warm cones of light.',
  params: { count: 3, progress: 1.0, amber: 1.0, spread: 1.0, beam: 1.0, open: 1.0 },
  thin: 'open',
  glsl: `float sdLampBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

float sdLampCone(vec2 p, float yTop, float yBot, float wTop, float wBot) {
  float t = clamp((yTop - p.y) / max(yTop - yBot, 0.001), 0.0, 1.0);
  float hw = mix(wTop, wBot, t);
  vec2 d = vec2(abs(p.x) - hw, max(p.y - yTop, yBot - p.y));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float flatMask = step(EDGE, 0.2);
  if (op <= (flatMask > 0.5 ? 0.24 : 0.02)) return vec4(0.0);

  float px = max(PIXEL, 0.006);
  float n = clamp(floor(p_count + 0.5), 2.0, 5.0);
  float span = 0.50;
  float railY = 0.66;
  float hoodY = 0.46;
  float coneBot = -0.52;
  float beamPow = clamp(p_beam, 0.0, 1.0);
  float quadMask = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));

  // Overhead horizontal mounting bar (keep rail bold until clean cutoff on flat themes).
  float railH = max(0.04 * (0.45 + 0.55 * op), 0.9 * PIXEL);
  float dRail = sdLampBox(vec2(uv.x, uv.y - railY), vec2((span + 0.12) * (0.65 + 0.35 * op), railH));

  float dHoods = 10.0;
  float dBulbs = 10.0;
  float bestBulbHeat = 0.0;
  float coneA = 0.0;
  vec3 coneCol = c0;
  float haloSum = 0.0;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < n) {
      float frac = n > 1.5 ? fi / (n - 1.0) : 0.5;
      float lx = mix(-span, span, frac);

      // Sequential left-to-right ignition: each lamp switches on and warms smoothly from dull to bright amber.
      float startAt = frac * 0.52;
      float rawHeat = clamp((p_progress - startAt) / 0.34, 0.0, 1.0);
      // Single gentle filament ignition swell (no rapid strobing).
      float swell = 1.0 + 0.16 * sin(rawHeat * 3.14159265) * (1.0 - rawHeat * 0.4);
      float heat = rawHeat * rawHeat * (3.0 - 2.0 * rawHeat) * swell * beamPow;

      // Vertical stem + flared heat-lamp shade hood.
      float dStem = sdLampBox(vec2(uv.x - lx, uv.y - 0.56), vec2(max(0.022 * op, 0.75 * PIXEL), 0.1));
      float hoodW = clamp(0.15 * (3.0 / max(n, 2.0)), 0.088, 0.16) * (0.55 + 0.45 * op);
      float dShade = sdLampCone(vec2(uv.x - lx, uv.y), hoodY + 0.08, hoodY - 0.10, hoodW * 0.48, hoodW);
      dHoods = min(dHoods, min(dStem, dShade));

      // Glowing heat bulb nestled inside the lower rim of the hood.
      vec2 bulbP = vec2(uv.x - lx, uv.y - (hoodY - 0.11));
      float bulbR = max(hoodW * 0.54, 1.0 * PIXEL);
      float dB = length(bulbP * vec2(1.0, 1.4)) - bulbR;
      if (dB < dBulbs) {
        dBulbs = dB;
        bestBulbHeat = heat;
      }

      // Downward warm light cone fanning onto the chafing dish below.
      if (heat > 0.06) {
        float cTop = hoodW * 0.7;
        float cBot = clamp(hoodW * (1.65 + 0.85 * p_spread), 0.15, 0.36) * op;
        float dCone = sdLampCone(vec2(uv.x - lx, uv.y), hoodY - 0.12, coneBot, cTop, cBot);
        float cFill = fillw(dCone, mix(0.32, 0.14, flatMask));
        float hT = clamp(((hoodY - 0.12) - uv.y) / max((hoodY - 0.12) - coneBot, 0.01), 0.0, 1.0);
        float coneHalf = max(mix(cTop, cBot, hT), 0.01);
        float sideFrac = clamp(abs(uv.x - lx) / coneHalf, 0.0, 1.0);
        float coneFade = mix(1.0, 0.36, hT) * smoothstep(-0.66, -0.44, uv.y) * quadMask;

        float cAlpha = 0.0;
        vec3 thisConeCol = c0;
        if (flatMask > 0.5) {
          // Flat themes: sleek cel-shaded outer spotlight rays (c0) + pure accent centre ray (c2), zero mud!
          float rayEdge = step(0.74, sideFrac) * step(sideFrac, 1.02);
          float centerRay = step(sideFrac, 0.16) * step(hT, 0.78);
          cAlpha = cFill * step(0.32, heat) * max(rayEdge, centerRay);
          thisConeCol = centerRay > 0.5 ? c2 : c0;
        } else {
          cAlpha = cFill * heat * coneFade * clamp(0.45 * p_amber, 0.2, 0.74);
          thisConeCol = mix(c1, mix(c0, c2, 0.35 * heat), clamp(0.38 + 0.62 * heat, 0.0, 1.0));
        }

        if (cAlpha > coneA) {
          coneA = cAlpha;
          coneCol = thisConeCol;
        }
        float bHalo = EDGE * 0.52 * heat * clamp(p_amber, 0.35, 1.5) * op * quadMask * halo(max(dB, 0.0), 0.22);
        haloSum = max(haloSum, bHalo);
      }
    }
  }

  float dMetal = min(dRail, dHoods);
  float metalA = fillw(dMetal, 0.16) * step(0.6 * px, railH);
  float bulbA = fillw(dBulbs, 0.16) * step(0.6 * px, railH);

  // Colouring: brushed c1 steel rail/hoods with crisp c2 highlight; bulbs warm cleanly from c1 -> c0 -> c2.
  vec3 metalCol = mix(c1, c2, flatMask > 0.5 ? step(0.56, uv.y) * 0.85 : smoothstep(0.36, 0.58, uv.y) * 0.45);
  vec3 bulbCol = flatMask > 0.5
    ? (bestBulbHeat > 0.55 ? c2 : bestBulbHeat > 0.2 ? c0 : c1)
    : mix(mix(c1, c0, clamp(bestBulbHeat * 1.1, 0.0, 1.0)), c2, clamp((bestBulbHeat - 0.35) * 1.15, 0.0, 0.85));

  float inkScale = max(1.0, 0.12 / max(railH, 0.02));
  vec3 inkedMetal = inked(metalCol, dMetal * inkScale);
  vec3 inkedBulb = inked(bulbCol, dBulbs * inkScale);

  float solidA = max(metalA, bulbA);
  float a = max(max(solidA, coneA), haloSum);

  vec3 col = mix(coneCol, inkedBulb, smoothstep(0.05, 0.45, bulbA));
  col = mix(col, inkedMetal, smoothstep(0.05, 0.45, metalA));
  if (solidA < 0.05 && coneA < 0.05) {
    col = mix(c0, c2, 0.45);
  }
  return vec4(col, a);
}`,
});

/**
 * A polished rectangular steel chafing dish with side handles, domed lid and rolled rim that lights up
 * progressively left-to-right as each overhead heat lamp warms up.
 * c0 is the warm glowing steel rim, c1 is the brushed stainless dish body, c2 is the bright specular rim shine.
 */
export const steelChaferTray = defineShape({
  name: 'buffet-chafer-tray',
  about: 'A polished steel chafing dish whose rolled rim illuminates left to right under overhead heat lamps.',
  params: { wave: 1.0, rimW: 1.0, amber: 1.0, open: 1.0 },
  thin: 'open',
  glsl: `float sdRoundedTray(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float flatMask = step(EDGE, 0.2);
  if (op <= (flatMask > 0.5 ? 0.24 : 0.02)) return vec4(0.0);

  float px = max(PIXEL, 0.006);
  float s = 0.56 + 0.44 * op;
  // Wide rectangular steel chafing dish sitting cleanly inside [-0.82, 0.82].
  float tw = 0.72 * s;
  float th = 0.34 * s;
  float dRimOuter = sdRoundedTray(uv, vec2(tw, th), 0.09 * s);

  float rimThick = clamp(0.088 * clamp(p_rimW, 0.45, 1.85), 0.042, 0.165) * s;
  float dInner = sdRoundedTray(uv, vec2(max(tw - rimThick, 0.18), max(th - rimThick * 0.85, 0.09)), 0.05 * s);

  // Twin stainless side handles left and right of the chafer rim.
  vec2 hP = vec2(abs(uv.x) - (tw + 0.045 * s), uv.y);
  float dHandles = sdRoundedTray(hP, vec2(0.065 * s, 0.14 * s), 0.03 * s);
  float dAll = min(dRimOuter, dHandles);

  float trayA = fillw(dAll, 0.16) * step(0.6 * px, th);
  float inPan = fillw(dInner, 0.14);
  float onRim = clamp(fillw(dRimOuter, 0.14) - inPan, 0.0, 1.0);

  // Progressive left-to-right warm illumination wave across the tray as each heat lamp switches on.
  float xT = clamp((uv.x + tw) / max(2.0 * tw, 0.01), 0.0, 1.0);
  float lit = smoothstep(xT - 0.16, xT + 0.14, clamp(p_wave, 0.0, 1.3) * 1.08);
  float frontCrest = smoothstep(-0.08, 0.18, abs(uv.y + th * 0.55));
  float sheenBand = (1.0 - smoothstep(0.02, 0.24, abs(uv.x - (p_wave * 1.5 - 0.75) * tw)));

  // Brushed steel dish body (c1) warmed by the overhead lamps into glowing amber-gold (c0) and specular rim glint (c2).
  vec3 panCol = flatMask > 0.5
    ? mix(c1, c0, step(0.45, lit) * 0.82)
    : mix(c1, c0, lit * (0.38 + 0.24 * clamp(p_amber, 0.35, 1.6)));
  panCol = mix(panCol, c2, sheenBand * lit * (flatMask > 0.5 ? 0.85 : 0.45));

  vec3 rimCol = flatMask > 0.5
    ? mix(c1, c0, step(0.35, lit))
    : mix(c1, c0, clamp(0.25 + 0.75 * lit, 0.0, 1.0));
  rimCol = mix(rimCol, c2, lit * (flatMask > 0.5 ? step(0.5, 1.0 - frontCrest) * 0.85 : 0.38 + 0.44 * (1.0 - frontCrest)));

  vec3 col = mix(c1, rimCol, onRim);
  col = mix(col, panCol, inPan);

  float inkScale = max(1.0, 0.12 / max(rimThick, 0.03));
  vec3 inkedCol = inked(col, dAll * inkScale);

  float rimHalo = EDGE * 0.48 * lit * op * clamp(p_amber, 0.35, 1.6) * halo(max(dRimOuter, 0.0), 0.16 * s + 0.03);
  float a = max(trayA, rimHalo);
  return vec4(mix(mix(c0, c2, 0.35), inkedCol, smoothstep(0.05, 0.45, trayA)), a);
}`,
});
