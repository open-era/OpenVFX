import { defineShape } from '../core/define.ts';

/**
 * A patch of riverbed covered in rounded river pebbles, with a drifting net of refracted caustic light.
 * `cells` sets the number of grid cells across the quad, `stone` the size of each pebble, `caustics` the
 * brightness of the light net and `speed` how fast the light drifts.
 */
export const pebbleBed = defineShape({
  name: 'fish-shadow-pebble-bed',
  about: 'Water-worn river pebbles on a bed patch with a net of caustic light drifting over the stones.',
  params: { cells: 2.4, stone: 1, phase: 0, caustics: 0.7, speed: 1 },
  glsl: `vec4 stoneCell(vec2 uv, float freq, float salt, float sizeK) {
  vec2 cell = uv * freq + vec2(PLAY * 17.3 + salt * 3.1, PLAY * 9.1 - salt * 5.7);
  cell.x += 0.5 * mod(floor(cell.y), 2.0);
  vec2 id = floor(cell);
  vec2 f = fract(cell) - 0.5;
  float h1 = hash21(id + PLAY * 31.7 + salt);
  float h2 = hash21(id * 1.7 + 5.3 + PLAY * 11.9 + salt);
  float h3 = hash21(id * 2.3 + 8.1 - PLAY * 7.7 + salt * 2.0);
  vec2 rel = f - (vec2(h1, h2) - 0.5) * 0.30;
  vec2 e = rot2(h3 * 3.14159) * rel;
  e.y /= 0.56 + 0.42 * h1;
  float rad = (0.30 + 0.12 * h2) * sizeK;
  float el = length(e);
  float ang = atan(e.y, e.x);
  float wob = 0.06 * cos(ang * 2.0 + h3 * 6.3) + 0.035 * cos(ang * 3.0 - h1 * 4.7);
  float dCell = el - rad * (1.0 + wob);
  vec2 n = e / max(el, 0.0001);
  float dome = clamp(1.0 - el / max(rad, 0.01), 0.0, 1.0);
  float lit = clamp(0.50 + 0.40 * (-n.x * 0.60 - n.y * 0.70) + 0.26 * dome, 0.0, 1.0);
  float spec = 1.0 - length(e - vec2(-0.30, 0.34) * rad) / (0.34 * rad);
  spec = clamp(spec, 0.0, 1.0);
  spec *= spec;
  float tone = hash21(id * 3.7 + 2.1 + PLAY * 13.1 + salt);
  return vec4(dCell / freq, lit, tone, spec);
}
vec4 shape(vec2 uv) {
  float t = p_phase + T * p_speed;
  float rimN = 0.08 * (vnoise(uv * 2.3 + PLAY * 7.0) - 0.5) + 0.045 * sin(6.0 * uv.x + PLAY * 6.0) + 0.04 * cos(8.0 * uv.y - PLAY * 4.0);
  vec2 q = uv * vec2(1.0, 1.06);
  float bed = length(q) - 0.93 + rimN;
  float cover = fillw(bed, 0.42);
  if (cover <= 0.0) return vec4(0.0);
  float grain = hash21(floor(uv * 140.0) + PLAY * 5.0);
  vec3 base = mix(c1, c0, 0.16) * (0.52 + 0.18 * grain);
  vec4 big = stoneCell(uv, p_cells, 0.0, p_stone);
  vec4 small = stoneCell(uv, p_cells * 1.74, 0.41, p_stone * 0.74);
  float useSmall = step(small.x, big.x);
  float d = min(big.x, small.x);
  float lit = mix(big.y, small.y, useSmall);
  float tone = mix(big.z, small.z, useSmall);
  float spec = mix(big.w, small.w, useSmall);
  float body = fillw(d, 0.28);
  vec3 stone = mix(c1, c0, 0.08 + 0.66 * lit);
  stone = mix(stone, mix(c2, c0, 0.16), 0.12 + 0.34 * smoothstep(0.35, 0.85, tone));
  stone = mix(stone, c0, 0.24 * spec);
  vec3 col = mix(base, stone, body);
  vec2 w = uv * vec2(4.4, 5.0) + vec2(PLAY * 5.0, PLAY * 3.0);
  float a = w.x + 0.72 * sin(w.y * 1.5 + t + 0.5 * sin(w.x * 0.9 - t * 0.6));
  float b = w.y + 0.78 * sin(w.x * 1.3 - t * 0.9 + 0.7 * sin(w.y * 0.8 + t * 0.5));
  float f1 = sin(a * 1.6 + 0.6 * sin(b * 1.2)) + sin(b * 2.0 + t * 0.4) + 0.4 * cos(a * 0.9 + b * 0.9 - t * 0.3);
  float web = 1.0 - smoothstep(0.02, 0.30, abs(f1));
  float fine = 1.0 - smoothstep(0.015, 0.14, abs(f1 - 1.22));
  web = clamp(web + 0.5 * fine, 0.0, 1.0) * p_caustics;
  if (PIXEL > 0.0) web = smoothstep(0.22, 0.68, web);
  float reach = (1.0 - smoothstep(0.4, 1.04, length(q)));
  col = mix(col, mix(c2, c0, 0.18), clamp(web * reach * (0.42 + 0.58 * body), 0.0, 1.0) * 0.7);
  col *= 0.82 + 0.18 * (1.0 - smoothstep(0.45, 1.0, length(q)));
  return vec4(inked(col, min(bed * 2.6, d * 2.4)), cover);
}`,
});

/**
 * The cast shadow of a slender darting fish with swept fins and a forked tail, wavering in moving water.
 * `bend` and `beat` flex the spine and sweep the tail; `fork` spreads the tail lobes; `shade` darkens the body;
 * `softness` widens the penumbra; `ripple` and `speed` bend the outline in the moving water.
 */
export const fishShadow = defineShape({
  name: 'fish-shadow-dart',
  about: 'A darting fish shadow with swept fins, a forked tail and a soft penumbra bent by moving water.',
  params: { bend: 0.15, beat: 0, girth: 1, fork: 0.32, softness: 0.1, shade: 0.2, ripple: 0.55, phase: 0, speed: 1 },
  glsl: `float halfPlane(vec2 p, vec2 a, vec2 b, vec2 m) {
  vec2 e = b - a;
  vec2 n = normalize(vec2(-e.y, e.x));
  float s = step(0.0, dot(m - a, n)) * 2.0 - 1.0;
  return -s * dot(p - a, n);
}
float tri(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 m = (a + b + c) * 0.333333;
  return max(max(halfPlane(p, a, b, m), halfPlane(p, b, c, m)), halfPlane(p, c, a, m));
}
vec4 shape(vec2 uv) {
  float tide = p_phase + T * p_speed;
  vec2 l = uv * 1.36 + p_ripple * 0.032 * vec2(sin(uv.y * 6.5 + tide * 1.2), cos(uv.x * 5.4 - tide * 0.9));
  float x = l.x;
  float y0 = l.y;
  float aft = smoothstep(-0.12, 0.95, -x);
  float flex = p_bend * aft * sin(p_beat + x * 3.4);
  float y = abs(y0 - flex) / max(p_girth, 0.2);
  float wmax = 0.205 * max(1.0 - pow(max((x - 0.10) / 0.80, 0.0), 2.0), 0.0) * (0.42 + 0.58 * smoothstep(-0.58, 0.26, x));
  float body = max(max(y - wmax, -x - 0.56), x - 0.90);
  float dorsal = tri(vec2(x, y), vec2(0.34, 0.15), vec2(-0.18, 0.47), vec2(0.00, 0.15));
  float anal = tri(vec2(x, y), vec2(-0.06, 0.12), vec2(-0.34, 0.30), vec2(-0.34, 0.09));
  float pect = tri(vec2(x, y), vec2(0.33, 0.11), vec2(0.05, 0.29), vec2(0.14, 0.11));
  float u = -x - 0.50;
  float tt = clamp(u / 0.44, 0.0, 1.0);
  float spread = p_fork * (0.82 + 0.18 * sin(2.0 * p_beat + 0.5));
  float yc = 0.075 + 0.30 * spread * pow(tt, 0.9);
  float hw = 0.062 * pow(max(sin(3.14159 * tt), 0.0), 0.62);
  float lobe = max(abs(y - yc) - hw, max(-u - 0.01, u - 0.44));
  float wrist = length(vec2(x + clamp(x, -0.56, -0.46), y)) - 0.078;
  float d = min(min(body, wrist), min(min(lobe, dorsal), min(anal, pect)));
  float cover = fillw(d, 0.24);
  float pen = halo(max(d, 0.0), max(p_softness, 0.01));
  float alpha = mix(cover, pen * 0.92, 0.55 * EDGE);
  float core = (1.0 - smoothstep(-0.14, 0.02, d));
  vec3 tone = mix(c1, c0, 0.26 + 0.22 * core);
  tone = mix(tone, c2, 0.18 + 0.20 * (1.0 - core));
  tone *= max(p_shade, 0.01);
  return vec4(inked(tone, d * 1.8), alpha);
}`,
});
