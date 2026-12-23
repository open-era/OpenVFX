// Custom shapes for ambient.aerial-survey-grid-lines: a flat cartographic survey map sheet with grid & margins,
// a straight planned dashed flight strip that lights sequentially from margin to margin, and a passing camera reticle.
import { defineShape } from '../core/define.ts';

const ASG_HELPERS = `
float asgRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float asgSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

// Rotate uv into course-aligned coordinates where +q.x points exactly along (cos(angle), sin(angle)).
vec2 asgToCourse(vec2 uv, float angle) {
  float ca = cos(angle);
  float sa = sin(angle);
  return vec2(uv.x * ca + uv.y * sa, -uv.x * sa + uv.y * ca);
}

vec4 asgOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Flat paper-coloured cartographic survey map sheet with ruled double margin, coordinate grid and subtle contours. */
export const surveyMapSheet = defineShape({
  name: 'asg-map-sheet',
  about:
    'A flat paper-toned survey map sheet with ruled margins and coordinate grid: c0 matte paper surface, c1 grid and contour lines, c2 margin ticks and planned swath.',
  params: {
    /** Density multiplier for the latitude/longitude survey grid lines. */
    grid: 1.0,
    /** Course heading angle in radians, aligned with the dashed flight strip. */
    angle: 0.14,
    /** Progress 0..1 of the passing survey aircraft along the sheet. */
    progress: 0.5,
    /** 1 for flat themes (crisp inked sheet, solid paper tone), 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ASG_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));

  // Isotropic landscape map sheet inside square uv (-1..1), keeping generous margin all round.
  vec2 sheetB = vec2(0.84, 0.56);
  float dSheet = asgRoundBox(uv, sheetB, 0.026);
  float sheetA = fillw(dSheet, 0.16);

  // Subtle flat matte paper surface tone (slightly deepened so white-hot dashes pop crisply).
  float grain = vnoise(uv * 16.0 + 2.4);
  vec3 paperBase = c0 * mix(0.68, 0.76, S);
  vec3 col = mix(paperBase, c1, (0.05 + 0.07 * grain) * (1.0 - 0.55 * S));

  // Inner neatline margin box (cartographic frame).
  vec2 innerB = vec2(0.75, 0.47);
  float dInner = asgRoundBox(uv, innerB, 0.005);
  float inFrame = 1.0 - smoothstep(-0.008, 0.008, dInner);

  // Delicate topographic contour ripples inside the map frame.
  float topoN = vnoise(uv * 3.0 + vec2(PLAY * 4.0, 1.7));
  float topoWave = abs(fract(topoN * 4.0) - 0.5);
  float topoLine = (1.0 - smoothstep(0.015, 0.055, topoWave)) * inFrame * mix(0.26, 0.24, S);
  vec3 gridTint = mix(c1, c2, 0.42 * S);
  col = mix(col, gridTint, topoLine);

  // Airy latitude & longitude survey coordinate grid inside the neatline (clean in pixel art too!).
  float gScale = clamp(p_grid, 0.4, 2.2) * (PIXEL > 0.0 ? 1.75 : 2.4);
  vec2 gp = uv * gScale;
  vec2 gd = abs(fract(gp + 0.5) - 0.5) / gScale;
  float gridW = max(0.006, 0.55 * PIXEL);
  float gridLine = max(stroke(gd.x, gridW), stroke(gd.y, gridW)) * inFrame;
  col = mix(col, gridTint, gridLine * mix(0.42, 0.46, S));

  // Illuminated aerial photography swath corridor trailing cleanly behind the passing aircraft.
  vec2 rq = asgToCourse(uv, p_angle);
  float ca = max(abs(cos(p_angle)), 0.5);
  float sa = max(abs(sin(p_angle)), 0.01);
  float halfSpan = min(0.74, min(0.74 / ca, 0.46 / sa));
  float headX = mix(-halfSpan, halfSpan, clamp(p_progress, 0.0, 1.0));
  float inSwath = (1.0 - smoothstep(0.085, 0.125, abs(rq.y))) * smoothstep(-halfSpan - 0.03, -halfSpan + 0.03, rq.x) * (1.0 - smoothstep(headX - 0.03, headX + 0.03, rq.x));
  col = mix(col, c2, inSwath * inFrame * mix(0.32, 0.28, S));

  // Crisp ruled inner neatline & margin tick marks along all four borders.
  float frameW = max(0.011, 0.80 * PIXEL);
  float frameLine = stroke(dInner, frameW) * sheetA;
  col = mix(col, gridTint, frameLine * 0.85);

  float marginRing = sheetA * (1.0 - inFrame);
  float tickX = stroke(gd.x, max(0.008, 0.70 * PIXEL)) * step(0.47, abs(uv.y)) * step(abs(uv.y), 0.54);
  float tickY = stroke(gd.y, max(0.008, 0.70 * PIXEL)) * step(0.75, abs(uv.x)) * step(abs(uv.x), 0.81);
  col = mix(col, c2, max(tickX, tickY) * marginRing * 0.85);

  // Subtle soft glow outside the map border on soft themes only.
  float sheetHalo = (1.0 - S) * EDGE * 0.26 * halo(max(dSheet, 0.0), 0.09) * edgeFade;
  float outA = max(sheetA * mix(0.94, 1.0, S), sheetHalo);
  vec3 outRgb = sheetA > 0.02 ? inked(col, dSheet) : c2;
  return vec4(outRgb, clamp(outA * edgeFade, 0.0, 1.0));
}`,
});

/** Dashed flight strip running straight from entry margin to far margin, each dash lighting sequentially as passed. */
export const flightStripDashes = defineShape({
  name: 'asg-flight-strip',
  about:
    'A straight dashed aerial survey flight strip lighting one dash at a time from margin to margin: c0 lit dash body, c1 white-hot freshly passed dash core, c2 trailing highlight and margin anchors.',
  params: {
    /** Progress 0..1 of the imagined survey aircraft from left margin to far margin. */
    progress: 0.65,
    /** Dash length & spacing scale (0.45 short dense dashes to 1.85 long bold strokes). */
    dashLen: 1.0,
    /** Stroke thickness multiplier for the dashes. */
    width: 1.0,
    /** Course heading angle in radians. */
    angle: 0.14,
    /** 1 for flat themes (crisp un-inked strokes), 0 for luminous glowing dashes. */
    solid: 0,
  },
  glsl: `${ASG_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));

  // Exact isotropic course coordinates matching world-space coursePoint().
  vec2 q = asgToCourse(uv, p_angle);
  float inMap = (1.0 - smoothstep(0.74, 0.76, abs(uv.x))) * (1.0 - smoothstep(0.46, 0.48, abs(uv.y)));

  float ca = max(abs(cos(p_angle)), 0.5);
  float sa = max(abs(sin(p_angle)), 0.01);
  float halfSpan = min(0.74, min(0.74 / ca, 0.46 / sa));
  float prog = clamp(p_progress, 0.0, 1.0);
  float headX = mix(-halfSpan, halfSpan, prog);

  // Repeating crisp dashes along q.x.
  float period = clamp(p_dashLen, 0.35, 2.2) * 0.16;
  float dashHalfL = period * 0.31;
  float strokeHalfW = max(0.023 * clamp(p_width, 0.4, 2.2), 0.95 * PIXEL);

  float cellIdx = floor((q.x + halfSpan) / period + 0.5);
  float cellCenter = -halfSpan + cellIdx * period;
  float validCell = step(-halfSpan - 0.01, cellCenter) * step(cellCenter, halfSpan + 0.01);
  vec2 localP = vec2(q.x - cellCenter, q.y);
  float dDash = asgRoundBox(localP, vec2(dashHalfL, strokeHalfW), strokeHalfW * 0.45);

  // Each dash lights up crisply as the aircraft passes its center, flaring bright at the passing front.
  float passed = smoothstep(cellCenter - period * 0.25, cellCenter + period * 0.10, headX);
  float fresh = exp(-pow(max(0.0, headX - cellCenter) / (period * 1.4), 2.0)) * passed;
  float dashFill = fillw(dDash, 0.13) * validCell * inMap;
  float dashGlow = (1.0 - S) * EDGE * (0.45 + 0.70 * fresh) * halo(max(dDash, 0.0), strokeHalfW * 2.4 + 0.03) * validCell * inMap;

  // Faint unpassed registration tick ahead of the aircraft in soft themes only.
  float previewA = dashFill * (1.0 - passed) * mix(0.22, 0.0, S);
  float litA = max(dashFill * mix(0.95, 1.0, S), dashGlow) * passed;
  vec3 dashCol = mix(mix(c0, c1, 0.65), c1, clamp(fresh * 0.95 + 0.28, 0.0, 1.0));
  vec3 prevCol = mix(c2, c0, 0.5);
  vec4 acc = vec4(prevCol, previewA);
  acc = asgOver(vec4(dashCol, clamp(litA, 0.0, 1.0)), acc);

  // Entry and far-margin anchor crosshairs lighting up cleanly at the start and end of the strip.
  float dStart = min(asgSegment(q, vec2(-halfSpan, -0.06), vec2(-halfSpan, 0.06)), asgSegment(q, vec2(-halfSpan - 0.04, 0.0), vec2(-halfSpan + 0.04, 0.0)));
  float dEnd = min(asgSegment(q, vec2(halfSpan, -0.06), vec2(halfSpan, 0.06)), asgSegment(q, vec2(halfSpan - 0.04, 0.0), vec2(halfSpan + 0.04, 0.0)));
  float mW = max(0.015 * clamp(p_width, 0.5, 1.8), 0.90 * PIXEL);
  float startA = max(stroke(dStart, mW), (1.0 - S) * EDGE * 0.55 * halo(dStart, 0.04)) * smoothstep(0.0, 0.08, prog);
  float endA = max(stroke(dEnd, mW), (1.0 - S) * EDGE * 0.65 * halo(dEnd, 0.05)) * smoothstep(0.88, 0.99, prog);
  acc = asgOver(vec4(mix(c2, c1, 0.70), clamp(max(startA, endA), 0.0, 1.0)), acc);

  return vec4(acc.rgb, clamp(acc.a * edgeFade, 0.0, 1.0));
}`,
});

/** Minimalist aerial camera viewfinder reticle & directional chevron gliding along the planned course. */
export const aircraftReticle = defineShape({
  name: 'asg-aircraft-reticle',
  about:
    'An aerial survey camera reticle with four corner shutter brackets and a small directional chevron: c0 bright reticle core, c1 shutter frame pulse, c2 directional chevron.',
  params: {
    /** Stroke thickness multiplier. */
    width: 1.0,
    /** Camera shutter frame pulse 0..1 as each dash lights. */
    pulse: 0.5,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ASG_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));
  float lw = max(0.052 * clamp(p_width, 0.5, 1.8), 0.95 * PIXEL);
  float frameR = 0.52 + 0.08 * clamp(p_pulse, 0.0, 1.0);

  // Four symmetric viewfinder corner brackets.
  vec2 ap = abs(uv);
  float hBar = asgSegment(ap, vec2(frameR - 0.24, frameR), vec2(frameR, frameR));
  float vBar = asgSegment(ap, vec2(frameR, frameR - 0.24), vec2(frameR, frameR));
  float dBracket = min(hBar, vBar);
  float brackA = max(stroke(dBracket, lw), (1.0 - S) * EDGE * 0.65 * halo(dBracket, 0.14)) * edgeFade;
  vec4 acc = vec4(mix(c1, c0, 0.35 + 0.45 * clamp(p_pulse, 0.0, 1.0)), clamp(brackA, 0.0, 1.0));

  // Small survey aircraft chevron pointing along +x at the center of the reticle.
  float wingTop = asgSegment(uv, vec2(-0.24, 0.22), vec2(0.28, 0.0));
  float wingBot = asgSegment(uv, vec2(-0.24, -0.22), vec2(0.28, 0.0));
  float spine = asgSegment(uv, vec2(-0.18, 0.0), vec2(0.24, 0.0));
  float dChev = min(min(wingTop, wingBot), spine);
  float chevA = max(stroke(dChev, lw * 1.1), (1.0 - S) * EDGE * 0.75 * halo(dChev, 0.16)) * edgeFade;
  acc = asgOver(vec4(mix(c2, c0, 0.65), clamp(chevA, 0.0, 1.0)), acc);

  return acc;
}`,
});
