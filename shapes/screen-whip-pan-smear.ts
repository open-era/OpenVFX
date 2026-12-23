// Shapes for screen.whip-pan-smear: horizontal chromatic motion-smear light bands, sliding tripod pan-bar
// frame brackets, and a directional horizontal rolling-shutter scene warp.
import { defineShape } from '../core/define.ts';

/**
 * Horizontal chromatic light-smear bands tearing across the picture during a tripod whip pan.
 * c0 is the primary light streak, c1 is the deeper trailing smear wash, c2 is the bright leading peel accent.
 */
export const whipSmear = defineShape({
  name: 'whip-pan-smear-bands',
  about: 'Horizontal motion-blurred chromatic light bands streaking across the frame during a whip pan.',
  params: { scroll: 0, stretch: 1.0, count: 8, thick: 1.0, skew: 0.14, open: 1.0 },
  thin: 'open',
  glsl: `float sdSmearBar(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float flatMask = step(EDGE, 0.2);
  if (op <= (flatMask > 0.5 ? 0.18 : 0.02)) return vec4(0.0);

  // Rolling-shutter slant: shear x smoothly by y.
  vec2 q = vec2(uv.x - uv.y * clamp(p_skew, -0.4, 0.4) * 0.42, uv.y);
  // Wide framing with soft outer falloff so halos never clip the quad border.
  float frameMask = (1.0 - smoothstep(0.78, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.94, abs(uv.y)));
  if (frameMask <= 0.01) return vec4(0.0);

  float px = max(PIXEL, 0.006);
  float n = clamp(floor(p_count + 0.5), 4.0, 14.0);
  float spanY = 1.54;
  float laneH = spanY / n;
  float fy = (q.y + 0.77) / laneH;
  float laneIdx = clamp(floor(fy), 0.0, n - 1.0);
  float localY = (fy - (laneIdx + 0.5)) * laneH;

  // Deterministic per-lane variation using small bounded hash inputs.
  float h1 = hash21(vec2(laneIdx + 1.0, floor(fract(SEED) * 53.0) + 2.0));
  float h2 = hash21(vec2(laneIdx + 17.0, floor(fract(SEED) * 37.0) + 5.0));
  float h3 = hash21(vec2(laneIdx + 31.0, floor(fract(SEED) * 29.0) + 9.0));

  // Each lane tears horizontally along +x with kick scroll and stretches with peak velocity.
  float speedMul = 0.65 + 0.85 * h1;
  float barHalfLen = clamp((0.26 + 0.36 * h2) * clamp(p_stretch, 0.35, 1.5), 0.14, 0.68) * op;
  float travel = fract(h3 + p_scroll * speedMul) * 1.56 - 0.78;
  float barHalfH = max(min(laneH * 0.36, laneH * (0.19 + 0.16 * h2) * clamp(p_thick, 0.45, 1.65)) * op, 0.9 * PIXEL);

  // Check wrapped copy one lane-cycle behind so bands stream continuously across the wide frame.
  float dA = sdSmearBar(vec2(q.x - travel, localY), vec2(barHalfLen, barHalfH));
  float travelB = travel - 1.56;
  float dB = sdSmearBar(vec2(q.x - travelB, localY), vec2(barHalfLen, barHalfH));
  float d = min(dA, dB);
  float activeX = dA < dB ? (q.x - travel) : (q.x - travelB);
  float alongT = clamp(activeX / max(barHalfLen, 0.01) * 0.5 + 0.5, 0.0, 1.0);

  float barA = fillw(d, mix(0.26, 0.14, flatMask)) * step(0.6 * px, barHalfH);
  float inBoundsY = step(abs(q.y), 0.78);
  barA *= inBoundsY * frameMask;

  // Alternate primary (c0) and secondary (c1) lanes with crisp accent (c2) leading tips.
  float isSec = step(0.45, fract(laneIdx * 0.5 + 0.25));
  vec3 baseCol = mix(c0, c1, isSec);
  float leadMix = flatMask > 0.5 ? smoothstep(0.6, 0.74, alongT) : smoothstep(0.44, 0.96, alongT);
  vec3 col = mix(baseCol, c2, leadMix * 0.86);
  float inkScale = max(1.0, 0.11 / max(barHalfH, 0.015));
  vec3 inkedCol = inked(col, d * inkScale);

  // Feathered optical horizontal smear wash on soft themes (no boxy rectangular outline).
  float softFeath = (1.0 - smoothstep(0.42, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.5, 0.92, abs(uv.y)));
  float veilA = (1.0 - flatMask) * 0.18 * op * softFeath * (0.45 + 0.55 * h1);
  float haloA = EDGE * 0.38 * op * frameMask * inBoundsY * halo(max(d, 0.0), barHalfH * 2.0 + 0.035);
  float a = max(max(barA * mix(0.88, 1.0, flatMask), haloA), veilA);
  vec3 outCol = mix(mix(c1, c0, 0.5), inkedCol, smoothstep(0.05, 0.45, barA));
  return vec4(outCol, a);
}`,
});

/**
 * Sliding viewfinder frame-edge brackets and bottom tripod pan-bar kick guide.
 * c0 is the main frame rail, c1 is the secondary bracket & pan-bar body, c2 is the leading kick indicator accent.
 */
export const panFrame = defineShape({
  name: 'whip-pan-frame-bar',
  about: 'Sliding camera edge brackets and a lower tripod pan-bar rail that kick sideways and settle cleanly.',
  params: { shift: 0, span: 0.76, skew: 0.14, open: 1.0 },
  thin: 'open',
  glsl: `float sdFrameBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float flatMask = step(EDGE, 0.2);
  // On flat themes, cut off cleanly as whole brackets before thinning turns them into stray pixels.
  if (op <= (flatMask > 0.5 ? 0.24 : 0.02)) return vec4(0.0);

  float px = max(PIXEL, 0.006);
  vec2 q = vec2(uv.x - uv.y * clamp(p_skew, -0.4, 0.4) * 0.32 - clamp(p_shift, -0.2, 0.2), uv.y);

  float sx = clamp(p_span, 0.46, 0.78);
  float sy = 0.64;
  float thick = max(0.038 * op, 0.95 * PIXEL);
  // Keep bracket leg length intact while thinning so corners stay crisp whole L-shapes.
  float legX = 0.24 * (0.65 + 0.35 * op);
  float legY = 0.22 * (0.65 + 0.35 * op);

  vec2 aq = abs(q);
  float dH = sdFrameBox(aq - vec2(sx - legX, sy), vec2(legX, thick));
  float dV = sdFrameBox(aq - vec2(sx, sy - legY), vec2(thick, legY));
  float dBrackets = min(dH, dV);

  // Tripod pan-bar kick rail along the lower edge with sliding kick knob.
  float railY = -sy - 0.055;
  float dRail = sdFrameBox(vec2(q.x, q.y - railY), vec2(sx * 0.84, max(0.024 * op, 0.8 * PIXEL)));
  float knobX = clamp(p_shift * 2.4, -0.5, 0.5) * sx;
  float dKnob = sdFrameBox(vec2(q.x - knobX, q.y - railY), vec2(max(0.092 * op, 1.3 * PIXEL), max(0.056 * op, 1.0 * PIXEL)));

  float dAll = min(dBrackets, min(dRail, dKnob));
  float frameMask = (1.0 - smoothstep(0.84, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.96, abs(uv.y)));
  float solidA = fillw(dAll, 0.16) * step(0.6 * px, thick) * frameMask;

  float isKnob = step(dKnob, min(dBrackets, dRail) + 0.004);
  float isLead = step(0.0, q.x);
  vec3 col = mix(c1, c0, isLead * 0.85);
  col = mix(col, c2, isKnob);
  float inkScale = max(1.0, 0.11 / max(thick, 0.015));
  vec3 inkedCol = inked(col, dAll * inkScale);

  float haloA = EDGE * 0.32 * op * frameMask * halo(max(dAll, 0.0), 0.08);
  float a = max(solidA, haloA);
  return vec4(mix(c0, inkedCol, smoothstep(0.05, 0.45, solidA)), a);
}`,
});

/**
 * Clean directional horizontal whip-pan and rolling-shutter shear warp for hosts with a live scene image.
 */
export const whipWarp = defineShape({
  name: 'whip-pan-warp',
  about: 'Directional horizontal smear and rolling-shutter shear warp for a live camera whip pan.',
  warp: true,
  params: { strength: 0.065, skew: 0.14 },
  glsl: `vec2 warp(vec2 uv) {
  float edge = 1.0 - smoothstep(0.76, 1.0, max(abs(uv.x), abs(uv.y)));
  float shear = 0.82 + 0.65 * clamp(p_skew, -0.4, 0.4) * uv.y;
  float subtle = 0.94 + 0.06 * sin(uv.y * 6.2831853 + T * 14.0);
  float dx = p_strength * edge * shear * subtle;
  return vec2(dx, 0.0);
}`,
});
