import { defineShape } from '../core/define.ts';

// One rig shared by three passes: a sunlit plaster wall, a hanging pendulum with a brass bob,
// and the long slender shadow a nearby lamp throws of that pendulum across the wall.
export const slimPendulum = defineShape({
  name: 'slim-pendulum',
  about: 'A sunlit plaster wall, a hanging pendulum, and the long slim shadow it casts across the wall.',
  params: {
    pass: 0, phase: 0, swing: 0.4, drop: 0.54, bob: 0.082,
    slim: 0.46, stretch: 1.9, offset: 0.3, cycles: 1, softness: 0.026, depth: 0.86, motion: 1,
  },
  glsl: `float slSeg(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return length(p - a - e * clamp(dot(p - a, e) / max(dot(e, e), 1e-6), 0.0, 1.0));
}
vec3 slWall(vec2 uv) {
  float n1 = vnoise(uv * vec2(2.3, 3.3) + vec2(2.3, 5.1) + PLAY * 5.0);
  float n2 = vnoise(uv * vec2(6.8, 9.2) - vec2(1.4, 3.8) + PLAY * 2.0);
  float n3 = vnoise(vec2(uv.x * 2.1 + uv.y * 0.7, uv.y * 11.0) + vec2(0.7, 1.9));
  float grain = 0.86 + 0.15 * n1 + 0.075 * n2 + 0.035 * n3;
  float diag = uv.x * 0.52 + uv.y * 0.86;
  float light = clamp(0.55 - 0.34 * diag, 0.0, 1.0);
  float beam = smoothstep(-0.88, -0.32, diag) * (1.0 - smoothstep(-0.02, 0.50, diag));
  vec3 base = mix(c1, c0, 0.28 + 0.72 * light);
  base = mix(base, c2, 0.78 * beam);
  return base * grain;
}
vec4 shape(vec2 uv) {
  vec2 pivot = vec2(-0.30, 0.73);
  float t = 6.2831853 * U * p_cycles + p_phase;
  float wave = sin(t) + 0.06 * sin(2.0 * t + 0.55);
  float ang = p_swing * p_motion * wave;
  vec2 dir = vec2(sin(ang), -cos(ang));
  vec2 bobC = pivot + dir * p_drop;
  vec2 q = abs(uv) - vec2(0.88, 0.86) + 0.16;
  float wallD = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.16;
  float wallA = fillw(wallD, 0.55);
  if (p_pass < 0.5) {
    vec3 plaster = slWall(uv);
    return vec4(inked(plaster, wallD), wallA);
  }
  if (p_pass < 1.5) {
    vec3 plaster = slWall(uv);
    vec2 lamp = vec2(-1.15, 1.15);
    float k = 1.0 + p_offset;
    vec2 sp = lamp + k * (pivot - lamp);
    vec2 sb = lamp + k * (bobC - lamp);
    vec2 sdir = normalize(sb - lamp);
    vec2 sR = vec2(-sdir.y, sdir.x);
    float br = max(p_bob, 1.7 * PIXEL);
    float halfLen = br * k * p_stretch;
    float halfWid = br * k * (0.15 + 0.55 * p_slim);
    vec2 rel = vec2(dot(uv - sb, sdir), dot(uv - sb, sR));
    float dEll = (length(rel / vec2(halfLen, halfWid)) - 1.0) * min(halfLen, halfWid);
    float rodW = max(0.026 * (0.35 + 0.9 * p_slim), 0.8 * PIXEL);
    float dRod = slSeg(uv, sp, sb) - rodW;
    float d = min(dEll, dRod);
    vec3 tint = 0.13 * c1 + 0.035 * c0 + 0.030 * c2;
    vec3 shade = mix(plaster, tint, sqrt(p_depth) * 0.96);
    if (EDGE < 0.2) {
      float a = fillw(d, 0.24) * wallA;
      return vec4(shade, a);
    }
    float pen = max(p_softness, 0.001);
    float a = 1.0 - smoothstep(-pen, pen * 2.2, d);
    return vec4(shade, a * wallA);
  }
  vec3 plaster = slWall(uv);
  float br = max(p_bob, 1.7 * PIXEL);
  float pw = max(0.018, 0.75 * PIXEL);
  float dRod = slSeg(uv, pivot, bobC);
  float dBob = length(uv - bobC) - br;
  float dMount = min(length(uv - pivot) - max(0.040, 1.2 * PIXEL),
    max(abs(uv.x - pivot.x) - max(0.019, 0.6 * PIXEL), max(pivot.y - uv.y, uv.y - 0.775)));
  float along = clamp(dot(uv - pivot, dir) / max(p_drop, 1e-4), 0.0, 1.0);
  vec3 rodCol = mix(c1, c0, 0.68 + 0.22 * sin(along * 3.141593));
  vec3 mountCol = mix(c1, c0, 0.45);
  vec2 bl = (uv - bobC) / br;
  float lr = length(bl);
  float side = clamp(0.5 + 0.5 * dot(bl, vec2(-0.55, 0.84)), 0.0, 1.0);
  vec3 bobCol = mix(c1, c0, smoothstep(0.12, 0.86, side));
  float dGl = length(bl - vec2(-0.34, 0.36)) - 0.27;
  bobCol = mix(bobCol, c2, 0.80 * fillw(dGl * br, 0.05));
  vec3 col = plaster;
  float a = 0.0;
  float cRod = stroke(dRod, pw);
  col = mix(col, rodCol, cRod);
  a = max(a, cRod);
  float cMount = fillw(dMount, 0.09);
  col = mix(col, inked(mountCol, dMount), cMount);
  a = max(a, cMount);
  float cBob = fillw(dBob, 0.13);
  col = mix(col, inked(bobCol, dBob), cBob);
  a = max(a, cBob);
  return vec4(col, a * wallA);
}`,
});
