// Sextant dial cooldown shapes: a sweeping cooldown veil wedge, a graduated circular sextant bezel with degree
// notches and revealed progress rim, and a tapered brass sextant pointer needle with pivot jewel.
import { defineShape } from '../core/define.ts';

/**
 * The unrevealed cooldown sector ahead of the clockwise-sweeping needle.
 * On soft themes it draws a smooth translucent veil across the icon sector; on flat themes (EDGE <= 0.2) it draws a
 * crisp solid shaded sector band whose radial depth scales with `veil`, avoiding translucent checker/ghost artifacts.
 */
export const sextantVeil = defineShape({
  name: 'sextant-veil',
  about: 'A clockwise-sweeping cooldown veil wedge ahead of the sextant needle. c0 shaded veil, c1 bright leading edge, c2 rim highlight.',
  thin: '',
  params: {
    /** Outer radius of the veil inside the bezel, as a share of the quad half-size. */
    radius: 0.78,
    /** Share of the full circle covered by the unrevealed veil wedge, 0.1..0.95. */
    arc: 0.62,
    /** Whole clockwise turns per layer period (read from U). */
    speed: 2,
    /** Extra turn offset, in turns. */
    turn: 0,
    /** Veil strength: translucency on soft themes, solid radial sector depth on flat themes, 0.2..1. */
    veil: 0.72,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float needleA = 1.5707963 - 6.2831853 * (p_speed * U + p_turn);
  float span = clamp(p_arc, 0.05, 0.96) * 6.2831853;
  float halfSpan = 0.5 * span;

  // rot2(a) maps angle a onto +x, so rot2(needleA - halfSpan) centres the clockwise-ahead wedge on +x.
  vec2 p = rot2(needleA - halfSpan) * uv;
  float ang = abs(atan(p.y, p.x));
  float dAng = (ang - halfSpan) * r;

  // Soft themes veil the whole sector smoothly; flat themes draw a crisp solid shaded band (no half-alpha dithering).
  float flatMode = 1.0 - smoothstep(0.15, 0.25, EDGE);
  float innerR = mix(0.0, p_radius * (0.76 - 0.58 * clamp(p_veil, 0.2, 1.0)), flatMode);
  float dWedge = max(max(r - p_radius, innerR - r), dAng);

  float cover = fillw(dWedge, 0.14);
  // Leading edge highlight right along the sweeping needle side (angle +halfSpan in wedge frame, p.y >= 0).
  float leadDist = abs(atan(p.y, p.x) - halfSpan) * r;
  float leadGlow = (1.0 - smoothstep(0.0, 0.12, leadDist)) * step(r, p_radius) * step(innerR, r);
  float radialGrad = smoothstep(innerR, p_radius, r);
  vec3 body = mix(c0, c1, clamp(radialGrad * 0.35 + leadGlow * 0.55, 0.0, 1.0));
  body = mix(body, c2, leadGlow * 0.35 * EDGE);

  // Soft themes scale alpha by p_veil; flat themes keep cover solid (0 or 1) so no checker or grey ghost forms.
  float alpha = cover * mix(0.24 + 0.62 * clamp(p_veil, 0.15, 1.0), 1.0, flatMode);
  return vec4(inked(body, dWedge), alpha);
}`,
});

/**
 * The graduated circular sextant bezel: outer ring, degree tick marks around the perimeter, cardinal compass pips,
 * and a luminous revealed-progress arc along the swept portion of the rim.
 */
export const sextantBezel = defineShape({
  name: 'sextant-bezel',
  about: 'A graduated circular sextant bezel with degree ticks and a bright revealed-progress rim arc. c0 bezel body, c1 revealed progress arc, c2 cardinal pips and highlight.',
  params: {
    /** Ring radius as a share of the quad half-size. */
    radius: 0.82,
    /** Ring band width as a share of the quad half-size. */
    width: 0.075,
    /** Share of the full circle still veiled (1 - arc is the lit revealed rim). */
    arc: 0.62,
    /** Whole clockwise turns per layer period. */
    speed: 2,
    /** Extra turn offset, in turns. */
    turn: 0,
    /** Number of graduated degree notches around the rim. */
    ticks: 12,
    /** Soft rim bloom on soft-edged themes. */
    bloom: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = max(p_width, 0.02);
  float dRing = abs(r - p_radius) - w * 0.5;

  // Graduated degree notches extending crisply inward from the bezel rim (cardinals longer and bolder).
  float nTicks = max(4.0, floor(p_ticks + 0.5));
  float cell = 6.2831853 / nTicks;
  float ang = atan(uv.y, uv.x);
  float idx = floor(ang / cell + 0.5);
  float ta = idx * cell;
  // rot2(ta) maps the ray at angle ta directly onto +x.
  vec2 tr = rot2(ta) * uv;
  float isCardinal = 1.0 - step(0.08, abs(sin(ta * 2.0)));
  float tickLen = (0.048 + 0.036 * isCardinal) * (0.75 + 2.2 * w);
  float tickHalfW = max(0.015 + 0.009 * isCardinal, PIXEL * 0.85);
  vec2 tBox = abs(tr - vec2(p_radius - w * 0.35 - tickLen * 0.65, 0.0)) - vec2(tickLen, tickHalfW);
  float dTick = length(max(tBox, 0.0)) + min(max(tBox.x, tBox.y), 0.0);

  float d = min(dRing, dTick);
  float edgeFade = 1.0 - smoothstep(0.92, 0.99, r);
  float solid = fillw(d, 0.12) * edgeFade;
  float glowA = EDGE * p_bloom * 0.5 * halo(max(dRing, 0.0), w * 2.0 + 0.04) * edgeFade;
  float a = max(solid, glowA);

  // Determine whether this bezel pixel lies on the revealed arc (counter-clockwise behind the clockwise needle).
  float needleA = 1.5707963 - 6.2831853 * (p_speed * U + p_turn);
  float revSpan = clamp(1.0 - p_arc, 0.06, 0.95) * 6.2831853;
  float halfRev = 0.5 * revSpan;
  vec2 rp = rot2(needleA + halfRev) * uv;
  float inRev = 1.0 - smoothstep(halfRev - 0.04, halfRev + 0.04, abs(atan(rp.y, rp.x)));

  vec3 rimCol = mix(c0, c1, inRev * 0.92);
  // Highlight cardinal pips and ring centre spine in c2.
  float tickMask = 1.0 - smoothstep(-0.01, 0.01, dTick - dRing);
  float spine = smoothstep(w * 0.5, 0.0, abs(r - p_radius)) * 0.45 * EDGE;
  rimCol = mix(rimCol, c2, clamp(max(tickMask * (0.45 + 0.45 * isCardinal), spine), 0.0, 1.0));

  float inkD = d * max(1.0, 0.08 / max(w, 1e-4));
  vec3 col = mix(mix(c0, c1, inRev), inked(rimCol, inkD), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * The sweeping brass sextant pointer needle: a sharp tapered hand extending from the central pivot jewel to the rim
 * with a small balanced counterweight tail.
 */
export const sextantNeedle = defineShape({
  name: 'sextant-needle',
  about: 'A tapered brass sextant pointer needle with central pivot jewel sweeping clockwise. c0 needle body, c1 bright specular spine and pivot, c2 counterweight accent.',
  params: {
    /** Tip reach as a share of the quad half-size. */
    radius: 0.82,
    /** Half-width of the needle base as a share of the quad half-size. */
    width: 0.055,
    /** Whole clockwise turns per layer period. */
    speed: 2,
    /** Extra turn offset, in turns. */
    turn: 0,
    /** Soft glow along the needle on soft-edged themes. */
    bloom: 0.8,
  },
  glsl: `float sdTaperHand(vec2 p, float len, float r0, float r1) {
  float t = clamp(p.x / max(len, 1e-4), 0.0, 1.0);
  vec2 q = p - vec2(t * len, 0.0);
  return length(q) - mix(r0, r1, t);
}
vec4 shape(vec2 uv) {
  float needleA = 1.5707963 - 6.2831853 * (p_speed * U + p_turn);
  // rot2(needleA) maps the clockwise-sweeping needle direction onto +x.
  vec2 p = rot2(needleA) * uv;
  float w = max(p_width, max(0.022, PIXEL * 0.9));

  // Main pointer blade from hub to rim tip + compact counterweight tail behind hub.
  float dBlade = sdTaperHand(p, p_radius, w, w * 0.24);
  float dTail = sdTaperHand(vec2(-p.x, p.y), p_radius * 0.24, w * 0.95, w * 0.45);
  float dHub = length(p) - w * 1.85;
  float d = min(min(dBlade, dTail), dHub);

  float solid = fillw(d, 0.14);
  float glowA = EDGE * p_bloom * 0.55 * halo(max(d, 0.0), w * 2.4 + 0.04);
  float a = max(solid, glowA);

  // Specular spine along the needle centreline and bright jewel inside the central hub.
  float hubCore = 1.0 - smoothstep(w * 0.7, w * 1.15, length(p));
  float spine = smoothstep(w * 0.55, 0.0, abs(p.y)) * step(0.0, p.x) * step(p.x, p_radius);
  float onTail = step(p.x, -w * 0.5);
  vec3 col = mix(c0, c2, onTail * 0.65);
  col = mix(col, c1, clamp(max(hubCore * 0.9, spine * 0.65), 0.0, 1.0));

  float inkD = d * max(1.0, 0.075 / max(w, 1e-4));
  vec3 outCol = mix(c0, inked(col, inkD), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
