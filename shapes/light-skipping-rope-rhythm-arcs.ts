// Custom shapes for light.skipping-rope-rhythm-arcs:
// - practiceMat: oblique gym/conditioning practice mat with stitched border and rhythmic rope-slap contact sheen
// - ropeLoopEnvelope: airy swept loop-plane sheen brightening around the top arch and mat pass (never a rigid hoop)
// - ropeHandles: bold symmetrical left and right gripped skipping-rope handles orbiting in subtle wrist circles
import { defineShape } from '../core/define.ts';

/** Oblique conditioning practice mat beneath the turning skipping rope. */
export const practiceMat = defineShape({
  name: 'light-skipping-rope-rhythm-arcs-practice-mat',
  about:
    'A dark oblique practice mat lying under the skipping rope with stitched trim and a rhythmic rope-strike sheen: ' +
    'c0 practice mat surface, c1 stitched border and rope-whip contact glow, c2 overhead reflected light.',
  params: {
    turns: 2,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
float matRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float ar = clamp(ASPECT, 0.5, 6.0);

  // Perspective trapezoidal mat contour padded cleanly inside the quad
  float yT = clamp((uv.y + 0.68) / 1.36, 0.0, 1.0);
  float halfW = mix(0.84, 0.68, yT);
  vec2 p = vec2(uv.x * ar, uv.y);
  vec2 b = vec2(halfW * ar, 0.62);
  float d = matRoundBox(p, b, 0.14);

  // Stitched inner border frame
  float dBorder = abs(matRoundBox(p, b - vec2(0.16, 0.14), 0.08)) - 0.036;
  float borderMask = fill(dBorder) * fill(d);

  // Subtle cushioned mat rib texture (pixel-safe)
  float px = max(PIXEL, 0.012);
  float gScale = mix(1.0, 0.55, step(0.035, px));
  float ribs = 0.5 + 0.5 * sin(uv.x * 28.0 * gScale);

  // Rhythmic contact sheen across the mat centreline each time the rope sweeps past bottom (theta = 0)
  float wholeTurns = floor(p_turns + 0.5);
  float theta = TURN * (wholeTurns * U + p_phase);
  float slap = pow(max(0.0, cos(theta)), 4.0);
  float strikeLine = exp(-pow(abs(uv.y / 0.24), 2.0)) * (1.0 - smoothstep(0.35, 0.78, abs(uv.x))) * slap;

  vec3 col = mix(c0 * 0.78, c0, 0.45 + 0.25 * ribs + 0.20 * (1.0 - yT));
  col = mix(col, c1, clamp(borderMask * 0.66 + strikeLine * 0.74, 0.0, 0.88));
  col = mix(col, c2, clamp(strikeLine * 0.58, 0.0, 0.75));

  float a = max(fill(d), (1.0 - S) * EDGE * 0.22 * halo(max(d, 0.0), 0.12));
  return vec4(inked(col, d), clamp(a, 0.0, 1.0));
}`,
});

/** Airy swept loop-plane canopy glow concentrated along the upper arch and bottom whip zone. */
export const ropeLoopEnvelope = defineShape({
  name: 'rope-loop-envelope',
  about:
    'An airy swept glow along the skipping rope loop plane, strongest over the overhead arch and mat pass: ' +
    'c0 swept accent air glow, c1 primary loop sheen, c2 apex highlight.',
  params: {
    turns: 2,
    width: 0.15,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);

  // Wide elliptical arch envelope padded cleanly inside uv in [-0.84, 0.84]
  vec2 ep = uv / vec2(0.76, 0.78);
  float er = length(ep);
  float bandW = clamp(0.11 + 0.48 * p_width, 0.10, 0.26);
  float dRing = abs(er - 0.84) - bandW * 0.5;

  // Airy crescent mask: fades softly near the waist/handles so it reads as a swept overhead/underfoot arc, not a rigid hoop
  float verticalArc = smoothstep(0.12, 0.72, abs(ep.y));
  float wholeTurns = floor(p_turns + 0.5);
  float theta = TURN * (wholeTurns * U + p_phase);
  float ang = atan(ep.y, ep.x);
  float sweep = 0.5 + 0.5 * cos(ang + theta + 1.570796);
  float apex = exp(-pow(abs((ep.y - 0.80) / 0.42), 2.0));

  float softA = (1.0 - smoothstep(-0.04, 0.22, dRing)) * (0.18 + 0.82 * verticalArc) * (0.28 + 0.52 * sweep + 0.24 * apex);
  // Flat themes: sleek upper & lower cel crescent motion arcs framing the turning rope
  float px = max(PIXEL, 0.01);
  float flatArc = stroke(er - 0.84, max(0.042, 1.0 * px)) * step(0.45, verticalArc) * step(0.32, sweep + 0.35 * apex);
  float a = mix(softA, flatArc, S);

  vec3 col = mix(c0, c1, 0.38 + 0.44 * sweep);
  col = mix(col, c2, clamp(apex * 0.52 + pow(sweep, 3.0) * 0.36, 0.0, 0.82));

  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Bold symmetrical left and right skipping-rope handles orbiting in subtle wrist circles. */
export const ropeHandles = defineShape({
  name: 'rope-handles',
  about:
    'Left and right gripped skipping-rope handles hovering at wrist height on both flanks of the mat: ' +
    'c0 ribbed grip barrels, c1 metallic swivel bearings, c2 bright swivel collar glint.',
  params: {
    turns: 2,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
float handleBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float ar = clamp(ASPECT, 0.5, 6.0);

  // Small crisp circular wrist-flick orbit synced 1:1 with the turning rope
  float wholeTurns = floor(p_turns + 0.5);
  float theta = TURN * (wholeTurns * U + p_phase);
  vec2 orbit = vec2(cos(theta) * 0.035, sin(theta) * 0.09);

  // Mirror across x = 0 so both left and right handles draw symmetrically at x = +/- 0.72
  float side = uv.x >= 0.0 ? 1.0 : -1.0;
  vec2 hp = vec2((abs(uv.x) - 0.72) * ar - orbit.x * side * ar, uv.y - orbit.y);
  hp = rot2(-0.24) * hp;

  // Bold sculpted wooden/ribbed grip barrel + inner metallic swivel bearing cap
  float dGrip = handleBox(hp - vec2(0.22, 0.0), vec2(0.32, 0.24), 0.14);
  float dSwivel = length(hp - vec2(-0.14, 0.0)) - 0.19;
  float dWhole = min(dGrip, dSwivel);

  // Crisp ribbed grip bands
  float px = max(PIXEL, 0.015);
  float rScale = mix(1.0, 0.62, step(0.035, px));
  float ribs = 0.5 + 0.5 * sin(hp.x * 34.0 * rScale);
  vec3 gripCol = mix(c0 * 0.72, c0, 0.45 + 0.45 * ribs);
  vec3 swivCol = mix(c1, c2, 0.48 + 0.40 * (0.5 + 0.5 * sin(theta)));

  vec3 col = mix(gripCol, swivCol, fill(dSwivel));
  float a = max(fill(dWhole), (1.0 - S) * EDGE * 0.28 * halo(max(dWhole, 0.0), 0.14));
  return vec4(inked(col, dWhole * 1.15), clamp(a, 0.0, 1.0));
}`,
});
