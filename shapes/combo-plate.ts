// Shapes for text.combo-counter: radial arcade impact streaks and a slanted HUD nameplate behind the sub-word.
// Every colour comes from c0, c1 and c2 so theme roles, elements and game recolours reach all of them.
import { defineShape } from '../core/define.ts';

/** Crisp radial arcade impact streaks bursting outward behind a slamming combo number. */
export const comboStreaks = defineShape({
  name: 'combo-streaks',
  about: 'Radial tapered impact speed-streaks flaring from a clear centre behind a slamming combo number.',
  params: {
    /** Number of radial streaks around the circle. */
    streaks: 10,
    /** Inner clear radius in uv units so the number stays legible. */
    inner: 0.3,
    /** Outer reach in uv units (keep under 0.88 so nothing clips the quad). */
    outer: 0.84,
    /** Angular thickness of each streak 0.1..0.5. */
    width: 0.24,
    /** Overall shrink/fade progress 0..1 so flat themes close cleanly. */
    shrink: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_shrink, 0.0, 1.0);
  if (sc <= 0.005) return vec4(0.0);
  float r = length(uv);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, r));

  float count = max(3.0, floor(p_streaks + 0.5));
  float turn = atan(uv.y, uv.x) / 6.2831853 + fract(PLAY * 11.7);
  float cell = floor(turn * count);
  float frac = abs(fract(turn * count) - 0.5) * 2.0;

  // Vary streak length slightly per ray so the burst feels hand-drawn and dynamic.
  float h = hash21(vec2(cell, floor(PLAY * 73.0)));
  float r0 = p_inner * (0.85 + 0.3 * h);
  float r1 = mix(r0 + 0.08, p_outer * (0.78 + 0.22 * h), sc);
  float t = clamp((r - r0) / max(r1 - r0, 1e-4), 0.0, 1.0);
  // Taper each streak to a razor point at its outer tip and pinch cleanly at the inner root.
  float halfW = p_width * sc * (1.0 - t * 0.85) * smoothstep(0.0, 0.25, t);
  float angD = (frac - halfW) * max(r, 0.15) * (3.1415926 / count);
  float radD = max(r0 - r, r - r1);
  float d = max(angD, radD);

  float bodyA = fillw(d, 0.25);
  float haloA = EDGE * 0.55 * halo(max(d, 0.0), 0.1 * sc) * smoothstep(r0 * 0.7, r0, r);
  float alpha = clamp(max(bodyA, haloA), 0.0, 1.0) * edgeFade;
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.45, t));
  col = mix(col, c2, smoothstep(0.4, 0.92, t) * 0.85);
  return vec4(col, alpha);
}`,
});

/** Slanted chamfered HUD nameplate sitting behind the sub-word, with a bright top accent trim bar. */
export const comboBar = defineShape({
  name: 'combo-bar',
  about: 'An italic chamfered arcade nameplate in c0 with a bright c1/c2 top accent trim bar.',
  params: {
    /** Half-length of the plate along x in uv units (0..0.82). */
    length: 0.78,
    /** Half-height of the plate along y in uv units (0..0.62). */
    height: 0.52,
    /** Horizontal shrink scale 0..1 so flat themes wipe shut cleanly. */
    shrink: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_shrink, 0.0, 1.0);
  if (sc <= 0.005) return vec4(0.0);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));

  // Italic parallelogram plate so the HUD banner matches the slanted combo counter.
  vec2 q = vec2(uv.x - uv.y * 0.28, uv.y);
  float lx = p_length * sc;
  float hy = max(p_height * (0.35 + 0.65 * sc), PIXEL * 1.4);
  vec2 b = abs(q) - vec2(lx, hy);
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);

  float bodyA = fillw(d, 0.25);
  float haloA = EDGE * 0.45 * halo(max(d, 0.0), 0.16 * sc);
  float alpha = clamp(max(bodyA, haloA), 0.0, 1.0) * edgeFade;

  // Main plate body in c0 (secondary) with a crisp c1 (accent) top bevel bar & slim end-caps and c2 (main) sheen.
  float topStripe = smoothstep(hy * 0.36, hy * 0.66, q.y);
  float wingTrim = smoothstep(lx * 0.72, lx * 0.85, abs(q.x));
  float centerHot = smoothstep(lx, 0.0, abs(q.x));
  vec3 plate = mix(c0 * 0.86, c0, 0.45 + 0.55 * centerHot);
  vec3 col = mix(plate, c1, max(topStripe * 0.92, wingTrim * 0.82));
  col = mix(col, c2, topStripe * centerHot * 0.42);
  // Keep toon outline crisp and slim so the coloured plate dominates over ink on light backgrounds.
  col = inked(col, d * 3.0);
  return vec4(col, alpha);
}`,
});

/** Slanted winged arcade energy slash-ribbon sitting behind the main combo number. */
export const comboSlash = defineShape({
  name: 'combo-slash',
  about: 'A sleek slanted winged arcade energy ribbon behind the combo number, in c0 with crisp c1 accent tips and rail and c2 center highlight.',
  params: {
    /** Half-length of the slash along x in uv units (0..0.86). */
    length: 0.84,
    /** Half-height of the slash along y in uv units (0..0.64). */
    height: 0.52,
    /** Horizontal shrink scale 0..1 so flat themes wipe open and shut cleanly. */
    shrink: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_shrink, 0.0, 1.0);
  if (sc <= 0.005) return vec4(0.0);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));

  // Italic speed-wedge tapering out to sharp wing tips on left and right.
  vec2 q = vec2(uv.x - uv.y * 0.36, uv.y);
  float lx = p_length * sc;
  float tip = smoothstep(lx * 0.36, lx, abs(q.x));
  float hy = max(p_height * (0.35 + 0.65 * sc) * (1.0 - 0.48 * tip), PIXEL * 1.4);
  vec2 b = abs(q) - vec2(lx, hy);
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);

  float bodyA = fillw(d, 0.25);
  float haloA = EDGE * 0.48 * halo(max(d, 0.0), 0.14 * sc);
  float alpha = clamp(max(bodyA, haloA), 0.0, 1.0) * edgeFade;

  // Broad c0 (secondary) ribbon body with crisp c1 (accent) outer wing-tips & bottom speed-rail and c2 (main) glint.
  float wingCap = smoothstep(lx * 0.64, lx * 0.8, abs(q.x));
  float botRail = smoothstep(-hy * 0.46, -hy * 0.74, q.y);
  float centerHot = smoothstep(lx * 0.85, 0.0, abs(q.x));
  vec3 base = mix(c0 * 0.86, c0, 0.45 + 0.55 * centerHot);
  vec3 col = mix(base, c1, max(wingCap * 0.92, botRail * 0.84));
  col = mix(col, c2, (1.0 - botRail) * centerHot * 0.24);
  return vec4(col, alpha);
}`,
});
