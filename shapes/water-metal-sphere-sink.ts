// Shapes for a polished metal sphere sinking through rising bubbles: the metal ball (with its light sweeping across
// it), its twinkling glints, the air bubbles climbing past it, and the pressure rings it pushes outward.
import { defineShape } from '../core/define.ts';

/** A polished metal ball: lit flank, hot crescent highlight, deep shadow and reflected light along the lower rim. */
export const metalSphere = defineShape({
  name: 'sink-metal-ball',
  about:
    'A polished metal sphere: c0 the lit flank, c1 the hot highlight and lower rim light, c2 the deep shadow. radius is ' +
    'the ball as a share of the quad half-size; turn spins the reflection, shine sizes the highlights, band sets the ' +
    'turned sheen bands, solid gives clean flat-theme bands.',
  params: {
    radius: 0.72,
    /** Rotation of the reflection in radians. */
    turn: 0,
    /** Size and strength of the crescent highlight and glint; 0.5 small, 1.5 bold. */
    shine: 1,
    /** Strength of the lathe-turned sheen bands; 0 for smooth metal. */
    band: 1,
    /** 1 draws clean bands of tone for flat themes; 0 keeps the soft gradient. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - p_radius;
  vec2 n = uv / max(p_radius, 0.001);
  float rr = clamp(length(n), 0.0, 1.0);
  float z = sqrt(max(0.0, 1.0 - rr * rr));
  vec2 q = rot2(p_turn) * n;
  // Key light from the upper left on the unit sphere.
  vec3 N = vec3(q, z);
  vec3 L = normalize(vec3(-0.55, 0.62, 0.56));
  float nl = max(dot(N, L), 0.0);
  float lit = clamp(0.06 + 1.05 * pow(nl, 1.45), 0.0, 1.0);
  // Lathe-turned sheen bands fixed to the ball's own frame.
  float bands = 0.5 + 0.5 * sin(q.y * 7.5 + q.x * q.x * 2.4 + PLAY * 6.2831853);
  float tone = clamp(lit + 0.1 * p_band * (bands - 0.5) * (1.0 - 0.55 * rr), 0.0, 1.0);
  tone = mix(tone, floor(tone * 3.0 + 0.5) / 3.0, p_solid);
  vec3 col = mix(c2, c0, tone);
  // Mirrored crescent highlight and a tight hot glint, turned with the ball.
  float k = max(p_shine, 0.25);
  vec2 hc = q - vec2(-0.32, 0.37);
  float crescent = smoothstep(0.17 * k, 0.08 * k, length(vec2(hc.x * 0.82, hc.y * 1.20)));
  vec2 hg = q - vec2(-0.46, 0.19);
  float glint = smoothstep(0.085 * k, 0.015 * k, length(hg));
  // Light bounced up from the water along the lower-right rim.
  vec2 dir = n / max(length(n), 0.001);
  float bounce = smoothstep(0.22, 0.8, dot(dir, vec2(0.62, -0.78))) * smoothstep(0.55, 0.82, rr) * (1.0 - smoothstep(0.9, 0.99, rr));
  float rimArc = (1.0 - smoothstep(0.01, 0.035, abs(rr - 0.8))) * smoothstep(0.15, 0.75, dot(dir, vec2(-0.5, 0.86))) * (1.0 - smoothstep(0.9, 0.99, rr));
  // A cool reflected horizon crosses the lower half of the ball.
  float horizon = (1.0 - smoothstep(0.02, 0.12, abs(q.y + 0.16 + 0.08 * q.x))) * (1.0 - smoothstep(0.72, 0.98, rr));
  float hi = clamp(max(crescent * (0.55 + 0.45 * p_shine), glint) + 0.75 * bounce + 0.35 * rimArc, 0.0, 1.0);
  hi = mix(hi, step(0.4, hi) * 0.9, p_solid);
  col = mix(col, c1, hi);
  col = mix(col, c2, 0.35 * horizon * (1.0 - hi) * (1.0 - 0.5 * p_solid));
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});

/** A round air bubble: two-tone rim (outer c0, inner c2), a soft interior film and a crescent glint of c1. */
export const sinkBubble = defineShape({
  name: 'sink-air-bubble',
  about:
    'A round air bubble: c0 outer rim, c2 inner rim and film, c1 crescent glint. radius is the bubble centre circle ' +
    'as a share of the quad half-size; wall is rim thickness as a share of radius, film the soft interior, solid ' +
    'clears the see-through film for flat themes.',
  params: {
    radius: 0.62,
    /** Rim thickness as a share of radius. */
    wall: 0.2,
    /** Opacity of the soft interior film; 0 for a hollow ring. */
    film: 0.26,
    /** Size of the crescent glint; 0 is none. */
    glint: 1,
    /** 1 draws with no see-through film and crisp halves, for flat themes. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float wall = max(p_wall * p_radius, PIXEL * 1.4);
  float outer = p_radius + wall * 0.5;
  float inner = p_radius - wall * 0.5;
  float ring = fillw(r - outer, 0.3) * fillw(inner - r, 0.3);
  float film = fillw(r - inner, 0.3) * p_film * (1.0 - p_solid);
  // Two-tone rim: a bright outer wall c1 over a deeper inner wall c0.
  float split = smoothstep(p_radius - wall * 0.15, p_radius + wall * 0.25, r);
  split = mix(split, step(p_radius, r), p_solid);
  vec3 wallCol = mix(c0, c1, split);
  // Crescent glint at the upper left and a small companion pin.
  vec2 dir = uv / max(r, 0.001);
  vec2 hc = uv - vec2(-0.28, 0.34) * p_radius;
  float k = max(p_glint, 0.2);
  float arc = fillw(length(vec2(hc.x * 1.32, hc.y * 0.9)) - 0.17 * p_radius * k, 0.16) * smoothstep(-0.1, 0.55, dot(dir, vec2(-0.52, 0.85)));
  float pin = fillw(length(uv - vec2(-0.46, 0.13) * p_radius) - 0.055 * p_radius * k, 0.1);
  float glint = max(arc, pin);
  vec3 col = mix(c0, wallCol, ring);
  col = mix(col, wallCol, film);
  col = mix(col, c1, glint);
  float a = max(max(ring, film), glint);
  return vec4(inked(col, r - outer), a);
}`,
});

/** Small four-point glints twinkling on the metal surface; all of them in one quad. */
export const sinkGlint = defineShape({
  name: 'sink-star-glint',
  about:
    'Four-point star glints on the sphere face: c0 the points, c1 the hot centre. radius is the ball share of the ' +
    'quad, count how many glints up to 8, motion 1 twinkles and 0 holds them steady.',
  params: {
    radius: 0.72,
    /** Glints drawn, 0 to 8. */
    count: 4,
    /** 1 for twinkling over the loop; 0 for steady glints in reduced motion. */
    motion: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float cov = 0.0;
  float hot = 0.0;
  vec2 base = uv / max(p_radius, 0.001);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      float a = hash21(vec2(fi * 3.7 + 1.3, PLAY * 17.0)) * 6.2831853;
      float rad = mix(0.26, 0.78, hash21(vec2(fi * 5.7 + 2.1, PLAY * 31.0)));
      vec2 c = vec2(cos(a), sin(a)) * rad;
      float ph = hash21(vec2(fi * 2.3 + 7.0, PLAY * 43.0));
      float cyc = 1.0 + floor(hash21(vec2(fi * 7.9 + 4.0, PLAY * 13.0)) * 2.0);
      float tw = pow(max(0.0, sin(6.2831853 * (cyc * U * p_motion + ph))), 3.0);
      vec2 q = base - c;
      float lq = length(q);
      float ang = atan(q.y, q.x + 1e-5);
      float edge = 0.1 + 0.16 * tw;
      float star = edge * (0.24 + 0.76 * pow(abs(cos(2.0 * ang)), 2.4));
      float cc = fillw((lq - star) * p_radius, 0.16);
      cov = max(cov, cc);
      hot = max(hot, cc * (1.0 - smoothstep(0.05, 0.5, lq / max(edge, 0.05))));
    }
  }
  vec3 col = mix(c0, c1, hot);
  return vec4(col, cov);
}`,
});

/** Expanding pressure rings around the sinking sphere, all in one quad; c0 outer edge, c1 inner crest. */
export const sinkWake = defineShape({
  name: 'sink-pressure-wake',
  about:
    'Expanding pressure rings pushed out by the sinking sphere: c0 the outer edge, c1 the inner crest. inner and ' +
    'outer are ring radii as shares of the quad; width is thickness; count rings up to 4; solid thins them away for ' +
    'flat themes instead of fading.',
  params: {
    inner: 0.3,
    outer: 0.9,
    width: 0.065,
    count: 2,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cov = 0.0;
  float crest = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      float a = fract(U + fi / max(p_count, 1.0));
      float rad = mix(p_inner, p_outer, a);
      float thick = p_width * mix(pow(max(0.0, 1.0 - a), 0.85), max(0.0, 1.0 - a), p_solid) * smoothstep(0.0, 0.08, a);
      float w = thick * 0.5;
      float line = stroke(r - rad, w);
      float softFade = pow(max(0.0, 1.0 - a), 1.25);
      float flatCut = step(0.75 * px, w);
      float cc = line * mix(softFade, flatCut, p_solid);
      float innerSide = smoothstep(rad + w, rad - w, r);
      cov = max(cov, cc);
      crest = max(crest, cc * innerSide);
    }
  }
  return vec4(mix(c0, c1, crest), cov);
}`,
});
