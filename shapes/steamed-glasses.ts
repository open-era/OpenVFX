import { defineShape } from '../core/define.ts';

// A pair of tapered lenses. Mirror the rims but not the light falling across them.
const lens = `
vec2 lensPoint(vec2 uv) {
  vec2 q = vec2(abs(uv.x) - 0.456, uv.y);
  q.y -= 0.075 * q.x;
  q.x /= 1.0 + 0.22 * q.y;
  return q / vec2(0.373, p_height);
}
float lensEdge(vec2 q) {
  vec2 a = pow(abs(q), vec2(p_curve));
  return (pow(a.x + a.y, 1.0 / p_curve) - 1.0) * p_height;
}`;
const cut = { height: 0.305, curve: 2.55 };

export const spectacleFrame = defineShape({
  name: 'spectacle-frame', about: 'Two bevelled eyewires, joined by an arched bridge with pinned outer hinges.',
  params: { ...cut, rim: 0.029 },
  glsl: `${lens}
vec4 shape(vec2 uv) {
  vec2 q = lensPoint(uv);
  float x = abs(uv.x);
  float edge = lensEdge(q);
  float band = p_rim * (1.0 + 0.32 * q.y);
  float bridge = max(x - 0.121, abs(uv.y - 0.117 + 4.3 * x * x) - p_rim);
  vec2 h = vec2(x - 0.857, uv.y - 0.46 * p_height);
  float hinge = length(max(abs(h) - vec2(0.047, 0.022), 0.0)) - p_rim;
  float d = min(abs(edge) - band, min(hinge, bridge));
  float bevel = smoothstep(-0.7, 0.8, q.y - q.x * sign(uv.x) * 0.38);
  vec3 metal = mix(c0, c1, 0.18 + 0.76 * bevel);
  float pin = fillw(length(h) - max(0.014, PIXEL * 0.6), 0.02);
  float lip = fillw(abs(edge - band * 0.44) - 0.006, 0.04) * bevel;
  return vec4(inked(mix(metal, c2, max(pin, lip)), d * 4.0), fillw(d, 0.095));
}`,
});

export const spectacleGlint = defineShape({
  name: 'spectacle-glint', about: 'Paired window reflections and a fine lower crescent in curved glass.',
  params: { ...cut, shine: 0.5 },
  glsl: `${lens}
vec4 shape(vec2 uv) {
  vec2 q = lensPoint(uv);
  float edge = lensEdge(q);
  float stripe = (uv.x - sign(uv.x) * 0.456) - uv.y * 0.58 + p_shine;
  float bars = min(abs(stripe) - 0.034, abs(stripe - 0.076) - 0.011);
  float cutD = max(edge + 0.061, -uv.y + 0.7 * stripe + 0.01);
  float crescent = max(abs(edge + 0.061) - 0.009, q.y * 0.25 + 0.155 + q.x * 0.06);
  float d = min(max(bars, cutD), crescent);
  return vec4(mix(c0, c1, step(0.0, uv.y)), fillw(d, 0.062));
}`,
});

export const spectacleDew = defineShape({
  name: 'spectacle-dew', about: 'Condensation spreads from the nose corners, leaving islands of clear glass as it recedes.',
  params: { ...cut, wet: 0.5, salt: 0.1, rim: 0.029, grain: 1 },
  glsl: `${lens}
vec4 shape(vec2 uv) {
  vec2 q = lensPoint(uv);
  vec2 st = uv * vec2(8.0, 10.0) + vec2(7.0 * p_salt, 2.0 * U);
  float n = 0.7 * vnoise(st) + 0.3 * vnoise(st * 2.7);
  float front = length((q + vec2(0.47, 0.64)) * vec2(0.85, 1.0)) + (n - 0.5) * 0.54;
  float reach = 2.6 * p_wet - 0.35;
  float d = max(lensEdge(q) + p_rim * 0.5, (front - reach) * 0.29);
  float light = clamp(0.5 + 0.34 * q.y + 0.6 * (n - 0.5), 0.0, 1.0);
  vec3 mist = mix(c0, c1, light);
  mist = mix(mist, c2, smoothstep(0.43, 0.93, light) * 0.82);
  vec2 grid = uv * p_grain + p_salt * 14.0;
  vec2 cell = floor(grid);
  float bead = hash21(cell);
  vec2 local = fract(grid) - vec2(0.26 + 0.48 * hash21(cell + 4.7), 0.25 + 0.5 * bead);
  float r = 0.25 * smoothstep(0.32, 1.0, bead) * smoothstep(0.0, 0.82, reach - front);
  float drop = length(local) - r;
  float shade = fillw(drop / p_grain, 0.024) * step(0.04, r);
  float glint = smoothstep(0.05, 0.13, local.y - local.x);
  vec3 dew = mix(c0 * (0.54 + 0.3 * smoothstep(9.0, 16.0, p_grain)), c2, max(glint, 0.65 * smoothstep(0.1, 0.19, -local.y)));
  return vec4(mix(mist, dew, shade), fillw(d, 0.22));
}`,
});
