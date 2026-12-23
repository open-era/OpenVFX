// Shapes for fire.pizzicato-spark-hop: fantasy harp soundboard bridge with glowing pins & plucked string, and blazing hop spark orb.
import { defineShape } from '../core/define.ts';

/**
 * Carved fantasy harp soundboard bridge with left launch pin, far landing pin and a taut vibrating plucked string.
 * c0 is the soundboard wood bridge, c1 the metallic bridge pins & taut string, and c2 the pluck flare sheen.
 */
export const harpBridge = defineShape({
  name: 'harp-bridge',
  about: 'A carved harp soundboard bridge with two metallic bridge pins and a vibrating plucked string.',
  params: {
    pinSpan: 0.72,
    twang: 0.85,
    leftGlow: 1,
    rightGlow: 0,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float pxPos = clamp(p_pinSpan, 0.45, 0.84);

  // Carved arched wooden harp soundboard bridge spanning horizontally beneath the pins.
  float arch = 0.06 * (1.0 - (uv.x / max(pxPos + 0.14, 0.3)) * (uv.x / max(pxPos + 0.14, 0.3)));
  vec2 boardQ = abs(uv - vec2(0.0, -0.36 + arch)) - vec2(pxPos + 0.14, 0.24);
  float dBoard = length(max(boardQ, vec2(0.0))) + min(max(boardQ.x, boardQ.y), 0.0) - 0.03;

  // Decorative carved bevel rail across the bridge saddle.
  vec2 railQ = abs(uv - vec2(0.0, -0.14 + arch)) - vec2(pxPos + 0.06, 0.06);
  float dRail = length(max(railQ, vec2(0.0))) + min(max(railQ.x, railQ.y), 0.0) - 0.015;

  // Left launch bridge pin and right far landing bridge pin with rounded brass heads.
  vec2 pinLQ = abs(uv - vec2(-pxPos, 0.08)) - vec2(0.055, 0.19);
  float dPinL = length(max(pinLQ, vec2(0.0))) + min(max(pinLQ.x, pinLQ.y), 0.0) - 0.02;
  float dHeadL = length(uv - vec2(-pxPos, 0.31)) - 0.095;
  float dLeftPin = min(dPinL, dHeadL);

  vec2 pinRQ = abs(uv - vec2(pxPos, 0.08)) - vec2(0.055, 0.19);
  float dPinR = length(max(pinRQ, vec2(0.0))) + min(max(pinRQ.x, pinRQ.y), 0.0) - 0.02;
  float dHeadR = length(uv - vec2(pxPos, 0.31)) - 0.095;
  float dRightPin = min(dPinR, dHeadR);
  float dPins = min(dLeftPin, dRightPin);

  // Taut harp string vibrating in a damped standing wave between the two bridge pins.
  float inStr = clamp((uv.x + pxPos) / max(pxPos * 2.0, 0.1), 0.0, 1.0);
  float env = sin(inStr * 3.14159265);
  float decay = exp(-U * 3.0);
  float vib = p_twang * 0.2 * decay * env * sin(U * 34.0);
  float strY = 0.24 + vib;
  float dStrX = max(abs(uv.x) - pxPos, 0.0);
  float dStr = length(vec2(dStrX, uv.y - strY)) - (0.042 + 0.018 * decay * clamp(p_twang, 0.1, 1.5));

  float dWood = min(dBoard, dRail);
  float dAll = min(min(dWood, dPins), dStr);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.6 * px, 0.12);
  float solid = fill(dAll);

  // Pluck glow blooming around the active launch pin, far landing pin and vibrating string (soft themes).
  float lGlow = EDGE * p_bloom * clamp(p_leftGlow, 0.0, 1.4) * 0.62 * halo(max(dLeftPin, 0.0), 0.3);
  float rGlow = EDGE * p_bloom * clamp(p_rightGlow, 0.0, 1.4) * 0.62 * halo(max(dRightPin, 0.0), 0.3);
  float sGlow = EDGE * p_bloom * clamp(p_twang, 0.1, 1.5) * 0.42 * decay * halo(max(dStr, 0.0), 0.18);
  float glowMask = max(max(lGlow, rGlow), sGlow) * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solid, glowMask) * keep;

  // Soundboard wood grain in c0 (secondary) catching warm pluck reflection in c2 (primary).
  float grain = 0.5 + 0.5 * sin(uv.y * 42.0 + 1.5 * sin(uv.x * 6.0));
  float centerSheen = (1.0 - smoothstep(0.0, pxPos * 1.05, abs(uv.x))) * smoothstep(-0.52, -0.08, uv.y);
  float pinLight = max(clamp(p_leftGlow, 0.0, 1.2) * (1.0 - smoothstep(0.0, 0.65, length(uv - vec2(-pxPos, 0.1)))),
                       clamp(p_rightGlow, 0.0, 1.2) * (1.0 - smoothstep(0.0, 0.65, length(uv - vec2(pxPos, 0.1)))));
  vec3 woodCol = mix(c0 * (0.82 + 0.18 * grain), c2, clamp((0.28 * centerSheen + 0.52 * pinLight) * (0.45 + 0.55 * EDGE), 0.0, 1.0));

  // Metallic pins & plucked string in c1 (accent) flaring crisply to c2 (primary) on pluck/landing (binary threshold on flat themes avoids olive mid-mix).
  float pinMask = (1.0 - smoothstep(-0.015, 0.015, dPins));
  float lHot = (1.0 - smoothstep(-0.02, 0.02, dLeftPin)) * clamp(p_leftGlow, 0.0, 1.2);
  float rHot = (1.0 - smoothstep(-0.02, 0.02, dRightPin)) * clamp(p_rightGlow, 0.0, 1.2);
  float pinHot = lHot + rHot;
  float pinMix = mix(step(0.5, pinHot), clamp(pinHot * 0.65, 0.0, 1.0), EDGE);
  vec3 pinCol = mix(c1, c2, pinMix);

  float strMask = (1.0 - smoothstep(-0.015, 0.015, dStr));
  float strRing = decay * clamp(p_twang, 0.1, 1.5);
  float strMix = mix(step(0.35, strRing), clamp(0.32 + 0.55 * strRing, 0.0, 1.0), EDGE);
  vec3 strCol = mix(c1, c2, strMix);

  vec3 body = woodCol;
  body = mix(body, pinCol, pinMask);
  body = mix(body, strCol, strMask);

  float inkD = min(dWood, min(dPins * 1.4, dStr * 1.65));
  vec3 inkedBody = inked(body, inkD);
  vec3 outRgb = mix(c2, inkedBody, clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Crisp blazing pizzicato spark bead with a 4-point musical star flare and hot core.
 * c0 is the bright ember body, c1 the 4-point star corona rays, and c2 the hot inner spark heart.
 */
export const sparkOrb = defineShape({
  name: 'spark-orb',
  about: 'A blazing pizzicato spark bead with four-point musical star rays and a hot core.',
  params: {
    radius: 0.42,
    ray: 0.78,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(p_radius, 0.05);
  float dCore = r - rad;

  // Razor-sharp 4-point musical spark star rays tapering smoothly to fine diamond tips.
  vec2 au = abs(uv);
  float raySpan = max(p_ray, rad);
  float tx = clamp(au.x / max(raySpan, 0.05), 0.0, 1.0);
  float ty = clamp(au.y / max(raySpan, 0.05), 0.0, 1.0);
  float dRayH = length(vec2(max(au.x - raySpan, 0.0), au.y)) - rad * 0.34 * pow(1.0 - tx, 1.65);
  float dRayV = length(vec2(au.x, max(au.y - raySpan, 0.0))) - rad * 0.34 * pow(1.0 - ty, 1.65);
  float dStar = min(dCore, min(dRayH, dRayV));

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.6 * px, rad);
  float solid = fill(dStar);
  float haloGlow = EDGE * p_bloom * 0.72 * halo(max(dStar, 0.0), 0.22) * (1.0 - smoothstep(0.72, 0.94, max(abs(uv.x), abs(uv.y))));
  float cover = max(solid, haloGlow) * keep;

  float isCore = (1.0 - smoothstep(-0.02, 0.02, dCore));
  vec3 body = mix(c1, c0, isCore);
  float hot = 1.0 - smoothstep(0.0, rad * 0.62, r);
  body = mix(body, c2, clamp(hot * (0.65 + 0.3 * EDGE), 0.0, 1.0));

  vec3 inkedBody = inked(body, dStar);
  vec3 outRgb = mix(c1, inkedBody, clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
