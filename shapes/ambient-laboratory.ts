// Shapes for a microscope's focus: a field of pale cells that sharpens from a smear into outlines (`focusCells`), thin
// sheets of haze that slide off the lens one by one (`focusHaze`) and a knurled brass knob that turns by steps
// (`focusKnob`). All three are drawn solid, by shrinking and sliding, never by see-through paint, so the flat themes
// read them the same way the soft ones do.
import { defineShape } from '../core/define.ts';

/**
 * A field of cells inside a round lens. `focus` 0 is out of focus: the cells are fat, wide smears that run together.
 * `focus` 1 is sharp: each cell a thin outline round a small nucleus. Between, the smear opens up into a ring.
 * c0 is the wall of most cells, c2 the wall of the rest, and c1 the nucleus of every cell.
 */
export const focusCells = defineShape({
  name: 'focus-cells',
  about: 'Pale cells in a round field that slide from a blurred smear into crisp outlines as focus goes from 0 to 1.',
  params: { radius: 0.86, focus: 1, cells: 5, size: 0.4, slide: 1, line: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
  float f = clamp(p_focus, 0.0, 1.0);
  float t = smoothstep(0.3, 1.0, f);
  float r = length(uv);
  float pitch = 2.0 * p_radius / max(p_cells, 1.0);
  vec2 gi = floor((uv + vec2(p_radius)) / pitch);
  float wc = max(p_line, 1.5 * PIXEL);
  float sx = mix(0.62, 1.0, f);
  float dRing = 1e3;
  float dNuc = 1e3;
  float wallTone = 0.0;
  float dTone = 1e3;
  float wRef = mix(p_size * pitch, wc, t);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 cell = gi + vec2(float(i), float(j));
      vec2 h = vec2(hash21(cell + vec2(PLAY * 9.0, 1.3)), hash21(cell.yx + vec2(7.7, PLAY * 5.0)));
      float h3 = hash21(cell + vec2(3.3, 9.1));
      vec2 c = (cell + 0.5 + (h - 0.5) * 0.5) * pitch - vec2(p_radius);
      c.x += (1.0 - f) * p_slide * pitch * (h3 - 0.5) * 0.6;
      float rr = p_size * pitch * (0.75 + 0.5 * h3);
      float ro = rr * mix(1.3, 1.0, f);
      vec2 q = uv - c;
      q.x *= sx;
      float ql = length(q);
      float w = mix(ro, wc, t);
      float dr = abs(ql - (ro - w)) - w;
      if (dr < dTone) {
        dTone = dr;
        wallTone = step(0.55, h3);
      }
      dRing = min(dRing, dr);
      float nr = max(rr * 0.48 * smoothstep(0.55, 1.0, f), 1e-3);
      float dn = ql - nr;
      dNuc = min(dNuc, dn);
    }
  }
  float lens = fill(r - p_radius);
  float body = fillw(dRing, max(wRef, 0.02));
  float haze = EDGE * (1.0 - t) * 0.45 * halo(max(dRing, 0.0), 0.14);
  float cover = max(body, haze);
  cover *= mix(1.0, mix(0.6, 1.0, t), EDGE);
  float nuc = fillw(dNuc, 0.08) * smoothstep(0.5, 0.75, f);
  vec3 wall = inked(mix(c0, c2, wallTone), dRing * max(1.0, 0.1 / max(wRef, 1e-4)));
  vec3 col = mix(wall, c1, nuc);
  return vec4(col, max(cover, nuc) * lens);
}`,
});

/**
 * Up to six thin sheets of haze across a round lens. `peel` counts how many sheets have been peeled away: sheet 0 goes
 * first, each sliding off its own way and thinning as it goes; a fraction peels part of the next. A sheet with more to
 * go is solid, so flat themes draw it as it is. c0 is the even sheets, c1 the odd ones.
 */
export const focusHaze = defineShape({
  name: 'focus-haze',
  about: 'Thin pale sheets of haze over a round lens that peel away one at a time: sliding off sideways and thinning.',
  params: { radius: 0.86, layers: 3, peel: 0, width: 0.07, sway: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(p_layers, 0.0, 6.0);
  float dBest = 1e3;
  float odd = 0.0;
  float wBest = p_width;
  for (int k = 0; k < 6; k++) {
    float kf = float(k);
    float on = step(kf + 0.5, n);
    float pk = clamp(p_peel - kf, 0.0, 1.0);
    float h = hash21(vec2(kf, 4.4 + PLAY * 3.0));
    float sgn = mod(kf, 2.0) * 2.0 - 1.0;
    float x = uv.x - sgn * pk * 2.4 * p_radius;
    float y = (2.0 * (kf + 1.0) / (n + 1.0) - 1.0) * p_radius * 0.82;
    float yc = y + p_sway * sin(x * 3.2 + kf * 2.1 + PLAY * 6.0);
    float ext = p_radius * (0.72 + 0.28 * h);
    float w = max(p_width * (1.0 - pk) * (0.8 + 0.4 * h), 0.0);
    vec2 e = vec2(max(abs(x) - ext, 0.0), uv.y - yc);
    float d = length(e) - w;
    d = mix(1e3, d, on * step(0.002, w));
    if (d < dBest) {
      dBest = d;
      odd = mod(kf, 2.0);
      wBest = w;
    }
  }
  float lens = fill(length(uv) - p_radius);
  float body = fillw(dBest, 0.12);
  float haze = EDGE * 0.4 * halo(max(dBest, 0.0), 0.1);
  float cover = max(body * mix(1.0, 0.7, EDGE), haze * step(dBest, 1e2));
  vec3 col = inked(mix(c0, c1, odd), dBest * max(1.0, 0.07 / max(wBest, 1e-4)));
  return vec4(col, cover * lens);
}`,
});

/**
 * A knurled brass knob seen face on. `angle` (radians) turns the pointer and the knurls; the light stays where it is.
 * c0 is the brass of the body, c1 the bright face and its glint, c2 the pointer and the dark of the knurls.
 */
export const focusKnob = defineShape({
  name: 'focus-knob',
  about: 'A knurled knob with a bright face, a pointer and a hub that turns by `angle`; light stays fixed.',
  params: { radius: 0.8, angle: 0, ridges: 14, depth: 0.06, face: 0.62, pointer: 1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float th = atan(uv.y, uv.x);
  float turn = p_ridges * (th - p_angle);
  float ridge = 0.5 + 0.5 * cos(turn);
  float edgeR = p_radius * (1.0 - p_depth * ridge);
  float slope = p_radius * p_depth * 0.5 * p_ridges * abs(sin(turn)) / max(r, 0.1);
  float dOut = (r - edgeR) / sqrt(1.0 + slope * slope);
  float faceR = p_face * p_radius;
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  // The knurls: dark lines running from the face to the rim.
  float kn = (1.0 - smoothstep(-0.85, -0.5, cos(turn))) * smoothstep(faceR, faceR * 1.12, r);
  vec3 body = mix(mix(c0, c2, 0.2), c2, kn * 0.5);
  float hl = 1.0 - smoothstep(0.0, faceR * 1.3, length(uv - vec2(-0.28, 0.28) * faceR));
  vec3 face = mix(c0, c1, hl * 0.75);
  float inFace = fillw(r - faceR, 0.3);
  vec3 col = mix(body, face, inFace);
  float lineW = max(0.016 * p_radius, 0.9 * PIXEL);
  col = mix(col, c2, stroke(r - faceR, lineW));
  // The pointer: a bar from the hub to near the face's edge, and the hub.
  float tp = clamp(dot(uv, dir), 0.0, faceR * 0.86);
  float dPtr = length(uv - dir * tp) - max(0.07 * p_radius * p_pointer, 1.1 * PIXEL);
  float dHub = r - max(0.12 * p_radius, 1.5 * PIXEL);
  col = mix(col, c2, max(fillw(dPtr, 0.1), fillw(dHub, 0.1)));
  // A fixed glint on the upper left of the face.
  float a2 = atan(uv.y, uv.x);
  float arc = smoothstep(1.9, 2.1, a2) * (1.0 - smoothstep(2.7, 2.95, a2));
  float dG = abs(r - faceR * 0.78) - max(0.03 * p_radius, 0.9 * PIXEL);
  col = mix(col, c1, fillw(dG, 0.1) * arc * 0.9);
  float bloom = EDGE * 0.4 * p_bloom * halo(max(dOut, 0.0), 0.2);
  col = mix(col, c0, smoothstep(-0.02, 0.0, dOut));
  return vec4(inked(col, dOut), max(fill(dOut), bloom));
}`,
});
