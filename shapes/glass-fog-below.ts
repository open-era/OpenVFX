import { defineShape } from '../core/define.ts';

// One spectacle lens in uv: a softly squared outline, slightly wider at the brow.
const lens = `
vec2 lensPoint(vec2 uv) {
  vec2 q = uv;
  q.y -= 0.055 * q.x * q.x;
  q.x /= 1.0 + 0.12 * q.y;
  return q / vec2(0.72, 0.60);
}
float lensEdge(vec2 q) {
  vec2 a = pow(abs(q), vec2(p_curve));
  return (pow(a.x + a.y, 1.0 / p_curve) - 1.0) * 0.60;
}`;

const front = `
float frontLine(vec2 uv, float salt, float wobble) {
  vec2 st = uv * vec2(7.0, 8.0) + vec2(salt * 13.0, 4.0);
  float n = 0.62 * vnoise(st) + 0.38 * vnoise(st * 2.6 + 3.1);
  return p_front + (n - 0.5) * 0.24 * (0.45 + 0.55 * wobble) + 0.05 * sin(uv.x * 19.0 + salt * 23.0 + n * 6.0);
}`;

export const lensFog = defineShape({
  name: 'lens-fog',
  about: 'Warm condensation climbs one spectacle lens from its lower rim, with a bright wet front, beading mist and sliding drops.',
  params: { curve: 2.55, rim: 0.045, front: -0.9, salt: 0.3, wobble: 1, grain: 10 },
  glsl: `${lens}${front}
vec4 shape(vec2 uv) {
  vec2 q = lensPoint(uv);
  float edge = lensEdge(q);
  float band = p_rim * (1.0 + 0.26 * q.y);
  float frontY = frontLine(uv, p_salt, p_wobble);
  float below = frontY - uv.y;
  float d = max(edge + band, -below);
  float cov = fillw(d, 0.10);
  vec2 st = uv * vec2(9.0, 11.0) + vec2(p_salt * 13.0, 2.0);
  float n = 0.66 * vnoise(st) + 0.34 * vnoise(st * 2.6 + 1.7);
  float deep = clamp(below * 2.4, 0.0, 1.0);
  vec3 mist = mix(c1, c0, clamp(0.22 + 0.5 * deep + 0.5 * (n - 0.5), 0.0, 1.0));
  mist = mix(mist, c2, (0.14 + 0.36 * smoothstep(0.35, 0.95, n)) * (0.45 + 0.55 * deep));
  // Beads settle behind the front; a few columns run downward as elongated drops.
  vec2 grid = uv * p_grain + vec2(p_salt * 17.0, 0.0);
  vec2 cell = floor(grid);
  float r = hash21(cell);
  vec2 local = fract(grid) - 0.5 + 0.36 * (vec2(hash21(cell + 3.7), hash21(cell + 9.1)) - 0.5);
  float run = step(0.78, hash21(vec2(cell.x, 5.0)));
  local.y = mix(local.y, local.y / (0.55 + 0.45 * fract(U * 1.1 + r * 5.0)), run);
  float rad = (0.09 + 0.21 * r * r) * mix(1.0, 1.25, run);
  float beadVis = EDGE > 0.2 ? step(0.045, below) : 0.0;
  float b = length(local) - rad * smoothstep(0.32, 1.0, r + 0.35);
  float drop = fillw(b / p_grain, 0.018) * beadVis;
  float catchL = fillw((length(local - vec2(-0.3, 0.42) * rad) - 0.32 * rad) / p_grain, 0.008) * beadVis;
  float shade = fillw((abs(b + 0.2 * rad) - 0.13 * rad) / p_grain, 0.01) * beadVis;
  vec3 wet = mix(c1, c0, 0.25 + 0.5 * smoothstep(0.0, rad, -local.y));
  wet = mix(wet, c2, max(shade * 0.5, catchL));
  vec3 col = mix(mist, wet, drop);
  // Bright wet lip riding along the top of the rising front.
  float lip = fillw(abs(below - 0.015) - 0.017 * (0.7 + 0.6 * n), 0.04);
  col = mix(col, c2, lip * 0.8);
  float a = EDGE > 0.2 ? clamp(0.78 + 0.22 * deep + 0.1 * lip, 0.0, 1.0) : 1.0;
  return vec4(col, a * cov);
}`,
});

export const lensGlint = defineShape({
  name: 'lens-glint',
  about: 'Paired window reflections and a fine inner rim arc in the clear glass above the climbing fog line.',
  params: { curve: 2.55, rim: 0.045, front: -0.9, salt: 0.3, wobble: 1, shine: 0 },
  glsl: `${lens}${front}
vec4 shape(vec2 uv) {
  vec2 q = lensPoint(uv);
  float edge = lensEdge(q);
  float band = p_rim * (1.0 + 0.26 * q.y);
  float frontY = frontLine(uv, p_salt, p_wobble);
  float clear = max(edge + band, frontY - uv.y);
  float stripe = uv.x + uv.y * 0.62 - p_shine;
  float bars = min(abs(stripe + 0.075) - 0.036, abs(stripe - 0.155) - 0.012);
  float crescent = max(abs(edge + band + 0.045) - 0.010, uv.y + 0.05);
  float d = max(clear, min(bars, crescent));
  vec3 glass = mix(c0, c1, smoothstep(-0.5, 0.6, uv.y - uv.x * 0.3));
  return vec4(glass, fillw(d, 0.07));
}`,
});

export const lensFrame = defineShape({
  name: 'lens-frame',
  about: 'A bevelled spectacle eyewire with a pinned hinge on its outer corner.',
  params: { curve: 2.55, rim: 0.045, side: 1 },
  glsl: `${lens}
vec4 shape(vec2 uv) {
  vec2 q = lensPoint(uv);
  float edge = lensEdge(q);
  float band = p_rim * (1.0 + 0.26 * q.y);
  float rim = abs(edge) - band;
  float xo = uv.x * p_side;
  vec2 h = vec2(xo - 0.795, uv.y - 0.11);
  float hinge = length(max(abs(h) - vec2(0.050, 0.030), 0.0)) - 0.030;
  float d = min(rim, hinge);
  float bevel = smoothstep(-0.65, 0.75, q.y - q.x * xo * 0.5);
  vec3 metal = mix(c0, c1, 0.16 + 0.78 * bevel);
  float pin = fillw(length(h) - max(0.017, PIXEL * 0.65), 0.02);
  float lip = fillw(abs(edge - band * 0.4) - 0.007, 0.04) * bevel;
  metal = mix(metal, c2, max(pin, lip));
  return vec4(inked(metal, d * 4.0), fillw(d, 0.10));
}`,
});
