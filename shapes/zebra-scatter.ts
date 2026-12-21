import { defineShape } from '../core/define.ts';

/** Local +y points towards the muzzle. Opposite feet reach forward on each beat. */
export const zebraBack = defineShape({
  name: 'zebra-back',
  about: 'A running zebra seen from above, with a narrow crest and curved flank stripes.',
  params: { beat: 0, stripes: 4, swish: 0 },
  glsl: `float zebraOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0,1.21);
  float side = sign(q.x);
  vec2 p = vec2(abs(q.x), q.y);
  float stepY = p_beat * side;
  float rump = zebraOval(p - vec2(0.0,-0.29), vec2(0.33,0.36));
  float ribs = zebraOval(p - vec2(0.0,0.04), vec2(0.31,0.46));
  float neck = zebraOval(p - vec2(0.0,0.39), vec2(0.19,0.32));
  float head = zebraOval(p - vec2(0.0,0.69), vec2(0.17,0.24));
  float ear = zebraOval(vec2(p.x - 0.2 + (p.y-0.54)*0.72,p.y-0.54),vec2(0.062,0.119));
  float fore = zebraOval(p - vec2(0.26,0.27+0.17*stepY),vec2(0.09,0.18));
  float hind = zebraOval(p - vec2(0.24,-0.39-0.16*stepY),vec2(0.095,0.19));
  float tailX = uv.x - p_swish * smoothstep(0.54,0.94,-p.y);
  float tail = min(zebraOval(vec2(tailX,p.y+0.73),vec2(0.034,0.19)),
                   zebraOval(vec2(tailX,p.y+0.875),vec2(0.073,0.09)));
  float body = min(min(rump,ribs),min(neck,head));
  float d = min(body,min(min(fore,hind),min(ear,tail)));
  float phase = (p.y + (0.46*p.y-0.17)*p.x + 0.025*sin(15.0*p.x+SEED*6.28)) * p_stripes;
  float band = smoothstep(-0.18,0.16,cos(6.283185*phase) + 0.18-1.1*p.x);
  float crest = (1.0-smoothstep(0.035,0.065,p.x))*smoothstep(0.02,0.32,p.y)*(1.0-smoothstep(0.56,0.62,p.y));
  float dark = max(max(band,crest),smoothstep(0.76,0.8,p.y));
  vec3 coat = mix(c0,c2,smoothstep(0.035,0.24,p.x));
  vec3 paint = mix(coat,0.36*c1,max(dark,step(0.0,body)));
  return vec4(inked(paint,d*1.6),fillw(d,0.22));
}`,
});
