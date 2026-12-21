import { defineShape } from '../core/define.ts';

// The cuff and the knuckles frame the patch of skin. Both passes use the same local axes.
export const forearm = defineShape({
  name: 'chill-forearm',
  about: 'A rolled sleeve, tapered forearm and relaxed hand seen from the back.',
  params: { girth: 1, travel: 0.46, calm: 0 },
  glsl: `float digit(vec2 p, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  float t = clamp(dot(p-a,v)/dot(v,v),0.0,1.0);
  return length(p-a-t*v)-r*(1.0-0.19*t);
}
vec4 shape(vec2 uv) {
  vec2 q = 1.1*vec2(uv.x,uv.y/p_girth);
  float x = q.x;
  float t = smoothstep(-0.68,0.47,x);
  float r = mix(0.274,0.133,t);
  float y = q.y + 0.021*t;
  float arm = max(abs(y)-r,max(-0.81-x,x-0.52));
  float palm = (length((q-vec2(0.581,-0.032))*vec2(0.86,1.0))-0.168);
  float hand = min(palm,digit(q,vec2(0.47,0.054),vec2(0.65,0.22),0.068));
  hand = min(hand,digit(q,vec2(0.65,0.22),vec2(0.746,0.232),0.053));
  hand = min(hand,digit(q,vec2(0.655,0.088),vec2(0.902,0.119),0.047));
  hand = min(hand,digit(q,vec2(0.674,0.008),vec2(0.946,0.007),0.048));
  hand = min(hand,digit(q,vec2(0.66,-0.071),vec2(0.91,-0.105),0.046));
  hand = min(hand,digit(q,vec2(0.63,-0.142),vec2(0.825,-0.196),0.04));
  float wrist = min(arm,hand);
  float fold = x + 0.036*(1.0-pow(min(abs(y)/0.32,1.0),2.0));
  float cuff = length(max(abs(vec2(fold+0.777,y))-vec2(0.102,0.273),0.0))-0.047;
  float d = min(wrist,cuff);
  float across = y/r;
  float band = smoothstep(-0.94,0.48,across);
  vec3 skin = mix(c1,c0,0.18+0.8*band);
  skin = mix(skin,c2,0.37*smoothstep(0.38,0.9,across));
  float front = U-0.065-p_travel*(x+0.57+0.85*y*y);
  float flush = smoothstep(-0.04,0.06,front)*(1.0-smoothstep(0.06,0.25,front));
  float field = smoothstep(-0.7,-0.52,x)*(1.0-smoothstep(0.31,0.49,x));
  skin = mix(skin,c2,0.38*flush*field*(1.0-p_calm));
  float crease = abs(x-0.436+0.04*cos(12.0*y));
  skin = mix(skin,c1,0.65*fillw(crease-0.007,0.02)*smoothstep(0.0,0.1,abs(y)));
  float knit = 0.5+0.5*cos(95.0*y+4.0*fold);
  vec3 cloth = mix(c1*0.48,c1,0.2+0.64*knit);
  cloth = mix(cloth,c2,fillw(abs(fold+0.679)-0.014,0.035));
  vec3 col = mix(skin,cloth,fillw(cuff,0.08));
  return vec4(inked(col,d*2.7),fillw(d,0.12));
}`,
});

export const gooseflesh = defineShape({
  name: 'gooseflesh',
  about: 'A travelling contraction lifts staggered follicles, followed by the fine hairs rooted in them.',
  params: { girth: 1, columns: 10, radius: 0.34, travel: 0.48, bristle: 0.45, hair: 0, salt: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = 1.1*vec2(uv.x,uv.y/p_girth);
  float pitch = 1.0 / p_columns;
  vec2 grid = (q+vec2(0.57,0.0))/pitch;
  grid.x += 0.47*mod(floor(grid.y),2.0);
  vec2 cell = floor(grid);
  float a = hash21(cell+vec2(p_salt,2.83));
  float b = hash21(cell.yx+vec2(4.21,p_salt));
  vec2 local = fract(grid)-vec2(0.5,0.42)-vec2(0.2,0.14)*(vec2(a,b)-0.5);
  vec2 root = q-local*pitch;
  float along = root.x+0.57;
  float taper = smoothstep(-0.68,0.47,root.x);
  float edge = mix(0.274,0.133,taper)-abs(root.y+0.021*taper);
  float live = step(0.0,along)*step(along,1.0)*step(pitch*0.24,edge);
  float delay = clamp(along+0.85*root.y*root.y+0.07*(a-0.5),0.0,1.0);
  float age = (U-0.065-p_travel*delay)/(0.83-p_travel);
  float lift = smoothstep(0.0,0.23,age)*(1.0-smoothstep(0.32,1.0,age));
  float h = lift*live*(1.0-0.24*p_calm);
  vec2 v = local*vec2(1.0,1.18)-vec2(0.0,0.055*h);
  float rad = p_radius*(0.8+0.32*b)*h;
  float dist = length(v)-rad;
  vec3 shade = mix(c1*0.29,c0*1.24,smoothstep(-0.16,0.09,v.y-0.42*v.x));
  float glint = length(v+vec2(0.23,-0.31)*rad)-0.56*rad;
  shade = mix(shade,mix(c0,c2,0.56)*1.27,fillw(glint*pitch,0.018));
  float alpha = fillw(dist*pitch,0.03);
  if (p_hair > 0.5) {
    float stand = smoothstep(0.09,0.36,age);
    vec2 tip = vec2(-0.36+0.22*stand+0.1*(a-0.5),p_bristle*(0.45+0.55*stand))*(0.76+0.24*b);
    float s = clamp(dot(v,tip)/dot(tip,tip),0.0,1.0);
    float w = max(0.079*pitch,0.45*PIXEL)*(1.0-0.53*s)*h;
    float line = length(v-s*tip+vec2(0.04*s*(1.0-s),0.0))*pitch-w;
    alpha = fillw(line,0.009)*step(0.19,h)*step(0.34,a);
    shade = mix(c0*0.27,c1,0.48*s);
  }
  return vec4(shade,alpha*step(0.04,h));
}`,
});
