// A watchful cell in a crowded tissue, drawn as three shapes: `immuneTissue` is the crowd of cells either side of a
// wavy open channel, `immuneSentinel` is the pale round cell with its thin probing arms, and `immuneInvader` is a
// spiky foreign body. The effect moves the sentinel and the invader; the shapes draw only what is inside their quad.
//
// Everything moves from T alone, which keeps counting across a looping layer's periods, so nothing jumps at a loop
// seam. Positions are in uv (the quad is -1..1) except in the tissue, which works in nominal units so its cells keep
// one size however the quad is drawn. Nothing is see-through: every edge is a fill.
import { defineShape } from '../core/define.ts';

/** The tissue: cells packed either side of a channel, which is left open. c0 the cell, c1 the cell wall. */
export const immuneTissue = defineShape({
  name: 'immune-tissue',
  about: 'Crowded tissue cells with dark walls either side of an open wavy channel: c0 the cells, c1 their walls. The cells drift slowly.',
  params: {
    /** Half width and half height of the quad, in units. */
    hw: 2.4,
    hh: 1.5,
    /** Cells per unit. */
    cells: 2.6,
    /** Half width of the open channel, in units. */
    gap: 0.9,
    /** How far the channel wanders up and down, in units. */
    bend: 0.25,
    /** A share of every thickness. */
    width: 1,
    /** 1 normal cell drift, 0 still (reduced motion). */
    drift: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_hw, p_hh);
  float cy = p_bend * sin(0.9 * q.x + 1.3);
  vec2 e = abs(q) - (vec2(p_hw, p_hh) - 0.4);
  float win = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.35;
  float d = max(win, p_gap - abs(q.y - cy)) / p_hh;
  vec2 P = q * p_cells;
  vec2 I = floor(P);
  vec2 F = fract(P);
  float d1 = 9.0;
  float d2 = 9.0;
  float hit = 0.0;
  float td = T * p_drift;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      float h1 = hash21(I + g + 3.7);
      float h2 = hash21(I + g + 17.3);
      vec2 pt = g + 0.5 + 0.34 * vec2(sin(td * 0.35 + 6.2831853 * h1), cos(td * 0.3 + 6.2831853 * h2));
      float dd = length(pt - F);
      if (dd < d1) { d2 = d1; d1 = dd; hit = h1; }
      else if (dd < d2) { d2 = dd; }
    }
  }
  float wall = (d2 - d1) - 0.12 * p_width;
  float wallMask = fillw(wall / p_cells / p_hh, 0.016);
  vec3 body = c0 * (0.7 + 0.38 * hit);
  vec3 col = mix(body, c1 * 0.85, wallMask);
  return vec4(inked(col, d), fill(d));
}`,
});

/** The sentinel: a pale round cell with a nucleus and thin probing arms, some of which reach for `aim` when `lock` rises. */
export const immuneSentinel = defineShape({
  name: 'immune-sentinel',
  about: 'A pale round cell with a nucleus and thin probing arms. lock reaches some arms toward aim; tight draws the outline in and thick. c0 body, c1 outline and arms, c2 nucleus.',
  params: {
    /** Radius of the body, as a share of the quad half-size. */
    body: 0.4,
    /** How far the arms reach past the body, as a share of the quad half-size. */
    reach: 0.5,
    /** Arms, 0 to 8. Rounded. */
    arms: 5,
    /** Direction some arms reach for when locked, in radians. */
    aim: 0,
    /** 0 the arms roam, 1 reaching at aim. */
    lock: 0,
    /** 0 relaxed, 1 the outline drawn tight and thick. */
    tight: 0,
    /** Turn of the arms, in radians. */
    turn: 0,
    /** Half width of an arm at its root, as a share of the quad half-size. */
    width: 0.035,
    /** 1 normal arm motion, 0.25 calm motion. */
    drift: 1,
    /** 0 whole cell, 1 probing arms, 2 body with nucleus. */
    part: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float bs = p_body / 0.4;
  float td = T * p_drift;
  float rB = p_body * (1.0 - 0.14 * p_tight);
  float ang = atan(uv.y, uv.x);
  float wob = bs * ((0.018 * (1.0 - p_tight) + 0.004) * sin(ang * 5.0 + td * 1.8) + 0.012 * sin(ang * 3.0 - td * 1.1));
  float dB = length(uv) - rB - wob;
  float dA = 1.0;
  float cnt = clamp(floor(p_arms + 0.5), 0.0, 8.0);
  float root = rB * 0.8;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, cnt);
    float h = hash21(vec2(fi, 4.0 + PLAY * 9.0));
    float a0 = 6.2831853 * fi / max(cnt, 1.0) + 0.35 * sin(td * 0.6 + fi * 1.9) + p_turn;
    float pull = p_lock * step(0.45, h);
    float a1 = p_aim + (h - 0.5) * 0.5;
    vec2 dir = normalize(mix(vec2(cos(a0), sin(a0)), vec2(cos(a1), sin(a1)), pull));
    vec2 nrm = vec2(-dir.y, dir.x);
    float len = rB + p_reach * (0.55 + 0.25 * sin(td * 1.5 + fi * 2.3) + 0.3 * pull);
    float s = dot(uv, dir);
    float n = dot(uv, nrm) + 0.028 * bs * sin(s * 9.0 / max(bs, 0.2) - td * 2.0 + fi) * step(0.0, s);
    float sc = clamp(s, root, len);
    float t = (sc - root) / max(len - root, 0.01);
    float w = p_width * (1.0 - 0.42 * t) + 0.014 * bs * smoothstep(0.85, 1.0, t);
    float da = length(vec2(s - sc, n)) - w;
    dA = min(dA, mix(1.0, da, on));
  }
  float d = min(dB, dA);
  float ow = (0.036 + 0.055 * p_tight) * bs;
  vec3 cyto = mix(c0, c1, 0.45 * smoothstep(0.3 * rB, rB, length(uv)));
  vec3 base = mix(c1, cyto, fillw(dB + ow, 0.2));
  float dN = length(uv - vec2(0.07, 0.04) * rB / 0.4) - rB * 0.42;
  vec3 body = mix(base, c2, 0.85 * fillw(dN, 0.15) * fillw(dB + ow * 1.5, 0.2));
  float inBody = step(dB, dA);
  // The two parts split the original pixels exactly: the body where inBody is 1, the arms where it is 0,
  // each with the original colour, ink and coverage, so they can sit at different depths.
  float inkD = d * mix(3.0, 1.0, inBody);
  if (p_part > 1.5) return vec4(inked(body, inkD), fillw(d, 0.15) * inBody);
  if (p_part > 0.5) return vec4(inked(c1, inkD), fillw(d, 0.15) * (1.0 - inBody));
  vec3 col = mix(c1, body, inBody);
  return vec4(inked(col, inkD), fillw(d, 0.15));
}`,
});

/** The foreign body: a spiky blob that turns slowly. c0 its skin, c1 its core. */
export const immuneInvader = defineShape({
  name: 'immune-invader',
  about: 'A spiky foreign body that turns slowly, with a dark core: c0 skin, c1 core.',
  params: {
    radius: 0.8,
    /** Spikes round the rim. */
    spikes: 6,
    /** How sharp the spikes are, 1 soft to 4 needles. */
    sharp: 2,
    /** A share of its size: the whole shape shrinks with it. */
    width: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x) + T * 0.3 + PLAY * 6.2831853;
  float k = max(abs(cos(ang * p_spikes * 0.5)), 0.0001);
  float r = p_width * p_radius * (0.5 + 0.5 * pow(k, p_sharp)) * (1.0 + 0.04 * sin(T * 2.1 + ang * 2.0));
  float d = length(uv) - r;
  float coreD = length(uv) - 0.26 * p_radius;
  vec3 col = mix(c0, c1, fillw(coreD, 0.1));
  return vec4(inked(col, d), fill(d));
}`,
});
