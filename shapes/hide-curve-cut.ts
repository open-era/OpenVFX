import { defineShape } from '../core/define.ts';

export const hideSheet = defineShape({
  name: 'hide-sheet',
  about: 'A whole leather hide lying flat on the floor: lobed outline, mottled tanned grain, healed scars, a pale burnished rim and its soft contact shadow.',
  params: { grain: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / 0.86, uv.y / 0.76);
  float r = length(q);
  float th = atan(q.y, q.x + 0.0001);
  float R = 0.89 + 0.04 * cos(2.0 * th + 0.25) + 0.035 * sin(3.0 * th + 0.9 + p_grain * 2.0) + 0.04 * sin(4.0 * th + 1.2 + p_grain) + 0.02 * sin(7.0 * th + 4.0) + 0.035 * cos(th - 0.2);
  float d = (r - R) * 0.82;
  float cov = fillw(d, 0.55);
  float mottle = fbm(uv * 2.3 + vec2(p_grain * 3.1, p_grain * 1.7));
  vec3 col = mix(c0, c1, clamp(0.16 + 0.68 * mottle, 0.0, 1.0));
  float wear = smoothstep(0.32, 0.68, fbm(uv * 1.4 + vec2(4.0 + p_grain, 1.3)) * 0.75 + smoothstep(-0.55, 0.65, 0.30 * uv.x - uv.y) * 0.42);
  col = mix(col, c2, 0.3 * wear);
  float grain = vnoise(vec2(uv.x * 30.0, uv.y * 12.0) + p_grain * 5.0);
  col = mix(col, c1 * 0.78, 0.26 * smoothstep(0.48, 0.82, grain));
  float pores = vnoise(uv * 46.0 + p_grain * 9.0);
  col = mix(col, c2, 0.16 * smoothstep(0.58, 0.86, pores));
  float scar = abs(fbm(uv * 3.1 + vec2(7.3, p_grain * 2.0)) - 0.5);
  col = mix(col, c1 * 0.70, 0.42 * (1.0 - smoothstep(0.0, 0.028, scar)) * smoothstep(-0.35, 0.4, fbm(uv * 1.2 + 2.1)));
  float rim = smoothstep(-0.16, -0.04, d);
  col = mix(col, mix(c2, c0, 0.35), 0.5 * rim);
  col = mix(col, c1 * 0.50, 0.66 * smoothstep(-0.048, -0.004, d));
  vec3 body = inked(col, d);
  vec2 shq = (uv - vec2(0.016, -0.06)) / vec2(0.86, 0.78);
  float sd = length(shq) - 1.0;
  float shadow = EDGE > 0.2 ? halo(max(sd, 0.0), 0.075) : fillw(sd, 0.30);
  float shA = EDGE > 0.2 ? 0.5 : 1.0;
  vec3 outc = mix(c1 * 0.30, body, cov);
  float a = cov + (1.0 - cov) * shadow * shA;
  return vec4(outc, a);
}`,
});

export const hideCut = defineShape({
  name: 'hide-curve-cut',
  about: 'The opened curved slit through a hide: a dark channel with a lit wall, pale curled lips, a fresh bright sheen behind the blade and small resting scraps.',
  params: { len: 1.22, bow: 0.62, ymid: 0.06, open: 0.075, curl: 1, tip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float X = uv.x * SIZE.x;
  float Y = uv.y * SIZE.y;
  float s = clamp((X + p_len) / (2.0 * p_len), 0.0, 1.0);
  float sp = 3.14159265 * s;
  float yc = p_ymid + p_bow * (sin(sp) - 0.5);
  float dyds = p_bow * 3.14159265 * cos(sp);
  float dydx = dyds / (2.0 * p_len);
  float inv = 1.0 / sqrt(1.0 + dydx * dydx);
  float n = (Y - yc) * inv;
  float an = abs(n);
  float inSpan = smoothstep(0.0, 0.02, s) * smoothstep(0.0, 0.02, 1.0 - s);
  float prof = pow(max(sin(sp), 0.0), 0.38) * inSpan;
  float ds = p_tip - s;
  float cutOn = smoothstep(0.0, 0.012, ds);
  float openK = smoothstep(0.0, 0.16, ds);
  float w = p_open * (0.18 + 0.82 * openK) * prof;
  float lipW = p_curl * (0.035 + 0.45 * w) * (0.35 + 0.65 * openK) * prof;
  float exists = cutOn * inSpan;
  float slitCov = fillw(an - w, 0.12) * exists;
  float lipCov = fillw(an - (w + lipW), 0.14) * exists;
  float a = max(slitCov, lipCov);
  vec3 groove = mix(c0 * 0.20, c0 * 0.52, smoothstep(0.0, w + 0.0001, an));
  float litWall = smoothstep(0.25 * w, 0.95 * w, n) * smoothstep(0.0, w + 0.0001, an);
  groove = mix(groove, c1, 0.62 * litWall);
  vec3 lipCol = mix(c2, c1, 0.25);
  lipCol = mix(lipCol, c2, 0.55 * smoothstep(w, w + lipW + 0.0001, an));
  lipCol = mix(lipCol, c0, 0.70 * smoothstep(w + 0.72 * lipW, w + lipW, an));
  vec3 col = mix(lipCol, groove, slitCov);
  float fresh = (1.0 - smoothstep(0.012, 0.09, ds)) * cutOn;
  col = mix(col, c2, 0.42 * fresh);
  // Small scraps and crumbs resting on the hide behind the passing blade.
  vec2 g = vec2(X, Y) * 8.0;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float h1 = hash21(cell + 11.3 + PLAY * 17.0);
  float h2 = hash21(cell + 5.9 + PLAY * 9.0);
  float h3 = hash21(cell + 2.7 + PLAY * 5.0);
  vec2 off = (vec2(h1, h2) - 0.5) * 0.6;
  vec2 cp = (cell + 0.5 + off) / 8.0;
  float cs = clamp((cp.x + p_len) / (2.0 * p_len), 0.0, 1.0);
  float ycs = p_ymid + p_bow * (sin(3.14159265 * cs) - 0.5);
  float dcs = p_bow * 3.14159265 * cos(3.14159265 * cs) / (2.0 * p_len);
  float ncs = abs(cp.y - ycs) / sqrt(1.0 + dcs * dcs);
  float r = max(0.016 + 0.02 * h3, PIXEL * SIZE.y * 0.55);
  float gate = step(cs + 0.015, p_tip) * step(0.02, cs) * step(cs, 0.98);
  gate *= 1.0 - smoothstep(0.06, 0.26, ncs);
  gate *= step(hash21(cell + 8.4 + PLAY), 0.62);
  float crumbA = fillw(length(f - off) / 8.0 - r, 0.10) * gate;
  vec3 crumbCol = mix(c2, c1, 0.3 + 0.4 * h2);
  col = mix(col, crumbCol, crumbA);
  a = max(a, crumbA);
  return vec4(col, a);
}`,
});
