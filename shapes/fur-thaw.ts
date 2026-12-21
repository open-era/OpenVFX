import { defineShape } from '../core/define.ts';

// Each row overlaps the roots of the one below. The hairs in a lock share its curl.
export const winterCoat = defineShape({
  name: 'winter-coat',
  about: 'A domed patch of fur with long, split guard hairs over a dense undercoat.',
  params: { sweep: 0.12, locks: 12, phase: 0, flex: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y + 0.42*x*x;
  float edge = abs(x) - 0.79 + 0.28*abs(y);
  float d = max(edge+0.055,abs(y+0.05)-0.39);
  vec3 col = 0.48*c1;
  for(int i=0; i<3; i++) {
    float row = float(i);
    float h = (0.61 - row*0.32 - y) / 0.72;
    float s = clamp(h,0.0,1.0);
    float comb = (x - (p_sweep + 0.105*x + p_flex)*s*s + 0.035*sin(s*4.0+x*6.0)) * p_locks + 0.43*row + p_phase;
    float id = floor(comb);
    float wave = hash21(vec2(id+13.0, row+PLAY));
    float lock = abs(fract(comb)-0.5)*2.0;
    float strand = abs(fract(comb*3.0+wave)-0.5)*2.0;
    float tip = 0.88 + 0.19*wave - 0.23*lock*lock - 0.13*strand;
    float root = 0.13*lock + 0.10*strand - 0.16*wave;
    float dist = max(max(root-h,h-tip)*0.52, edge+0.033*strand+0.04*lock);
    float sheen = (1.0-lock)*(0.44+0.56*wave) + 0.15*(1.0-strand);
    vec3 shade = mix(c1,c0,clamp(0.08+0.66*s+0.34*sheen-0.18*row,0.0,1.0));
    shade = mix(shade,c2,smoothstep(0.48,1.02,sheen)*0.69 + 0.26*s*s);
    shade *= 0.45+0.38*s+0.19*sheen;
    col = mix(col,shade,fillw(dist,0.13));
    d = min(d,dist);
  }
  return vec4(inked(col,2.0*d),fillw(d,0.18));
}`,
});

export const coatCrystal = defineShape({
  name: 'coat-crystal',
  about: 'A sixfold crystal whose forks recede into a wet centre before the shafts disappear.',
  params: { melt: 0, weight: 0.066 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = abs(mod(atan(uv.y,uv.x+0.00001)+0.523599,1.047198)-0.523599);
  vec2 q = r*vec2(cos(a),sin(a));
  float w = max(p_weight,0.36*PIXEL);
  float shaft = length(q-vec2(min(q.x,0.84-0.48*p_melt),0.0))-w;
  vec2 b = q-vec2(0.46-0.20*p_melt,0.0);
  vec2 axis = vec2(0.68,0.73321);
  float fork = length(b-axis*clamp(dot(b,axis),0.0,0.32*(1.0-p_melt)))-0.86*w;
  float hex = abs(q.x-0.225)-0.68*w;
  float d = min(min(shaft,fork),min(hex,r-0.13-0.13*p_melt));
  vec3 ice = mix(c1,c0,smoothstep(-0.012,0.04,-d));
  ice = mix(ice,c2,0.6*smoothstep(0.49,0.85,r));
  return vec4(inked(ice,2.7*d),fillw(d,0.24));
}`,
});

export const coatWater = defineShape({
  name: 'coat-water',
  about: 'A bead with a pinched upper end, reflected sky and a bright lower meniscus.',
  params: { pull: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*(1.0+0.48*p_pull*uv.y),uv.y/(1.0+0.33*p_pull));
  float d = length(q)-0.65;
  vec3 water = mix(0.42*c1,c0,smoothstep(-0.21,0.43,-q.y));
  float shine = length((q-vec2(-0.21,0.26))*vec2(0.83,1.24))-0.19;
  float rim = length(q-vec2(-0.06,0.14))-0.62;
  water = mix(water,c2,max(fillw(shine,0.23),smoothstep(-0.06,0.06,rim)));
  water = mix(water,c2,0.69*fillw(abs(d+0.075)-0.035,0.11));
  return vec4(inked(water,d),fillw(d,0.66));
}`,
});
