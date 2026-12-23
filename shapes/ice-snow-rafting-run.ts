// Shapes for ice.snow-rafting-run: a wooden snow-chute launch ramp with a dropping start gate,
// and an inflatable snow raft with crew paddles raised overhead.
import { defineShape } from '../core/define.ts';

/**
 * Wooden launch ramp at the lip of a snow chute with a hinged drop gate (`space: 'view'`).
 * Padded inside -1..1 with edgeFade so outer icy glow never clips.
 */
export const launchRamp = defineShape({
  name: 'launch-ramp',
  about:
    'A wooden snow-chute launch ramp with a hinged drop gate: c0 icy snow rails and lip, ' +
    'c1 dropping start gate bar and latch marker, c2 timber ramp deck. Pass solid: 1 on flat themes.',
  params: {
    /** Gate drop progress: 0 upright holding the raft, 1 dropped flat to release the run. */
    drop: 0,
    /** 1 draws opaque flat-style ramp; 0 draws soft sunlit snow-ramp glow. */
    solid: 0,
  },
  glsl: `
float lrSdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float lrSdCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 lrOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float D = clamp(p_drop, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y)));
  // Pad coordinates inward so the dropped gate bar tip and its soft glow stay well inside +-1.0.
  vec2 p = uv * 1.28;

  // 1. Slanted wooden launch ramp deck + support post in c2.
  vec2 deckP = rot2(0.16) * (p - vec2(-0.08, -0.18));
  float dDeck = lrSdBox(deckP, vec2(0.56, 0.14), 0.035);
  float dPost = lrSdBox(p - vec2(-0.42, -0.44), vec2(0.08, 0.22), 0.02);
  float dWood = min(dDeck, dPost);
  float woodA = max(fill(dWood), (1.0 - S) * EDGE * 0.45 * halo(max(dWood, 0.0), 0.10) * edgeFade);
  vec4 col = vec4(c2, clamp(woodA, 0.0, 1.0));

  // 2. Crisp icy snow lip & plank frost sheen along the top surface of the ramp in c0.
  float dFrost = lrSdBox(deckP - vec2(0.0, 0.10), vec2(0.56, max(0.055, 0.9 * PIXEL)), 0.025);
  float frostA = max(fillw(dFrost, 0.10), (1.0 - S) * EDGE * 0.75 * halo(max(dFrost, 0.0), 0.09) * edgeFade);
  col = lrOver(vec4(c0, clamp(frostA, 0.0, 1.0)), col);

  // 3. Hinged start gate bar pivoted at the chute lip (0.42, -0.12) in c1; swings down cleanly as p_drop goes 0 -> 1.
  vec2 hinge = vec2(0.42, -0.12);
  float gateAng = mix(1.42, -0.14, D);
  vec2 gateTip = hinge + vec2(cos(gateAng), sin(gateAng)) * 0.52;
  float dGate = lrSdCap(p, hinge, gateTip, max(0.052, 0.95 * PIXEL));
  float dHub = length(p - hinge) - 0.085;
  float dAllGate = min(dGate, dHub);
  float gateA = max(fillw(dAllGate, 0.11), (1.0 - S) * EDGE * 0.8 * halo(max(dAllGate, 0.0), 0.10) * edgeFade);
  col = lrOver(vec4(c1, clamp(gateA, 0.0, 1.0)), col);

  float dAll = min(min(dWood, dFrost), dAllGate);
  return vec4(inked(col.rgb, dAll * 1.9), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * Inflatable snow raft with raised crew paddles overhead (`space: 'view'`).
 * Plump curved inflatable pontoon (`c0`), recessed cockpit & trim bands (`c2`), and twin lifted paddles (`c1`).
 */
export const snowRaft = defineShape({
  name: 'snow-raft',
  about:
    'An inflatable snow raft with crew paddles lifted overhead: c0 plump inflatable pontoon hull, ' +
    'c1 raised crew paddles and bow highlight, c2 cockpit deck and lash straps. Pass solid: 1 on flat themes.',
  params: {
    /** Paddle stroke angle: 0 held high overhead at the gate, 1 dipped forward in a launch stroke. */
    stroke: 0,
    /** 1 draws opaque inked cartoon/pixel raft; 0 draws soft glowing winter raft. */
    solid: 0,
  },
  glsl: `
float srSdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float srSdCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 srOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float ST = clamp(p_stroke, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // 1. Twin crew paddles lifted overhead (tilting forward into a launch stroke as p_stroke -> 1) in c1.
  float tilt1 = mix(-0.18, 0.55, ST);
  float tilt2 = mix(0.22, 0.72, ST);
  vec2 pBase1 = vec2(-0.18, 0.02);
  vec2 pTop1 = pBase1 + vec2(sin(tilt1), cos(tilt1)) * 0.54;
  vec2 pBase2 = vec2(0.14, 0.02);
  vec2 pTop2 = pBase2 + vec2(sin(tilt2), cos(tilt2)) * 0.54;
  float dShaft1 = srSdCap(uv, pBase1, pTop1, max(0.032, 0.85 * PIXEL));
  float dShaft2 = srSdCap(uv, pBase2, pTop2, max(0.032, 0.85 * PIXEL));
  // Broad oval paddle blades at the tips.
  vec2 b1 = rot2(-tilt1) * (uv - pTop1);
  vec2 b2 = rot2(-tilt2) * (uv - pTop2);
  float dBlade1 = srSdBox(b1, vec2(0.095, 0.14), 0.055);
  float dBlade2 = srSdBox(b2, vec2(0.095, 0.14), 0.055);
  float dPaddles = min(min(dShaft1, dShaft2), min(dBlade1, dBlade2));

  // Small crew helmet domes sitting in the cockpit in c2/c1.
  float dCrew1 = length(uv - vec2(-0.16, 0.06)) - 0.125;
  float dCrew2 = length(uv - vec2(0.14, 0.07)) - 0.125;
  float dCrew = min(dCrew1, dCrew2);

  // 2. Plump inflatable raft pontoon hull (upturned bow on +x, rounded stern on -x).
  vec2 hullUv = vec2(uv.x, uv.y + 0.18 - 0.09 * smoothstep(0.15, 0.65, uv.x));
  float dHull = srSdBox(hullUv, vec2(0.46, 0.16), 0.155);

  // Layer paddles first (behind crew/hull base) in c1.
  float padA = max(fillw(dPaddles, 0.10), (1.0 - S) * EDGE * 0.75 * halo(max(dPaddles, 0.0), 0.09) * edgeFade);
  vec4 col = vec4(c1, clamp(padA, 0.0, 1.0));

  // Crew silhouettes in c2 with sunlit helmet glints in c1.
  float crewA = fillw(dCrew, 0.16);
  col = srOver(vec4(c2, clamp(crewA, 0.0, 1.0)), col);
  float dHelmetGlint = min(length(uv - vec2(-0.12, 0.11)) - 0.045, length(uv - vec2(0.18, 0.12)) - 0.045);
  col = srOver(vec4(c1, clamp(fillw(dHelmetGlint, 0.07), 0.0, 1.0)), col);

  // Inflatable pontoon body in c0.
  float hullA = max(fill(dHull), (1.0 - S) * EDGE * 0.72 * halo(max(dHull, 0.0), 0.12) * edgeFade);
  vec3 hullC = mix(c0, c2, (1.0 - smoothstep(-0.34, -0.04, hullUv.y)) * 0.45);
  col = srOver(vec4(hullC, clamp(hullA, 0.0, 1.0)), col);

  // Three vertical dark lash straps wrapping the inflatable tube in c2.
  float dStraps = min(abs(uv.x + 0.24), min(abs(uv.x), abs(uv.x - 0.24))) - max(0.036, 0.85 * PIXEL);
  float strapCov = fillw(dStraps, 0.07) * fill(dHull);
  col = srOver(vec4(c2, clamp(strapCov, 0.0, 1.0)), col);

  // Bright top snow-glint sheen along the upper pontoon rim in c1.
  float dSheen = srSdBox(hullUv - vec2(0.04, 0.09), vec2(0.36, max(0.032, 0.8 * PIXEL)), 0.02);
  col = srOver(vec4(c1, clamp(fillw(dSheen, 0.07) * fill(dHull), 0.0, 1.0)), col);

  float dAll = min(min(dHull, dCrew), dPaddles);
  return vec4(inked(col.rgb, dAll * 1.9), clamp(col.a, 0.0, 1.0));
}`,
});
