import { defineShape } from '../core/define.ts';

// One row of profile spectators standing on the card's floor line (q.y = -1 is the ground). Each figure is a
// side-on bust: legs, torso, neck and a head with a nose that pivots back around the neck as the look-up wave
// reaches that spectator. The shader works in world units (the quad half-height is one unit), so a figure's
// feet sit at l.y = 0 whenever the card is placed with its centre at y = 1. `line` is the height of a wipe that
// rises out of the floor at the start and sinks back into it at the end.
export const crowdRow = defineShape({
  name: 'crowd-row',
  about: 'A row of profile spectators whose heads tilt skyward one after another in a left-to-right wave.',
  params: {
    n: 4, step: 1.12, travel: 1.25, base: 0.3, slotA: 0, slotB: 1,
    tilt: 1.08, fig: 1.06, dim: 0, line: 2.2, seed: 0,
  },
  glsl: `
float sdEll(vec2 d, vec2 r) {
  float k0 = length(d / r);
  float k1 = length(d / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float sdCap(vec2 d, vec2 a, vec2 b, float r) {
  vec2 pa = d - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float n = max(round(p_n), 1.0);
  float den = max(n - 1.0, 1.0);
  float idx = clamp(floor(q.x / p_step + den * 0.5 + 0.5), 0.0, den);
  float cx = (idx - den * 0.5) * p_step;
  float h1 = hash21(vec2(idx + p_seed * 13.0, 3.7));
  float h2 = hash21(vec2(idx + p_seed * 13.0, 9.1));
  float fv = 0.96 + 0.06 * h1;
  vec2 l = vec2(q.x - cx, q.y + 0.92) / (p_fig * fv);

  // Wave timing for this spectator: start, ease up with a small settled overshoot, then lower again before
  // the crowd sinks. rest is a slight individual head pitch so the row does not look stamped.
  float ph = clamp(p_slotA + p_slotB * (idx / den), 0.0, 1.0);
  float t0 = p_base + p_travel * ph;
  float tt = T - t0;
  float r1 = clamp(tt / 0.42, 0.0, 1.0);
  float up = 1.0 - pow(1.0 - r1, 3.0);
  float dn = clamp((T - (p_base + p_travel + 0.78)) / 0.42, 0.0, 1.0);
  float dnE = dn * dn * (3.0 - 2.0 * dn);
  float st = max(tt - 0.38, 0.0);
  float settle = 0.065 * exp(-4.6 * st) * sin(14.0 * st) * up * (1.0 - dnE);
  float rest = (h2 - 0.5) * 0.10;
  float ang = rest + (p_tilt * (up + settle) + 0.0) * (1.0 - dnE);
  float lean = clamp((ang - rest) / max(p_tilt, 0.05), 0.0, 1.2);

  // Body parts in local figure units (feet at y = 0, head top near 1.62). The upper body leans back around
  // the hip as the spectator looks up, and the head tips further back around the neck.
  float lift = 0.045 * lean;
  float leanAng = 0.22 * lean;
  vec2 H = vec2(0.0, 0.60);
  vec2 u = rot2(leanAng) * (l - H) + H;
  vec2 P = vec2(0.03, 1.27 + lift);
  vec2 hd = rot2(ang) * (u - P) - vec2(0.035, 0.175);
  float dSkull = sdEll(hd, vec2(0.172, 0.148));
  float dNose = sdEll(hd - vec2(0.196, -0.015), vec2(0.066, 0.034));
  float dChin = sdEll(hd - vec2(0.105, -0.095), vec2(0.078, 0.060));
  float dHair = sdEll(hd - vec2(-0.060, 0.095), vec2(0.118, 0.105)) - 0.014 * h2;
  float dHead = min(min(dSkull, dNose), min(dChin, dHair));
  float dLeg1 = sdCap(l, vec2(-0.085, 0.075), vec2(-0.058, 0.62), 0.074);
  float dLeg2 = sdCap(l, vec2(0.072, 0.075), vec2(0.058, 0.62), 0.074);
  float dLeg = min(dLeg1, dLeg2);
  float dTorso = sdEll(u - vec2(0.0, 0.86), vec2(0.185, 0.335));
  float dNeck = sdCap(u, vec2(0.015, 1.13), vec2(0.03, 1.30), 0.068);
  float dSkin = min(dHead, dNeck);
  float dCloth = min(dLeg, dTorso);
  float d = min(dSkin, dCloth);

  // Torso (c0), head and neck (c1), legs (c2). Each row is dimmed a little with depth.
  float isSkin = step(dSkin, dCloth);
  float isLeg = step(dLeg, dTorso) * (1.0 - isSkin);
  vec3 col = isSkin > 0.5 ? c1 : (isLeg > 0.5 ? c2 : c0);
  col *= (1.0 - p_dim) * (0.86 + 0.14 * smoothstep(0.0, 1.05, l.y));

  float wy = q.y + 0.92;
  float rev = fillw(wy - p_line, 0.35);
  float a = fillw(d, 0.22) * rev;
  return vec4(inked(col, d), a);
}`,
});

// Soft contact shadows on the floor under each spectator's feet. Lies in ground space; q.x is world x and q.y
// is world depth (away from the viewer), so each row's layer sits directly below its figures in the 3D scene.
export const crowdShadow = defineShape({
  name: 'crowd-shadow',
  about: 'Soft contact shadows and the floor line under a row of standing spectators.',
  params: { n: 4, step: 1.12, show: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float n = max(round(p_n), 1.0);
  float den = max(n - 1.0, 1.0);
  float idx = clamp(floor(q.x / p_step + den * 0.5 + 0.5), 0.0, den);
  float cx = (idx - den * 0.5) * p_step;
  float hard = 1.0 - smoothstep(0.06, 0.2, EDGE);
  float sh = clamp(p_show, 0.0, 1.0);
  float sc = max(mix(1.0, sh, hard), 0.02);
  vec2 d = vec2((q.x - cx) / (0.24 * sc), q.y / (0.115 * sc));
  float sd = (length(d) - 1.0) * 0.115 * sc - 0.05 * hard;
  float a = fillw(sd, 0.3) * mix(0.62 * sh, 0.85, hard) * step(0.01, sh);
  vec3 col = mix(c0, c1, 0.22);
  return vec4(col, a);
}`,
});
