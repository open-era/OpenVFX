import { defineShape } from '../core/define.ts';

// The coat passes out of the patch of light; the projection never follows it.
const pool = `
float lightEdge(vec2 q) {
  return length(vec2(q.x, q.y * 0.97)) - 0.93;
}
float plaster(vec2 q) {
  vec2 tile = q * vec2(1.63, 3.78) + vec2(0.18, 0.47);
  tile.x += 0.5 * mod(floor(tile.y), 2.0);
  vec2 joint = (0.5 - abs(fract(tile) - 0.5)) * vec2(0.61, 0.265);
  return fillw(min(joint.x, joint.y) - max(0.011, PIXEL * 0.48), 0.045);
}`;

export const jacketWall = defineShape({
  name: 'jacket-wall',
  about: 'Slanting pool of light over staggered masonry with a single coat peg.',
  params: { peg: 0.56, reveal: 1, grain: 0.5 },
  glsl: `${pool}
vec4 shape(vec2 uv) {
  float d = lightEdge(uv);
  float shaft = uv.x - 0.46 * uv.y;
  float light = smoothstep(-0.04, 0.37, -d) * (1.0 - 0.46 * smoothstep(0.27, 0.31, abs(shaft + 0.12)));
  vec3 wall = mix(c1, c0, 0.34 + 0.54 * light);
  wall = mix(wall, c2, 0.19 + 0.43 * light);
  wall *= 0.86 + 0.14 * light + p_grain * (0.11 * (vnoise(uv * 38.0) - 0.5) - 0.44 * plaster(uv));
  vec2 peg = uv - vec2(-0.085, p_peg);
  float stem = length(peg - vec2(0.027, -0.043)) - 0.044;
  float knob = length(peg) - 0.046;
  wall = mix(wall, 0.28 * c1, fillw(stem, 0.12));
  wall = mix(wall, mix(c1 * 0.32, c2, fillw(length(peg + vec2(0.009,-0.009)) - 0.027, 0.07)), fillw(knob, 0.09));
  float edge = d + 1.01 * (1.0 - p_reveal);
  return vec4(inked(wall, edge * 2.5), fill(edge));
}`,
});

export const jacketCut = defineShape({
  name: 'jacket-cut',
  about: 'A split-hem jacket with notched lapels and angled pockets, or its soft cast silhouette.',
  params: { projected: 0, reach: 0.85, flare: 0.22, bend: 0, travel: 0, turn: 0, lift: 0,
    cast: 0.09, melt: 0, reveal: 1, grain: 0.5, feather: 0.048 },
  glsl: `${pool}
vec4 shape(vec2 uv) {
  vec2 pivot = vec2(-0.085, -0.035) + p_projected * vec2(p_cast, -0.067);
  vec2 q = (uv - pivot - vec2(p_travel, p_lift)) / (p_reach * (1.0 - 0.08 * p_projected));
  q = vec2(q.x*cos(p_turn) + q.y*sin(p_turn), q.y*cos(p_turn) - q.x*sin(p_turn));
  q.x += p_bend * (0.48 - q.y) * (0.48 - q.y);
  float x = abs(q.x);
  float y = q.y;
  // A high collar with a bite of negative space, sloping shoulders, and two loose sleeves.
  float collar = max(x - 0.153, abs(y - 0.49) - 0.116);
  float neck = min(y - 0.55 - 0.49*x, 0.092 - x);
  float top = 0.54 - 0.39 * max(0.0, x - 0.11);
  float side = 0.326 + 0.073 * abs(y + 0.18);
  float hem = -0.58 + 0.035*q.x + 0.038 * smoothstep(0.26, 0.36, x);
  float body = max(max(x - side, y - top), max(hem - y, 0.018 - x - 0.24*(y - hem)));
  float along = 0.32 - y;
  float cuff = -0.46 + 0.23 * (x - 0.52) + 0.04*q.x;
  float axis = 0.378 + p_flare * along + 0.023 * sin(4.2 * along);
  float arm = abs(x - axis) - (0.129 - 0.042 * along);
  arm = max(arm, max(cuff - y, y - top + 0.46 * max(0.0, x - 0.39)));
  float cut = max(min(min(body, arm), collar), neck) - 0.009;
  float aperture = lightEdge(uv) + 1.01 * (1.0 - p_reveal);
  if (p_projected > 0.5) {
    // Light reclaims the wall diagonally from the hem; keep the shoulders intact until last.
    float wear = vnoise(uv * 9.0 + PLAY * 7.0);
    float wash = p_melt * 1.99 - 1.0 - q.y + 0.26 * q.x + 0.23 * (wear - 0.5);
    float sd = max(cut * p_reach + 0.036 * p_melt, wash);
    float rim = smoothstep(-p_feather, p_feather, sd);
    vec3 shade = mix(c0 * 0.22, c1 * 0.43, rim) * (1.0 - p_grain * 0.28 * plaster(uv));
    float cover = EDGE > 0.2 ? 1.0 - rim : fillw(sd - 0.14*p_feather, 0.35);
    return vec4(shade, cover * fill(aperture));
  }
  float seam = abs(x - axis);
  float sleeve = fillw(arm - body, 0.16);
  float fold = smoothstep(0.0, 0.12, seam) * sleeve + (1.0-sleeve) * smoothstep(0.21, 0.35, x);
  vec3 cloth = mix(c0, c1, clamp(0.14 - 0.36*q.x + 0.69*fold, 0.0, 1.0));
  cloth *= 0.87 + 0.13 * smoothstep(-0.58, 0.36, y);
  float pocket = max(abs(x - 0.218) - 0.079, abs(y + 0.205 - (x - 0.218)*0.68) - 0.023);
  float opening = max(x - 0.32 * (y - 0.059), y - 0.62);
  float lapel = max(x - 0.56 * (y + 0.05), max(y - 0.58 + 0.29*x, -opening));
  lapel = max(lapel, min(x - 0.171, 0.032 - abs(y - 0.431 + 0.2*x)));
  cloth = mix(cloth, c1 * 0.46, fillw(min(opening, x - 0.015), 0.14));
  cloth = mix(cloth, c2, fillw(min(lapel, pocket), 0.13));
  cloth = mix(cloth, c2, sleeve * fillw(y - cuff - 0.089, 0.11));
  float button = max(length(vec2(q.x - 0.05, mod(y + 0.076, 0.151) - 0.0755)) - 0.019, abs(y + 0.226) - 0.27);
  cloth = mix(cloth, c2, fillw(button, 0.055));
  float d = max(max(cut*p_reach, aperture), p_melt * 1.65 - 0.86 - q.y);
  return vec4(inked(cloth, d * 2.15), fillw(d, 0.23));
}`,
});
