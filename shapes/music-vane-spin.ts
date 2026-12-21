import { defineShape } from '../core/define.ts';

/** A grassy hilltop mound whose crest carries the mast; its lit top blends into a deep shaded underside. */
export const hilltop = defineShape({
  name: 'hilltop',
  about: 'A rounded hilltop mound shading from its lit grassy crest to its shaded base.',
  params: { crest: 0.77, base: 0.98 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.86;
  float x = q.x;
  float u = max(0.0, 1.0 - x * x);
  float top = p_crest * pow(u, 0.64) - 0.05;
  float bot = -p_base * pow(u, 0.34);
  float d = max(q.y - top, bot - q.y) * 0.86;
  float lit = smoothstep(bot + (top - bot) * 0.15, top - 0.08, q.y);
  vec3 paint = mix(c0, c1, lit);
  float band = fillw(abs(q.y - top + 0.15) - 0.06, 0.22);
  paint = mix(paint, c2, 0.62 * band);
  float low = fillw(q.y - (bot + (top - bot) * 0.35), 0.45);
  paint = mix(paint, c0 * 0.72, 0.55 * low);
  return vec4(inked(paint, d), fill(d));
}`,
});

/** A tapered mast with a foot plate, a bearing collar and a finial ball for the vane. */
export const vaneMast = defineShape({
  name: 'vane-mast',
  about: 'A tapered post with a foot plate, a bearing collar and a finial ball.',
  params: { collar: 0.444, drop: 0.58 },
  glsl: `vec4 shape(vec2 uv) {
  float w = mix(0.27, 0.11, clamp((uv.y + p_drop) / 1.42, 0.0, 1.0));
  float pole = max(abs(uv.x) - w, max(-p_drop - uv.y, uv.y - 0.86));
  vec2 qb = abs(uv - vec2(0.0, -p_drop)) - vec2(0.42, 0.035);
  float foot = length(max(qb, vec2(0.0))) + min(max(qb.x, qb.y), 0.0) - 0.045;
  vec2 qc = abs(uv - vec2(0.0, p_collar)) - vec2(0.20, 0.055);
  float collar = length(max(qc, vec2(0.0))) + min(max(qc.x, qc.y), 0.0) - 0.055;
  float finial = length(uv - vec2(0.0, 0.80)) - 0.095;
  float body = min(pole, foot);
  float trim = min(collar, finial);
  float d = min(body, trim);
  vec3 post = mix(c1, c0, smoothstep(-0.22, 0.22, uv.x));
  float sheen = fillw(abs(uv.x + 0.07) - 0.035, 0.12);
  post = mix(post, c2, 0.5 * sheen);
  vec3 paint = mix(post, c2, smoothstep(-0.012, 0.012, body - trim));
  return vec4(inked(paint, d * 1.2), fill(d));
}`,
});

/** The turning weathervane arrow: pointed head, swallowtail fin and a bright central boss. */
export const vaneArrow = defineShape({
  name: 'vane-arrow',
  about: 'A long pointed arrow with a swallowtail tail fin and a round central boss.',
  params: { fin: 0.5, blade: 0.07 },
  glsl: `vec4 shape(vec2 uv) {
  float blade = max(p_blade, 0.02);
  float shaft = max(abs(uv.y) - blade, max(-0.90 - uv.x, uv.x - 0.86));
  float head = max(abs(uv.y) - 0.285 * (0.96 - uv.x) / 0.46, max(0.50 - uv.x, uv.x - 0.96));
  float fi = clamp((uv.x + 0.95) / 0.40, 0.0, 1.0);
  float fh = max(p_fin, 0.02) * mix(1.0, 0.40, fi);
  float wedge = uv.x - (-0.95 + 0.26 * clamp(1.0 - abs(uv.y) / max(p_fin * 0.56, 0.02), 0.0, 1.0));
  float fin = max(max(abs(uv.y) - fh, abs(uv.x + 0.75) - 0.20), -wedge);
  float boss = length(uv) - 0.165;
  float metal = min(shaft, head);
  float body = min(metal, fin);
  float d = min(body, boss);
  vec3 steel = mix(c1, c0, smoothstep(-blade, blade, uv.y));
  steel = mix(steel, c2, 0.55 * smoothstep(0.09, 0.24, uv.y) * fillw(0.50 - uv.x, 0.35));
  vec3 finPaint = mix(c1, c0, fi);
  finPaint = mix(finPaint, c2, 0.45 * fillw(abs(uv.x + 0.74) - 0.035, 0.12));
  vec3 paint = mix(steel, finPaint, smoothstep(-0.015, 0.015, metal - fin));
  vec3 bossPaint = mix(c0, c2, smoothstep(-0.12, 0.14, uv.y));
  paint = mix(paint, bossPaint, smoothstep(-0.015, 0.015, body - boss));
  float inkD = d * mix(1.0, 2.0, clamp(0.09 / blade - 0.4, 0.0, 1.0));
  return vec4(inked(paint, inkD), fillw(d, 0.3));
}`,
});

/** The fixed compass ring: a double-lobed band, eight notches and four diamond studs. */
export const compassDial = defineShape({
  name: 'compass-dial',
  about: 'A compass ring with eight radial notches and four diamond studs at the cardinal points.',
  params: { radius: 0.86, thick: 0.043, notch: 0.022, stud: 0.075 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float ring = abs(r - p_radius) - p_thick * 0.5;
  float sector = 0.78539816;
  float cell = floor(a / sector + 0.5);
  float da = a - cell * sector;
  float odd = abs(cell) - 2.0 * floor(abs(cell) / 2.0);
  float card = 1.0 - step(0.5, odd);
  float halfW = mix(p_notch * 0.55, p_notch, card);
  float reach = mix(0.085, 0.165, card);
  float rr = r - p_radius;
  float tick = max(abs(r * sin(da)) - halfW, max(-reach - rr, rr - 0.015));
  vec2 q = abs(uv);
  float along = max(q.x, q.y);
  float across = min(q.x, q.y);
  float stud = abs(along - p_radius) + across - p_stud;
  float lines = min(ring, tick);
  float d = min(lines, stud);
  vec3 band = mix(c0, c1, 0.5 + 0.5 * sin(a * 2.0 + 0.6));
  vec3 paint = mix(band, c2, 1.0 - smoothstep(-0.012, 0.012, stud - lines));
  return vec4(paint, fillw(d, 0.3));
}`,
});

/** Two expanding beat rings: a bold main ring and a thinner echo inside it. */
export const beatPulse = defineShape({
  name: 'beat-pulse',
  about: 'Two concentric expanding rings: a bright main ring and a thinner echo behind it.',
  params: { radius: 0.5, width: 0.09, echo: 0.66 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = max(p_width, 1e-4);
  float ring = abs(r - p_radius) - w * 0.5;
  float inner = abs(r - p_radius * p_echo) - w * 0.28;
  float d = min(ring, inner);
  float a = max(fillw(ring, 0.6), 0.68 * fillw(inner, 0.35));
  vec3 paint = mix(c0, c1, clamp((r - p_radius * p_echo) / max(p_radius * (1.0 - p_echo), 0.05), 0.0, 1.0));
  paint = mix(paint, c2, fillw(inner, 0.16) * (1.0 - fillw(ring, 0.16)));
  float haze = EDGE * 0.45 * halo(max(d, 0.0), w * 1.8 + 0.02);
  float inkD = d * max(1.0, 0.12 / w);
  return vec4(inked(paint, inkD), max(a, haze));
}`,
});

/** A single flagged quaver or a beamed pair of quavers for the musical notes. */
export const beatNote = defineShape({
  name: 'beat-note',
  about: 'A single flagged quaver or a beamed pair of quavers with rounded noteheads.',
  params: { pair: 0, weight: 1 },
  glsl: `float noteHead(vec2 p, vec2 center, float rx, float ry) {
  vec2 q = p - center;
  float cs = 0.94;
  float sn = 0.34;
  vec2 e = vec2(q.x * cs + q.y * sn, q.y * cs - q.x * sn) / vec2(rx, ry);
  return (length(e) - 1.0) * min(rx, ry);
}
float noteStem(vec2 p, vec2 a, vec2 b, float r) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  return length(p - a - ab * t) - r;
}
vec4 shape(vec2 uv) {
  float w = max(p_weight, 0.25);
  float stemR = max(0.058 * w, 0.85 * PIXEL);
  vec2 hA = vec2(-0.30, -0.42);
  float headA = noteHead(uv, hA, 0.275, 0.205);
  float stemA = noteStem(uv, vec2(-0.045, -0.36), vec2(-0.045, 0.58), stemR);
  float f1 = noteStem(uv, vec2(-0.02, 0.57), vec2(0.20, 0.40), 0.095 * w);
  float f2 = noteStem(uv, vec2(0.20, 0.40), vec2(0.36, 0.14), 0.065 * w);
  float f3 = noteStem(uv, vec2(0.36, 0.14), vec2(0.32, -0.02), 0.040 * w);
  float one = min(min(headA, stemA), min(f1, min(f2, f3)));
  vec2 hB = vec2(-0.52, -0.42);
  vec2 hC = vec2(0.18, -0.42);
  float headB = noteHead(uv, hB, 0.26, 0.19);
  float headC = noteHead(uv, hC, 0.26, 0.19);
  float stemB = noteStem(uv, vec2(-0.265, -0.36), vec2(-0.265, 0.50), stemR);
  float stemC = noteStem(uv, vec2(0.435, -0.36), vec2(0.435, 0.57), stemR);
  float beam = noteStem(uv, vec2(-0.265, 0.50), vec2(0.435, 0.57), 0.082 * w);
  float both = min(min(headB, headC), min(min(stemB, stemC), beam));
  float d = p_pair > 0.5 ? both : one;
  float hd = p_pair > 0.5 ? min(headB, headC) : headA;
  vec2 hc = p_pair > 0.5 ? (headB < headC ? hB : hC) : hA;
  vec3 paint = mix(c1, c0, smoothstep(-0.72, 0.55, uv.y));
  paint = mix(paint, c2, 0.6 * smoothstep(0.28, 0.70, uv.y));
  vec2 sh = (uv - (hc + vec2(-0.075, -0.055))) * vec2(1.35, 2.15);
  paint = mix(paint, c2, 0.85 * fillw(length(sh) - 0.085, 0.16) * fillw(hd, 0.22));
  return vec4(inked(paint, d * 1.25), fillw(d, 0.3));
}`,
});
