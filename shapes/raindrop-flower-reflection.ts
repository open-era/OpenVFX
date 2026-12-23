import { defineShape } from '../core/define.ts';

// Shapes for water.raindrop-flower-reflection. A pond surface and the inverted flower mirrored in it live on the
// ground, while the upright blossom and the falling raindrop stand in space above them.
// Every colour comes from the layer's roles (c0, c1, c2); nothing is fixed here.

const POND_COMMON = `
float pondEdge(vec2 uv, float wide, float tall) {
  vec2 e = vec2(uv.x * wide, (uv.y + 0.22) * tall);
  vec2 rad = vec2(0.90 * wide, 0.66 * tall);
  float ang = atan(e.y, e.x + 1e-5);
  float wob = 0.055 * sin(ang * 3.0 + 0.7) + 0.032 * sin(ang * 5.0 - 0.4);
  float norm = length(e / rad) - (1.0 + wob);
  return norm * 0.5 * (rad.x + rad.y) * 0.86;
}
float rippleWave(vec2 p, vec2 ctr, float time, float speed) {
  float d = length(p - ctr);
  float front = time * speed;
  float inside = smoothstep(front + 0.20, front - 0.20, d);
  float decay = exp(-0.62 * time) / (0.62 + 0.42 * d);
  float env = inside * decay * smoothstep(0.0, 0.05, time);
  float ph = 13.0 * (d - front) - 1.5 * time;
  return sin(ph) * env;
}`;

const BLOOM_COMMON = `
float whorlDist(vec2 q, float petals, float turn) {
  float r = length(q);
  float ga = atan(q.y, q.x + 1e-5);
  float sector = 6.2831853 / max(petals, 3.0);
  float ang = ga - turn;
  float swirl = 0.18 * r;
  float a = mod(ang + swirl + sector * 0.5, sector) - sector * 0.5;
  float idx = floor((ang + swirl + sector * 0.5) / sector);
  float lobeR = 0.93 + 0.055 * sin(idx * 2.3 + 0.9) + 0.025 * cos(idx * 1.7 + 0.4);
  float u = abs(a) / (0.5 * sector);
  float lobe = lobeR * (0.68 + 0.32 * cos(u * 1.5707963));
  float notch = 0.09 * lobeR * (1.0 - smoothstep(0.0, 0.26, u));
  return (r - (lobe - notch)) * 0.72;
}
float whorlU(vec2 q, float petals, float turn) {
  float ga = atan(q.y, q.x + 1e-5);
  float sector = 6.2831853 / max(petals, 3.0);
  float a = mod(ga - turn + 0.18 * length(q) + sector * 0.5, sector) - sector * 0.5;
  return abs(a) / (0.5 * sector);
}`;

/** The pond surface on the ground: banded water, glints and a darker ripple trough under the impact. */
export const pondWater = defineShape({
  name: 'pond-water',
  about: 'A rippling pond surface on the ground under a flower, with a shallow rim, banded water and sun glints.',
  params: { time: 0, speed: 1.1, cx: 0, cy: -0.16, wide: 1.95, tall: 1.17, motion: 1 },
  glsl: `${POND_COMMON}
vec4 shape(vec2 uv) {
  float clip = pondEdge(uv, p_wide, p_tall);
  float cov = fillw(clip, 0.4);
  vec2 P = vec2(uv.x * p_wide, uv.y * p_tall);
  float t = T * p_motion;
  float xs = uv.x;
  float ys = uv.y;
  float across = (1.0 - smoothstep(-0.95, 0.32, uv.y));
  float band = 0.5 + 0.5 * sin(3.1 * ys + 1.1 * sin(2.2 * xs + 0.6 * t) + 0.45 * t);
  float lane = 0.5 + 0.5 * sin(4.4 * xs - 1.7 * ys + 0.9 * sin(2.8 * ys + t));
  vec3 col = mix(c1, c0, 0.12 + 0.28 * across + 0.10 * band);
  col = mix(col, c2, 0.30 * smoothstep(0.5, 0.92, band) * (0.35 + 0.65 * lane));
  float gl = smoothstep(0.93, 0.99, band * (0.55 + 0.45 * sin(6.4 * xs + 1.3 * t)));
  col = mix(col, c2, 0.75 * gl * (0.35 + 0.65 * across));
  vec2 cp = vec2(p_cx, p_cy);
  float d = length(P - cp);
  float front = p_time * p_speed;
  float inside = smoothstep(front + 0.22, front - 0.22, d) * smoothstep(0.0, 0.05, p_time) * exp(-0.7 * p_time);
  float wv = 0.5 + 0.5 * sin(13.0 * (d - front) - 1.5 * p_time);
  col = mix(col, mix(c1, c2, 0.45), 0.34 * inside * wv);
  float rim = fillw(abs(clip) - 0.03, 0.2);
  col = mix(col, c2, 0.42 * rim * (0.35 + 0.65 * smoothstep(-0.5, 0.30, uv.y)));
  return vec4(inked(col, clip * 1.25), cov);
}`,
});

/** The flower's inverted image in the pond, bent and sliced by the rings spreading from the raindrop. */
export const pondReflection = defineShape({
  name: 'pond-reflection',
  about: 'The inverted flower mirrored in the pond, bent and sliced by rings spreading from a raindrop impact.',
  params: { time: 0, speed: 1.1, bend: 0.13, cx: 0, cy: -0.16, wide: 1.95, tall: 1.17, depth: 0.72, flowerX: -0.28, flowerH: 1.42, bloomR: 0.52, petals: 6, turn: 0, sway: 0 },
  glsl: `${POND_COMMON}${BLOOM_COMMON}
vec4 shape(vec2 uv) {
  float clip = pondEdge(uv, p_wide, p_tall);
  vec2 P = vec2(uv.x * p_wide, uv.y * p_tall);
  float wl = 0.30 * p_tall;
  float dwn = wl - P.y;
  float under = 1.0 - smoothstep(wl - 0.008, wl + 0.008, P.y);
  float wave = rippleWave(P, vec2(p_cx, p_cy), p_time, p_speed);
  float amb = 0.32 * sin(7.0 * P.x + 3.3 * P.y + p_time * 1.1) + 0.24 * sin(5.5 * P.y - 3.8 * P.x + 0.6);
  float xw = p_bend * (1.65 * wave + 0.25 * amb);
  float yw = p_bend * (1.00 * wave - 0.15 * amb);
  float fy = max(0.0, dwn + yw) / max(p_depth, 0.25);
  float h = max(p_flowerH, 0.2);
  float b = max(p_bloomR, 0.08);
  float f2 = clamp(fy / h, 0.0, 1.35);
  float fx = P.x - p_flowerX - p_sway * f2 * f2 + xw;
  vec2 qb = vec2(fx, fy - h) / b;
  float rd = length(qb);
  float u = whorlU(qb, p_petals, p_turn);
  float db = whorlDist(qb, p_petals, p_turn) * b;
  float dc = (rd - 0.27) * b;
  float stemHalf = 0.030 + 0.032 * clamp(1.0 - fy / h, 0.0, 1.0);
  float ds = max(abs(fx) - stemHalf, max(-fy, fy - (h + 0.04)));
  float leafF = fy - 0.44 * h - 0.20 * abs(fx);
  float leafLen = 0.56 * b + 0.30;
  float lx = (abs(fx) - 0.48 * leafLen) / (0.46 * leafLen);
  float lq = pow(abs(lx), 1.35) + pow(abs(leafF / (0.10 + 0.045 * b)), 1.5) - 1.0;
  float dl = lq * (0.10 + 0.04 * b);
  float d = min(min(db, dc), min(ds, dl));
  vec3 petal = mix(c1, c0, smoothstep(0.05, 0.52, rd));
  petal = mix(petal, c2, 0.46 * smoothstep(0.46, 0.92, rd) * (1.0 - 0.4 * u));
  petal = mix(petal, c1, 0.28 * smoothstep(0.78, 1.0, u));
  vec3 dome = mix(c1, c0, 0.38 + 0.46 * clamp(1.0 - rd / 0.27, 0.0, 1.0));
  dome = mix(dome, c2, 0.34 * smoothstep(0.2, 0.55, 0.5 + 0.5 * sin((atan(qb.y, qb.x + 1e-5) + p_turn * 1.5) * 9.0) * cos(rd * 46.0)));
  petal = mix(petal, dome, fillw(dc, 0.3));
  vec3 stemCol = mix(c1, c0, 0.52);
  vec3 leafCol = mix(c1, c0, 0.58 + 0.22 * sin(leafF * 34.0));
  vec3 col = petal;
  col = mix(col, stemCol, fillw(ds, 0.4));
  col = mix(col, leafCol, fillw(dl, 0.4));
  float front = p_time * p_speed;
  float dImp = length(P - vec2(p_cx, p_cy));
  float inside = smoothstep(front + 0.2, front - 0.2, dImp) * smoothstep(0.0, 0.06, p_time) * exp(-0.5 * p_time);
  float crest = 0.5 + 0.5 * sin(13.0 * (dImp - front) - 1.5 * p_time);
  col = mix(col, c2, 0.45 * inside * smoothstep(0.5, 0.95, crest));
  col = mix(col, c1, 0.08 + 0.15 * clamp(fy / (h * 1.4), 0.0, 1.0));
  float cut = smoothstep(0.80, 0.98, sin(19.0 * fy - 1.6 * p_time + 2.2 * P.x + 2.4 * amb)) * (0.35 + 0.65 * inside);
  col = mix(col, c1, 0.5 * cut);
  float edge = max(d, clip);
  return vec4(inked(col, edge), fillw(edge, 0.42) * under);
}`,
});

/** Bright expanding crests from the raindrop impact, plus a short-lived splash ring at its centre. */
export const pondRipple = defineShape({
  name: 'pond-ripple',
  about: 'Bright ring crests spreading from a raindrop impact and a small splash ring at the centre.',
  params: { time: 0, speed: 1.1, cx: 0, cy: -0.16, wide: 1.95, tall: 1.17, width: 0.055, rings: 3 },
  glsl: `${POND_COMMON}
vec4 shape(vec2 uv) {
  float clip = pondEdge(uv, p_wide, p_tall);
  float rim = fillw(clip, 0.32);
  vec2 P = vec2(uv.x * p_wide, uv.y * p_tall);
  vec2 cp = vec2(p_cx, p_cy);
  float d = length(P - cp);
  float front = p_time * p_speed;
  float cov = 0.0;
  float tone = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < p_rings) {
      float ri = front - fi * 0.26;
      if (ri > 0.02) {
        float w = p_width * (1.5 - 0.26 * fi) * (0.5 + 0.45 * min(p_time, 2.5));
        float line = fillw(abs(d - ri) - w, 0.11) * (1.0 - 0.24 * fi) * smoothstep(0.02, 0.1, ri);
        cov = max(cov, line);
        tone = max(tone, line * (1.0 - 0.3 * fi));
      }
    }
  }
  vec2 sq = (P - cp) * vec2(1.0, 1.6);
  float sp = fillw(length(sq) - (0.10 + 0.46 * p_time), 0.13) * (1.0 - smoothstep(0.05, 0.34, p_time)) * smoothstep(0.0, 0.02, p_time);
  cov = max(cov, sp);
  tone = max(tone, sp);
  vec3 col = mix(c0, c1, 0.28);
  col = mix(col, c2, smoothstep(0.5, 0.95, tone) * 0.62);
  return vec4(col, clamp(cov * rim, 0.0, 1.0));
}`,
});

/** The upright flower head: a whorl of notched petals with veins and a domed pollen centre. */
export const pondBlossom = defineShape({
  name: 'pond-blossom',
  about: 'An upright open blossom with a whorl of notched petals, dark veins and a domed centre.',
  params: { petals: 6, turn: 0, reach: 0.86 },
  glsl: `${BLOOM_COMMON}
vec4 shape(vec2 uv) {
  float R = max(p_reach, 0.4);
  vec2 q = uv / R;
  float r = length(q);
  float ga = atan(q.y, q.x + 1e-5);
  float u = whorlU(q, p_petals, p_turn);
  float dq = whorlDist(q, p_petals, p_turn) * R;
  vec3 col = mix(c1, c0, smoothstep(0.07, 0.52, r));
  col = mix(col, c2, 0.6 * smoothstep(0.44, 0.92, r) * (1.0 - 0.4 * u));
  col = mix(col, c1, 0.38 * exp(-46.0 * u * u) * smoothstep(0.12, 0.82, r));
  col = mix(col, c1, 0.30 * smoothstep(0.78, 1.0, u));
  float cR = 0.27;
  float dr = (r - cR) * R;
  float speck = 0.5 + 0.5 * sin((ga + p_turn * 1.5) * 9.0) * cos(r * 48.0);
  vec3 dome = mix(c1, c2, 0.32 + 0.58 * clamp(1.0 - r / cR, 0.0, 1.0));
  dome = mix(dome, c0, 0.30 * smoothstep(0.18, 0.55, speck));
  col = mix(col, dome, fillw(dr, 0.28));
  float d = min(dq, dr);
  return vec4(inked(col, d * 1.15), fillw(d, 0.5));
}`,
});

/** A falling raindrop: a teardrop with a round bulb, tapered tail, bright rim and a single inner glint. */
export const rainDrop = defineShape({
  name: 'rain-drop',
  about: 'A hanging teardrop with a pointed tail, bright rim and a small inner glint.',
  params: { stretch: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float tip = 0.86 * p_stretch;
  vec2 c = vec2(0.0, -0.32);
  float bulb = length((uv - c) * vec2(1.0, 0.94)) - 0.46;
  float t = clamp((uv.y - c.y) / max(tip - c.y, 0.1), 0.0, 1.0);
  float coneW = 0.46 * (1.0 - t) * (1.0 - 0.25 * t);
  float cone = max(abs(uv.x) - coneW, max(c.y - uv.y, uv.y - tip));
  float d = min(bulb, cone);
  vec3 col = mix(c1, c0, 0.22 + 0.68 * smoothstep(-0.35, 0.45, uv.y));
  col = mix(col, c0, 0.5 * smoothstep(-0.14, 0.0, d));
  float gl = fillw(length((uv - vec2(-0.17, -0.20)) * vec2(1.0, 0.72)) - 0.11, 0.16);
  col = mix(col, c2, 0.8 * gl);
  return vec4(inked(col, d), fillw(d, 0.26));
}`,
});
