// Paper things seen from the front: an envelope (its back, its pocket and its flap, drawn as separate parts so a letter can
// slide in between them) and a letter. Everything is measured in units, from the middle of the thing, so the shapes keep
// their real size however large the quad is.
import { defineShape } from '../core/define.ts';

const HELPERS = `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
float sdTri(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a; vec2 e1 = c - b; vec2 e2 = a - c;
  vec2 v0 = p - a; vec2 v1 = p - b; vec2 v2 = p - c;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = e0.x * e2.y - e0.y * e2.x;
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}`;

export const mailEnvelope = defineShape({
  name: 'ambient-mail-envelope',
  about:
    'One part of an envelope, p_part: 0 its back (inside, c2), 1 its pocket (the front face, c0, with seams c1), 2 its open flap seen from ' +
    'inside (c2) and 3 its closed flap seen from outside (c0). The envelope is p_w x p_h units half-size, centred on the origin ' +
    'p_oy units under the quad\'s middle. p_fold turns the flap from 0 (open, standing up) to 1 (closed, lying on the pocket); ' +
    'p_tuck (0 to 1) draws the closed flap\'s tip in under the pocket edge; p_paper is the thickness of the paper edge in units.',
  params: { part: 0, w: 0.9, h: 0.55, oy: 0.3, fold: 0, tuck: 0, paper: 0.04, trim: 0 },
  thin: '',
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * SIZE.x, uv.y * SIZE.y + p_oy);
  float W = p_w;
  float H = p_h;
  float cy = -0.1 * H;
  float L = H - cy;
  float c = cos(3.14159265 * clamp(p_fold, 0.0, 1.0));
  float part = floor(p_part + 0.5);
  float k = 1.0 / SIZE.y;
  vec3 face = c0;
  vec3 edge = c1;
  float d = 0.0;
  float line = 0.0;
  float on = 1.0;
  if (part < 0.5) {
    d = sdBox(p, vec2(W, H), 0.04);
    face = c2;
  } else if (part < 1.5) {
    float slope = (H - cy) / W;
    float vee = p.y - (cy + slope * abs(p.x));
    d = max(sdBox(p, vec2(W, H), 0.04), vee * 0.8);
    line = 1.0 - smoothstep(0.0, 0.025, sdSeg(vec2(abs(p.x), p.y), vec2(0.0, cy), vec2(W, -H)) - 0.012);
  } else {
    float tip = H + L * c;
    d = sdTri(p, vec2(-W, H), vec2(W, H), vec2(0.0, tip));
    float cut = cy + p_tuck * 0.3 * H;
    if (part < 2.5) {
      on = step(0.0, c);
      face = c2;
    } else {
      on = step(c, -0.0001);
      d = max(d, cut - p.y);
    }
    line = 0.0;
  }
  float shadow = 0.0;
  if (part != 0.0) {
    // the thickness of the paper: the same shape a little lower, in the edge colour
    vec2 q = p + vec2(0.0, p_paper);
    float dd = 0.0;
    if (part < 1.5) {
      float slope2 = (H - cy) / W;
      dd = max(sdBox(q, vec2(W, H), 0.04), (q.y - (cy + slope2 * abs(q.x))) * 0.8);
    } else {
      dd = sdTri(q, vec2(-W, H), vec2(W, H), vec2(0.0, H + L * c));
      if (part > 2.5) dd = max(dd, cy + p_tuck * 0.3 * H - q.y);
    }
    shadow = fillw(dd * k, 0.25);
  }
  float a = max(fillw(d * k, 0.25), shadow * step(0.0, d)) * on;
  vec3 side = p_trim > 0.5 ? mix(edge, face * 0.68, 0.45) : face;
  vec3 rgb = mix(edge, side, step(d, 0.0));
  rgb = inked(rgb, d * k);
  rgb = mix(rgb, c1, line * (1.0 - step(0.5, p_trim)) * step(d, 0.0));
  return vec4(rgb, a);
}`,
});

export const mailLetter = defineShape({
  name: 'ambient-mail-letter',
  about:
    'A sheet of paper p_w x p_h units half-size: c0 paper, c1 the lines of writing (p_lines of them) and c2 the creases (p_folds of them).',
  params: { w: 0.7, h: 0.5, lines: 4, folds: 0, trim: 0 },
  thin: '',
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float d = sdBox(p, vec2(p_w, p_h), 0.03);
  float k = 1.0 / SIZE.y;
  vec3 rgb = p_trim > 0.5 ? mix(c0 * 0.72, c2, 0.35) : c0;
  float n = floor(p_lines + 0.5);
  float ink = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float y = p_h * (0.62 - 0.3 * fi);
    float len = p_w * (0.8 - 0.12 * mod(fi, 3.0));
    float on = step(fi + 0.5, n);
    float seg = sdSeg(p, vec2(-p_w * 0.8, y), vec2(-p_w * 0.8 + 2.0 * len, y));
    ink = max(ink, on * (1.0 - smoothstep(0.0, 0.035, seg - 0.02)) );
  }
  float f = floor(p_folds + 0.5);
  float crease = 0.0;
  for (int j = 1; j < 4; j++) {
    float fj = float(j);
    float y = p_h * (1.0 - 2.0 * fj / (f + 1.0));
    float on = step(fj - 0.5, f);
    crease = max(crease, on * (1.0 - smoothstep(0.0, 0.03, abs(p.y - y) - 0.012)));
  }
  float show = 1.0 - step(0.5, p_trim);
  rgb = mix(rgb, c2, crease * 0.8 * show);
  rgb = mix(rgb, c1, ink * show);
  return vec4(inked(rgb, d * k), fillw(d * k, 0.25));
}`,
});
