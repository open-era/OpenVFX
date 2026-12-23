import { defineShape } from '../core/define.ts';

// A ground pool of swirling sand with torn, ragged edges that breaks up into grains.
export const sandSkirt = defineShape({
  name: 'sand-skirt',
  about: 'A swirling pool of streaked sand spreading round the foot of a funnel.',
  params: { grow: 1, turn: 0, dissolve: 0, inner: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float ang = atan(uv.y, uv.x);
  float tw = p_turn;
  float sw = ang * 3.0 + rad * 6.5 - tw * 1.15;
  float n1 = vnoise(vec2(rad * 4.5 - tw * 0.35, ang * 1.5 + sw * 0.12) + PLAY * 9.0);
  float n2 = vnoise(vec2(rad * 12.0 - tw * 0.55, ang * 3.4 + sw * 0.25) + PLAY * 4.0);
  float outR = p_grow * (0.92 - 0.16 * n1 - 0.10 * (0.5 + 0.5 * sin(sw * 1.4)));
  float d = max(rad - outR, p_inner - rad);
  d += 0.045 * (n2 - 0.5) + 0.030 * (n1 - 0.5);
  d = mix(d, 1.0, 1.0 - step(0.0005, p_grow));
  float bn1 = vnoise(vec2(uv * 5.0) + 11.0 + PLAY * 3.0);
  float bn2 = vnoise(vec2(uv * 13.0 - tw * 0.3) + 5.0);
  float bn = 0.65 * bn1 + 0.35 * bn2;
  float cut = mix(1.02, -0.06, p_dissolve);
  d = max(d, (bn - cut) * 1.6);
  float swirl = smoothstep(0.30, 0.78, 0.48 * n1 + 0.36 * n2 + 0.34 * sin(sw));
  vec3 col = mix(c1, c0, swirl);
  col = mix(col, c2, smoothstep(0.58, 0.9, 0.42 * n2 + 0.42 * (0.5 + 0.5 * sin(sw * 1.2)) - 0.15 * rad));
  col = mix(col, c1, smoothstep(0.45, 1.0, rad) * 0.6);
  float duv = d / SIZE.y;
  return vec4(inked(col, duv * 2.6), fillw(duv, 0.08));
}`,
});

// The central column: a rising sand funnel, broad at the foot, slim at the waist and flared at the lip.
export const sandColumn = defineShape({
  name: 'sand-column',
  about: 'A rising funnel column of streaked sand, wide at the foot and flared at the lip.',
  params: { mid: 2.3, height: 4.4, girth: 1, grow: 1, bend: 0.08, turn: 0, dissolve: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float y = q.y + p_mid;
  float H = max(p_height, 0.5);
  float g = max(p_grow, 0.001);
  float h = clamp(y / (H * g), 0.0, 1.0);
  float t = clamp(y / H, 0.0, 1.0);
  float on = step(0.0005, p_grow);
  float r = p_girth * (0.34 * (1.0 - 0.30 * h) + 0.64 * exp(-4.2 * h) + 0.26 * smoothstep(0.64, 1.0, h) * smoothstep(0.78, 1.0, p_grow));
  float lean = p_bend * sin(h * 3.4 + p_turn * 0.32) * h * h * p_girth;
  float x = q.x - lean;
  float a = clamp(x / max(r, 0.05), -1.0, 1.0);
  float depth = sqrt(max(0.0, 1.0 - a * a));
  float tw = p_turn;
  float twist = sin(h * 8.0 - tw * 1.1) * 0.9;
  float s1 = vnoise(vec2(a * 2.2 + twist + h * 1.2 - tw * 0.35, h * 4.5 - tw * 0.75 + a * 1.1) + PLAY * 11.0);
  float s2 = vnoise(vec2(a * 6.5 - tw * 0.5, h * 15.0 - tw * 1.05) + PLAY * 5.0);
  float s3 = vnoise(vec2(a * 17.0 - tw * 0.75, h * 40.0 - tw * 1.55) + PLAY * 2.0);
  float streak = 0.55 * s1 + 0.30 * s2 + 0.15 * s3;
  float edge = 0.085 * (s2 - 0.5) + 0.060 * (s1 - 0.5) + 0.035 * (s3 - 0.5);
  float d = abs(x) - r + edge;
  d = max(d, -(y + 0.06));
  d = max(d, (y - H * g) + edge * 0.7);
  float bn1 = vnoise(vec2(q.x * 4.5 + 2.0, y * 4.5 - tw * 0.5) + 13.0);
  float bn2 = vnoise(vec2(q.x * 11.0 - tw * 0.3, y * 11.0 - tw * 0.8) + 6.0);
  float bn = 0.62 * bn1 + 0.38 * bn2;
  float cut = mix(1.02, -0.06, p_dissolve) - 0.35 * p_dissolve * t;
  d = max(d, (bn - cut) * 1.8);
  d = mix(d, 1.0, 1.0 - on);
  float shade = smoothstep(0.32, 0.80, streak + 0.16 * depth);
  vec3 col = mix(c1, c0, shade);
  col = mix(col, c2, smoothstep(0.66, 0.93, s2 * 0.55 + s1 * 0.40 + s3 * 0.22 + 0.14 * depth));
  col = mix(col, c2, 0.22 * depth * depth * (0.35 + 0.65 * s1));
  col = mix(col, c1, 0.46 * (1.0 - smoothstep(0.0, 0.55, depth)));
  float duv = d / SIZE.y;
  return vec4(inked(col, duv * 2.4), fillw(duv, 0.09));
}`,
});

// The canopy: branching arms of streaked sand that fork from the trunk and curl up into flared tips.
export const sandCanopy = defineShape({
  name: 'sand-canopy',
  about: 'Branching arms of streaked sand forking off a trunk, each tapering then flaring at its tip.',
  params: { mid: 3, height: 4.4, girth: 1, arms: 5, reach: 1, fork: 0.42, grow: 1, turn: 0, dissolve: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  q.y += p_mid;
  float H = max(p_height, 0.5);
  float tw = p_turn;
  float n = clamp(floor(p_arms + 0.5), 3.0, 7.0);
  float nt = max(1.0, ceil(n * 0.5) - 1.0);
  float d = 1e4;
  float arcQ = 0.0;
  float arcA = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float side = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
    float k = floor(fi * 0.5);
    float tf = clamp(k / nt, 0.0, 1.0);
    float jit = fract(fi * 0.618 + 0.31);
    float y0 = H * (p_fork + 0.10 * tf + 0.045 * jit);
    float y1 = H * min(0.99, 0.80 + 0.17 * tf + 0.03 * (1.0 - jit));
    float R = p_reach * H * (0.24 + 0.05 * tf + 0.04 * jit);
    float gi = clamp(p_grow * (1.0 + 0.10 * k) - 0.10 * k, 0.0, 1.0);
    float ph = fi * 1.7 + tw * 0.35;
    float growR = smoothstep(0.0, 0.06, gi);
    vec2 P[4];
    float RR[4];
    float QQ[4];
    QQ[0] = 0.0; QQ[1] = 0.34; QQ[2] = 0.68; QQ[3] = 1.0;
    for (int j = 0; j < 4; j++) {
      float qq = QQ[j];
      float gp = gi * qq;
      float px = side * (R * pow(gp, 1.35) + 0.10 * p_girth * sin(gp * 4.5 + ph) * gp);
      float py = y0 + (y1 - y0) * pow(gp, 1.75);
      P[j] = vec2(px, py);
      RR[j] = p_girth * (0.17 + 0.12 * (1.0 - qq) + 0.12 * smoothstep(0.70, 1.0, qq)) * growR;
    }
    float bestD = 1e4;
    float bestQ = 0.0;
    float bestA = 0.0;
    for (int j = 0; j < 3; j++) {
      vec2 pa = q - P[j];
      vec2 ba = P[j + 1] - P[j];
      float bl = max(length(ba), 1e-4);
      float hh = clamp(dot(pa, ba) / (bl * bl), 0.0, 1.0);
      vec2 rel = pa - ba * hh;
      float rr = mix(RR[j], RR[j + 1], hh);
      float dd = length(rel) - rr;
      float lq = mix(QQ[j], QQ[j + 1], hh);
      float la = (ba.x * rel.y - ba.y * rel.x) / (bl * max(rr, 0.02));
      if (dd < bestD) {
        bestD = dd;
        bestQ = lq;
        bestA = la;
      }
    }
    float on = step(fi + 0.5, n) * step(0.002, gi);
    float cand = mix(1e4, bestD, on);
    if (cand < d) {
      d = cand;
      arcQ = bestQ;
      arcA = bestA;
    }
  }
  float a = clamp(arcA, -1.0, 1.0);
  float depth = sqrt(max(0.0, 1.0 - a * a));
  float s1 = vnoise(vec2(a * 2.2 + arcQ * 1.8 - tw * 0.35, arcQ * 4.5 - tw * 0.7 + a * 1.1) + PLAY * 8.0);
  float s2 = vnoise(vec2(a * 6.5 - tw * 0.5, arcQ * 14.0 - tw * 1.05) + PLAY * 3.0);
  float s3 = vnoise(vec2(a * 15.0 - tw * 0.7, arcQ * 34.0 - tw * 1.4) + PLAY * 1.0);
  float streak = 0.55 * s1 + 0.30 * s2 + 0.15 * s3;
  float edge = 0.065 * (s2 - 0.5) + 0.045 * (s1 - 0.5) + 0.025 * (s3 - 0.5);
  d += edge;
  float ty = clamp(q.y / H, 0.0, 1.0);
  float bn1 = vnoise(vec2(q.x * 4.5 + 2.0, q.y * 4.5 - tw * 0.5) + 13.0);
  float bn2 = vnoise(vec2(q.x * 11.0 - tw * 0.3, q.y * 11.0 - tw * 0.8) + 6.0);
  float bn = 0.62 * bn1 + 0.38 * bn2;
  float cut = mix(1.02, -0.06, p_dissolve) - 0.35 * p_dissolve * ty;
  d = max(d, (bn - cut) * 1.8);
  d = mix(d, 1.0, 1.0 - step(0.0005, p_grow));
  float shade = smoothstep(0.32, 0.80, streak + 0.16 * depth);
  vec3 col = mix(c1, c0, shade);
  col = mix(col, c2, smoothstep(0.64, 0.92, s2 * 0.58 + s1 * 0.42 + s3 * 0.20 + 0.14 * depth));
  col = mix(col, c2, 0.22 * depth * depth * (0.35 + 0.65 * s1));
  col = mix(col, c1, 0.46 * (1.0 - smoothstep(0.0, 0.55, depth)));
  col = mix(col, c2, 0.35 * smoothstep(0.84, 1.0, arcQ));
  float duv = d / SIZE.y;
  return vec4(inked(col, duv * 2.4), fillw(duv, 0.09));
}`,
});
