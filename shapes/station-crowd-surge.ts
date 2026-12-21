import { defineShape } from '../core/define.ts';

export const stationRow = defineShape({
  name: 'station-row',
  about: 'Three overhead commuters with swinging sleeves, shoulder bags and contrasting collars.',
  params: { ax: 0, ay: 0, ar: 0, aa: 0, aswing: 0,
    bx: 0, by: 0, br: 0, ba: 0, bswing: 0,
    cx: 0, cy: 0, cr: 0, ca: 0, cswing: 0 },
  glsl: `vec4 passenger(vec2 point, float radius, float angle, float gait, vec3 coat, vec3 satchel, float bag) {
  if (radius < 0.001) return vec4(0.0);
  vec2 q = vec2(dot(point, vec2(cos(angle), sin(angle))), dot(point, vec2(-sin(angle), cos(angle)))) / radius;
  float body = length(q * vec2(0.95, 1.32)) - 0.92;
  float hands = length(vec2(abs(q.x) - 0.93, q.y - sign(q.x)*gait)) - 0.31;
  float pack = max(abs(q.x - 0.54) - 0.48, abs(q.y + 0.66) - 0.26) - 0.07 + bag;
  float head = length(q - vec2(0.0, 0.17)) - 0.57;
  float d = min(min(body, hands), min(head, pack));
  vec3 rgb = mix(coat, satchel, 1.0 - step(0.0, pack));
  rgb = mix(rgb, c2, 1.0 - step(0.0, head));
  rgb = mix(rgb, satchel, 1.0 - step(-0.1, head + max(0.0, q.y - 0.06)));
  return vec4(inked(rgb, d * 0.47), fillw(d * radius, radius * 0.42));
}
vec4 shape(vec2 uv) {
  vec4 a = passenger(uv - vec2(p_ax,p_ay), p_ar,p_aa,p_aswing,c0,c1,0.0);
  vec4 b = passenger(uv - vec2(p_bx,p_by), p_br,p_ba,p_bswing,c1,c0,1.0);
  vec4 c = passenger(uv - vec2(p_cx,p_cy), p_cr,p_ca,p_cswing,c0,c1,0.0);
  vec4 ab = mix(a,b,step(a.a,b.a));
  return mix(ab,c,step(ab.a,c.a));
}`,
});

export const stationTrack = defineShape({
  name: 'station-track',
  about: 'Paired rails on cross ties with a polished inner edge.',
  params: { ties: 18 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = abs(uv.y);
  float bay = abs(fract((uv.x + 1.0) * 0.5 * p_ties) - 0.5);
  float tie = max((bay - 0.18) * 0.8, y - 0.87);
  float rail = abs(y - 0.46) - 0.13;
  float edge = max(rail, (x - 0.95) * 5.0);
  float d = min(max(tie, (x - 0.95) * 5.0), edge);
  vec3 steel = mix(c1, c2, smoothstep(0.45, 0.51, y));
  return vec4(inked(mix(c0, steel, fillw(edge, 0.15)), d), fillw(d, 0.18));
}`,
});

export const stationEdge = defineShape({
  name: 'station-edge',
  about: 'Tactile paving with open boarding bays and paired guide chevrons.',
  params: { bays: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float lane = abs(fract((uv.x + 1.0) * 0.5 * p_bays) - 0.5);
  float block = abs(fract((uv.x + 1.0) * 14.0) - 0.5);
  float strip = max(max(abs(uv.y - 0.42) - 0.32, 0.13 - lane) * 3.0, block - 0.44);
  float dash = max(abs(uv.y + 0.19) - 0.087, (0.13 - lane) * 5.0);
  float arrow = max(abs(uv.y + lane * 6.0 - 0.25) - 0.21, (lane - 0.11) * 6.0);
  float d = max(min(min(strip, dash), arrow), (abs(uv.x) - 0.95) * 6.0);
  vec3 col = mix(c0, c1, step(0.5, uv.y));
  return vec4(inked(mix(col, c2, step(min(strip, dash), strip) * step(dash, strip)), d * 1.8), fillw(d, 0.18));
}`,
});
