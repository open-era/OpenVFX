import { defineShape } from '../core/define.ts';

// Three staggered rows of spectators seen from the front, standing on the card's ground line (q.y = -0.87) with a
// little margin below their feet so the figures are never cut by the quad. Each front figure stretches up a little
// when the raised-hat wave reaches it. Everything is in the quad's uv units (y in -1..1), so circles stay round and
// the ink outline keeps one width in the card's world aspect.
export const crowdRows = defineShape({
  name: 'crowd-rows',
  about: 'Three staggered rows of spectators from the front, the front row bobbing along the wave.',
  params: { count: 4, step: 1.109, travel: 0.95, base: 0.16, bob: 0.08, reveal: 1 },
  glsl: `
float figureSd(vec2 d, float bot) {
  float head = length(d - vec2(0.0, 0.456)) - 0.174;
  vec2 e = vec2(d.x / 0.49, (d.y + 0.094) / 0.333);
  float box = max(abs(d.x) - 0.49, max(d.y + 0.094, bot - d.y));
  float torso = min((length(e) - 1.0) * 0.333, box);
  vec2 nk = vec2(abs(d.x) - 0.066, abs(d.y - 0.276) - 0.092);
  float neck = length(max(nk, 0.0)) + min(max(nk.x, nk.y), 0.0);
  return min(min(head, torso), neck);
}

vec4 crowdFigure(vec2 q, float ox, float vy, float sc, vec3 col, float den, float step, float bob, float tNow) {
  float idx = clamp(floor(q.x / step + den * 0.5 + 0.5), 0.0, den);
  float cx = (idx - den * 0.5) * step + ox;
  float tc = tNow - (p_base + p_travel * idx / max(den, 1.0));
  float hop = bob * (1.0 - exp(-3.0 * max(tc, 0.0)));
  float hv = hash21(vec2(idx, 3.7)) - 0.5;
  float sway = (hash21(vec2(idx, 9.1)) - 0.5) * 0.05;
  vec2 d = vec2((q.x - cx) / sc, (q.y - vy - hop) / sc);
  d.y += (1.0 + d.y) * hv * 0.1;
  d.x -= sway * (0.45 - d.y) * 0.3;
  float bot = (-0.8696 - vy - hop) / sc;
  float sd = figureSd(d, bot) * sc * (1.0 + hv * 0.05);
  return vec4(inked(col, sd), fillw(sd, 0.55));
}

vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float n = max(round(p_count), 1.0);
  float den = max(n - 1.0, 1.0);
  vec4 back = crowdFigure(q, -0.25 * p_step, 0.277, 0.64, mix(c1, c2, 0.5), den, p_step, 0.0, T);
  vec4 mid = crowdFigure(q, 0.5 * p_step, 0.157, 0.8, c1, den, p_step, 0.0, T);
  vec4 front = crowdFigure(q, 0.0, 0.0, 1.0, c0, den, p_step, p_bob, T);
  vec3 col = back.rgb;
  float a = back.a;
  col = mix(col, mid.rgb, mid.a);
  a = a + mid.a * (1.0 - a);
  col = mix(col, front.rgb, front.a);
  a = a + front.a * (1.0 - a);
  float line = mix(-1.08, 0.95, p_reveal);
  float rev = fillw(q.y - line, 0.45);
  return vec4(col, clamp(a * rev, 0.0, 1.0));
}`,
});

// Soft contact shadows under the crowd and a ring pulsing forward from each spectator's feet as their hat goes up.
// Lies on the floor in ground space; the shader works in quad uv units (one unit is 1.15 world units), so the
// rings stay round when the floor is seen at an angle.
export const crowdFloor = defineShape({
  name: 'crowd-floor',
  about: 'Soft contact shadows and a travelling ground ring under each spectator as the wave passes.',
  params: { count: 4, step: 0.887, travel: 0.95, base: 0.16, soft: 1, show: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float n = max(round(p_count), 1.0);
  float den = max(n - 1.0, 1.0);
  float centerIdx = clamp(floor(q.x / p_step + den * 0.5 + 0.5), 0.0, den);
  float scx = (centerIdx - den * 0.5) * p_step;
  // Contact shadow under the middle of the row.
  float show = clamp(p_show, 0.0, 1.0);
  vec2 e = vec2((q.x - scx) / (0.4 * show + 0.0001), (q.y - 0.113) / (0.165 * show + 0.0001));
  float sd = (length(e) - 1.0) * (0.165 * show);
  float shA = fillw(sd, 0.5) * mix(1.0, 0.62, p_soft);
  vec3 col = mix(c0, c1, 0.22);
  float a = shA;
  float ringA = 0.0;
  vec3 ringCol = c1;
  for (int k = 0; k < 3; k++) {
    float idx = clamp(centerIdx + float(k - 1), 0.0, den);
    float cx = (idx - den * 0.5) * p_step;
    float tc = T - (p_base + p_travel * idx / den);
    float onSoft = smoothstep(0.0, 0.05, tc) * (1.0 - smoothstep(0.78, 0.9, tc));
    float onFlat = step(0.0, tc) * (1.0 - step(0.86, tc));
    float on = mix(onFlat, onSoft, p_soft);
    float rise = 1.0 - exp(-3.0 * max(tc, 0.0));
    float R = (0.16 + 0.46 * rise) / 1.15;
    float w = 0.05 * (1.0 - smoothstep(0.45, 0.86, tc)) / 1.15;
    float d = abs(length(q - vec2(cx, -0.087)) - R) - w;
    float cov = stroke(d, w) * on;
    ringCol = mix(ringCol, mix(c1, c2, rise), cov);
    ringA = max(ringA, cov);
  }
  float outA = a + ringA * (1.0 - a);
  vec3 outCol = outA > 0.0001 ? (col * a + ringCol * ringA * (1.0 - a)) / outA : col;
  return vec4(outCol, clamp(outA, 0.0, 1.0));
}`,
});

// Four-point sparkles that pop above a hat as it reaches the top of its lift, one cluster per spectator in
// sequence, drifting a little upward and twinkling away.
export const hatSparkles = defineShape({
  name: 'hat-sparkles',
  about: 'Twinkling four-point sparkles that pop above each hat as it rises in sequence.',
  params: { count: 4, step: 0.75, travel: 0.95, base: 0.16, phase: 0, size: 0.14, height: 0.02, sparkles: 3 },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float n = max(round(p_count), 1.0);
  float den = max(n - 1.0, 1.0);
  float idx = clamp(floor(q.x / p_step + den * 0.5 + 0.5), 0.0, den);
  float cx = (idx - den * 0.5) * p_step;
  float tc = T - (p_base + p_travel * idx / den);
  float show = max(round(p_sparkles), 1.0);
  vec3 col = c0;
  float a = 0.0;
  for (int j = 0; j < 3; j++) {
    float fj = float(j);
    float vis = step(fj + 0.5, show);
    float h1 = hash21(vec2(idx * 3.1 + fj * 7.7, p_phase * 13.0 + fj));
    float h2 = hash21(vec2(idx * 5.3 - fj * 2.9, p_phase * 29.0 + 3.0));
    float delay = 0.12 + 0.1 * fj + 0.14 * h2;
    float tt = tc - delay;
    float on = smoothstep(0.0, 0.12, tt) * (1.0 - smoothstep(0.36, 0.82, tt)) * vis;
    float rad = p_size * on * (0.55 + 0.75 * h1);
    vec2 pos = vec2(cx + (h1 - 0.5) * p_step * 0.88, p_height + (h2 - 0.5) * 0.44 + 0.07 * max(tt, 0.0));
    vec2 dd = q - pos;
    float ang = atan(dd.y, dd.x);
    float spike = 0.28 + 0.72 * pow(abs(cos(2.0 * ang)), 5.0);
    float sd = length(dd) - rad * spike;
    float cov = max(fillw(sd, 0.32), EDGE * 0.38 * halo(max(sd, 0.0), rad * 1.9 + 0.004));
    cov *= clamp(on * 8.0, 0.0, 1.0);
    vec3 sc = mix(c2, c1, clamp(1.0 - sd / max(rad, 0.001), 0.0, 1.0));
    sc = mix(sc, c0, clamp(1.0 - length(dd) / max(rad * 0.6, 0.001), 0.0, 1.0) * 0.8);
    col = mix(col, sc, cov);
    a = max(a, cov);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
