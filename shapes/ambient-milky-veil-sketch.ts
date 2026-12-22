import { defineShape } from '../core/define.ts';

// A loose pencil sketch of a small cottage on a hill: a tree, a path, a sun and a cloud.
// Three distance fields keep the main lines (c0), the graphite shading (c1) and the loose
// construction strokes (c2) apart, so a game's colour list reaches each of them.
const drawing = `
float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a; vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float hill(float x) {
  return -0.38 + 0.055 * sin(2.4 * x + 0.4) + 0.022 * sin(5.7 * x - 1.0);
}
vec2 bez(vec2 a, vec2 c, vec2 b, float t) {
  return mix(mix(a, c, t), mix(c, b, t), t);
}
float curveDist(vec2 p, vec2 a, vec2 c, vec2 b) {
  vec2 q1 = bez(a, c, b, 0.33);
  vec2 q2 = bez(a, c, b, 0.67);
  return min(min(seg(p, a, q1), seg(p, q1, q2)), seg(p, q2, b));
}
float wobbleRing(vec2 p, vec2 c, float r, float k, float ph) {
  float a = atan(p.y - c.y, p.x - c.x);
  return abs(length(p - c) - r * (1.0 + k * sin(a * 5.0 + ph) + 0.5 * k * sin(a * 9.0 - ph * 2.0)));
}
`;

export const pencilSketch = defineShape({
  name: 'pencil-sketch',
  about: 'A loose hand-drawn sketch of a cottage on a hill with a tree, sun, cloud and graphite hatching.',
  params: { line: 1, hatch: 0.65, salt: 0.5, wobble: 1, layer: 0 },
  glsl: `${drawing}
vec4 shape(vec2 uv) {
  bool l0 = p_layer < 0.5;
  bool l1 = l0 || (p_layer > 0.5 && p_layer < 1.5);
  bool l2 = l0 || (p_layer > 1.5 && p_layer < 2.5);
  bool l3 = l0 || p_layer > 2.5;
  vec2 p = uv;
  // One smooth hand unsteadiness across the whole sheet, so every stroke wanders a little together.
  p += p_wobble * 0.009 * vec2(
    sin(uv.y * 11.0 + p_salt * 5.0) + 0.4 * sin(uv.x * 7.0 - p_salt * 3.0),
    cos(uv.x * 10.0 + p_salt * 4.0) + 0.4 * sin(uv.y * 8.0 + p_salt * 2.0));
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float tooth = 0.80 + 0.20 * vnoise(p * 92.0 + p_salt * 3.0);
  float lw = p_line * mix(1.0, tooth, soft);
  float w0 = 0.0265 * lw;
  float w1 = 0.0175 * lw;
  float w2 = 0.0205 * lw;

  // ---- c0: the structure of the little scene
  float d0 = 1e4;
  if (l3) {
    // rolling hill
    d0 = min(d0, max(abs(p.y - hill(p.x)), abs(p.x) - 0.86));
    // cottage walls
    d0 = min(d0, seg(p, vec2(-0.62, -0.40), vec2(-0.62, 0.02)));
    d0 = min(d0, seg(p, vec2(-0.22, -0.40), vec2(-0.22, 0.02)));
    // roof slopes
    d0 = min(d0, seg(p, vec2(-0.70, 0.02), vec2(-0.42, 0.36)));
    d0 = min(d0, seg(p, vec2(-0.42, 0.36), vec2(-0.14, 0.02)));
    // chimney
    d0 = min(d0, seg(p, vec2(-0.32, 0.34), vec2(-0.32, 0.16)));
    d0 = min(d0, seg(p, vec2(-0.32, 0.34), vec2(-0.24, 0.34)));
    d0 = min(d0, seg(p, vec2(-0.24, 0.34), vec2(-0.24, 0.13)));
    // door frame
    d0 = min(d0, seg(p, vec2(-0.55, -0.40), vec2(-0.55, -0.15)));
    d0 = min(d0, seg(p, vec2(-0.55, -0.15), vec2(-0.45, -0.15)));
    d0 = min(d0, seg(p, vec2(-0.45, -0.15), vec2(-0.45, -0.40)));
  }
  if (l2) {
    // tree trunk and branches
    d0 = min(d0, seg(p, vec2(0.43, -0.31), vec2(0.455, 0.08)));
    d0 = min(d0, seg(p, vec2(0.50, -0.30), vec2(0.495, 0.075)));
    d0 = min(d0, seg(p, vec2(0.46, 0.03), vec2(0.36, 0.16)));
    d0 = min(d0, seg(p, vec2(0.48, 0.04), vec2(0.58, 0.18)));
  }
  if (l1) {
    // cloud puffs above a flat base
    d0 = min(d0, max(abs(length(p - vec2(0.53, 0.595)) - 0.065), 0.54 - p.y));
    d0 = min(d0, max(abs(length(p - vec2(0.64, 0.625)) - 0.085), 0.54 - p.y));
    d0 = min(d0, max(abs(length(p - vec2(0.75, 0.585)) - 0.060), 0.54 - p.y));
    d0 = min(d0, seg(p, vec2(0.44, 0.54), vec2(0.82, 0.54)));
    // two birds
    d0 = min(d0, min(seg(p, vec2(0.06, 0.68), vec2(0.10, 0.645)), seg(p, vec2(0.10, 0.645), vec2(0.14, 0.685))));
    d0 = min(d0, min(seg(p, vec2(0.20, 0.77), vec2(0.24, 0.735)), seg(p, vec2(0.24, 0.735), vec2(0.28, 0.775))));
  }

  // ---- c1: graphite shading, smoke and grass ticks (always present)
  float d1 = 1e4;
  if (l2) {
    // smoke loops rising from the chimney
    d1 = min(d1, wobbleRing(p, vec2(-0.255, 0.42), 0.034, 0.10, 1.0 + p_salt));
    d1 = min(d1, wobbleRing(p, vec2(-0.17, 0.50), 0.044, 0.10, 2.1 + p_salt));
    d1 = min(d1, wobbleRing(p, vec2(-0.07, 0.575), 0.055, 0.10, 3.4 + p_salt));
    // shadows inside the crown of the tree
    d1 = min(d1, seg(p, vec2(0.36, 0.27), vec2(0.42, 0.34)));
    d1 = min(d1, seg(p, vec2(0.39, 0.25), vec2(0.45, 0.32)));
    d1 = min(d1, seg(p, vec2(0.42, 0.24), vec2(0.48, 0.31)));
  }
  if (l3) {
    // grass ticks along the hill
    d1 = min(d1, seg(p, vec2(0.62, -0.275), vec2(0.64, -0.215)));
    d1 = min(d1, seg(p, vec2(0.67, -0.265), vec2(0.69, -0.205)));
    d1 = min(d1, seg(p, vec2(0.72, -0.260), vec2(0.74, -0.200)));
    d1 = min(d1, seg(p, vec2(0.05, -0.355), vec2(0.07, -0.300)));
    d1 = min(d1, seg(p, vec2(0.10, -0.345), vec2(0.12, -0.290)));
    d1 = min(d1, seg(p, vec2(0.16, -0.335), vec2(0.18, -0.280)));
    d1 = min(d1, seg(p, vec2(-0.80, -0.400), vec2(-0.78, -0.345)));
    d1 = min(d1, seg(p, vec2(-0.85, -0.395), vec2(-0.83, -0.340)));
  }

  // ---- c2: loose construction strokes, sun, window, canopy and path
  float d2 = 1e4;
  if (l3) {
    // window frame and cross
    d2 = min(d2, seg(p, vec2(-0.36, -0.17), vec2(-0.36, -0.04)));
    d2 = min(d2, seg(p, vec2(-0.36, -0.04), vec2(-0.25, -0.04)));
    d2 = min(d2, seg(p, vec2(-0.25, -0.04), vec2(-0.25, -0.17)));
    d2 = min(d2, seg(p, vec2(-0.25, -0.17), vec2(-0.36, -0.17)));
    d2 = min(d2, seg(p, vec2(-0.305, -0.17), vec2(-0.305, -0.04)));
    d2 = min(d2, seg(p, vec2(-0.36, -0.105), vec2(-0.25, -0.105)));
    // winding path from the door
    d2 = min(d2, curveDist(p, vec2(-0.505, -0.40), vec2(-0.62, -0.58), vec2(-0.80, -0.82)));
    d2 = min(d2, curveDist(p, vec2(-0.465, -0.40), vec2(-0.52, -0.60), vec2(-0.60, -0.82)));
  }
  if (l1) {
    // sun disc and five rays over its top
    d2 = min(d2, wobbleRing(p, vec2(-0.58, 0.60), 0.100, 0.09, 0.7 + p_salt));
    for (int i = 0; i < 5; i++) {
      float a = 0.38 + float(i) * 0.58;
      vec2 dir = vec2(cos(a), sin(a));
      d2 = min(d2, seg(p, vec2(-0.58, 0.60) + dir * 0.145, vec2(-0.58, 0.60) + dir * 0.205));
    }
  }
  if (l2) {
    // tree crown and its scribbled inner loops
    d2 = min(d2, wobbleRing(p, vec2(0.47, 0.36), 0.235, 0.10, 1.3 + p_salt));
    d2 = min(d2, wobbleRing(p, vec2(0.50, 0.39), 0.085, 0.08, 2.6 + p_salt));
    d2 = min(d2, wobbleRing(p, vec2(0.41, 0.42), 0.070, 0.08, 3.7 + p_salt));
  }

  float cov0 = stroke(d0, w0);
  float cov1 = stroke(d1, w1);
  float cov2 = stroke(d2, w2);

  // Hatching strokes appear one by one as the hatch parameter rises.
  if (l3) {
    float h = p_hatch;
    cov1 = max(cov1, stroke(seg(p, vec2(-0.600, 0.045), vec2(-0.585, 0.130)), w1) * smoothstep(0.00, 0.12, h - 0.08));
    cov1 = max(cov1, stroke(seg(p, vec2(-0.560, 0.045), vec2(-0.545, 0.160)), w1) * smoothstep(0.00, 0.12, h - 0.20));
    cov1 = max(cov1, stroke(seg(p, vec2(-0.520, 0.045), vec2(-0.505, 0.190)), w1) * smoothstep(0.00, 0.12, h - 0.32));
    cov1 = max(cov1, stroke(seg(p, vec2(-0.480, 0.045), vec2(-0.468, 0.225)), w1) * smoothstep(0.00, 0.12, h - 0.44));
    cov1 = max(cov1, stroke(seg(p, vec2(-0.360, 0.045), vec2(-0.355, 0.230)), w1) * smoothstep(0.00, 0.12, h - 0.56));
    cov1 = max(cov1, stroke(seg(p, vec2(-0.300, 0.045), vec2(-0.297, 0.170)), w1) * smoothstep(0.00, 0.12, h - 0.68));
    cov1 = max(cov1, stroke(seg(p, vec2(-0.260, 0.045), vec2(-0.258, 0.130)), w1) * smoothstep(0.00, 0.12, h - 0.80));
    cov1 = max(cov1, stroke(seg(p, vec2(-0.575, -0.110), vec2(-0.455, -0.110)), w1) * smoothstep(0.00, 0.12, h - 0.30));
    cov1 = max(cov1, stroke(seg(p, vec2(-0.570, -0.075), vec2(-0.470, -0.075)), w1) * smoothstep(0.00, 0.12, h - 0.52));
    cov1 = max(cov1, stroke(seg(p, vec2(-0.565, -0.042), vec2(-0.480, -0.042)), w1) * smoothstep(0.00, 0.12, h - 0.74));

    // Dashed vertical construction line through the centre of the cottage.
    float guide = seg(p, vec2(-0.42, -0.47), vec2(-0.42, 0.42));
    cov2 = max(cov2, stroke(guide, w2 * 0.72) * step(0.48, fract(p.y * 6.5 + 0.15)));
  }

  // Pencil tooth: the graphite breaks up a little on the soft themes only.
  float bite = mix(1.0, 0.84 + 0.16 * vnoise(p * 140.0 + p_salt * 7.0), soft);
  vec3 rgb = c0;
  float a = cov0;
  rgb = mix(rgb, c1, cov1); a = max(a, cov1);
  rgb = mix(rgb, c2, cov2); a = max(a, cov2);
  return vec4(rgb, clamp(a * bite, 0.0, 1.0));
}`,
});

// Shared coordinates and periodic phase for the milky layers (post shapes in effect units).
const veilCommon = `
float maskBox(vec2 p) {
  float box = max(abs(p.x), abs(p.y));
  return 1.0 - smoothstep(0.62, 0.99, box + 0.06 * length(p));
}
`;

export const milkVeil = defineShape({
  name: 'milk-veil',
  about: 'A translucent pale film of milk drifting in slow curls over the whole drawing.',
  params: { milk: 0.55, curl: 0.6, turns: 1, salt: 0.5 },
  glsl: `${veilCommon}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float mask = maskBox(p);
  if (mask <= 0.001) return vec4(0.0);
  float ang = 6.2831853 * U * p_turns;
  float ph = p_salt * 6.2831853;
  vec2 warp = p_curl * 0.28 * vec2(sin(2.3 * p.y + ang + ph), cos(2.0 * p.x - ang - ph));
  vec2 flow = vec2(sin(ang + ph * 1.7), cos(ang + ph * 0.9)) * 0.20 * min(p_turns, 1.0);
  vec2 w = p + warp + flow;
  float n = fbm(w * 1.9 + vec2(ph * 3.1, ph * 1.7));
  float n2 = fbm(w * 4.6 + vec2(3.7 + ph, 1.9 - ph));
  float body = smoothstep(0.26, 0.84, n + 0.07 * (n2 - 0.5));
  float a = p_milk * mask * (0.25 + 0.34 * body);
  if (EDGE <= 0.2) a = mask > 0.14 ? step(abs(n - 0.52), 0.018 + 0.028 * p_milk) * step(0.38, n2) : 0.0;
  // A pale wash with large pearly swirls: secondary tints one swirl, accent the other.
  float t1 = fbm(w * 1.25 + vec2(4.3 - ph, 2.6 + ph));
  float t2 = fbm(w * 1.55 + vec2(1.7 + ph, 6.1 - ph));
  vec3 rgb = mix(c0, c2, smoothstep(0.40, 0.62, t1) * 0.82);
  rgb = mix(rgb, c1, smoothstep(0.44, 0.66, t2) * 0.80);
  return vec4(rgb, clamp(a, 0.0, 0.95));
}`,
});

export const milkSwirl = defineShape({
  name: 'milk-swirl',
  about: 'Thicker creamy billows that wander across the drawing and soften the strokes beneath them.',
  params: { clouds: 0.5, curl: 0.6, turns: 1, salt: 0.5 },
  glsl: `${veilCommon}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float mask = maskBox(p) * 0.92 + 0.08 * (1.0 - smoothstep(0.70, 1.0, max(abs(p.x), abs(p.y))));
  if (mask <= 0.001) return vec4(0.0);
  float ang = 6.2831853 * U * p_turns;
  float ph = p_salt * 6.2831853;
  vec2 warp = p_curl * 0.34 * vec2(sin(2.6 * p.y + ang + ph), cos(2.1 * p.x - ang + ph * 1.3));
  float move = min(p_turns, 1.0);
  // Two soft billows of milk wandering slowly across the drawing on closed paths.
  vec2 ca = vec2(sin(ang + ph), 0.62 * sin(2.0 * ang + ph * 1.4)) * 0.55 * move;
  vec2 cb = -ca * 0.82 + vec2(0.0, 0.10 * sin(ang + ph));
  vec2 da = p - ca;
  vec2 db = p - cb;
  float ra = exp(-dot(da, da) / (0.28 + 0.12 * p_curl));
  float rb = exp(-dot(db, db) / (0.20 + 0.10 * p_curl));
  float nA = fbm(da * 3.0 + warp + vec2(ph * 2.0, 1.3));
  float nB = fbm(db * 3.2 + warp + vec2(2.1 - ph, 5.2 + ph));
  float dens = max(ra * (0.55 + 0.85 * nA), rb * (0.50 + 0.80 * nB));
  float low = 0.44 - 0.30 * p_clouds;
  float billow = smoothstep(low, low + 0.42, dens);
  float a = mask * billow * (0.30 + 0.36 * p_clouds);
  if (EDGE <= 0.2) a = mask > 0.14 ? step(abs(dens - (0.74 - 0.22 * p_clouds)), 0.032 + 0.028 * p_clouds) * step(0.34, nA + nB) : 0.0;
  float t1 = fbm(da * 2.0 + vec2(3.3, ph * 1.7));
  float t2 = fbm(db * 2.2 + vec2(5.5 - ph, 2.8 + ph));
  vec3 rgb = mix(c0, c2, smoothstep(0.40, 0.62, t1) * 0.78);
  rgb = mix(rgb, c1, smoothstep(0.42, 0.64, t2) * 0.76);
  return vec4(rgb, clamp(a, 0.0, 0.92));
}`,
});

export const milkSheen = defineShape({
  name: 'milk-sheen',
  about: 'A soft glossy sweep of light that glides across the wet milk in a slow swaying band.',
  params: { sheen: 0.4, turns: 1, salt: 0.5 },
  glsl: `${veilCommon}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float mask = maskBox(p);
  if (mask <= 0.001) return vec4(0.0);
  float ang = 6.2831853 * U * p_turns;
  float ph = p_salt * 6.2831853;
  float move = min(p_turns, 1.0);
  float diag = dot(p, vec2(0.72, 0.69));
  float side = dot(p, vec2(-0.69, 0.72));
  float sway = 0.36 * sin(ang + ph) * move + 0.05 * sin(side * 4.2 + ang + ph);
  float x = (diag - sway) / 0.17;
  float band = exp(-x * x);
  float x2 = (diag - sway + 0.20) / 0.065;
  float streak = exp(-x2 * x2);
  float a = p_sheen * mask * (band * 0.78 + streak * 0.34);
  if (EDGE <= 0.2) a = mask > 0.14 ? max(step(0.96 - 0.09 * p_sheen, band), step(0.93, streak) * step(0.28, p_sheen)) : 0.0;
  vec3 rgb = mix(c1, c0, smoothstep(0.15, 0.85, band));
  return vec4(rgb, clamp(a, 0.0, 0.9));
}`,
});
