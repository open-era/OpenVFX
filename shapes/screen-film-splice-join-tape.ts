// Custom shapes for screen.film-splice-join-tape:
// 1. filmStrip: a 35mm perforated cinema film strip with sprocket holes, frame ticks, and emulsion frames
//    that stays completely seamless until the blade slices through, then splits cleanly along the bias cut.
// 2. spliceGuide: a machined metal cutting guide slot with chamfered clamp rails, registration pins, and a
//    glowing diagonal light line laid across the film.
import { defineShape } from '../core/define.ts';

/**
 * 35mm perforated cinema film strip with rounded-square sprocket holes and emulsion windows.
 * Stays seamless before p_cut; as p_cut advances from 0 to 1, the blade slices a crisp diagonal seam
 * and the right offcut separates smoothly along the bias cut angle (p_angle).
 * c0 = film rails & sprockets (secondary), c1 = emulsion frames & borders (primary), c2 = frame ticks & cut bevel (accent).
 */
export const filmStrip = defineShape({
  name: 'film-strip',
  about: 'A perforated 35mm film strip that splits along a diagonal bias cut with a glinting splice seam.',
  params: {
    /** Diagonal bias cut angle from vertical, in radians (-0.8..0.8). */
    angle: 0.42,
    /** Blade cut progress along the diagonal slot, 0..1. */
    cut: 0,
    /** Separation gap / offcut drop after the cut completes, 0..1. */
    split: 0,
    /** Reveal / close scale of the strip, 0..1. */
    open: 1,
    /** Aspect ratio of the quad (half-width / half-height) for round sprocket proportions. */
    ratio: 2.4,
  },
  thin: '',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.03) {
    return vec4(c0, 0.0);
  }
  // Convert uv into metric coordinates where y is [-1..1] and x is [-ratio..ratio]
  float rat = max(p_ratio, 0.8);
  vec2 m = vec2(uv.x * rat, uv.y);

  // Diagonal bias cut line passing through (0, 0) with direction (sin(angle), cos(angle))
  float ca = cos(p_angle);
  float sa = sin(p_angle);
  // Signed perpendicular distance from the diagonal cut line (positive = right offcut side)
  float cutSide = m.x * ca - m.y * sa;
  // Coordinate along the cut line from bottom (-0.75) to top (+0.75)
  float alongCut = (m.x * sa + m.y * ca);

  // Separate the right-hand offcut smoothly away & slightly downward after the blade slices through
  float splitAmt = clamp(p_split, 0.0, 1.0);
  float isRight = smoothstep(-0.015, 0.015, cutSide);
  vec2 sepOff = vec2(ca * 0.24 + 0.07, -sa * 0.16 - 0.15) * splitAmt * isRight;
  vec2 q = m - sepOff;
  if (isRight > 0.5 && splitAmt > 0.001) {
    vec2 pivot = vec2(0.35, -0.15);
    q = rot2(-0.13 * splitAmt) * (q - pivot) + pivot;
  }

  // Outer film strip rectangle (sized inside quad with generous margin for separation & glow)
  float stripW = rat * 0.78 * op;
  float stripH = 0.68 * op;
  float dStrip = sdRoundBox(q, vec2(stripW, stripH), 0.05);

  // Split gap carved cleanly along the diagonal ONLY where the blade has already passed
  float cutActive = step(0.015, p_cut);
  float cutProgY = mix(-0.84, 0.84, clamp(p_cut, 0.0, 1.0));
  float reached = smoothstep(cutProgY + 0.06, cutProgY - 0.05, alongCut) * cutActive;
  float halfGap = (0.025 + 0.08 * splitAmt) * reached;
  float dCutGap = mix(-1.0, halfGap - abs(cutSide - splitAmt * 0.06), step(0.05, reached));

  // Repeating rounded-square sprocket perforations along top & bottom rails
  float pitch = 0.34;
  float cellX = mod(q.x + pitch * 0.5, pitch) - pitch * 0.5;
  float railY = abs(q.y) - stripH * 0.77;
  float dHole = sdRoundBox(vec2(cellX, railY), vec2(0.085, 0.078) * op, 0.02);
  float inPerfSpan = step(abs(q.x), stripW - 0.14);
  float dPerf = mix(1.0, dHole, inPerfSpan);

  // Combine outer strip minus diagonal cut gap minus sprocket holes
  float dBody = max(max(dStrip, dCutGap), -dPerf);

  // Emulsion picture windows inset between the sprocket rails
  float dWindow = sdRoundBox(q, vec2(stripW - 0.12, stripH * 0.5), 0.04);
  float frameBar = abs(mod(q.x + 0.68, 1.36) - 0.68) - 0.05;
  float inWindow = fillw(max(dWindow, -frameBar), 0.22);

  // Subtle film emulsion grain & vibrant frame windows (c1 = primary) inside matte rails (c0 = secondary)
  float grain = vnoise(vec2(q.x * 4.5 + fract(SEED * 7.3) * 5.0, q.y * 5.2));
  vec3 railCol = c0 * (0.86 + 0.22 * grain);
  vec3 winCol = mix(c0 * 0.45, c1, 0.62 + 0.22 * smoothstep(-stripH, stripH, q.y));
  vec3 col = mix(railCol, winCol, inWindow * 0.92);

  // Crisp frame divider bars & sprocket registration ticks in c2 (accent)
  float winEdge = stroke(dWindow, max(0.036, PIXEL * 1.4));
  float tickBand = fillw(sdRoundBox(vec2(cellX, abs(q.y) - stripH * 0.56), vec2(0.05, 0.022) * op, 0.008), 0.22) * inPerfSpan;
  col = mix(col, c1, clamp(winEdge * 0.8, 0.0, 1.0));
  col = mix(col, c2, clamp(tickBand * 0.9, 0.0, 1.0));

  // Glinting diagonal bias-cut bevel edge lighting up vividly in c2 (accent) where the blade sliced through
  float seamDist = abs(cutSide - splitAmt * 0.06) - halfGap;
  float seamGlow = exp(-max(0.0, seamDist) * 11.0) * reached;
  col = mix(col, c2, clamp(seamGlow * 1.15, 0.0, 1.0));

  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.82, 0.97, max(abs(uv.x), abs(uv.y))));

  float bodyA = fillw(dBody, 0.16);
  float glowA = softMode * EDGE * 0.36 * halo(max(dBody, 0.0), 0.09);
  float a = clamp(max(bodyA, glowA) * quadMask, 0.0, 1.0);
  a = mix(step(0.45, bodyA) * step(0.1, quadMask), a, softMode);

  float inkD = dBody * 1.15;
  vec3 finalCol = mix(c1, inked(col, inkD), bodyA);
  return vec4(finalCol, a);
}`,
});

/**
 * Machined metal bias-cut guide slot laid diagonally across the film strip.
 * Rotated by the effect via `rot: -cutAngle` so the slot runs vertically along uv.x = 0.
 * Draws two parallel chamfered clamp rails framing a luminous thin light line down the centre slot.
 * c0 = machined clamp rails (secondary), c1 = glowing bias light line & end clamps (accent), c2 = bevel highlight (primary).
 */
export const spliceGuide = defineShape({
  name: 'splice-guide',
  about: 'A machined metal cutting guide slot with parallel clamp rails and a thin glowing bias light line.',
  params: {
    /** Clamp open/close width multiplier, 0..1 (reaches 0 cleanly so flat themes have zero ghosting). */
    clamp: 1,
    /** Brightness of the thin guide light line down the slot centre, 0..1. */
    lineGlow: 1,
  },
  thin: '',
  glsl: `float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float cl = clamp(p_clamp, 0.0, 1.0);
  if (cl <= 0.04) {
    return vec4(c0, 0.0);
  }
  // Two machined metal clamp rails flanking the centre cutting slot (uv.x = 0)
  float slotHalf = 0.095;
  float railW = 0.165 * cl;
  float railH = 0.78 * (0.35 + 0.65 * cl);
  float railCenterX = slotHalf + railW;
  vec2 railP = vec2(abs(uv.x) - railCenterX, uv.y);
  float dRails = sdBox2(railP, vec2(railW, railH)) - 0.025;

  // End bridge clamp caps connecting the rails outside the film edges, with registration pins
  float capY = abs(uv.y) - (railH + 0.025);
  float dCap = sdBox2(vec2(uv.x, capY), vec2(slotHalf + railW * 1.85, 0.068 * cl)) - 0.015;
  float dPin = length(vec2(abs(uv.x) - (slotHalf + railW), abs(uv.y) - (railH * 0.7))) - 0.055 * cl;
  float dMetal = min(dRails, dCap);

  // Thin luminous guide light line marking the cut angle down the centre slot
  float lineW = max(0.045 * cl, PIXEL * 0.95);
  float dLine = sdBox2(uv, vec2(lineW, railH * 0.96));

  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y))));

  float metalA = fillw(dMetal, 0.22);
  float capA = fillw(dCap, 0.22);
  float pinA = fillw(dPin, 0.2);
  float lineA = fillw(dLine, 0.16) * clamp(p_lineGlow, 0.0, 1.0);

  // Metallic rail bevel shading (c0 = secondary, c2 = primary inner bevel, c1 = accent end caps, pins & light line)
  float innerBevel = smoothstep(railCenterX + railW * 0.35, slotHalf, abs(uv.x));
  vec3 railCol = mix(c0 * (0.85 + 0.2 * smoothstep(-railH, railH, uv.y)), c2, innerBevel * 0.55);
  railCol = mix(railCol, c1, clamp(max(pinA * 0.95, capA * 0.85), 0.0, 1.0));

  float bodyA = clamp(max(metalA, lineA), 0.0, 1.0);
  float glowA = softMode * EDGE * (0.52 * p_lineGlow * halo(max(dLine, 0.0), 0.12) + 0.22 * halo(max(dMetal, 0.0), 0.08));
  float a = clamp(max(bodyA, glowA) * quadMask, 0.0, 1.0);
  a = mix(step(0.45, bodyA) * step(0.1, quadMask), a, softMode);

  vec3 col = mix(c1, inked(railCol, dMetal * 1.3), metalA);
  col = mix(col, c1, clamp(lineA * 0.96, 0.0, 1.0));
  return vec4(col, a);
}`,
});
