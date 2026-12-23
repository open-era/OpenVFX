// Shapes for a blocked impact: a flat, curved guard plate facing back toward the attacker (-x), and a pair of
// surface-deflection shockwaves racing outward along the plate toward its top and bottom tips.
// Both share exact circular-arc signed distance math so edges, toon outlines and pixel blocks stay uniform at any curve.
import { defineShape } from '../core/define.ts';

const ARC_GLSL = `
struct GuardArc {
  float dCenter;
  float signedOff;
  float t;
  float arcLen;
  float halfAng;
};
GuardArc guardArc(vec2 uv, float span, float curve) {
  GuardArc g;
  float h = max(span, 0.02);
  float s = h * 0.65 * clamp(curve, 0.04, 0.92);
  float Rc = (h * h + s * s) / max(2.0 * s, 0.0005);
  g.halfAng = atan(h, max(Rc - s, 0.001));
  g.arcLen = Rc * g.halfAng;
  float cx = Rc - 0.45 * s;
  vec2 p = vec2(uv.x - cx, abs(uv.y));
  float ang = atan(p.y, -p.x);
  float ac = clamp(ang, 0.0, g.halfAng);
  vec2 onArc = vec2(-cos(ac), sin(ac)) * Rc;
  g.dCenter = length(p - onArc);
  // Positive on the front (-x, attacker-facing) side of the plate, negative on the back (+x, defender) side.
  g.signedOff = length(p) - Rc;
  g.t = clamp(ang / max(g.halfAng, 0.001), 0.0, 1.0);
  return g;
}`;

/** A flat, curved guard plate facing back toward -x, absorbing a blow travelling along +x. */
export const guardPlate = defineShape({
  name: 'guard-plate',
  about:
    'A flat, curved energy guard plate facing back toward -x: a bright attacker-facing rim in c1, a broad curved ' +
    'surface pane in c0 and c2 with subtle energy facets and an impact wave spreading along the plate.',
  params: {
    /** Half-height of the plate in uv units; keep <= 0.78 so glow never touches the quad border. */
    span: 0.74,
    /** Curvature strength: 0.08 is nearly a straight vertical wall, 0.85 a deep buckler arc. */
    curve: 0.42,
    /** Half-thickness of the curved plate pane at its centre, in uv units; bevels cleanly toward the tips. */
    thick: 0.145,
    /** Normalized position (0..1) of the impact stress ripple spreading out along the surface from centre to tips. */
    ripple: 0.35,
    /** Overall surface flash heat, 0..1; dimmer than a clean hit. */
    heat: 0.74,
  },
  glsl: `${ARC_GLSL}
vec4 shape(vec2 uv) {
  if (p_thick <= 0.001 || p_span <= 0.01) return vec4(0.0);
  GuardArc g = guardArc(uv, p_span, p_curve);
  // Broad bevelled plate profile: keeps solid wall width across the middle, tapers sharply only near the tips.
  float tipTaper = 1.0 - 0.58 * pow(g.t, 2.6);
  float halfW = p_thick * tipTaper;
  float d = g.dCenter - halfW;

  float bodyA = fillw(d, 0.24);
  float isSoft = smoothstep(0.05, 0.4, EDGE);

  // Normalized coordinate across the plate depth: 1 at the front (-x) impact rim, 0 at the back (+x) trailing edge.
  float front = clamp((g.signedOff + halfW) / max(2.0 * halfW, 0.001), 0.0, 1.0);
  // Subtle geometric energy ribs across the plate face so it reads as a hard defensive wall/pane.
  float rib = 0.5 + 0.5 * cos(g.t * 15.70796);
  float stress = exp(-pow(abs((g.t - p_ripple) * 4.5), 2.0));

  // On soft themes the inner pane is semi-translucent energy with a blazing front edge and crisp back edge;
  // on flat/pixel themes the whole curved plate stays solid so dithering never pokes holes in it.
  float frontRim = stroke(g.signedOff - halfW * 0.72, max(halfW * 0.24, PIXEL * 0.55)) * bodyA;
  float backRim = stroke(g.signedOff + halfW * 0.76, max(halfW * 0.12, PIXEL * 0.4)) * bodyA;
  float paneFill = bodyA * mix(1.0, 0.34 + 0.48 * front + 0.22 * stress + 0.08 * rib, isSoft);
  float softA = max(max(paneFill, frontRim * 0.98), backRim * 0.58);
  float glowA = EDGE * 0.36 * p_heat * halo(max(d, 0.0), p_thick * 1.15 + 0.075);
  float a = clamp(max(mix(bodyA, softA, isSoft), glowA), 0.0, 1.0);

  // Colour: deep c2 on the defender side, main c0 across the plate surface, hot c1 on the impact rim and stress wave.
  float hot = clamp((0.28 + 0.52 * front + 0.42 * stress) * p_heat - 0.18 * g.t * g.t + 0.08 * rib, 0.0, 1.0);
  vec3 softCol = mix(mix(c2, c0, smoothstep(0.08, 0.65, front * 0.75 + 0.25 * (1.0 - g.t))), c1, smoothstep(0.58, 0.92, hot));
  softCol = mix(softCol, c1, frontRim * 0.75);

  // Crisp cel-shaded 3-band plate shading on toon/pixel: c2 back bevel, c0 main shield face, c1 front specular rim.
  vec3 flatCol = c2;
  flatCol = mix(flatCol, c0, fillw(0.32 - front, 0.08));
  flatCol = mix(flatCol, c1, max(frontRim * 0.9, fillw(0.76 - (front * 0.7 + stress * 0.42 * p_heat), 0.08)));
  vec3 col = mix(flatCol, softCol, isSoft);

  // Keep the toon ink outline proportional as the plate thins away so it never turns into an all-ink hairline.
  float inkD = d * max(1.0, 0.11 / max(halfW, 0.005));
  col = inked(col, inkD);
  return vec4(col, a);
}`,
});

/** Symmetric shock streaks racing up and down along the curved guard plate to show force deflecting sideways. */
export const guardWave = defineShape({
  name: 'guard-wave',
  about:
    'Two crisp surface-deflection shock arcs racing up and down along a curved guard plate in c0 and c1, showing ' +
    'impact force spreading sideways along the wall rather than punching through.',
  params: {
    /** Half-height of the plate in uv units; match guardPlate. */
    span: 0.76,
    /** Curvature strength; match guardPlate. */
    curve: 0.42,
    /** Travel progress of the two pulses from centre (0) to tips (1). */
    travel: 0.5,
    /** Half-width of each pulse perpendicular to the plate, in uv units. */
    width: 0.042,
    /** Half-length of each pulse along the arc, in uv units. */
    segLen: 0.17,
    /** Forward offset onto the attacker-facing (-x) edge of the plate, in uv units. */
    offset: 0.09,
  },
  glsl: `${ARC_GLSL}
vec4 shape(vec2 uv) {
  if (p_width <= 0.001 || p_segLen <= 0.002) return vec4(0.0);
  GuardArc g = guardArc(uv, p_span, p_curve);
  float along = abs(g.t - p_travel) * g.arcLen - p_segLen;
  float across = abs(g.signedOff - p_offset) - p_width;
  float d = length(max(vec2(along, across), 0.0)) + min(max(along, across), 0.0);
  float pastTip = max(0.0, g.dCenter - abs(g.signedOff) - 0.025);
  d = max(d, pastTip * 2.0);

  float bodyA = fillw(d, 0.24);
  float glowA = EDGE * 0.52 * halo(max(d, 0.0), p_width * 2.5 + 0.04);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, 1.0, bodyA * 0.78 + 0.22 * (1.0 - g.t)));
  return vec4(col, a);
}`,
});
