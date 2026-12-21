import { defineShape } from '../core/define.ts';

/** A clipped-corner data cell with an inset header and three payload bars. */
export const dataCell = defineShape({
  name: 'packet-gap-cell',
  about: 'A luminous packet with a beveled case and a short striped data field.',
  params: { code: 0.5, charge: 0.7, bevel: 0.19, span: 1 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point / max(p_span,0.001);
  vec2 q = abs(uv);
  float edge = max(max(q.x,q.y)-0.65, (q.x+q.y-1.30+p_bevel)*0.7071);
  float rim = fillw(edge+0.09,0.12);
  float header = fillw(max(q.x-0.45,abs(uv.y-0.32)-0.073),0.09);
  float lane = clamp(floor((uv.x+0.42)/0.28),0.0,2.0);
  float high = 0.34 + 0.22*cos(2.8*lane + p_code*6.2832);
  float bar = max(abs(uv.x-(lane-1.0)*0.28)-0.082, max(-0.425-uv.y,uv.y+0.425-high));
  vec3 face = mix(c1,c0,0.18+0.28*(uv.y+0.65));
  vec3 bits = mix(c0,c2,0.48+0.5*p_charge);
  vec3 rgb = mix(c0,face,rim);
  rgb = mix(rgb,bits,max(header,fillw(bar,0.09)));
  float aura = EDGE * p_charge * 0.78 * halo(max(edge,0.0),0.20);
  return vec4(inked(rgb,edge),max(fillw(edge,0.25),aura));
}`,
});

export const packetSocket = defineShape({
  name: 'packet-gap-socket',
  about: 'Four open corner guides locating a gap between occupied cells.',
  params: { gauge: 0.09, reach: 0.36, span: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float k = p_span / 1.35;
  float d = max(abs(max(q.x,q.y)-0.73*k)-0.5*p_gauge*k, p_reach*k-min(q.x,q.y));
  return vec4(mix(c0,c1,fillw(0.59*k-min(q.x,q.y),0.08)),fillw(d,0.07));
}`,
});
