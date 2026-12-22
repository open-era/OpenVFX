// Shapes for glowing runes drifting off a leather hide: the grained, stitched hide lying on the floor,
// one luminous rune sigil (eight invented angular glyphs), and the glowing seal that lights up on the hide.
import { defineShape } from '../core/define.ts';

const RUNE_LIB = `
float lrSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float lrRing(vec2 p, vec2 c, float r) {
  return abs(length(p - c) - r);
}
`;

/** A pebbled leather hide with a burned rounded edge, a tooled groove and saddle stitching. Lies on the ground. */
export const leatherHide = defineShape({
  name: 'leather-hide',
  about: 'A rounded patch of grained leather with a burnished rim, a tooled groove and stitched saddle thread.',
  params: { grain: 13, stitch: 6.5, wear: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 lim = vec2(ASPECT * 0.93, 0.88);
  float corner = 0.20;
  vec2 b = abs(q) - lim + vec2(corner);
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - corner;
  // Worn, slightly ragged cut edge.
  d += 0.055 * (vnoise(q * 5.4 + PLAY * 9.0) - 0.5) + 0.022 * (vnoise(q * 15.0 + 4.0) - 0.5);

  // Pebbled hide grain over softer creases.
  vec2 gc = q * p_grain + vec2(PLAY * 7.0, PLAY * 3.0);
  float n1 = vnoise(gc + 1.6 * vnoise(gc * 0.36));
  float n2 = vnoise(gc * 2.6 + 5.0);
  float crease = vnoise(q * vec2(2.3, 3.1) + vec2(1.7, PLAY * 4.0) + 1.5 * vnoise(q * 1.3));
  float ridge = 1.0 - smoothstep(0.0, 0.085, abs(crease - 0.5));
  float pore = 1.0 - smoothstep(0.02, 0.10, abs(n2 - 0.5));

  float pebble = clamp(0.16 + 0.50 * n1 + 0.16 * n2, 0.0, 1.0);
  vec3 hide = mix(c1, c0, pebble) * 0.9;
  hide *= 1.0 - p_wear * 0.34 * ridge;
  hide *= 1.0 - 0.16 * pore;
  // Raking light from the upper left.
  hide *= 0.82 + 0.18 * smoothstep(-1.1, 1.0, q.y * 0.8 - q.x * 0.5);

  // Cut bevel, then a burnished rim just inside the edge.
  float bevel = smoothstep(-0.13, -0.01, d);
  hide *= 1.0 - 0.38 * bevel;
  float rim = 1.0 - smoothstep(0.0, 0.030, abs(d + 0.062));
  hide = mix(hide, c2, 0.34 * rim);

  // Tooled groove with saddle stitching running around the border.
  float band = 1.0 - smoothstep(0.012, 0.030, abs(d + 0.165));
  hide *= 1.0 - 0.34 * band;
  float onSide = step(abs(q.y) / lim.y, abs(q.x) / lim.x);
  float along = mix(q.x, q.y, onSide);
  float dash = 1.0 - smoothstep(0.23, 0.35, abs(fract(along * p_stitch) - 0.5));
  float thread = band * dash;
  hide = mix(hide, c2, thread * 0.78);
  hide *= 1.0 - 0.32 * band * (1.0 - dash);

  return vec4(inked(hide, d), fillw(d, 0.085));
}`,
});

/** One glowing rune: eight original angular glyphs chosen by p_glyph, with a hot core and soft halo. */
export const driftingRune = defineShape({
  name: 'drifting-rune',
  about: 'A single luminous rune from a set of eight angular glyphs, hot at the centre of each stroke.',
  params: { glyph: 0, weight: 0.15 },
  glsl: `${RUNE_LIB}vec4 shape(vec2 uv) {
  float fit = 0.78;
  float w = max(p_weight, PIXEL * 0.8 / fit);
  vec2 p = uv / fit;
  float sd = 10.0;
  float g = floor(p_glyph + 0.5);
  if (g < 0.5) {
    sd = min(sd, lrSeg(p, vec2(-0.56, 0.68), vec2(0.0, 0.02)));
    sd = min(sd, lrSeg(p, vec2(0.56, 0.68), vec2(0.0, 0.02)));
    sd = min(sd, lrSeg(p, vec2(0.0, 0.02), vec2(0.0, -0.74)));
    sd = min(sd, lrSeg(p, vec2(-0.32, 0.28), vec2(0.32, 0.28)));
  } else if (g < 1.5) {
    sd = min(sd, lrSeg(p, vec2(0.0, 0.74), vec2(0.54, 0.12)));
    sd = min(sd, lrSeg(p, vec2(0.54, 0.12), vec2(0.0, -0.46)));
    sd = min(sd, lrSeg(p, vec2(0.0, -0.46), vec2(-0.54, 0.12)));
    sd = min(sd, lrSeg(p, vec2(-0.54, 0.12), vec2(0.0, 0.74)));
    sd = min(sd, lrSeg(p, vec2(0.0, -0.46), vec2(0.0, -0.76)));
    sd = min(sd, lrRing(p, vec2(0.0, 0.12), 0.15));
  } else if (g < 2.5) {
    sd = min(sd, lrSeg(p, vec2(-0.42, 0.72), vec2(-0.42, -0.72)));
    sd = min(sd, lrSeg(p, vec2(0.42, 0.72), vec2(0.42, -0.72)));
    sd = min(sd, lrSeg(p, vec2(-0.42, 0.30), vec2(0.42, 0.30)));
    sd = min(sd, lrSeg(p, vec2(-0.42, -0.20), vec2(0.42, -0.20)));
  } else if (g < 3.5) {
    sd = min(sd, lrRing(p, vec2(0.0, 0.06), 0.42));
    sd = min(sd, lrSeg(p, vec2(0.0, 0.78), vec2(0.0, -0.64)));
    sd = min(sd, lrSeg(p, vec2(-0.46, -0.68), vec2(0.46, -0.68)));
  } else if (g < 4.5) {
    sd = min(sd, lrSeg(p, vec2(-0.56, 0.70), vec2(0.34, 0.32)));
    sd = min(sd, lrSeg(p, vec2(0.34, 0.32), vec2(-0.34, -0.06)));
    sd = min(sd, lrSeg(p, vec2(-0.34, -0.06), vec2(0.38, -0.42)));
    sd = min(sd, lrSeg(p, vec2(0.38, -0.42), vec2(0.38, -0.74)));
    sd = min(sd, lrSeg(p, vec2(-0.56, 0.70), vec2(-0.56, 0.10)));
  } else if (g < 5.5) {
    sd = min(sd, lrSeg(p, vec2(0.0, 0.74), vec2(-0.56, -0.44)));
    sd = min(sd, lrSeg(p, vec2(-0.56, -0.44), vec2(0.56, -0.44)));
    sd = min(sd, lrSeg(p, vec2(0.56, -0.44), vec2(0.0, 0.74)));
    sd = min(sd, lrSeg(p, vec2(-0.27, -0.10), vec2(0.27, -0.10)));
  } else if (g < 6.5) {
    sd = min(sd, lrSeg(p, vec2(0.0, 0.74), vec2(0.0, -0.06)));
    sd = min(sd, lrSeg(p, vec2(0.0, -0.06), vec2(-0.52, -0.60)));
    sd = min(sd, lrSeg(p, vec2(0.0, -0.06), vec2(0.52, -0.60)));
    sd = min(sd, lrSeg(p, vec2(-0.44, 0.42), vec2(0.44, 0.42)));
  } else {
    sd = min(sd, lrSeg(p, vec2(-0.52, 0.64), vec2(0.52, 0.64)));
    sd = min(sd, lrSeg(p, vec2(0.52, 0.64), vec2(0.52, -0.52)));
    sd = min(sd, lrSeg(p, vec2(0.52, -0.52), vec2(-0.42, -0.52)));
    sd = min(sd, lrSeg(p, vec2(-0.42, -0.52), vec2(-0.42, 0.14)));
    sd = min(sd, lrSeg(p, vec2(-0.42, 0.14), vec2(0.10, 0.14)));
    sd = min(sd, lrSeg(p, vec2(0.10, 0.14), vec2(0.10, -0.20)));
  }
  float d = (sd - w) * fit;
  float body = fillw(d, 0.42);
  float glow = EDGE * 0.9 * halo(max(d, 0.0), 0.22);
  vec3 col = mix(c2, c0, 1.0 - smoothstep(w * 0.55, w * 1.15, sd));
  col = mix(col, c1, 1.0 - smoothstep(0.0, w * 0.85, sd));
  return vec4(col, clamp(max(body, glow * 0.75), 0.0, 1.0));
}`,
});

/** The glowing seal on the hide: a ring of ticks around a diamond, with a soft pool of light. */
export const hideSigil = defineShape({
  name: 'hide-sigil',
  about: 'A ringed rune seal with radial ticks and a pool of light across the leather beneath it.',
  params: { ring: 0.7, ticks: 8, turn: 0, pool: 1 },
  glsl: `${RUNE_LIB}vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) / 6.2831853 + p_turn;
  float ringD = abs(r - p_ring) - 0.046;
  float innerD = abs(r - p_ring * 0.60) - 0.024;
  float arc = (fract(ang * p_ticks) - 0.5) * (6.2831853 / p_ticks) * max(r, 0.2);
  vec2 lp = vec2(arc, r - p_ring);
  float tickD = max(abs(lp.x) - 0.034, abs(lp.y) - 0.125);
  vec2 qd = rot2(0.785398) * uv;
  float diaD = abs(abs(qd.x) + abs(qd.y) - 0.140) - 0.034;
  float d = min(min(ringD, innerD), min(tickD, diaD));
  float body = fillw(d, 0.32);
  float pool = pow(clamp(1.0 - r, 0.0, 1.0), 1.9) * p_pool;
  float glow = EDGE * (0.85 * halo(max(d, 0.0), 0.12) + 0.62 * pool);
  vec3 col = mix(c2, c0, clamp(0.25 + 0.85 * pool, 0.0, 1.0));
  col = mix(col, c1, body * 0.62);
  return vec4(col, clamp(max(body, glow * 0.8), 0.0, 1.0));
}`,
});
