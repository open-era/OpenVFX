// Custom shapes for light.softbox-window-glow:
// 1. sashWindowGrid: a perspective-slanted multi-pane studio sash window / softbox light projection
//    with sliding mullion shadow bars, tunable penumbra softness, silk-scrim hot-spot, and warm wall-bounce rim.
// 2. windowLightShafts: diagonal volumetric daylight beams pouring through the sash panes and breathing
//    seamlessly across the room.
import { defineShape } from '../core/define.ts';

/** Slanted multi-pane sash window light projection with sliding mullion bars and warm diffused edges. */
export const sashWindowGrid = defineShape({
  name: 'light-sash-window-grid',
  about:
    'A slanted studio sash window light grid: c0 daylight panes, c1 bright silk-scrim catchlight centre, ' +
    'c2 warm bounced edge shade. Sliding mullion bars soften smoothly with shadowSoftness.',
  params: {
    /** Overall scale inside the quad (kept <= 0.72 so softbox halos never clip the quad border). */
    scale: 0.68,
    /** Number of horizontal/vertical sash bar divisions (1 -> 2x2, 2 -> 3x2 six-pane, 4 -> 5x4 grid). */
    bars: 2,
    /** Feathering softness of the sash bar shadows and outer window edge, 0.08..1.0. */
    softness: 0.45,
    /** Share of warm c2 bounce tint blended along the softened edges and lower panes, 0..1. */
    warmth: 0.55,
    /** Perspective slant factor along x (-0.75..0.75). */
    slant: 0.35,
    /** Seamless loop phase 0..1 (uses sin/cos of TAU * phase so U=0 matches U=1 exactly). */
    phase: 0,
    /** Amplitude of the slow sash slide & breath over the loop, 0..2.2. */
    drift: 1,
  },
  thin: 'scale',
  glsl: `float boxDist(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_scale <= 0.015) return vec4(0.0);

  // Seamless periodic sun climb slide & gentle diffuser breath.
  float cyc = sin(p_phase * 6.2831853);
  float breath = 1.0 + 0.03 * p_drift * cos(p_phase * 6.2831853);
  vec2 p = uv;
  p.x -= p.y * p_slant * 0.42;
  p.x -= 0.045 * p_drift * cyc;
  p.y -= 0.02 * p_drift * cos(p_phase * 6.2831853);

  // Outer window rectangle half-size (tall studio sash proportion).
  vec2 halfBox = vec2(0.76, 0.92) * p_scale * breath;
  float dWin = boxDist(p, halfBox, 0.07 * p_scale);

  // Local normalised window coordinates (-1..1 across the sash interior).
  vec2 wuv = p / max(halfBox, vec2(0.04));

  // Grid of sash panes: cols = bars + 1 (2..5), rows = max(2, bars) (2..4).
  // For default bars = 2 -> 3 columns x 2 rows = iconic six-pane north-facing sash!
  float nBars = max(1.0, floor(p_bars + 0.5));
  float cols = nBars + 1.0;
  float rows = max(2.0, nBars);

  // Slide the internal sash bar projection gently as the sun climbs.
  vec2 guv = (wuv * 0.5 + 0.5) * vec2(cols, rows);
  guv.x += 0.08 * p_drift * cyc;
  vec2 cellF = fract(guv);
  vec2 distToBar = min(cellF, 1.0 - cellF);

  // Mullion shadow bar thickness in cell units (thinner on fine grids, wider on coarse sashes).
  float barHalf = mix(0.095, 0.065, clamp((nBars - 1.0) / 3.0, 0.0, 1.0));
  float barX = distToBar.x / cols;
  float barY = distToBar.y / rows;
  float barDist = min(barX, barY);
  float barEdge = barHalf / max(cols, rows) * 1.45;

  // Silk-scrim hot spot near upper-left of the sash, softening toward warmer lower-right bounce wall.
  float hotSpot = clamp(1.0 - length(wuv - vec2(-0.18, 0.22)) * 0.72, 0.0, 1.0);
  float warmGrad = clamp((wuv.x * 0.35 - wuv.y * 0.45 + 0.52) * p_warmth, 0.0, 1.0);

  if (EDGE < 0.2) {
    // Flat/pixel themes: crisp cel-shaded glowing window panes cut cleanly by solid sash mullions.
    if (min(halfBox.x, halfBox.y) < 1.6 * px) return vec4(0.0);
    float inWin = fill(dWin);
    // Cut out the sash mullion bars cleanly (softness narrows the bar cut slightly on flat styles).
    float flatBar = barEdge * mix(1.18, 0.58, p_softness);
    float inPane = step(flatBar, barDist);
    float a = inWin * inPane;
    if (a <= 0.01) return vec4(0.0);
    // Warm bounce rim band along the lower-right panes, bright c1 catchlight at upper-left.
    vec3 col = mix(c0, c2, step(0.42, warmGrad + (1.0 - smoothstep(flatBar, flatBar + 0.09, barDist)) * 0.32 * p_warmth));
    col = mix(col, c1, step(0.56, hotSpot));
    float dPane = max(dWin, flatBar - barDist);
    float inkD = dPane * max(1.0, 0.14 / max(p_scale, 0.08));
    return vec4(inked(col, inkD), a);
  }

  // Soft themes: velvety diffused softbox window panes with feathered sash bar penumbra & warm bloom.
  float edgeMask = (1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y))));
  float feather = mix(0.016, 0.11, p_softness) * p_scale;
  float winMask = smoothstep(feather, -feather * 0.6, dWin);

  // Softness feathers the mullion shadow bars and lets warm bounce light bleed across their edges.
  float barFeather = mix(0.014, 0.095, p_softness);
  float paneLight = smoothstep(barEdge - barFeather * 0.35, barEdge + barFeather, barDist);
  float mullionShade = mix(0.18, 0.52, p_softness);
  float gridVal = mix(mullionShade, 1.0, paneLight);

  // Delicate silk-scrim diffusion weave inside the panes.
  float scrim = 0.96 + 0.04 * sin(wuv.x * 42.0) * sin(wuv.y * 42.0);
  float haloOut = EDGE * 0.42 * halo(max(dWin, 0.0), 0.16 + 0.1 * p_softness);
  float a = clamp(max(winMask * gridVal * scrim, haloOut) * edgeMask, 0.0, 1.0);

  // Colour blend: c0 daylight centre, c1 silk-scrim hot-spot, c2 warm bounced shade along softened edges & bars.
  float barWarm = (1.0 - paneLight) * 0.65 * p_warmth;
  vec3 col = mix(c0, c2, clamp(warmGrad * 0.85 + barWarm + (1.0 - winMask) * 0.7 * p_warmth, 0.0, 1.0));
  col = mix(col, c1, clamp(pow(hotSpot, 1.8) * paneLight * 0.78, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** Diagonal volumetric sunbeams pouring down through the studio sash panes. */
export const windowLightShafts = defineShape({
  name: 'light-window-shafts',
  about:
    'Diagonal volumetric sunbeam shafts pouring through window panes: c0 main beam volume, ' +
    'c2 warm bounce edges, c1 bright upper window crest.',
  params: {
    /** Overall beam reach & width multiplier (thinned to 0 on stop). */
    width: 1,
    /** Number of beam shafts matching the sash bar divisions. */
    bars: 2,
    /** Diagonal slant of the sunbeams (-0.75..0.75). */
    slant: 0.35,
    /** Softness of the beam edges, 0.08..1.0. */
    softness: 0.45,
    /** Share of warm c2 bounce tint along the lower beam spill. */
    warmth: 0.55,
    /** Seamless loop phase 0..1. */
    phase: 0,
    /** Drift amplitude over the loop. */
    drift: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_width <= 0.02) return vec4(0.0);

  float cyc = sin(p_phase * 6.2831853);
  float nShafts = max(2.0, floor(p_bars + 0.5) + 1.0);

  // Perspective-slanted beam coordinates: narrow at upper window (+y), fanning slightly toward floor (-y).
  float y01 = clamp(1.0 - (uv.y * 0.5 + 0.5), 0.0, 1.0); // 0 at top (window), 1 at bottom (floor)
  float fan = mix(0.68, 1.12, y01);
  float xSkew = (uv.x - uv.y * p_slant * 0.65 - 0.04 * p_drift * cyc) / max(fan, 0.2);

  // Longitudinal fade: bright near window top, tapering cleanly before top & bottom quad borders.
  float vEnv = smoothstep(0.0, 0.22, y01) * (1.0 - smoothstep(0.3, 1.0, y01));
  float hEnv = (1.0 - smoothstep(0.56, 0.84, abs(xSkew)));

  // Parallel shafts separated by sash mullion shadows.
  float shaftCoord = (xSkew * 0.5 + 0.5) * nShafts;
  float f = abs(fract(shaftCoord) - 0.5) * 2.0; // 0 at shaft centre, 1 at mullion gap
  float beamHalf = mix(0.68, 0.86, p_softness) * clamp(p_width, 0.0, 1.0);

  if (EDGE < 0.2) {
    // Flat/pixel themes: sleek diagonal cel-shaded sunbeam streaks pouring down from the panes toward the floor.
    if (p_width < 0.16) return vec4(0.0);
    float taper = mix(1.0, 0.42, y01);
    float stripW = beamHalf * 0.42 * taper;
    float dStrip = (f - stripW) * (0.45 / nShafts);
    float dBounds = max(abs(xSkew) - 0.76, abs(uv.y) - 0.84 * clamp(p_width, 0.0, 1.0));
    float dFinal = max(dStrip, dBounds);
    float a = fill(dFinal) * step(0.14, vEnv);
    if (a <= 0.01) return vec4(0.0);
    vec3 col = mix(c0, c2, step(0.68, y01 * (0.55 + 0.55 * p_warmth)));
    col = mix(col, c1, step(0.76, 1.0 - y01) * step(f, stripW * 0.4));
    return vec4(col, a);
  }

  // Soft themes: rich atmospheric volumetric shafts fading smoothly before every quad border.
  float edgeMask = (1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y))));
  float softEdge = mix(0.12, 0.42, p_softness);
  float shaftA = smoothstep(beamHalf + softEdge, max(beamHalf - softEdge, 0.0), f);
  float breathe = 0.88 + 0.12 * cos(p_phase * 6.2831853 * 1.0 + shaftCoord * 1.5);
  float a = clamp(shaftA * vEnv * hEnv * breathe * 0.74 * clamp(p_width, 0.0, 1.0) * edgeMask, 0.0, 1.0);

  vec3 col = mix(c0, c2, clamp(y01 * (0.25 + 0.45 * p_warmth), 0.0, 1.0));
  col = mix(col, c1, clamp((1.0 - y01) * shaftA * 0.35, 0.0, 1.0));
  return vec4(col, a);
}`,
});
