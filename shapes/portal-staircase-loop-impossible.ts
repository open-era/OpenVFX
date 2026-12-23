// Custom shape for portal.staircase-loop-impossible: a Penrose three-flight impossible staircase
// with deeply carved stair treads, mitered corner landings, and a travelling pool of lamplight that loops seamlessly.
import { defineShape } from '../core/define.ts';

/**
 * Penrose three-flight impossible staircase arranged in an equilateral triangle loop.
 * - c0: illuminated stair treads and stone flights (primary)
 * - c1: hot travelling lamplight core and crisp tread nose highlights (core)
 * - c2: shaded vertical risers, inner stairwell parapet and landing bevels (secondary)
 * Clean on flat themes (EDGE < 0.2): thins away cleanly without grey fade bands or pixel checkers.
 */
export const triFlightStair = defineShape({
  name: 'tri-flight-stair',
  about: 'A three-flight impossible Penrose staircase with carved treads, corner landings and a looping pool of lamplight.',
  params: {
    radius: 0.64,
    width: 0.24,
    steps: 6,
    lamp: 0.0,
    beam: 0.26,
    tilt: 0.0,
    bloom: 1.0,
  },
  glsl: `
struct FlightHit {
  float d;
  float s;
  float along;
  float across;
  float riser;
  float nose;
};

FlightHit evalFlight(vec2 p, vec2 a, vec2 b, float halfW, float steps, float segIndex) {
  vec2 ab = b - a;
  float len = max(length(ab), 1e-4);
  vec2 dir = ab / len;
  // Outward normal for counter-clockwise triangle vertices (a -> b).
  vec2 nrm = vec2(dir.y, -dir.x);
  vec2 ap = p - a;
  float proj = dot(ap, dir);
  float t = clamp(proj / len, 0.0, 1.0);
  float w = dot(ap, nrm);

  // Crisp sawtooth stair-step notches along the outer silhouette so individual steps read clearly even in glow.
  float stepPos = t * steps;
  float stepFrac = fract(stepPos);
  float inSteps = smoothstep(0.08, 0.16, t) * (1.0 - smoothstep(0.84, 0.92, t));
  float notch = (stepFrac - 0.5) * halfW * 0.22 * inSteps;
  float outerHalf = halfW + notch;

  // Box SDF along this flight segment, extended slightly past ends for clean mitered corner landings.
  float dx = abs(proj - len * 0.5) - (len * 0.5 + halfW * 0.72);
  float dy = abs(w - notch * 0.32) - outerHalf;
  float d = length(max(vec2(dx, dy), vec2(0.0))) + min(max(dx, dy), 0.0);

  // Crisp alternating riser/tread band and bright tread nose line inside each step.
  float riser = smoothstep(0.52, 0.62, stepFrac) * (1.0 - smoothstep(0.92, 0.99, stepFrac)) * inSteps;
  float nose = (1.0 - smoothstep(0.0, 0.14, abs(stepFrac - 0.14))) * inSteps;
  // Continuous perimeter coordinate 0..1 around all three flights.
  float s = (segIndex + t) / 3.0;

  FlightHit h;
  h.d = d;
  h.s = s;
  h.along = t;
  h.across = w / max(halfW, 1e-4);
  h.riser = riser;
  h.nose = nose;
  return h;
}

vec4 shape(vec2 uv) {
  // Inverse-rotate uv by +p_tilt (GLSL mat2 is column-major) so the drawn triangle rotates CCW by +p_tilt, matching triPath.
  vec2 p = rot2(p_tilt) * uv;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float halfW = p_width * 0.5;
  float steps = max(2.0, floor(p_steps + 0.5));

  // Equilateral triangle vertices (CCW): top, bottom-left, bottom-right.
  float r = p_radius;
  vec2 v0 = vec2(0.0, r);
  vec2 v1 = vec2(-0.8660254 * r, -0.5 * r);
  vec2 v2 = vec2(0.8660254 * r, -0.5 * r);

  FlightHit f0 = evalFlight(p, v0, v1, halfW, steps, 0.0);
  FlightHit f1 = evalFlight(p, v1, v2, halfW, steps, 1.0);
  FlightHit f2 = evalFlight(p, v2, v0, halfW, steps, 2.0);

  // Closest flight, with clean Escher overlap preference near corners.
  FlightHit best = f0;
  float bestD = f0.d;
  if (f1.d < bestD) { best = f1; bestD = f1.d; }
  if (f2.d < bestD) { best = f2; bestD = f2.d; }

  // Crisp hexagonal/diamond landing pads at each 120-degree bend.
  float c0d = length(p - v0) - halfW * 1.18;
  float c1d = length(p - v1) - halfW * 1.18;
  float c2d = length(p - v2) - halfW * 1.18;
  float dCorner = min(c0d, min(c1d, c2d));
  float dAll = min(bestD, dCorner);

  // Flat themes clip cleanly once thinner than ~1.5 pixels so there is no dotted ink or checker ghost.
  float alive = mix(step(0.75 * px, halfW), 1.0, step(0.2, EDGE));
  float solid = fill(dAll) * alive;

  // Travelling pool of lamplight wrapping seamlessly around the 3-flight loop (0..1).
  float wrapDist = abs(fract(best.s - p_lamp + 0.5) - 0.5);
  float beamW = max(p_beam, 0.05);
  float lampGlow = exp(-pow(wrapDist / beamW, 2.0) * 2.5);
  float lampHot = smoothstep(beamW * 0.58, 0.0, wrapDist);

  // Tight, crisp outer stairwell halo on soft themes so carved stair treads stay sharp.
  float outerFade = 1.0 - smoothstep(0.88, 1.0, length(uv));
  float haloAmt = EDGE * p_bloom * (0.2 + 0.46 * lampGlow) * halo(max(dAll, 0.0), halfW * 1.35 + 0.045) * outerFade;
  float cover = max(solid, haloAmt);

  // Architectural shading: c2 on risers, inner stairwell wall and outer balustrade groove; c0 on treads; c1 on lamp & step noses.
  float innerWall = (1.0 - smoothstep(-0.78, -0.22, best.across));
  float outerRail = smoothstep(0.62, 0.94, best.across);
  float cornerPad = (1.0 - smoothstep(-0.02, 0.03, dCorner));
  // Crisp perspective miter seam across each landing corner showing the impossible join.
  float seamLine = (1.0 - smoothstep(0.0, 0.028, abs(dCorner + halfW * 0.36))) * cornerPad;

  float shadeMix = clamp(best.riser * 0.85 + innerWall * 0.72 + cornerPad * 0.32, 0.0, 1.0);
  vec3 stairCol = mix(c0, c2, shadeMix);
  // Bright tread edges and outer handrail catch the lamplight cleanly.
  float highlight = clamp(best.nose * (0.36 + 0.58 * lampGlow) + outerRail * 0.25 * lampGlow + lampHot * (0.7 - best.riser * 0.45) + seamLine * 0.52, 0.0, 1.0);
  stairCol = mix(stairCol, c0, lampGlow * 0.38 * (1.0 - best.riser * 0.5));
  stairCol = mix(stairCol, c1, highlight);

  float inkScale = max(1.0, 0.075 / max(halfW, 1e-4));
  vec3 inkedCol = inked(stairCol, dAll * inkScale);

  vec3 haloCol = mix(c2, c0, 0.4 + 0.5 * lampGlow);
  vec3 finalRgb = mix(haloCol, inkedCol, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
