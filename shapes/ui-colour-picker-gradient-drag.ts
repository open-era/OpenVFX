// Shapes for ui.colour-picker-gradient-drag: a paint-interface saturation/value colour picker square
// with a glowing trailing halo under a sliding ring crosshair, a precision snap reticle, and a framed side hue strip.
//
// All looping terms wrap seamlessly on U (0..1), and GLSL is written cleanly for WGSL portability.
import { defineShape } from '../core/define.ts';

const ROUNDED_BOX_GLSL = `
// Signed distance to a rounded rectangle centered at c with half-extents b and corner radius r.
float sdRoundBox(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
// Distance from point p to line segment a..b.
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}`;

/**
 * The saturation/value gradient square with a soft illumination halo trailing behind the moving crosshair.
 * c0: vivid primary hue (top-right), c1: bright core tint (top-left & drag halo), c2: deep secondary shade (lower corner).
 */
export const pickerGradientSquare = defineShape({
  name: 'picker-gradient-square',
  about:
    'Rounded colour-picker saturation/value square running from c1 at top-left to c0 at top-right and deep c2 below, brightened by a trailing halo under the crosshair.',
  params: {
    /** Square center x in uv units (shifted slightly left when side hue strip is shown). */
    cxOff: -0.09,
    /** Half-size of the saturation square in uv units. */
    halfSize: 0.6,
    /** Corner radius in uv units. */
    corner: 0.08,
    /** Current crosshair x inside the square (-1..1). */
    mx: 0.2,
    /** Current crosshair y inside the square (-1..1). */
    my: 0.2,
    /** Trailing crosshair x a beat earlier (-1..1). */
    tx: -0.15,
    /** Trailing crosshair y a beat earlier (-1..1). */
    ty: -0.05,
    /** Strength and spread of the illumination halo trailing under the crosshair, 0.2..2. */
    glow: 1,
    /** Number of subtle calibration grid divisions across the square (0 for none). */
    grid: 4,
    /** 1 for flat/solid themes (stepped swatch tiles, no soft alpha); 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `${ROUNDED_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float hs = max(p_halfSize, 0.08);
  vec2 center = vec2(p_cxOff, 0.0);
  float d = sdRoundBox(uv, center, vec2(hs), min(p_corner, hs * 0.35));
  float body = fill(d) * (1.0 - smoothstep(0.9, 0.98, max(abs(uv.x), abs(uv.y))));

  // Normalised 0..1 coordinates inside the colour picker square (gx: saturation left->right, gy: value bottom->top).
  vec2 local = (uv - center) / hs;
  vec2 g = clamp(local * 0.5 + 0.5, 0.0, 1.0);
  // Flat themes step the gradient into crisp tactile paint-swatch bands so toon and pixel read sharply.
  vec2 gf = floor(g * 4.999) / 4.0;
  vec2 gu = mix(g, gf, S * 0.85);

  // 2D colour picker gradient: top-left pale c1, top-right vivid c0, bottom deep c2 (darkest at bottom-left).
  vec3 topRow = mix(c1, c0, smoothstep(0.02, 0.98, gu.x));
  vec3 botRow = mix(c2 * 0.36, c2, 0.28 + 0.72 * gu.x);
  vec3 col = mix(botRow, topRow, smoothstep(0.0, 0.96, gu.y));

  // Trailing illumination halo under the sliding crosshair (from trailing point t to current marker m).
  vec2 mPos = vec2(p_mx, p_my);
  vec2 tPos = vec2(p_tx, p_ty);
  float dHead = length(local - mPos);
  float dWake = sdSeg(local, tPos, mPos);
  float glowStr = clamp(p_glow, 0.15, 2.2);
  float haloR = 0.32 + 0.24 * glowStr;
  float wakeSoft = exp(-dWake * dWake / max(haloR * haloR * 0.36, 0.02)) * 0.68
    + exp(-dHead * dHead / max(haloR * haloR * 0.24, 0.015)) * 0.78;
  float wakeFlat = smoothstep(haloR * 0.72, haloR * 0.58, dWake) * 0.5
    + smoothstep(haloR * 0.52, haloR * 0.4, dHead) * 0.62;
  float haloAmt = clamp(mix(wakeSoft, wakeFlat, S) * (0.4 + 0.48 * glowStr), 0.0, 0.92);

  // Calibration grid lines revealed across the square, brightening dramatically where the halo glides.
  float divs = floor(p_grid + 0.5);
  float gridVis = 0.0;
  if (divs >= 1.0) {
    vec2 cell = abs(fract(g * divs + 0.5) - 0.5) / divs;
    float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
    float lineW = max(0.013, 0.68 * px / hs);
    float gxLine = 1.0 - smoothstep(lineW * 0.5, lineW * 1.4, cell.x);
    float gyLine = 1.0 - smoothstep(lineW * 0.5, lineW * 1.4, cell.y);
    float inset = smoothstep(0.02, 0.08, g.x) * smoothstep(0.02, 0.08, 1.0 - g.x)
      * smoothstep(0.02, 0.08, g.y) * smoothstep(0.02, 0.08, 1.0 - g.y);
    gridVis = max(gxLine, gyLine) * inset * (0.18 + 0.58 * haloAmt);
  }

  // Brighten gradient smoothly toward luminous c1 (core) inside the trailing halo and along revealed grid ticks.
  col = mix(col, mix(c0, c1, 0.68), haloAmt * 0.62);
  col = mix(col, c1, clamp(gridVis, 0.0, 0.78));

  // Soft outer panel spill glow on glowing themes only, tapered safely before the quad border.
  float edgeGuard = (1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y))));
  float outerGlow = (1.0 - S) * EDGE * 0.34 * glowStr * halo(max(d, 0.0), 0.12) * edgeGuard;
  float a = max(body, outerGlow);

  return vec4(inked(col, d), clamp(a, 0.0, 1.0));
}`,
});

/**
 * The crisp paint-UI frame bezel around the gradient square, plus a side hue/accent slider bar with a tracking notch.
 * c0: frame & side strip body (accent), c1: bright highlight & slider thumb (core), c2: deeper strip shade (primary).
 */
export const pickerFrameBezel = defineShape({
  name: 'picker-frame-bezel',
  about:
    'Rounded colour-picker UI bezel frame and side slider strip in c0 with a live tracking notch in c1 and c2.',
  params: {
    /** Square center x in uv units (matches pickerGradientSquare). */
    cxOff: -0.09,
    /** Square half-size in uv units. */
    halfSize: 0.6,
    /** Corner radius in uv units. */
    corner: 0.08,
    /** Frame bezel stroke width in uv units. */
    frameW: 0.052,
    /** Width of the side slider strip beside the square (0 hides the strip). */
    barW: 0.125,
    /** Vertical position of the slider thumb along the side strip (-1..1). */
    thumbY: 0.2,
    /** Backlight glow multiplier. */
    glow: 1,
    /** 1 for flat/solid themes; 0 for soft glowing themes. */
    solid: 0,
  },
  thin: 'frameW',
  glsl: `${ROUNDED_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float hs = max(p_halfSize, 0.08);
  float fw = max(p_frameW, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float on = step(mix(1e-4, 0.75 * px, S), fw);
  vec2 center = vec2(p_cxOff, 0.0);

  // Outer bezel hugging the gradient square; fillw keeps the UI frame crisp on soft glowing themes.
  float dBox = sdRoundBox(uv, center, vec2(hs + fw * 0.45), min(p_corner + fw * 0.3, hs * 0.42));
  float hw = max(fw * 0.5, 0.75 * PIXEL * S);
  float dFrame = abs(dBox) - hw;
  float frameA = fillw(dFrame, 0.18);

  // Highlighted corner L-brackets in c1 for precision-UI polish.
  vec2 q = abs(uv - center) - vec2(hs + fw * 0.45);
  float cornerProx = (1.0 - smoothstep(0.08, 0.28, abs(q.x - q.y))) * smoothstep(hs * 0.55, hs * 0.92, max(abs(uv.x - center.x), abs(uv.y)));

  // Optional side accent/hue strip to the right of the gradient square.
  float bw = max(p_barW, 0.0);
  float barOn = step(0.015, bw);
  float barCx = center.x + hs + fw + 0.055 + bw * 0.5;
  float barH = hs;
  float dBar = sdRoundBox(uv, vec2(barCx, 0.0), vec2(bw * 0.5, barH), min(bw * 0.42, 0.048));
  float barA = fillw(dBar, 0.22) * barOn;

  // Bold tactile slider thumb pill straddling the side strip at thumbY.
  float ty = clamp(p_thumbY, -0.84, 0.84) * barH;
  float dThumb = sdRoundBox(uv, vec2(barCx, ty), vec2(bw * 0.76, max(0.052, bw * 0.42)), 0.032);
  float thumbA = fillw(dThumb, 0.18) * barOn;

  // Colouring:
  // - Frame: bold c0 (accent) with bright c1 (core) corner ticks
  // - Side bar: vibrant c0 (accent) upper-to-mid transitioning to c2 (primary) at bottom
  // - Thumb: crisp c1 (core) handle with c0 inner notch
  float barT = clamp((uv.y / max(barH, 0.05)) * 0.5 + 0.5, 0.0, 1.0);
  vec3 barCol = mix(c2, c0, smoothstep(0.05, 0.65, barT));
  barCol = mix(barCol, c1, smoothstep(0.82, 1.0, barT) * 0.4);
  vec3 frameCol = mix(c0, c1, cornerProx * 0.45);

  float dAll = min(dFrame, barOn > 0.5 ? min(dBar, dThumb) : 10.0);
  float edgeGuard = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  float haloA = (1.0 - S) * EDGE * 0.34 * clamp(p_glow, 0.2, 2.0) * halo(max(dAll, 0.0), 0.075) * edgeGuard;

  float solidA = max(frameA, max(barA, thumbA));
  float a = max(solidA * (1.0 - smoothstep(0.92, 0.99, max(abs(uv.x), abs(uv.y)))), haloA) * on;

  vec3 col = frameCol;
  if (barA > frameA) {
    col = barCol;
  }
  if (thumbA > 0.5) {
    col = mix(c1, c0, (1.0 - smoothstep(0.0, 0.025, abs(uv.y - ty))) * 0.45);
  }

  float inkD = dAll * max(1.0, 0.085 / max(hw, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/**
 * The sliding ring marker, 4-way precision crosshair ticks, and outer snap-radius detent ring.
 * c0: bright marker ring (core), c1: bold contrast collar & crosshair ticks (accent), c2: snap-guide arcs (primary).
 */
export const pickerCrosshairRing = defineShape({
  name: 'picker-crosshair-ring',
  about:
    'Sliding colour-picker ring marker in c0 with high-contrast c1 outer collar and crosshair ticks plus a segmented c2 snap-radius guide.',
  params: {
    /** Main ring marker radius in quad half-size units. */
    ringR: 0.34,
    /** Ring stroke thickness in quad half-size units. */
    ringW: 0.115,
    /** Outer snap-guide radius in quad half-size units. */
    snapR: 0.66,
    /** Pulse intensity (0..1) when gliding or locking onto a detent. */
    pulse: 0.6,
    /** 1 for flat/solid themes; 0 for soft glowing themes. */
    solid: 0,
  },
  thin: 'ringW',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float rw = max(p_ringW, 0.0);
  float on = step(mix(1e-4, 0.75 * px, S), rw);
  float len = length(uv);
  float ang = atan(uv.y, uv.x);

  // Main tactile picker ring marker with a bold outer contrast collar; fillw keeps UI strokes razor-crisp in neon.
  float r0 = max(p_ringR, 0.08);
  float hw = max(rw * 0.5, 0.85 * PIXEL * S);
  float dRing = abs(len - r0) - hw;
  float ringA = fillw(dRing, 0.22);

  float collarW = max(hw * 0.82, 0.85 * PIXEL * S);
  float dRim = abs(len - (r0 + hw * 0.85)) - collarW;
  float rimA = fillw(dRim, 0.22);

  // Four bold precision crosshair reticle ticks extending outward along +-x and +-y.
  vec2 auv = abs(uv);
  float tickMin = r0 + hw * 1.45;
  float tickMax = min(0.84, max(tickMin + 0.14, p_snapR * 0.96));
  float tickW = max(hw * 0.68, 0.85 * PIXEL * S);
  float dTickH = max(auv.y - tickW, max(tickMin - auv.x, auv.x - tickMax));
  float dTickV = max(auv.x - tickW, max(tickMin - auv.y, auv.y - tickMax));
  float dTicks = min(dTickH, dTickV);
  float ticksA = max(fillw(dTicks, 0.18), (1.0 - S) * EDGE * 0.45 * halo(max(dTicks, 0.0), 0.07));

  // Segmented outer snap-radius guide ring (4 crisp arcs between the crosshair axes).
  float sr = clamp(p_snapR, r0 + 0.16, 0.84);
  float segMask = smoothstep(0.16, 0.28, abs(sin(ang * 2.0)));
  float sw = max(hw * 0.58, 0.85 * PIXEL * S);
  float dSnap = abs(len - sr) - sw;
  float snapA = max(fillw(dSnap, 0.18), (1.0 - S) * EDGE * 0.4 * halo(max(dSnap, 0.0), 0.07)) * segMask * (0.75 + 0.25 * clamp(p_pulse, 0.0, 1.0));

  // Soft marker glow on glowing themes, guarded from quad edge.
  float edgeGuard = (1.0 - smoothstep(0.84, 0.97, len));
  float glowA = (1.0 - S) * EDGE * (0.52 + 0.28 * clamp(p_pulse, 0.0, 1.0)) * halo(max(dRing, 0.0), 0.18) * edgeGuard;

  float dAll = min(min(dRing, dRim), min(dTicks, dSnap));
  float solidA = max(max(ringA, rimA), max(ticksA, snapA));
  float a = max(solidA * (1.0 - smoothstep(0.9, 0.99, len)), glowA) * on;

  // Color: c2 snap arcs, c1 bold contrast collar & crosshair ticks, c0 bright central picker ring.
  vec3 col = c2;
  if (max(rimA, ticksA) > snapA * 0.75) {
    col = c1;
  }
  if (ringA > 0.45) {
    col = c0;
  }

  // Keep strong ink outline in toon so the marker pops sharply against bright yellow/white tiles.
  float inkD = dAll * max(1.0, 0.075 / max(hw, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
