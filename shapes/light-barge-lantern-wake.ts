// Custom WGSL-portable shapes for light.barge-lantern-wake:
// 1. gunwaleHornLantern: wrought-iron maritime horn lantern with bail ring, vented hood, 3 translucent horn panes,
//    and warm internal flame light seeping and sliding smoothly across the panes as the barge deck rocks.
// 2. bargeWakeReflection: shimmering lantern reflection bars and gentle wake ripple rings on the night water below.
import { defineShape } from '../core/define.ts';

export const gunwaleHornLantern = defineShape({
  name: 'barge-gunwale-horn-lantern',
  about: 'A hanging wrought-iron horn lantern with translucent pale panes whose warm amber light slides side to side as the barge rocks.',
  thin: '',
  params: {
    scale: 1,
    glow: 1,
    shift: 0,
    open: 1,
  },
  glsl: `float sdBoxR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  if (p_scale < 0.02 || p_open < 0.02) return vec4(c0, 0.0);
  float sc = max(p_scale, 0.02);
  vec2 p = uv / sc;

  // Pivot-friendly vertical composition inside [-0.8, 0.8] UV.
  // 1. Iron bail ring & gunwale hanging hook at top.
  float ringD = abs(length(p - vec2(0.0, 0.64)) - 0.1) - 0.026;
  float stemD = sdSegment(p, vec2(0.0, 0.44), vec2(0.0, 0.56)) - 0.032;

  // 2. Stepped conical iron hood cap with chimney crown.
  float capTop = sdBoxR(p - vec2(0.0, 0.44), vec2(0.16, 0.055), 0.025);
  float capBrim = sdBoxR(p - vec2(0.0, 0.34), vec2(0.37, 0.055), 0.03);
  float hoodD = min(capTop, capBrim);

  // 3. Slightly barrel-tapered horn lantern body housing three pale translucent horn panes.
  float belly = 0.045 * (1.0 - clamp(p.y * p.y * 5.0, 0.0, 1.0));
  vec2 bodyP = p - vec2(0.0, -0.04);
  float bodyD = sdBoxR(bodyP, vec2(0.31 + belly, 0.33), 0.045);

  // 4. Heavy wrought-iron oil reservoir base tray and lower finial.
  float baseTray = sdBoxR(p - vec2(0.0, -0.43), vec2(0.36, 0.058), 0.028);
  float baseFoot = sdBoxR(p - vec2(0.0, -0.52), vec2(0.18, 0.042), 0.025);
  float baseD = min(baseTray, baseFoot);

  float ironD = min(min(ringD, stemD), min(hoodD, baseD));
  float fullD = min(ironD, bodyD);

  float aa = EDGE > 0.2 ? 0.02 : max(0.009, PIXEL * 0.85);

  // Inner translucent horn glass area (inset inside outer iron frame walls).
  float paneD = sdBoxR(bodyP, vec2(0.25 + belly, 0.28), 0.025);
  float inPane = 1.0 - smoothstep(-aa, aa, paneD);

  // Two vertical wrought-iron corner mullions + one faint horizontal tie bar dividing the 3 horn panes.
  float mullionX = abs(abs(p.x) - 0.115) - 0.024;
  float midBarY = abs(bodyP.y + 0.02) - 0.016;
  float mullionMask = max(1.0 - smoothstep(-aa, aa, mullionX), (1.0 - smoothstep(-aa, aa, midBarY)) * 0.72) * inPane;

  // Wrought-iron metal finish (c2 secondary) with warm reflected rim catchlight (c0 primary).
  float rimLight = clamp(1.0 - abs(p.x - p_shift * 0.16) * 2.4, 0.0, 1.0);
  vec3 ironCol = mix(c2 * 0.78, mix(c2, c0, 0.32), rimLight * 0.55 * clamp(p_glow, 0.2, 1.5));

  // Translucent pale horn panes: warm amber light seeping through and sliding dramatically left-to-right with p_shift!
  float lightX = clamp(p_shift, -1.0, 1.0) * 0.27;
  float lightY = -0.04 + 0.035 * cos(p_shift * 1.57);
  float distFlame = length((bodyP - vec2(lightX, lightY)) * vec2(1.28, 0.92));
  float glowStrength = clamp(0.45 + 0.55 * p_glow, 0.25, 1.85) * clamp(p_open, 0.0, 1.0);

  // Subtle scraped cow-horn horizontal translucency striations (zero loops).
  float hornGrain = 0.87 + 0.13 * sin(bodyP.y * 34.0 + bodyP.x * 5.0);
  float seepField = exp(-distFlame * distFlame * (5.6 / max(0.45, glowStrength)));
  float hotCore = exp(-distFlame * distFlame * 20.0) * clamp(glowStrength, 0.35, 1.45);

  // Opposite shadowed pane stays deeper translucent horn, while the flame-side pane glows rich c0 -> vivid c1!
  vec3 dimHorn = mix(c0 * 0.56, c2 * 0.72, 0.24) * hornGrain;
  vec3 litHorn = mix(dimHorn, c0 * hornGrain, clamp(0.2 + 0.92 * seepField, 0.0, 1.0));
  vec3 hornCol = mix(litHorn, c1, clamp(seepField * 0.52 + hotCore * 0.86, 0.0, 0.98));

  // Combine translucent horn panes with wrought-iron frame and mullions.
  float paneVisible = inPane * (1.0 - mullionMask);
  vec3 col = mix(ironCol, hornCol, paneVisible);

  // Subtle warm underside catchlight on the underside of the conical iron hood cap.
  float underHood = (1.0 - smoothstep(-aa, aa, capBrim)) * (1.0 - smoothstep(0.28, 0.35, p.y));
  col = mix(col, c1, underHood * 0.46 * clamp(p_glow, 0.2, 1.2));

  if (EDGE > 0.2) {
    float bodyA = (1.0 - smoothstep(-0.024, 0.024, fullD * sc));
    // Warm seeping halo visibly shifted toward the lit side of the lantern!
    float seepHalo = halo(max(length((p - vec2(lightX * 0.9, -0.04)) * vec2(0.95, 0.82)) - 0.32, 0.0) * sc, 0.18);
    float g = seepHalo * EDGE * clamp(0.24 * glowStrength, 0.08, 0.52);
    vec3 outCol = mix(mix(c0, c1, 0.54), col, clamp(bodyA * 1.15, 0.0, 1.0));
    return vec4(outCol, clamp(max(bodyA, g), 0.0, 1.0));
  }
  float bodyA = fill(fullD * sc);
  return vec4(inked(col, fullD * sc), bodyA);
}`,
});

export const bargeWakeReflection = defineShape({
  name: 'barge-wake-reflection',
  about: 'A soft oval of rocking amber lantern reflections and concentric wake ripples shimmering on dark water.',
  thin: '',
  params: {
    scale: 1,
    shift: 0,
    glow: 1,
    wave: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_scale < 0.02) return vec4(c0, 0.0);
  float sc = max(p_scale, 0.02);
  vec2 p = uv / sc;

  // Shallow perspective oval on the dark canal surface beneath the gunwale.
  vec2 wp = vec2(p.x * 0.88, p.y * 1.95);
  float ovalD = length(wp) - 0.68;

  float aa = EDGE > 0.2 ? 0.024 : max(0.011, PIXEL * 0.9);
  float shiftX = clamp(p_shift, -1.0, 1.0) * 0.34;
  float phase = U * 6.2831853 * max(1.0, floor(p_wave + 0.5));

  // Horizontal undulating lantern reflection bands sliding laterally with the rocking lamp.
  float wobble = sin(p.y * 22.0 + phase) * 0.065;
  float colDist = abs((p.x - shiftX) + wobble);
  float barStripes = 0.5 + 0.5 * cos(p.y * 34.0 - phase);
  float widthEnv = mix(0.26, 0.09, clamp(abs(p.y) * 2.1, 0.0, 1.0));
  float reflectMask = (1.0 - smoothstep(widthEnv * 0.52, widthEnv + aa, colDist)) * smoothstep(0.16, 0.72, barStripes);

  // Two gentle concentric wake-ripple rings spreading across the water surface.
  float rDist = length(wp - vec2(shiftX * 0.32, 0.0));
  float ring1 = 1.0 - smoothstep(0.022, 0.022 + aa, abs(rDist - (0.34 + 0.05 * sin(phase))));
  float ring2 = 1.0 - smoothstep(0.022, 0.022 + aa, abs(rDist - (0.56 + 0.04 * cos(phase))));
  float rippleMask = max(ring1, ring2 * 0.85);

  float glowAmt = clamp(0.45 + 0.45 * p_glow, 0.25, 1.45);
  // Dark water surface pool (c2 secondary) lit by rocking amber bars (c0 primary) and hot crests (c1 accent).
  vec3 col = mix(c2 * 0.85, c0, clamp(reflectMask * 0.9 * glowAmt, 0.0, 0.95));
  col = mix(col, c1, clamp(reflectMask * smoothstep(0.55, 0.95, barStripes) * 0.84 + rippleMask * 0.55, 0.0, 0.95));

  if (EDGE > 0.2) {
    float poolA = (1.0 - smoothstep(-0.14, 0.08, ovalD * sc)) * (0.42 + 0.54 * max(reflectMask, rippleMask * 0.7));
    float g = halo(max(ovalD * sc, 0.0), 0.09) * EDGE * 0.18 * glowAmt;
    return vec4(col, clamp(max(poolA, g), 0.0, 0.92));
  }
  // Crisp flat-theme mask: show water ripple rings + solid reflection bars cleanly without grey haze.
  float bandD = min(ovalD, 0.0);
  float flatMask = max(reflectMask, rippleMask);
  float shapeA = fill(ovalD * sc) * step(0.28, flatMask + 0.22 * (1.0 - smoothstep(-0.08, 0.02, ovalD)));
  return vec4(inked(col, bandD * sc), shapeA);
}`,
});
