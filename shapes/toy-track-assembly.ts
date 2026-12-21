import { defineShape } from '../core/define.ts';

// Local +x points out of the bend. Work in units of the centre-line radius so
// the rail ends and sleeper pitches agree even as a whole section changes size.
export const toyTrack = defineShape({
  name: 'toy-track-section',
  about: 'Paired rolled rails with socket collars on bevelled, pinned cross ties.',
  params: { half: 0.4, span: 0.72, gauge: 0.16, ties: 3, grain: 0.5, width: 0.042, gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = vec2(1.0, 0.0) + uv * p_span;
  float pitch = 2.0*p_half/p_ties;
  float a = clamp(floor((atan(v.y, v.x)+p_half)/pitch), 0.0, p_ties-1.0);
  float ang = (a+0.5)*pitch-p_half;
  vec2 axis = vec2(cos(ang), sin(ang));
  vec2 q = vec2(dot(v,axis)-1.0, dot(v,vec2(-axis.y,axis.x)));
  float reach = p_gauge+0.11;
  float w = min(0.084, pitch*0.265);
  vec2 b = abs(q)-vec2(reach,w)+0.023;
  float d = length(max(b,0.0))+min(max(b.x,b.y),0.0)-0.023;
  float grain = sin(q.y*136.0+sin(15.0*q.x+a)*0.65+p_grain*7.0);
  vec3 col = mix(c0,c1,0.13+0.07*grain+0.1*fract(a*0.53+p_grain));
  col = mix(col,c1,0.92*smoothstep(w-0.054,w-0.014,-q.y));
  col = mix(col,c2,0.56*smoothstep(w-0.026,w-0.006,q.y));
  float pin = length(vec2(abs(q.x)-reach+0.044,q.y));
  col = mix(col,c1,fillw(pin-0.021,0.02));
  vec3 timber = inked(col,d*3.5);
  float cover = fillw(d/p_span,w);
  float r = length(v)-1.0;
  float edge = abs(v.y)*cos(p_half)-v.x*sin(p_half);
  float x = abs(r)-p_gauge;
  float socket = 1.0-smoothstep(0.036,0.052,abs(edge));
  w = p_width*(1.0+0.36*socket);
  d = max(abs(x)-w,edge+0.002);
  col = mix(c1,c2,1.0-smoothstep(0.44,0.88,abs(x/w+0.14)));
  col = mix(col,c0,0.54*(1.0-smoothstep(0.06,0.33,abs(x/w+0.34))));
  col = mix(col,c2,0.56*socket+0.36*p_gleam);
  float rail = fillw(d/p_span,w);
  return vec4(mix(timber,inked(col,4.6*d),rail),max(cover,rail));
}`,
});
