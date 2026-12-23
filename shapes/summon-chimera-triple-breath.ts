// Shapes for the Chimera Triple Breath effect: the roaring lion-maw ember column, the furnace throat collar,
// and the directional heat-shimmer warp above the column.
import { defineShape } from '../core/define.ts';

/**
 * A roaring, billowing horizontal breath column extending from left (maw) to right (+x).
 * c0 is the main ember body, c1 the white-hot furnace core, c2 the outer braided mantle.
 * head and tail sweep 0..1 along the column; width thins the column cleanly to nothing in flat themes.
 */
export const chimeraColumn = defineShape({
  name: 'chimera-column',
  about: 'A roaring horizontal breath column with turbulent flame tongues, furnace core spine and braided outer mantle.',
  params: {
    head: 1,
    tail: 0,
    width: 0.68,
    billow: 1,
    flow: 6.8,
    flare: 0.62,
  },
  glsl: `vec4 shape(vec2 uv) {
  float span = p_head - p_tail;
  if (p_width <= 0.005 || span <= 0.005) return vec4(0.0);

  // s runs 0 at the lion maw (left) to 1 at the far court end (right), with generous margin so halo never clips quad edges.
  float s = (uv.x + 0.76) / 1.52;
  float local = clamp((s - p_tail) / max(span, 0.005), 0.0, 1.0);
  float dEnd = max(p_tail - s, s - p_head);

  // Tight jaw launch at tail and broad roaring fireball nose at head (trumpet roar, not a symmetrical almond).
  float tailRound = smoothstep(0.0, 0.14, local);
  float headRound = 1.0 - smoothstep(0.80, 1.0, local);
  float frontSurge = 1.0 + 0.24 * smoothstep(0.45, 0.84, local) * headRound;
  float tipShape = sqrt(max(tailRound * headRound, 0.0)) * frontSurge;

  // Narrow furnace throat widening boldly as the breath roars across the court.
  float throat = mix(0.40, 1.0, smoothstep(0.0, 0.26, s)) * mix(0.84, 1.0 + p_flare * 0.48, smoothstep(0.16, 0.88, s));

  // Turbulent roaring flame billows and scalloped tongues surging along +x.
  float seed = fract(SEED * 11.3 + PLAY * 5.7) * 17.0;
  float drift = mod(T * p_flow, 64.0);
  float n1 = fbm(vec2(s * 4.4 - drift, uv.y * 2.0 + seed));
  float n2 = vnoise(vec2(s * 9.8 - drift * 1.55, uv.y * 4.2 - seed));
  float tongue = sin(s * 14.5 - drift * 2.0 + uv.y * 3.4 + seed) * 0.13;
  float wave = (n1 - 0.5) * 0.42 * p_billow + (n2 - 0.5) * 0.22 * p_billow + tongue * p_billow;
  float sway = sin(s * 5.4 - drift * 0.95 + seed) * 0.085 * p_billow * smoothstep(0.05, 0.45, s);

  float halfW = max(0.0, p_width * 0.48 * throat * tipShape * (1.0 + wave));
  float ay = abs(uv.y - sway);
  float dIn = max(ay - halfW, dEnd * 1.9);
  float dOut = length(vec2(max(dEnd, 0.0) * 2.4, max(ay - halfW, 0.0)));
  float d = dIn < 0.0 ? dIn : dOut;

  // Softly fade the outer halo before it can touch any border of the quad.
  float edgeMargin = (1.0 - smoothstep(0.84, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float body = fill(d) * (1.0 - smoothstep(0.94, 1.0, abs(uv.x)));
  float glowA = EDGE * 0.66 * halo(max(d, 0.0), 0.22 * p_width + 0.06) * edgeMargin;

  // Internal colour bands: hot furnace spine (c1), roaring ember body (c0), braided outer mantle (c2).
  float yNorm = clamp(ay / max(halfW, 0.01), 0.0, 1.0);
  float roarPulse = 0.5 + 0.5 * sin(s * 12.5 - drift * 1.85 + n2 * 2.4);
  float coreMask = 1.0 - smoothstep(mix(0.22, 0.38, roarPulse * 0.65), mix(0.56, 0.42, hard), yNorm + s * 0.16);
  float outerMask = smoothstep(mix(0.42, 0.56, hard), mix(0.80, 0.64, hard), yNorm + (1.0 - n1) * 0.24);

  vec3 col = mix(c0, c2, outerMask);
  col = mix(col, c1, coreMask * (1.0 - outerMask * 0.42));

  // Scale ink distance so a thinning column never turns into a solid dark streak in flat themes.
  float inkD = d * max(1.0, 0.14 / max(p_width * 0.48, 0.02));
  vec3 bodyRgb = inked(col, inkD);
  vec3 haloRgb = mix(c2, c0, 0.55);

  float a = body + glowA * (1.0 - body);
  vec3 rgb = (bodyRgb * body + haloRgb * glowA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * The roaring lion-maw furnace collar at the origin, opening forward along +x with jagged mane-like crests.
 * c0 is the main maw flare, c1 the hot throat centre, c2 the outer collar rim.
 */
export const chimeraMaw = defineShape({
  name: 'chimera-maw',
  about: 'A directional furnace maw collar with radiant fang and mane crests opening along +x.',
  params: {
    radius: 0.72,
    width: 0.24,
    fangs: 8,
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.005 || p_radius <= 0.005) return vec4(0.0);

  // Tilted oval throat facing +x so the lion jaws read directionally.
  vec2 q = vec2(uv.x * 1.24, uv.y);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float seed = fract(SEED * 9.1 + PLAY * 3.7);

  // Radiant jagged mane/fang crests around the roaring rim, strongest on the forward (+x) side.
  float fwd = 0.62 + 0.38 * cos(ang);
  float tooth = pow(abs(cos(ang * p_fangs * 0.5 + seed * 6.2831853)), 1.45);
  float outerR = p_radius * (0.80 + 0.28 * tooth * fwd * p_open);
  float innerR = max(0.0, p_radius - p_width);

  float dRing = max(r - outerR, innerR - r);
  float dCore = r - innerR * 0.84;

  float edgeMargin = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float ringFill = fill(dRing);
  float coreFill = fill(dCore) * smoothstep(0.1, 0.5, p_open) * (1.0 - hard * 0.18);
  float haloA = EDGE * 0.68 * halo(max(min(dRing, dCore), 0.0), 0.24) * edgeMargin;

  float rimBand = smoothstep(innerR, outerR, r);
  vec3 ringRgb = mix(c0, c2, rimBand * 0.74);
  float inkD = dRing * max(1.0, 0.14 / max(p_width, 0.02));
  ringRgb = inked(ringRgb, inkD);

  vec3 coreRgb = mix(c1, c0, smoothstep(0.0, max(innerR * 0.84, 0.01), r) * 0.58);

  float solidA = max(ringFill, coreFill);
  vec3 solidRgb = mix(coreRgb, ringRgb, clamp(ringFill / max(solidA, 1e-4), 0.0, 1.0));
  float a = solidA + haloA * (1.0 - solidA);
  vec3 rgb = (solidRgb * solidA + mix(c0, c2, 0.42) * haloA * (1.0 - solidA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Directional heat-shimmer warp sitting above the roaring breath column across the court.
 * shiftX places the oval along the column (+x); lift places it above the flame column (+y).
 */
export const chimeraHaze = defineShape({
  name: 'chimera-haze',
  about: 'Rising heat shimmer warp stretched over a horizontal breath column.',
  params: {
    shiftX: 2.2,
    lift: 0.9,
    width: 2.7,
    height: 1.4,
    amount: 0.075,
    grain: 0.42,
    rise: 2.2,
  },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001) - vec2(p_shiftX, p_lift);
  float mask = halo(length(q / vec2(max(p_width, 0.001), max(p_height, 0.001))), 1.0);
  if (mask <= 0.0) return vec2(0.0);
  float tRise = mod(T * p_rise, 48.0);
  vec2 at = q / max(p_grain, 0.01) - vec2(tRise * 0.35, tRise) + PLAY * 29.0;
  vec2 wobble = vec2(vnoise(at), vnoise(at + vec2(17.3, 9.1))) - 0.5;
  return wobble * vec2(2.2, 0.95) * mask * p_amount * UNIT * 0.5;
}`,
});
