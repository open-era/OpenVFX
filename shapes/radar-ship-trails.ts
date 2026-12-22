// Shapes for a radar scope that tracks ships: the circular plate with its range rings, the rotating sweep wedge
// with its leading arm line, and the arrowhead contact marker. All angles are measured counterclockwise from +x.
import { defineShape } from '../core/define.ts';

/** The radar plate lying flat on the floor: a faint face tint on soft themes, range rings, a bearing cross, rim ticks and a bright rim. */
export const radarPlate = defineShape({
  name: 'radar-ship-plate',
  about:
    'A circular radar scope plate: c0 the range rings and cross, c1 the bright outer rim, c2 the face tint on soft themes ' +
    'and the bearing ticks. radius is a fraction of the quad half-size, rings and ticks are rounded, solid draws it for flat styles.',
  params: { radius: 0.92, rings: 3, ticks: 24, cross: 1, tint: 1, line: 1, solid: 0 },
  thin: 'line',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float R = max(p_radius, 0.1);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float lw = max(0.013 * max(p_line, 0.25), 0.8 * px);
  float disc = fill(r - R);
  // Soft themes get a faint glassy face tint; flat themes leave the face clear.
  float faceA = (1.0 - S) * disc * clamp(p_tint, 0.0, 1.0) * (0.055 + 0.085 * r / R);
  vec4 col = vec4(c2, faceA);
  // Range rings evenly spaced from the centre to the rim.
  float rings = max(1.0, floor(p_rings + 0.5));
  float rr = r / R * rings;
  float dRing = abs(rr - floor(rr + 0.5)) * (R / rings);
  float ringA = stroke(dRing, lw * 0.55) * step(r, R - lw * 1.6) * step(0.04, r);
  // Cross of bearing lines.
  float dCross = min(abs(uv.x), abs(uv.y));
  float crossA = stroke(dCross, lw * 0.45) * step(r, R - lw * 1.6) * step(0.04, r) * step(0.05, p_cross) * p_cross;
  // Short bearing ticks just inside the rim.
  float ticks = floor(p_ticks + 0.5);
  float ang = atan(uv.y, uv.x) / 6.2831853;
  float cell = abs(fract(ang * max(ticks, 1.0)) - 0.5);
  float dTick = cell * 6.2831853 * r / max(ticks, 1.0);
  float tickA = stroke(dTick, lw * 0.38) * step(R - 0.08 * max(p_line, 0.3), r) * step(r, R - lw * 1.6) * step(0.5, ticks);
  float lines = max(ringA, crossA);
  vec3 lineC = mix(c0, c2, step(ringA, crossA) * 0.8);
  col = vec4(mix(col.rgb, lineC, lines), max(col.a, lines));
  col = vec4(mix(col.rgb, c2, tickA * 0.9), max(col.a, tickA * 0.9));
  // Outer rim and its halo.
  float rimD = abs(r - (R - lw * 1.5));
  float rimA = max(stroke(rimD, lw * 1.05), (1.0 - S) * EDGE * 0.55 * halo(max(rimD - lw, 0.0), 0.075));
  col = vec4(mix(col.rgb, c1, rimA), max(col.a, rimA));
  float inkD = (r - R) * max(1.0, 0.13 / max(lw, 1e-4));
  return vec4(inked(col.rgb, inkD), col.a * step(r, R + lw * 2.5));
}`,
});

/** The sweeping wedge behind the arm and the bright leading arm line on the plate. */
export const radarSweep = defineShape({
  name: 'radar-ship-sweep',
  about:
    'A rotating radar sweep: c0 the wedge at the arm, c1 the hot leading arm, c2 the far fading edge. turns is clockwise ' +
    'turns per layer period (rounded, 0 holds still), trail is the wedge length in turns, beam is the arm half-width.',
  params: { radius: 0.92, turns: 1, trail: 0.26, beam: 0.018, glow: 1, gain: 1, phase: 0, solid: 0 },
  thin: 'beam',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float R = max(p_radius, 0.1);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float turns = max(0.0, floor(p_turns + 0.5));
  float armT = fract(turns * U + p_phase);
  float angleT = atan(uv.y, uv.x) / 6.2831853;
  float behind = fract(armT - angleT);
  float tl = max(p_trail, 0.02);
  float gain = max(p_gain, 0.0);
  float disc = fill(r - R * 0.97);
  float fall = clamp(1.0 - behind / tl, 0.0, 1.0);
  // Soft themes fade the wedge smoothly; flat themes draw a solid two-tone wedge, shorter, with no see-through.
  float softA = (1.0 - S) * gain * 0.62 * fall * fall * (0.5 + 0.5 * r / R);
  float flatLen = tl * 0.3;
  float flatOn = step(behind, flatLen) * step(0.003, gain) * step(0.03, r);
  float wedgeA = mix(softA, flatOn, S) * disc;
  vec3 wedgeC = mix(c2, c0, fall);
  wedgeC = mix(wedgeC, c0, S);
  // Leading arm line from the centre to the rim.
  vec2 dir = vec2(cos(armT * 6.2831853), sin(armT * 6.2831853));
  float along = dot(uv, dir);
  float perp = abs(uv.x * dir.y - uv.y * dir.x);
  float w = max(p_beam, 0.75 * px) * step(0.002, gain);
  float dArm = max(perp - w, max(-along, along - R * 0.97));
  float armA = max(fill(dArm), (1.0 - S) * EDGE * 0.55 * halo(max(dArm, 0.0), min(w * 3.0 + 0.035, 0.085))) * gain;
  float hot = stroke(perp, w * 0.45) * step(0.0, along) * step(along, R * 0.97);
  vec3 armC = mix(c0, c1, clamp(hot + 0.4, 0.0, 1.0));
  vec3 rgb = mix(wedgeC, armC, step(0.008, armA));
  float a = max(wedgeA, armA);
  float inkD = dArm * max(1.0, 0.05 / max(w, 1e-4));
  return vec4(armA > 0.5 ? inked(armC, inkD) : rgb, a);
}`,
});

/** An arrowhead contact marker pointing along +x, hot toward its nose. */
export const shipMarker = defineShape({
  name: 'radar-ship-marker',
  about: 'A dart-shaped ship contact pointing along +x: c0 its body, c1 the hot glow toward the nose.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, abs(uv.y)) * 1.35;
  vec2 A = vec2(0.92, 0.0);
  vec2 B = vec2(-0.74, 0.82);
  vec2 C = vec2(-0.26, 0.0);
  vec2 e1 = B - A;
  vec2 e2 = C - B;
  float s1 = (e1.x * (q.y - A.y) - e1.y * (q.x - A.x)) / length(e1);
  float s2 = (e2.x * (q.y - B.y) - e2.y * (q.x - B.x)) / length(e2);
  float s3 = q.y;
  float inside = min(min(s1, s2), s3);
  float d = -inside;
  float body = fill(d);
  float haloA = EDGE * 0.5 * halo(max(d, 0.0), 0.2);
  float t = clamp((q.x + 0.74) / 1.66, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.05, 0.9, t));
  return vec4(inked(rgb, d), max(body, haloA));
}`,
});
