// Shapes for screen.handheld-wobble-shake: scene stride warp, shifting edge parallax frame, viewfinder brackets, horizon level, and drifting reticle.
import { defineShape } from '../core/define.ts';

/**
 * Handheld stride warp: gently shifts and tilts the underlying scene in step with cobble footfalls.
 * Runs only on hosts that provide sceneImage; other hosts rely on the viewfinder and parallax edge layers.
 */
export const strideWarp = defineShape({
  name: 'stride-warp',
  about: 'Shifts and subtly rolls the underlying scene picture along a handheld walking stride.',
  params: {
    shiftX: 0,
    shiftY: 0,
    tilt: 0,
    pivotY: 0,
    strength: 1,
  },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - vec2(0.0, p_pivotY)) * vec2(ASPECT, 1.0);
  // Subtle horizon rotation around the jolt pivot plus lateral/vertical footfall shift.
  vec2 rotOff = vec2(-q.y, q.x) * p_tilt * 0.16;
  vec2 off = (vec2(p_shiftX, p_shiftY) * 0.04 + rotOff) * p_strength;
  // Taper cleanly near the far screen rim so sampling never pulls harsh streaks from the border.
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y)));
  return off * (0.25 + 0.75 * edgeFade);
}`,
});

/**
 * Shifting handheld lens-hood parallax border around the screen edge (fx.post).
 * c0 is the deep outer parallax shade, c1 the crisp inner bezel rim, and c2 the directional lean accent strip.
 */
export const parallaxEdge = defineShape({
  name: 'parallax-edge',
  about: 'A shifting camera edge parallax vignette and directional lean trim around the viewport perimeter.',
  params: {
    width: 0.22,
    shiftX: 0,
    shiftY: 0,
    lean: 0,
    px: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Shift the inner clear aperture opposite the camera stride to create tangible edge parallax.
  vec2 p = uv - vec2(p_shiftX, p_shiftY) * 0.14;
  float box = max(abs(p.x), abs(p.y));
  float inner = clamp(1.0 - p_width, 0.45, 0.999);
  float dBand = inner - box;

  float hard = step(0.5, p_px);
  float flatStyle = step(EDGE, 0.2);
  float isFlat = max(flatStyle, hard);

  // Soft themes get a smooth optical edge vignette; flat themes get a crisp slim parallax bezel (no low-alpha ghost).
  float vigSoft = smoothstep(inner - 0.06, 1.02, box) * 0.68;
  float rimLine = stroke(dBand, mix(0.015, 0.032, isFlat));
  float outerStrip = step(1.0 - p_width * 0.3, box);
  float vigFlat = max(rimLine, outerStrip);
  float baseCov = mix(vigSoft, vigFlat, isFlat);

  // Directional lean accent bar thickens along the side the walker's stride is leaning toward.
  float sideBias = clamp(uv.x * sign(p_lean + 1e-5) * abs(p_lean) * 1.45, 0.0, 1.0);
  float leanStart = min(1.0 - p_width * 0.72, 0.96);
  float leanZone = smoothstep(leanStart, 1.0, abs(uv.x)) * (0.3 + 0.7 * sideBias) * (1.0 - smoothstep(0.25, 0.92, abs(uv.y))) * smoothstep(0.02, 0.08, p_width);
  float leanCov = mix(leanZone * 0.65, step(0.32, leanZone) * outerStrip, isFlat);

  float cutoff = mix(step(0.01, p_width), step(0.065, p_width), isFlat);
  float cover = clamp(max(max(baseCov, rimLine * 0.95), leanCov), 0.0, 1.0) * cutoff;

  // Inner bezel rim and directional lean side-band take c2 (accent), outer parallax border takes c0 (secondary),
  // with subtle c1 (primary) outer corner trim so all three colour roles carry substantial visual weight.
  float cornerTrim = step(0.86, abs(uv.x)) * step(0.86, abs(uv.y)) * outerStrip;
  vec3 col = mix(c0, c1, cornerTrim * 0.85);
  col = mix(col, c2, clamp(max(rimLine * 0.95, leanCov / max(cover, 0.001) * 0.9), 0.0, 1.0));
  return vec4(col, cover);
}`,
});

/**
 * Swaying cinema viewfinder corner brackets and side film-gate ticks.
 * c0 is the main corner bracket colour, c1 the secondary tick/bevel marks, and c2 the corner index pips.
 */
export const viewfinderFrame = defineShape({
  name: 'viewfinder-frame',
  about: 'Four swaying camera viewfinder corner L-brackets with side film-gate ticks.',
  params: {
    span: 0.78,
    arm: 0.28,
    thick: 0.048,
    bloom: 1,
  },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float s = p_span;
  float t = max(p_thick * 0.5, 0.001);
  float a = p_arm;

  // Horizontal and vertical arms of each L-corner bracket.
  vec2 hBox = abs(q - vec2(s - a * 0.5, s)) - vec2(a * 0.5, t);
  float dH = length(max(hBox, vec2(0.0))) + min(max(hBox.x, hBox.y), 0.0);
  vec2 vBox = abs(q - vec2(s, s - a * 0.5)) - vec2(t, a * 0.5);
  float dV = length(max(vBox, vec2(0.0))) + min(max(vBox.x, vBox.y), 0.0);
  float dCorner = min(dH, dV);

  // Side registration ticks midway along left/right and top/bottom edges.
  vec2 sideBox = abs(q - vec2(s + 0.012, 0.0)) - vec2(t * 1.6, t * 0.85);
  float dSide = length(max(sideBox, vec2(0.0))) + min(max(sideBox.x, sideBox.y), 0.0);
  vec2 tbBox = abs(q - vec2(0.0, s + 0.012)) - vec2(t * 0.85, t * 1.6);
  float dTB = length(max(tbBox, vec2(0.0))) + min(max(tbBox.x, tbBox.y), 0.0);
  float dTicks = min(dSide, dTB);

  // Small inner corner accent pips tucked inside each L-bracket.
  float dPip = length(q - vec2(s - t * 3.4, s - t * 3.4)) - t * 0.95;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.6 * px, t);
  float dAll = min(dCorner, min(dTicks, dPip));
  // Keep edge width proportional to bracket thickness so neon corners stay razor-crisp instead of fuzzy.
  float softW = max(p_thick * 1.5, 0.04);
  float solid = max(fillw(dCorner, softW), max(fillw(dTicks, softW), fillw(dPip, softW)));
  float haloGlow = EDGE * p_bloom * 0.42 * halo(max(dAll, 0.0), p_thick * 1.8 + 0.03) * (1.0 - smoothstep(0.9, 1.0, max(q.x, q.y)));
  float cover = max(solid, haloGlow) * keep;

  float isTick = 1.0 - smoothstep(-0.008, 0.008, dTicks - dCorner);
  float isPip = 1.0 - smoothstep(-0.008, 0.008, dPip - min(dCorner, dTicks));
  vec3 col = mix(c0, c1, isTick);
  col = mix(col, c2, isPip);
  float inkD = dAll * max(1.0, 0.12 / max(t, 0.001));
  vec3 outRgb = mix(c0, inked(col, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Horizon pitch scale bar and sliding spirit-level bubble along the upper viewfinder edge.
 * c0 is the glowing level indicator, c1 the hot core center of the bubble, and c2 the horizon tick rail.
 */
export const horizonLevel = defineShape({
  name: 'horizon-level',
  about: 'A camera spirit-level bar with cadence scale ticks and a sliding bubble showing stride lean.',
  params: {
    width: 0.78,
    thick: 0.16,
    bubble: 0,
    ticks: 8,
    bloom: 1,
  },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  float t = max(p_thick * 0.5, 0.001);
  // Horizontal rail bar with crisp proportions inside a wide landscape quad.
  vec2 railBox = abs(uv) - vec2(p_width, t * 0.65);
  float dRail = length(max(railBox, vec2(0.0))) + min(max(railBox.x, railBox.y), 0.0);

  // Evenly spaced scale ticks along the bar (count reflects stride cadence).
  float n = max(floor(p_ticks + 0.5), 4.0);
  float stepX = (p_width * 1.82) / n;
  float tx = mod(uv.x + stepX * 0.5, stepX) - stepX * 0.5;
  vec2 tickBox = abs(vec2(tx, uv.y)) - vec2(t * 0.22, t * 2.1);
  float dTick = max(length(max(tickBox, vec2(0.0))) + min(max(tickBox.x, tickBox.y), 0.0), abs(uv.x) - p_width * 0.92);

  // Bold sliding spirit-level bubble capsule that glides along the rail with stride sway/tilt.
  float bx = clamp(p_bubble, -p_width * 0.72, p_width * 0.72);
  vec2 bubBox = abs(uv - vec2(bx, 0.0)) - vec2(t * 1.45, t * 2.2);
  float dBubble = length(max(bubBox, vec2(0.0))) + min(max(bubBox.x, bubBox.y), 0.0) - t * 0.35;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.55 * px, t);
  float dScale = min(dRail, dTick);
  float dAll = min(dScale, dBubble);
  float softW = max(p_thick * 1.2, 0.06);
  float solid = max(fillw(dScale, softW), fillw(dBubble, softW));
  float haloGlow = EDGE * p_bloom * 0.48 * halo(max(dAll, 0.0), p_thick * 1.4 + 0.04) * (1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solid, haloGlow) * keep;

  float isBubble = 1.0 - smoothstep(-0.012, 0.012, dBubble - dScale);
  float hotCore = 1.0 - smoothstep(0.0, max(t * 1.4, 0.03), length(vec2((uv.x - bx) * 0.75, uv.y * 0.6)));
  vec3 bubRgb = mix(c0, c1, hotCore * (0.55 + 0.3 * EDGE));
  vec3 col = mix(c2, bubRgb, isBubble);
  float inkD = dAll * max(1.0, 0.14 / max(t, 0.001));
  vec3 outRgb = mix(c0, inked(col, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Lagging handheld viewfinder center focus reticle (broken ring + crosshair arms).
 * c0 is the accent crosshair arms, c1 the primary focus ring, and c2 the hot center dot.
 */
export const driftReticle = defineShape({
  name: 'drift-reticle',
  about: 'A bold broken focus ring and crosshair that lags slightly behind handheld camera sway.',
  params: {
    radius: 0.56,
    thick: 0.115,
    bloom: 1,
  },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(uv);
  float t = max(p_thick * 0.5, 0.001);

  // Broken circular focus ring with clean gaps at the cardinal axes.
  float dRing = abs(r - p_radius) - t * 0.75;
  float axisCut = 0.15 - min(q.x, q.y);
  float dBrokenRing = max(dRing, axisCut);

  // Four crisp crosshair ticks straddling the ring.
  vec2 hArm = abs(q - vec2(p_radius, 0.0)) - vec2(0.2, t * 0.68);
  float dH = length(max(hArm, vec2(0.0))) + min(max(hArm.x, hArm.y), 0.0);
  vec2 vArm = abs(q - vec2(0.0, p_radius)) - vec2(t * 0.68, 0.2);
  float dV = length(max(vArm, vec2(0.0))) + min(max(vArm.x, vArm.y), 0.0);
  float dCross = min(dH, dV);

  // Bold center focus pip.
  float dDot = r - t * 1.15;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.55 * px, t);
  float dAll = min(min(dBrokenRing, dCross), dDot);
  float softW = max(p_thick * 1.2, 0.06);
  float solid = max(fillw(dBrokenRing, softW), max(fillw(dCross, softW), fillw(dDot, softW)));
  float haloGlow = EDGE * p_bloom * 0.48 * halo(max(dAll, 0.0), p_thick * 1.5 + 0.04) * (1.0 - smoothstep(0.86, 1.0, r));
  float cover = max(solid, haloGlow) * keep;

  float isCross = 1.0 - smoothstep(-0.01, 0.01, dCross - dBrokenRing);
  float isDot = 1.0 - smoothstep(-0.01, 0.01, dDot - min(dBrokenRing, dCross));
  vec3 col = mix(c1, c0, isCross);
  col = mix(col, c2, isDot * (0.65 + 0.3 * EDGE));
  float inkD = dAll * max(1.0, 0.14 / max(t, 0.001));
  vec3 outRgb = mix(c0, inked(col, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
