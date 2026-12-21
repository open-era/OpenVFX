import { defineShape } from '../core/define.ts';

// The near face and recessed return share the sill, cornice and projecting roof.
export const belfry = defineShape({
  name: 'leaning-belfry',
  about: 'Tapered masonry pier, open round arch, projecting ledges and a faceted spire.',
  params: { split: 0, course: 0 },
  glsl: `float slab(vec2 q, vec2 halfSize) {
  vec2 d = abs(q) - halfSize;
  return min(max(d.x,d.y),0.0) + length(max(d,vec2(0.0)));
}
vec4 shape(vec2 coord) {
  vec2 uv = coord * vec2(0.41,1.0);
  float x = uv.x;
  float y = uv.y;
  float w = 0.248 + 0.047 * max(0.0,0.05-y);
  float shaft = slab(uv-vec2(0.0,-0.177),vec2(w,0.702));
  vec2 a = uv-vec2(-0.032,0.349);
  float arch = max(length(vec2(a.x,max(a.y,0.0)))-0.163,0.059-y);
  float wall = max(shaft,-arch);
  float foot = slab(uv+vec2(0.0,0.863),vec2(0.333,0.062));
  float sill = slab(uv-vec2(0.0,0.023),vec2(0.309,0.042));
  float ledge = slab(uv+vec2(0.0,0.544),vec2(0.298,0.023));
  float eave = slab(uv-vec2(0.0,0.539),vec2(0.325,0.035));
  float trim = min(min(foot,sill),min(ledge,eave));
  float roof = max(0.559-y,(abs(x)-0.99*(0.883-y))*0.71);
  float finial = min(slab(uv-vec2(0.0,0.881),vec2(0.012,0.05)),length(uv-vec2(0.0,0.926))-0.029);
  float d = min(min(wall,trim),min(roof,finial));
  float side = smoothstep(w-0.099,w-0.092,x);
  float row = (y+0.02)*8.8;
  float joint = abs(fract((x+0.05)*5.0+0.5*mod(floor(row),2.0)+p_course)-0.5);
  float mortar = 1.0-smoothstep(0.012,0.045,min(joint,abs(fract(row)-0.5)));
  vec3 stone = mix(c0,c1,0.2+0.7*side+0.09*mortar);
  stone *= 1.0-0.29*side-0.12*mortar;
  if (x < -w+0.033) stone = mix(stone,c2,0.52);
  float rim = length(a)-0.163;
  if (a.y>0.0 && rim<0.045) stone = mix(c0,c2,0.44);
  if (y<0.0) {
    vec2 slit = vec2(abs(x+0.044)-0.092,y+0.297);
    float lancet = max(length(vec2(slit.x,max(slit.y,0.0)))-0.03,-0.152-slit.y);
    stone = mix(stone,c1*0.3,fillw(lancet,0.055));
    float crack = abs(x+0.06+0.47*(y+0.61)+0.04*abs(fract(19.0*y)-0.5)*2.0)-0.012*p_split;
    stone = mix(stone,c1*0.23,fillw(max(crack,abs(y+0.684)-0.136*p_split),0.04));
  }
  if (trim<0.0) stone = mix(c1*0.6,c2,0.65+0.32*sign(y+0.863)*step(y,-0.8)-0.45*side);
  if (roof<0.0) stone = mix(c1*0.64,c0,0.18+0.65*step(x,-0.31*(0.883-y)));
  if (finial<0.0) stone = c2;
  return vec4(inked(stone,d*3.5),fillw(d,0.075));
}`,
});

export const tollingBell = defineShape({
  name: 'belfry-bell',
  about: 'Hanging bell with a rounded shoulder, flaring skirt, raised lip and clapper.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float t = clamp((0.14-y)*1.66,0.0,1.0);
  float w = 0.476+0.268*t*t*t;
  float shell = max(length(vec2(uv.x,max(0.0,y-0.136)))-w,-0.445-y);
  float lip = length(vec2(max(0.0,abs(uv.x)-0.698),y+0.45))-0.091;
  float hanger = max(abs(uv.x)-0.085,abs(y-0.747)-0.216);
  float tongue = length(uv+vec2(0.0,0.595))-0.178;
  float d = min(min(shell,lip),min(hanger,tongue));
  vec3 brass = mix(c0,c1,smoothstep(-0.1,0.55,uv.x/w)*0.78);
  if (abs(uv.x/w+0.48)<0.12 && y<0.38) brass = c2;
  if (lip<0.0 || abs(y-0.27)<0.04) brass = mix(c0,c2,0.62);
  if (y < -0.54) brass = c0;
  return vec4(inked(brass,d),fillw(d,0.27));
}`,
});
