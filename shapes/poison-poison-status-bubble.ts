// Shapes for poison.poison-status-bubble: a glossy, wobbling status bubble that turns paler as it rises
// and snaps into a crisp pop-ring at the top, plus a soft/dashed toxic halo crown beneath the orbiting bubbles.
import { defineShape } from '../core/define.ts';

/**
 * Glossy jelly-wobbling status bubble: translucent venom-tinted orb with a deeper lower belly crescent,
 * crisp upper-left specular crescent highlight, pale shift as it nears the top, and a snappy notched
 * pop-ring burst when p_pop rises above 0.
 * c0: main bubble tint (primary), c1: deeper rim & belly shade (secondary), c2: glossy shine & pale shift (core).
 */
export const statusBubbleOrb = defineShape({
  name: 'status-bubble-orb',
  about: 'A glossy wobbling status bubble with a shaded lower crescent, specular highlight and crisp pop-ring finish.',
  params: {
    radius: 0.72,
    wobble: 0.08,
    wobblePhase: 0,
    pale: 0,
    tint: 0.7,
    pop: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x);
  // Smooth organic jelly squash-and-stretch wobble as the bubble rises.
  float w1 = sin(a * 2.0 + p_wobblePhase) * p_wobble;
  float w2 = cos(a * 3.0 - p_wobblePhase * 1.5) * p_wobble * 0.45;
  float r = length(uv);
  float rad = p_radius * (1.0 + w1 + w2);

  if (p_pop > 0.01) {
    // Crisp bubble-pop burst: opens from a thin ring into 6 glossy curved spray droplets and vanishes cleanly before 0.88.
    float popR = p_radius * (0.90 + 0.36 * p_pop);
    float alive = step(p_pop, 0.88);
    float popW = max(0.14 * (1.0 - p_pop * 0.65), PIXEL * 1.1) * alive;
    float wave = sin(a * 6.0 + p_wobblePhase * 2.0);
    float gap = max(0.0, (p_pop * 1.15 - 0.18) - wave) * 0.16;
    float dRing = abs(r - popR) - popW * 0.58 + gap;
    float ringA = fillw(dRing, 0.24) * alive;
    float popHalo = EDGE > 0.2
      ? EDGE * 0.48 * (1.0 - p_pop) * halo(max(dRing, 0.0), 0.13) * (1.0 - smoothstep(0.86, 1.0, r)) * alive
      : 0.0;
    float cov = clamp(max(ringA, popHalo), 0.0, 1.0);
    vec3 popCol = mix(c0, c2, clamp(0.48 + 0.42 * p_pop, 0.0, 0.92));
    float inkD = dRing * max(1.0, 0.15 / max(popW, 0.01));
    return vec4(inked(popCol, inkD), cov);
  }

  float d = r - rad;
  float body = fillw(d, 0.30);

  // Subtle rim glow on soft themes only, tapered cleanly inside quad edges.
  float rimGlow = EDGE > 0.2
    ? EDGE * 0.40 * halo(max(d, 0.0), 0.17) * (1.0 - smoothstep(0.86, 1.0, r))
    : 0.0;
  float cover = clamp(max(body, rimGlow), 0.0, 1.0);

  // Internal bubble shading: rich lower-right secondary belly & rim, luminous primary upper body, crisp glossy highlight.
  float rn = clamp(r / max(rad, 0.01), 0.0, 1.0);
  float fresnel = smoothstep(0.42, 0.96, rn);
  float belly = (1.0 - smoothstep(-0.76, 0.32, uv.y / max(rad, 0.01) - uv.x * 0.22 / max(rad, 0.01)));
  float shadeMix = clamp((belly * 0.65 + fresnel * 0.50) * clamp(p_tint, 0.15, 1.4), 0.0, 0.90);
  vec3 col = mix(c0, c1, shadeMix);

  // Bubble turns a shade paler as it nears the top before popping.
  col = mix(col, c2, clamp(p_pale * 0.50, 0.0, 0.58));

  // Crisp glossy specular crescent near upper-left + tiny secondary dot opposite it.
  vec2 specPos = uv / max(rad, 0.01) - vec2(-0.34, 0.36);
  float dSpec = length(vec2(specPos.x * 1.15 + specPos.y * 0.45, specPos.y * 1.55 - specPos.x * 0.45)) - 0.22;
  float spec = fillw(dSpec, 0.22);
  vec2 dotPos = uv / max(rad, 0.01) - vec2(-0.50, 0.06);
  float specDot = fillw(length(dotPos) - 0.085, 0.2);
  float shine = clamp(max(spec, specDot), 0.0, 1.0);
  col = mix(col, c2, shine * 0.88);

  vec3 finalRgb = inked(col, d);
  vec3 rgb = mix(c0, finalRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Orbiting toxic status halo ring hovering above a character's head where bubbles gather and rise.
 * Uses analytical ellipse-gradient normalization so the ring thickness stays uniform all around the oval.
 * Soft themes draw a glowing toxic vapour halo; flat/pixel themes draw crisp rotating cartoon status arcs.
 * c0: main halo ring (secondary), c1: bright toxic mist/dashes (accent), c2: inner core shimmer (primary).
 */
export const miasmaHaloRing = defineShape({
  name: 'miasma-halo-ring',
  about: 'A slow-turning status halo ring above a character where poison bubbles rise and pop.',
  params: {
    radius: 0.78,
    width: 0.11,
    spin: 1,
    tint: 0.7,
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Perspective-squashed status halo above the head, with analytical ellipse distance normalization for even stroke width.
  float sy = 1.85;
  vec2 q = vec2(uv.x, uv.y * sy);
  float r = length(q);
  float a = atan(q.y, q.x);
  float gradLen = length(vec2(cos(a), sin(a) * sy));
  float spinAng = a - (U * floor(p_spin + 0.5) + fract(p_phase)) * 6.2831853;

  // Gentle undulating vapour wave around the halo.
  float wave = 0.035 * sin(spinAng * 3.0) + 0.02 * cos(spinAng * 5.0);
  float dRing = abs(r - (p_radius + wave)) / max(gradLen, 0.5);
  float w = max(p_width, PIXEL * 1.25);

  float cover = 0.0;
  float inkD = 0.2;
  float accentMix = 0.0;

  if (EDGE > 0.2) {
    // Soft themes: glowing toxic vapour ring with undulating bright accent pockets.
    float band = exp(-pow(dRing / max(w * 0.95, 0.02), 2.0));
    float pocket = 0.52 + 0.48 * sin(spinAng * 3.0);
    float outerFade = 1.0 - smoothstep(0.86, 1.0, length(uv));
    cover = clamp(band * (0.58 + 0.38 * pocket) * outerFade, 0.0, 0.94);
    accentMix = clamp((0.35 + 0.65 * pocket) * clamp(p_tint, 0.3, 1.4), 0.25, 0.92);
  } else {
    // Flat / pixel themes: crisp rotating 3-arc cartoon status halo with bold uniform thickness.
    float arcMask = sin(spinAng * 3.0);
    float dArc = max(dRing - w * 0.52, (-0.18 - arcMask) * 0.18);
    cover = fillw(dArc, 0.24);
    inkD = dArc * max(1.0, 0.14 / max(w, 0.01));
    accentMix = clamp((0.35 + 0.65 * (0.5 + 0.5 * cos(spinAng * 3.0))) * clamp(p_tint, 0.3, 1.4), 0.25, 0.88);
  }

  vec3 col = mix(c0, c1, accentMix);
  col = mix(col, c2, clamp((1.0 - clamp(dRing / max(w * 0.8, 0.01), 0.0, 1.0)) * 0.28, 0.0, 0.35));
  vec3 finalRgb = EDGE > 0.2 ? col : inked(col, inkD);
  return vec4(finalRgb, cover);
}`,
});
