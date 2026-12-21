import { defineShape } from '../core/define.ts';

// A single curved rachis carries both vanes. The barb coordinate runs obliquely
// across it so that the cuts in the silhouette continue into the fine grain.
export const gravelFeather = defineShape({
  name: 'gravel-feather',
  about: 'Asymmetric flight feather with parted barbs and a hollow, tapering quill.',
  params: { face: 1, bend: 0.1, quill: 0, tint: 0, splits: 8 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y - p_bend * (x*x - 0.35);
    float t = clamp((x+0.63)/1.56,0.0,1.0);
    float side = step(0.0,y);
    float broad = mix(0.78,1.06,side)*p_face;
    float w = 0.315 * broad * pow(max(0.0,4.0*t*(1.0-t)),0.72) * (1.23-0.58*t);
    float strand = (x-abs(y)*0.94/broad+0.08*side)*p_splits;
    float tooth = abs(fract(strand+0.5)-0.5);
    float nick = hash21(vec2(floor(strand+0.5),side+PLAY));
    float split = max(0.0,1.0-tooth*6.8) * (0.08+0.55*smoothstep(0.46,0.9,nick));
    float edge = max(abs(y)-w*(1.0-split),max(-0.63-x,x-0.93));
    float shaft = max(0.52*PIXEL,mix(0.034,0.007,smoothstep(-0.88,0.85,x)));
    float spine = max(abs(y)-shaft,max(-0.95-x,x-0.86));
    vec3 vane = mix(c1,c0,0.14+side*0.75);
    vane = mix(vane,c2,0.34*smoothstep(0.45,0.95,t)+0.16*(1.0-smoothstep(0.0,0.22,t)));
    float grain = 0.5+0.5*cos(6.283185*strand*2.0);
    float shade = 0.80+0.14*grain+0.11*side+0.11*smoothstep(0.0,0.18,abs(y));
    float grey = 0.29*vane.r + 0.59*vane.g + 0.12*vane.b;
    vec3 feather = mix(mix(vec3(grey),vane,0.075),vane,p_tint)*shade;
    if (p_quill > 0.5) {
      vec3 bone = mix(c0,c1,0.28*smoothstep(-0.68,0.7,x));
      bone = mix(vec3(0.29*bone.r + 0.59*bone.g + 0.12*bone.b),bone,p_tint);
      return vec4(bone,fillw(spine,0.07));
    }
    return vec4(inked(feather,edge*2.8),fillw(edge,0.18));
  }`,
});

export const pebbleBank = defineShape({
  name: 'pebble-bank',
  about: 'Staggered rows of gravel with broken faces, lit top planes and scattered grit.',
  params: { count: 10, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 grid = vec2(uv.x*p_count*0.5,uv.y*1.95);
    float d = 2.0;
    vec3 paint = c0;
    for (int i = 0; i < 6; i++) {
      float row = floor(grid.y)+float(i/2)-1.0;
      float stagger = fract(row*0.48+PLAY);
      vec2 cell = vec2(floor(grid.x-stagger)+float(i%2),row);
      float a = hash21(cell+PLAY*9.0);
      float b = hash21(cell.yx+vec2(5.31,PLAY));
      vec2 center = cell+vec2(stagger,0.0)+(vec2(a,b)-0.5)*0.54;
      float bank = 1.0-smoothstep(0.51,1.04,length(center/vec2(p_count*0.5,2.15)));
      vec2 q = grid-center;
      q.y += q.x*(a-0.5)*0.8;
      vec2 r = abs(q);
      float rock = max(max(r.x*0.92,r.y*1.07),r.x*0.71+r.y*0.74)-bank*(0.34+0.22*b);
      if (rock < d && bank > 0.11) {
        d = rock;
        float top = smoothstep(0.02,0.06,q.y-q.x*0.36+0.08*b);
        vec3 pebble = mix(mix(c1,c0,a),c2,top*0.68);
        float luma = 0.29*pebble.r + 0.59*pebble.g + 0.12*pebble.b;
        paint = mix(mix(vec3(luma),pebble,0.18),pebble,p_tint);
        paint *= (0.41+0.32*b+0.21*top)*(1.0-0.21*step(q.x+0.14,-q.y*0.5));
      }
    }
    return vec4(inked(paint,d),fillw(d,0.24));
  }`,
});
