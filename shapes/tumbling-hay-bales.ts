import { defineShape } from '../core/define.ts';

/** A pressed rectangular bale, viewed slightly from above the cut end. */
export const hayBale = defineShape({
  name: 'tumbling-hay-bale',
  about: 'Layered straw, two tight cords and an irregular cut face that frays apart on impact.',
  params: { cord: 0.047, split: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Unfold the three faces along the diagonal receding edges.
  float face = clamp(max((uv.x - 0.63) / 0.24, (uv.y - 0.30) / 0.21), 0.0, 1.0);
  float side = step(0.63, uv.x - face * 0.24 + 0.001) * step(0.001, face);
  float top = step(0.001, face) * (1.0 - side);
  float x = uv.x - face * 0.24 + 0.12;
  float y = uv.y - face * 0.21 + 0.105;
  float row = floor((y + 0.016*sin(10.0*x + 8.0*SEED)) * 19.0);
  float fibre = hash21(vec2(row, SEED * 23.0));
  float cuts = hash21(vec2(row, floor(x * 4.5 + fibre * 10.0)));
  float cordDist = abs(abs(x) - 0.383);
  float tuck = 0.041 * (1.0 - smoothstep(0.02, 0.15, cordDist));
  vec2 edge = max(-uv - vec2(0.87, 0.51), uv - vec2(0.87, 0.51));
  float diag = abs(dot(uv, vec2(-0.6585, 0.7526))) - 0.641;
  float d = max(max(edge.x + 0.115*(fibre-0.5), edge.y + tuck + 0.031*(cuts-0.5)), diag + 0.037*(fibre-0.5));
  float straw = smoothstep(0.48, 0.88, cuts) * 0.53 + 0.19 * fibre;
  vec3 hay = c0 * (0.65 + 0.34 * fibre);
  hay = mix(hay, c2, 0.26 * straw);
  hay = mix(hay, c0 * 1.12 + c2 * 0.16, 0.76 * top);
  float stubble = hash21(floor(vec2(face * 6.0, y * 14.0)));
  hay = mix(hay, mix(c0 * 0.46, c0, stubble), side);
  float seam = min(abs(uv.y - 0.30), abs(uv.x - 0.63));
  hay *= 1.0 - 0.27 * (1.0-smoothstep(0.002, 0.026, seam)) * (1.0 - step(0.02,face));
  float wrap = cordDist + 0.009*sin(y*14.0 + x*4.0);
  hay = mix(hay, c1 * 0.38, 1.0-smoothstep(p_cord, p_cord+0.016, wrap));
  hay = mix(hay, c2, 1.0-smoothstep(0.0, p_cord*0.42, abs(wrap-0.01)));
  float tear = vnoise(uv * vec2(3.6, 8.0) + SEED * 11.0);
  d = max(d, p_split * 1.54 - 0.48 - tear - 0.15*cuts);
  return vec4(inked(hay, d), fillw(d, 0.29));
}`,
});
