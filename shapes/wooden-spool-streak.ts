// Shapes for ambient.wooden-spool-streak:
// 1. woodenSpool: a wooden bobbin seen in three-quarter view, in three layer modes (far flange, wound thread
//    barrel, near flange) so each can be painted with its own roles and stacked back to front.
// 2. spoolShadow: the ground shadow under the bobbin: a feathered pool in soft styles, an opaque two-tone
//    shadow in flat styles so it never shows as a see-through smudge there.
import { defineShape } from '../core/define.ts';

/**
 * A wooden spool lying on its flanges in a three-quarter view. The near flange sits at the origin of the
 * shape's own units (flange radius 1); the depth axis runs up-right to the far flange. `mode` draws one
 * part: 0 the far flange, 1 the thread wound on the barrel, 2 the near flange with its rim, grain, pegs,
 * hub bore and a varnish sheen. `turn` is the roll angle in radians, `fullness` the thread radius as a share
 * of the flange radius, `wraps` the number of thread turns visible on the barrel and `sheen` the polish.
 */
export const woodenSpool = defineShape({
  name: 'wooden-spool-roll',
  about: 'A wooden bobbin with two flanges, wound colored thread, growth rings, pegs, a hub bore and a polish sheen, seen in three-quarter view.',
  params: { mode: 2, turn: 0, fullness: 0.62, wraps: 8, sheen: 0.6 },
  glsl: `float spoolSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec3 spoolWood(vec2 q, vec3 lit, vec3 shade) {
  float rr = length(q - vec2(0.34, -0.16));
  float rings = sin(rr * 15.0 + 1.5 * sin(q.x * 2.4 - q.y * 2.0));
  float fine = sin(q.x * 15.0 + q.y * 7.0 + 1.8 * sin(q.y * 3.0 + rr));
  float tone = clamp(0.64 + 0.20 * rings + 0.10 * fine, 0.0, 1.0);
  vec3 col = mix(shade, lit, tone);
  float line = smoothstep(0.82, 0.99, 0.5 + 0.5 * sin(rr * 7.0 + 0.7 * sin(q.y * 2.5)));
  return mix(col, shade * 0.78, line * 0.30);
}

vec4 shape(vec2 uv) {
  float C = 1.90;
  vec2 p = uv * C;
  vec2 d = vec2(0.92, 0.47);
  vec2 un = normalize(d);
  vec2 up = vec2(-un.y, un.x);
  float r = length(p);

  // Far flange, behind the barrel and in the near flange's shade.
  if (p_mode < 0.5) {
    vec2 f0 = d * 0.94;
    vec2 f1 = d * 1.02;
    float hull = spoolSeg(p, f0, f1) - 1.0;
    float duv = hull / C;
    if (duv > 0.08) return vec4(0.0);
    float face = length(p - f0) - 1.0;
    vec2 rel = p - f0;
    vec2 q = vec2(cos(p_turn) * rel.x - sin(p_turn) * rel.y, sin(p_turn) * rel.x + cos(p_turn) * rel.y);
    vec3 wood = spoolWood(q, c0, c1);
    float occ = smoothstep(0.0, 0.55, r - 0.94);
    float lit = mix(0.58, 0.90, occ);
    vec3 rim = mix(c1, c0, 0.16) * 0.70;
    vec3 rgb = mix(rim, wood * lit, fillw(face / C, 1.0));
    rgb = mix(rgb, c1 * 0.50, stroke((length(p - f0) - 0.985) / C, 0.022) * 0.60);
    return vec4(inked(rgb, duv), fill(duv));
  }

  // Colored thread wound around the barrel between the flanges.
  if (p_mode < 1.5) {
    vec2 a = d * 0.11;
    vec2 b = d * 0.88;
    float rad = p_fullness;
    float sd = spoolSeg(p, a, b) - rad;
    float duv = sd / C;
    if (duv > 0.08) return vec4(0.0);
    vec2 pa = p - a;
    float len = max(length(b - a), 1e-4);
    float t = clamp(dot(pa, un) / len, 0.0, 1.0);
    float w = dot(pa, up);
    float cn = clamp(w / max(rad, 1e-3), -1.0, 1.0);
    float wraps = p_wraps;
    if (PIXEL > 0.0) wraps = min(wraps, max(2.0, floor(0.18 / max(PIXEL, 1e-4))));
    float ph = t * wraps + 0.16 * cn + p_turn * 0.32;
    float ridge = fract(ph);
    float prof = sin(3.14159265 * ridge);
    vec3 groove = mix(c0, c2, 0.60);
    vec3 body = mix(groove, c0, smoothstep(0.0, 0.38, prof));
    float crest = smoothstep(0.60, 0.97, prof);
    body = mix(body, c1, crest * (0.42 + 0.34 * p_sheen));
    float lit = 0.80 + 0.20 * clamp(0.55 - 0.35 * cn, 0.0, 1.0);
    float ends = smoothstep(0.0, 0.10, t) * smoothstep(0.0, 0.10, 1.0 - t);
    body *= lit * mix(0.55, 1.0, ends);
    return vec4(inked(body, duv), fill(duv));
  }

  // Near flange: rim thickness, wooden face, grain, pegs, hub bore and varnish sheen.
  float hull = spoolSeg(p, vec2(0.0), d * 0.12) - 1.0;
  float duv = hull / C;
  if (duv > 0.08) return vec4(0.0);
  float face = r - 1.0;
  float lightSide = clamp(0.5 + 0.5 * (-0.62 * p.x + 0.78 * p.y), 0.0, 1.0);
  vec2 q = vec2(cos(p_turn) * p.x - sin(p_turn) * p.y, sin(p_turn) * p.x + cos(p_turn) * p.y);
  vec3 wood = spoolWood(q, c0, c1);
  float rimT = smoothstep(0.86, 1.0, r);
  wood = mix(wood, mix(c1 * 0.74, mix(c0, c2, 0.30), 0.35 + 0.55 * lightSide), rimT * 0.60);
  wood = mix(wood, c1 * 0.72, stroke(abs(r - 0.80) / C, 0.018) * 0.50);
  vec2 e1 = q - vec2(0.60, 0.0);
  vec2 e2 = q - vec2(-0.30, 0.5196);
  vec2 e3 = q - vec2(-0.30, -0.5196);
  float peg = min(min(length(e1), length(e2)), length(e3)) - 0.058;
  wood = mix(wood, mix(c1, c0, 0.10) * 0.62, fillw(peg / C, 0.10));
  float bore = fillw((r - 0.17) / C, 0.20);
  float bevel = fillw((r - 0.27) / C, 0.20) * (1.0 - bore);
  wood = mix(wood, mix(c0, c2, 0.30 + 0.45 * lightSide), bevel * 0.85);
  wood = mix(wood, mix(c1, c0, 0.06) * 0.40, bore);
  wood *= 0.86 + 0.20 * lightSide;
  float band = 1.0 - smoothstep(0.0, 0.34, abs(p.x * 0.64 + p.y * 0.77 - 0.16));
  wood = mix(wood, c2, clamp(band * (0.18 + 0.42 * p_sheen), 0.0, 0.78) * (1.0 - bore) * (1.0 - rimT * 0.5));
  vec3 rimCol = mix(c1, c0, 0.18 + 0.30 * lightSide) * (0.60 + 0.22 * lightSide);
  vec3 rgb = mix(rimCol, wood, fillw(face / C, 1.0));
  rgb = mix(rgb, c1 * 0.55, stroke(abs(face) / C, 0.016) * 0.45);
  return vec4(inked(rgb, duv), fill(duv));
}`,
});

/**
 * A ground shadow cast under the bobbin. Soft styles get a feathered dark pool with a denser umbra, flat
 * styles two opaque tones with an ink rim so it never shows as a see-through smudge there.
 */
export const spoolShadow = defineShape({
  name: 'wooden-spool-shadow',
  about: 'A cast ground shadow under the spool: feathered pool in soft styles, opaque two-tone shadow in flat ones.',
  params: { soft: 0.58 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rimR = 0.78 + 0.16 * p_soft;
  float innerR = rimR - mix(0.08, 0.52, p_soft);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float pen = 1.0 - smoothstep(innerR, rimR, r);
  float umb = 1.0 - smoothstep(innerR * 0.35, innerR, r);
  float aSoft = clamp(pen * 0.44 + umb * 0.26, 0.0, 0.86);
  vec3 softCol = mix(mix(c1, c0, 0.25) * 0.16, mix(c0, c1, 0.30) * 0.36, smoothstep(0.0, max(innerR, 0.05), r));
  float dIn = r - innerR;
  float dOut = r - rimR;
  vec3 colInner = mix(c1, c0, 0.16) * 0.24;
  vec3 colOuter = mix(c0, c1, 0.42) * 0.52;
  vec3 colFlat = mix(colOuter, colInner, fillw(dIn, 0.5));
  float aFlat = max(fillw(dIn, 0.5), fillw(dOut, 0.42));
  colFlat = inked(colFlat, dOut);
  float a = mix(aFlat, aSoft, softTheme);
  vec3 col = mix(colFlat, softCol, softTheme);
  return vec4(col, a);
}`,
});
