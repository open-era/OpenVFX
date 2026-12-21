import { defineShape } from '../core/define.ts';

// A bract is plump at the root, with the point swept back towards the flower end.
export const pitaya = defineShape({
  name: 'pitaya-rind',
  about: 'An ovoid pitaya with curled bracts, or its stippled cross section inside a rim of peel.',
  params: { fins: 1, cut: 0, grain: 0 },
  glsl: `float bract(vec2 p, vec2 root, vec2 tip, float breadth) {
  vec2 axis = tip - root;
  vec2 v = p - root;
  float t = dot(v,axis) / dot(axis,axis);
  float k = clamp(t,0.0,1.0);
  float w = breadth * (1.0-k) * (0.78+1.45*k);
  vec2 q = v - axis*k;
  q.x += axis.y * k*(1.0-k)*0.34;
  return length(q)-w;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 side = vec2(abs(p.x),p.y);
  float leaf = bract(side,vec2(0.37,-0.42),vec2(0.54+0.24*p_fins,-0.25+0.09*p_fins),0.16);
  leaf = min(leaf,bract(side,vec2(0.49,-0.08),vec2(0.61+0.23*p_fins,0.19),0.15));
  leaf = min(leaf,bract(side,vec2(0.38,0.25),vec2(0.45+0.19*p_fins,0.44+0.17*p_fins),0.155));
  leaf = min(leaf,bract(side,vec2(0.13,0.47),vec2(0.21+0.16*p_fins,0.61+0.20*p_fins),0.145));
  leaf = min(leaf,bract(p,vec2(-0.03,0.52),vec2(-0.10,0.72+0.16*p_fins),0.14));
  vec2 q = vec2(p.x*(1.14+0.14*p.y),p.y+0.075);
  float r = length(q);
  float body = r-0.655;
  float d = min(body,leaf);
  float lightSide = dot(q,vec2(-0.72,0.69));
  vec3 skin = mix(c0,c1,0.22+0.63*smoothstep(0.18,0.73,r-lightSide*0.57));
  skin *= 0.83+0.23*smoothstep(-0.42,0.48,lightSide);
  vec3 tip = c2*(0.64+0.46*smoothstep(0.55,0.86,length(p)));
  vec3 col = mix(tip,skin,fillw(body,0.24));
  if (p_cut > 0.5) {
    vec2 grid = q*4.05 + p_grain;
    vec2 cell = floor(grid);
    vec2 centre = vec2(hash21(cell),hash21(cell+vec2(7.0,3.0)));
    vec2 seed = fract(grid)-0.5-(centre-0.5)*0.54;
    float dotD = length(seed*vec2(1.0,0.78))-max(0.195,min(0.29,PIXEL*1.65));
    vec3 flesh = c1*(1.0-0.19*smoothstep(0.34,0.51,r));
    vec3 pip = dot(c1,c1) > 0.32 ? c0*0.06 : c2*1.32;
    flesh = mix(flesh,pip,fillw(dotD/4.05,0.06));
    col = mix(col,flesh,fillw(r-0.505,0.22));
  } else {
    float scale = bract(side,vec2(0.26,-0.24),vec2(0.38,0.11*p_fins),0.125);
    scale = min(scale,bract(p,vec2(-0.01,-0.48),vec2(-0.06,-0.21+0.08*p_fins),0.118));
    scale = min(scale,bract(p,vec2(0.025,0.06),vec2(-0.045,0.23+0.16*p_fins),0.145));
    col = mix(col,mix(c2,c0,0.25),fillw(scale,0.14));
    float glint = length((p-vec2(-0.285,0.235))*vec2(1.0,0.58))-0.061;
    col = mix(col,c0*1.45,fillw(glint,0.08));
  }
  return vec4(inked(col,d),fillw(d,0.24));
}`,
});
