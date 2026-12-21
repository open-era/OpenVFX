import { defineShape } from '../core/define.ts';

// One folded bay on either side of the centre stile. Distances are in half-gate units.
export const barredGate = defineShape({
  name: 'barred-gate-iron',
  about: 'Bevelled gate with spear tips, two cross rails and a raised strip of rivets.',
  params: { bays: 4, gauge: 0.034, bolts: 7, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float pitch = 0.88 / (p_bays + 1.0);
  float column = clamp(floor(x / pitch + 0.5), 1.0, p_bays);
  float bx = x - pitch * column;
  float w = min(p_gauge, pitch * 0.29);
  float peak = 0.95 - 0.13 * column / p_bays;
  float bar = max(abs(bx) - w, max(-0.89-y, y-peak+0.095));
  float tip = abs(bx) + abs(y-peak+0.083) * 0.63 - 0.054;
  float d = min(bar, tip);
  float bevel = clamp(0.5 - bx * sign(uv.x) / (w * 2.0), 0.0, 1.0);
  vec3 metal = mix(c0, c2, bevel * bevel) * (0.26 + 0.31 * bevel);
  float railY = abs(y + 0.07) - 0.66;
  float rail = max(abs(railY) - 0.057, x-0.94);
  if (rail < d) {
    float lip = smoothstep(-0.011, 0.044, railY * sign(y+0.07));
    metal = mix(c0*0.48,c1*0.84,lip);
    d = rail;
  }
  float post = max(abs(x-0.88)-0.068,abs(y+0.034)-0.875);
  float cap = max(abs(x-0.88)-0.096,abs(abs(y+0.034)-0.86)-0.047);
  float spine = max(x-0.087, abs(y)-0.91);
  float frame = min(min(post,cap),spine);
  if (frame < d) {
    float edge = x < 0.2 ? x-0.066 : abs(x-0.88)-0.048;
    metal = mix(c0*0.55,c2*0.78,smoothstep(-0.009,0.003,edge));
    if (cap < post && x > 0.7) metal = c1*0.71;
    d = frame;
  }
  float stepY = 1.6 / (p_bolts-1.0);
  float by = y+0.8-clamp(floor((y+0.8)/stepY+0.5),0.0,p_bolts-1.0)*stepY;
  vec2 stud = x < 0.2 ? vec2(uv.x,by) : vec2(x-0.88,railY);
  float r = length(stud);
  if (r < 0.053) {
    float shine = 1.0-smoothstep(0.008,0.049,length(stud-vec2(-0.012,0.014)));
    metal = mix(c0*0.23,c1,shine);
    d = min(d,r-0.05);
  }
  d = max(d, (U < 0.5 ? y : -y) + 1.0 - 2.0*p_reveal);
  return vec4(inked(metal,d*4.0),fillw(d,0.048));
}`,
});

export const gateBeacon = defineShape({
  name: 'barred-gate-beacon',
  about: 'A single incandescent point with a long horizontal diffraction ray and a short upright one.',
  params: { pinch: 0.075 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(uv);
  float ray = min(q.y + 0.035*q.x/max(0.01,1.0-q.x), q.x + 0.14*q.y/max(0.01,1.0-q.y));
  float d = min(ray-p_pinch, r-0.23);
  float heat = 1.0-smoothstep(0.015,0.185,r);
  vec3 col = mix(c0,c1,heat);
  float corona = halo(max(r-0.14,0.0),0.68)*EDGE;
  return vec4(col,max(fillw(d,0.16),corona));
}`,
});
