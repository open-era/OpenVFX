import { defineShape } from '../core/index.ts';

// Shared staircase geometry for the wood flight and the shadow that walks down it. In uv, y is up: the top step is
// near the top of the quad and each step goes down and slightly wider toward the viewer.
const FLOOR = `
float trapDist(vec2 uv) {
  float yT = clamp((0.70 - uv.y) / 1.48, 0.0, 1.0);
  float halfW = 0.54 + p_spread * yT;
  return max(max(abs(uv.x) - halfW, uv.y - 0.70), -0.78 - uv.y);
}
`;

export const woodSteps = defineShape({
  name: 'descending-foot-wood',
  about: 'A flight of wooden treads seen from the front, with plank grain, bright nosings and dark risers.',
  params: { treads: 5, tread: 0.32, spread: 0.26, grain: 0.65 },
  glsl: `${FLOOR}
vec4 shape(vec2 uv) {
  float N = max(p_treads, 2.0);
  float yTop = 0.70;
  float H = 1.48;
  float band = H / N;
  float tH = band * p_tread;
  float yFromTop = yTop - uv.y;
  float stepI = clamp(floor(yFromTop / band), 0.0, N - 1.0);
  float ly = yFromTop - stepI * band;
  float tone = hash21(vec2(stepI + 2.0, floor(PLAY * 89.0)));
  float isTread = step(ly, tH);
  float g = clamp(p_grain, 0.0, 1.0);
  float px = step(0.5, PIXEL);

  // Wood faces: primaries on the lit tread boards, secondaries on the risers, accents in the grain.
  vec3 treadCol = mix(c1, c0, 0.70 + 0.24 * tone) * (0.86 + 0.18 * ly / max(tH, 1e-4));
  float rl = clamp((ly - tH) / max(band - tH, 1e-4), 0.0, 1.0);
  vec3 riserCol = mix(c1, c0, 0.10 + 0.16 * tone) * (0.72 + 0.28 * rl);
  vec3 col = mix(riserCol, treadCol, isTread);

  // Wavy wood grain running along each board.
  float fy = mix(64.0, 22.0, px);
  float fx = mix(7.0, 3.0, px);
  float streak = vnoise(vec2(uv.x * fx + stepI * 3.7, uv.y * fy + floor(PLAY * 53.0) * 0.37));
  float fine = mix(0.45 * vnoise(vec2(uv.x * 15.0 + 11.0, uv.y * 120.0 + stepI * 4.3)), 0.0, px);
  float lines = smoothstep(0.44, 0.74, streak * 0.68 + fine) * g;
  col = mix(col, mix(c1, c2, 0.6), lines * mix(0.72, 0.5, isTread));

  // Board joints across each step, staggered by row.
  float jx = uv.x + 0.33 * mod(stepI, 2.0) + 0.16 * tone;
  float jf = fract(jx / 0.68);
  float jd = min(jf, 1.0 - jf) * 0.68;
  float seam = (1.0 - smoothstep(0.0, max(0.022, 1.6 * PIXEL), jd)) * (0.4 + 0.6 * g);
  col = mix(col, c1 * 0.42, seam * 0.72);

  // Bright front lip on each tread, and the dark crease it throws on the riser below.
  float nose = max(0.034, 2.2 * PIXEL);
  float lip = smoothstep(tH - nose, tH - nose * 0.45, ly) * isTread;
  col = mix(col, mix(c0, c2, 0.72), lip * 0.78);
  float crease = (1.0 - smoothstep(0.0, max(0.022, 1.2 * PIXEL), ly - tH)) * (1.0 - isTread);
  col = mix(col, c1 * 0.48, crease * 0.65);

  // Each tread's back edge sits in the shade of the step above.
  float shade = max(0.018, 1.0 * PIXEL);
  float back = (1.0 - smoothstep(0.0, shade, ly)) * isTread * step(0.5, stepI);
  col = mix(col, c1 * 0.55, back * 0.45);

  // Side edges fall off into shade, and the top board catches a thin edge of light.
  float yT = clamp(yFromTop / H, 0.0, 1.0);
  float halfW = 0.54 + p_spread * yT;
  float side = smoothstep(0.82, 1.0, abs(uv.x) / max(halfW, 0.05));
  col *= 1.0 - 0.24 * side;
  float rim = 1.0 - smoothstep(0.0, max(0.04, 2.0 * PIXEL), yTop - uv.y);
  col = mix(col, mix(c0, c2, 0.6), rim * 0.35);

  float d = trapDist(uv);
  return vec4(inked(col, d), fillw(d, 0.55));
}`,
});

export const footShadow = defineShape({
  name: 'descending-foot-shadow',
  about: 'A boot and shin shadow stepping down the wooden stairs, clipped to the boards as it passes.',
  params: { treads: 5, tread: 0.32, spread: 0.26, foot: 1, leg: 1, lift: 0.075, descend: 0 },
  glsl: `${FLOOR}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float N = max(p_treads, 2.0);
  float yTop = 0.70;
  float H = 1.48;
  float band = H / N;
  float tH = band * p_tread;
  float d = clamp(p_descend, 0.0, N - 1.0);
  float i = min(floor(d), N - 2.0);
  float f = clamp(d - i, 0.0, 1.0);
  float yA = yTop - i * band - tH * 0.70;
  float yB = yTop - (i + 1.0) * band - tH * 0.70;
  float arc = sin(3.14159265 * f);
  float fy = mix(yA, yB, f) + p_lift * arc;
  float fx = 0.0;
  float fscale = p_foot * (0.88 + 0.20 * d / max(N - 1.0, 1.0)) * (1.0 + 0.06 * arc);
  vec2 q = (uv - vec2(fx, fy)) / fscale;

  // Chunky boot and lower leg in profile, toe pointing right, leg rising up and to the left.
  float dFoot = sdRoundBox(q - vec2(0.085, 0.080), vec2(0.210, 0.080), 0.050);
  float dInstep = segDist(q, vec2(0.130, 0.105), vec2(-0.030, 0.255)) - 0.086;
  float leg = max(p_leg, 0.1);
  float dShin = segDist(q, vec2(-0.030, 0.270), vec2(-0.030 - 0.12 * leg, 0.270 + 0.26 * leg)) - 0.076;
  float dS = min(min(dFoot, dInstep), dShin) * fscale;

  float dStair = trapDist(uv);
  float a = fillw(dS, 0.45) * fillw(dStair, 0.55);
  vec3 col = mix(c0, c1, 0.5 * smoothstep(-0.035, 0.0, dS));
  return vec4(col, a);
}`,
});
