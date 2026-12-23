// Shapes for smoke.engine-warmup-oil-smoke: riveted radial engine cowling, swept propeller motion-blur disc,
// and sculpted two-blade laminated wooden propeller with brass-painted tips. All WGSL-portable.
import { defineShape } from '../core/define.ts';

/** Round vintage aircraft engine cowling ring with cylinder intake vents and riveted rim. */
export const radialCowl = defineShape({
  name: 'radial-cowl',
  about: 'A round radial piston engine cowling with a beveled rim, cylinder intake ports and exhaust louver accents.',
  params: { open: 1, shudder: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_open, 0.001);
  vec2 q = uv / s;
  float r = length(q);
  float ang = atan(q.y, q.x);

  float dOuter = r - 0.86;
  float dRim = abs(r - 0.72) - 0.095;
  float dCenter = r - 0.34;

  // Six radial cylinder cooling slots / exhaust port rings around the cowl face.
  float seg = 6.2831853 / 6.0;
  float aCell = mod(ang + seg * 0.5, seg) - seg * 0.5;
  vec2 pPort = vec2(cos(aCell), sin(aCell)) * r - vec2(0.54, 0.0);
  float dPort = length(pPort / vec2(0.13, 0.095)) - 1.0;
  float portFill = fillw(dPort * 0.11, 0.25);

  float rimFill = fillw(dRim, 0.35);
  float lit = clamp(0.45 + 0.35 * q.y - 0.22 * q.x, 0.0, 1.0);

  // c0 (secondary) deep cowling body, c1 (primary) beveled cowl lip & hub collar, c2 (accent) exhaust louvers.
  vec3 col = mix(c0, c1, clamp(rimFill * 0.82 + smoothstep(0.35, 0.85, lit) * 0.25, 0.0, 1.0));
  col = mix(col, c2, clamp(portFill * 0.92 + fillw(abs(r - 0.34) - 0.032, 0.22) * 0.85, 0.0, 1.0));
  col = mix(col, c0, fillw(dCenter - 0.01, 0.3) * 0.45);

  float bodyA = fill(dOuter);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, length(uv));
  float glowA = EDGE * 0.22 * halo(max(dOuter, 0.0), 0.14) * edgeFade;
  return vec4(inked(col, dOuter), max(bodyA, glowA) * step(0.03, p_open));
}`,
});

/** Swept motion-blur fan wedges and outer tip-arc rings trailing the hand-swung two-blade propeller. */
export const propBlurDisc = defineShape({
  name: 'prop-blur-disc',
  about: 'Opposing curved motion-blur wedges and painted tip-arc streaks trailing a swinging two-blade propeller.',
  params: { sweep: 0.7, strength: 1, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_open, 0.001);
  vec2 q = uv / s;
  float r = length(q);

  // Fold by PI so both opposing propeller blades draw matching trailing motion-blur fans.
  float ang = atan(q.y, q.x);
  float aFold = mod(ang + 3.14159265, 3.14159265);
  // Trail runs behind the blade (angle 0 -> trailing sweep angle span).
  float span = clamp(p_sweep, 0.08, 2.55);
  float trailU = aFold / max(span, 0.01);
  float inWedge = step(0.0, aFold) * step(aFold, span);

  // Radial bounds: starts outside hub (0.16) to blade tip (0.90).
  float radMask = smoothstep(0.14, 0.22, r) * (1.0 - smoothstep(0.86, 0.94, r));
  float tipBand = smoothstep(0.66, 0.76, r) * (1.0 - smoothstep(0.87, 0.94, r));

  // Soft-theme continuous motion streak fading smoothly at both leading blade edge and trailing tail.
  float leadSoft = smoothstep(0.0, 0.09, aFold);
  float wedgeFade = pow(clamp(1.0 - trailU, 0.0, 1.0), 1.35) * inWedge * leadSoft;
  float softA = clamp(wedgeFade * radMask * (0.48 + 0.42 * tipBand) * p_strength, 0.0, 1.0);

  // Flat-theme crisp comic motion-arc crescents (outer tip swoosh + mid blade smear), no low-alpha grey ghost.
  float dOuterArc = abs(r - 0.80) - 0.085 * clamp(1.0 - trailU * 0.72, 0.15, 1.0);
  float dMidArc = abs(r - 0.50) - 0.055 * clamp(1.0 - trailU * 0.85, 0.15, 1.0);
  float dFlat = min(dOuterArc, dMidArc);
  float flatWedge = step(0.02, trailU) * step(trailU, 0.92);
  float flatA = fillw(dFlat, 0.30) * flatWedge * step(0.16, p_sweep) * step(0.15, p_strength);

  // Colour: c0 (accent) swept safety tip arcs, c1 (primary) main blade blur, c2 (core) leading edge glint.
  vec3 col = mix(c1, c0, smoothstep(0.62, 0.78, r));
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.28, trailU)) * 0.65);

  float a = (EDGE > 0.2 ? softA : flatA) * step(0.03, p_open);
  return vec4(col, a);
}`,
});

/** Sculpted two-blade laminated wooden aircraft propeller with painted safety tips and bolted spinner hub. */
export const woodProp = defineShape({
  name: 'wood-prop',
  about: 'A vintage two-blade laminated wooden propeller with sculpted airfoil paddles, painted safety tips and a bolted central hub.',
  params: { open: 1, tipBand: 0.22 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_open, 0.001);
  vec2 q = uv / s;
  float ax = abs(q.x);
  float ay = abs(q.y);

  // Sculpted vintage wooden propeller blade profile along x (-0.90..+0.90):
  // narrows near the root, swells into a classic paddle airfoil at 62% span, rounds cleanly at the tip.
  float spanT = clamp(ax / 0.90, 0.0, 1.0);
  float paddle = 0.068 + 0.095 * sin(pow(spanT, 0.78) * 3.14159265);
  float tipCap = sqrt(max(0.0, 1.0 - pow(max(0.0, (spanT - 0.84) / 0.16), 2.0)));
  float halfH = paddle * mix(1.0, tipCap, step(0.84, spanT));

  // Slight aerodynamic twist asymmetry between leading and trailing edge.
  float twist = 0.018 * sin(spanT * 3.14159265) * sign(q.x);
  float dBladeX = ax - 0.90;
  float dBladeY = abs(q.y - twist) - halfH;
  float dBlade = length(max(vec2(dBladeX, dBladeY), 0.0)) + min(max(dBladeX, dBladeY), 0.0);

  // Central steel hub plate & nose spinner cone.
  float dHub = length(q) - 0.16;
  float dAll = min(dBlade, dHub);

  // Laminated mahogany wood grain stripes running lengthwise along the blades.
  float grain = 0.5 + 0.5 * sin(q.y * 54.0 + spanT * 4.0);
  float airfoilLit = clamp(0.42 + 0.45 * (0.5 + (q.y - twist) / max(halfH * 2.0, 0.02)), 0.0, 1.0);
  vec3 woodCol = mix(c0, c1, smoothstep(0.18, 0.82, airfoilLit * mix(0.82, 1.12, grain)));

  // High-visibility painted/brass-sheathed safety tips (c2 = accent) + center spinner bolt ring.
  float isTip = smoothstep(0.90 - p_tipBand - 0.03, 0.90 - p_tipBand + 0.02, ax);
  float isHub = 1.0 - smoothstep(-0.015, 0.015, dHub - dBlade);
  float isSpinner = fillw(length(q) - 0.075, 0.25);

  vec3 col = mix(woodCol, c2, isTip);
  col = mix(col, mix(c0, c2, 0.55), isHub);
  col = mix(col, c1, isSpinner);

  float bodyA = fill(dAll);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, length(uv));
  float glowA = EDGE * 0.24 * halo(max(dAll, 0.0), 0.12) * edgeFade;
  return vec4(inked(col, dAll), max(bodyA, glowA) * step(0.03, p_open));
}`,
});
