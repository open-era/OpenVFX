// A coin spinning on its edge, seen from the side: an upright cylinder turning about its vertical axis. Its face is an
// ellipse that narrows as it turns, and the reeded rim shows as a band on the side the face turns away from.
//
// The turn comes in as `c` and `s`, the cosine and sine of the angle, so the effect decides how the coin spins down.
// Three modes share the geometry: 0 the coin (c0 face, c1 reeded rim, c2 the milled ring and relief on the face),
// 1 the lamp's glint racing round the face's rim (c0), 2 the shadow it casts on the table (c0).
import { defineShape } from '../core/define.ts';

export const coinSpin = defineShape({
  name: 'coin-spin',
  about:
    'A coin turning on its edge. radius is the face as a share of the quad half-size; c and s are the cosine and sine ' +
    'of its turn. Mode 0 the coin, 1 the glint, 2 the shadow.',
  params: {
    radius: 0.62,
    /** Thickness of the coin, in quad half-size units. */
    thick: 0.12,
    /** Cosine of the turn: 1 face on, 0 edge on. */
    c: 1,
    /** Sine of the turn. */
    s: 0,
    /** Reeds round the rim, counted all the way round. */
    reeds: 28,
    /** Where the glint is on the rim of the face, 0..1 once round. */
    glint: 0,
    /** Strength of the glint, 0 is none. */
    power: 0,
    /** Size of the glint's star. */
    gsize: 1,
    /** How much the lamp shades the face. */
    shade: 1,
    /** Direction the lamp is, in radians. */
    lamp: 2.2,
    /** 0 coin, 1 glint, 2 shadow. */
    mode: 0,
    /** 1 draws with no see-through paint, for themes that have none. */
    solid: 0,
  },
  glsl: `
float coinEll(vec2 p, vec2 ab) {
  vec2 a = p / ab;
  float k0 = length(a);
  float k1 = length(p / (ab * ab));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = p_radius;
  float c = p_c;
  float ac = max(abs(c), 0.05);
  float sgn = c >= 0.0 ? 1.0 : -1.0;
  float ah = 0.5 * p_thick * abs(p_s);
  vec2 ab = vec2(R * ac, R);
  vec2 nearC = vec2(sgn * ah, 0.0);
  vec2 Ld = vec2(cos(p_lamp), sin(p_lamp));
  float mode = floor(p_mode + 0.5);

  if (mode > 1.5) {
    // The shadow on the table: a flat ellipse as wide as the coin is seen, with a soft edge.
    vec2 sp = uv - vec2(0.0, -R * 1.02);
    float w = R * (0.3 + 0.7 * ac) + ah * 2.0;
    float d = coinEll(sp, vec2(w, R * 0.2));
    float a = max(fill(d), (1.0 - S) * EDGE * 0.5 * halo(max(d, 0.0), 0.12));
    return vec4(c0, a * mix(0.5, 1.0, S));
  }

  float dN = coinEll(uv - nearC, ab);
  float dF = coinEll(uv + nearC, ab);
  vec2 rq = abs(uv) - vec2(ah, R);
  float dR = max(rq.x, rq.y);
  float dH = min(min(dN, dF), dR);

  if (mode > 0.5) {
    // The glint: a four-pointed star on the rim of the face, with a short bright streak trailing behind it.
    float ang = TURN * p_glint;
    vec2 g = nearC + vec2(ab.x * cos(ang), ab.y * sin(ang));
    vec2 d = uv - g;
    float k = clamp(p_power * p_gsize, 0.0, 2.2);
    float rS = 0.27 * R * k;
    float spot = length(d) - rS * 0.5;
    float hbar = max(abs(d.x) - rS * 2.2, abs(d.y) - rS * 0.2);
    float vbar = max(abs(d.y) - rS * 2.2, abs(d.x) - rS * 0.2);
    float star = fillw(min(spot, min(hbar, vbar)), 0.08);
    vec2 f = (uv - nearC) / ab;
    float behind = mod(ang - atan(f.y, f.x), TURN);
    float rimD = (length(f) - 0.97) * R * min(ac + 0.3, 1.0);
    float fadeBack = clamp(1.0 - behind, 0.0, 1.0);
    float streak = fadeBack * fadeBack * stroke(rimD, 0.012 + 0.01 * k);
    float a = clamp(max(star, 0.85 * streak * clamp(p_power, 0.0, 1.0)), 0.0, 1.0) * step(0.01, p_power);
    return vec4(c0, a);
  }

  float cov = fill(dH);
  vec3 col;
  if (dN < 0.0) {
    // The face: shaded across from the lamp, with a milled ring near the edge and a round relief in the middle.
    vec2 f = (uv - nearC) / ab;
    float r = length(f);
    float lit = dot(f, Ld);
    // The lit side is the main colour and the side away from the lamp turns to the second colour.
    col = mix(c0, c1, 0.95 * (1.0 - smoothstep(-0.3, 0.5, lit)));
    col = col * clamp(0.92 + 0.35 * p_shade * lit - 0.05 * p_shade, 0.0, 1.4);
    // A soft highlight on the side facing the lamp.
    col = mix(col, c0 * 1.25, 0.5 * p_shade * smoothstep(0.35, 1.0, lit) * (1.0 - r * r));
    float sc = R * min(ac + 0.2, 1.0);
    float ring = max(stroke((r - 0.8) * sc, 0.03), stroke((r - 0.5) * sc, 0.022));
    float medal = fillw((r - 0.5) * sc, 0.3);
    col = mix(col, c2, max(ring, medal * 0.8));
  } else {
    // The reeded rim: ribs round the edge, lit from the lamp's side.
    float phi = asin(clamp(uv.y / R, -1.0, 1.0));
    float tick = smoothstep(-0.25, 0.25, cos(phi * p_reeds));
    col = c1 * mix(0.55, 1.0, tick) * clamp(1.0 + 0.25 * p_shade * (uv.y / R * Ld.y), 0.0, 1.4);
    // A bright bevel where the rim meets the face.
    col = mix(col, c0, stroke(dN - 0.004, 0.011));
  }
  return vec4(inked(clamp(col, 0.0, 1.0), dH), cov);
}`,
});
