import { defineShape } from '../core/define.ts';

// Both passes use the same hinge, foot points and webbing. Only the projection of height changes.
export const deckChair = defineShape({
  name: 'deck-chair-projection',
  about: 'Cross-braced pool chair projected along a supplied height vector onto the paving.',
  params: { dx: 0, dy: 1, span: 0.56, recline: 0.3, slats: 6, web: 0.7, cast: 0, tone: 1, box: 2.6 },
  glsl: `float rail(vec2 q, vec2 a, vec2 b) {
  vec2 v = b-a;
  return length(q-a-v*clamp(dot(q-a,v)/max(dot(v,v),0.00001),0.0,1.0));
}
float sling(vec2 q, vec2 across, vec2 along, float count) {
  // Distance to the nearest strip, measured normal to its long edge.
  vec2 n = normalize(vec2(-across.y,across.x));
  float depth = dot(n,along);
  float t = dot(n,q) / (abs(depth)<0.001 ? 0.001 : depth);
  float cell = clamp(floor(t*count),0.0,count-1.0);
  float strip = (abs(t*count-cell-0.5)-0.5*p_web)*abs(depth)/count;
  float endD = abs(dot(q-t*along,normalize(across)))-length(across);
  return max(strip,endD);
}
vec4 shape(vec2 uv) {
  vec2 q = uv*p_box+vec2(0.48,-0.42);
  vec2 side = vec2(p_span,-0.23*p_span);
  vec2 up = vec2(p_dx,p_dy);
  vec2 toe = vec2(-0.82,-0.63);
  vec2 joint = 0.43*up;
  vec2 top = vec2(p_recline,0.77*p_recline)+1.36*up;
  vec2 lip = joint+toe;
  float frame = min(rail(q,top-side,top+side),rail(q,lip-side,lip+side));
  frame = min(frame,rail(q,joint-side,joint+side));
  float legs = 9.0;
  float pins = 9.0;
  for (int i=0; i<2; i++) {
    vec2 s = (float(i)*2.0-1.0)*side;
    vec2 a = s+toe*0.94;
    vec2 b = s+toe*0.06;
    legs = min(legs,min(rail(q,a,joint+s),rail(q,b,lip+s)));
    pins = min(pins,length(q-s-0.5*(joint+toe)));
    frame = min(frame,min(rail(q,s+joint,s+top),rail(q,s+lip,s+joint)));
  }
  float back = sling(q-joint,side,top-joint,p_slats);
  float seat = sling(q-joint,side,toe,4.0);
  float cloth = min(back,seat);
  float rim = min(frame-0.053,legs-0.047);
  float d = min(min(rim,cloth),pins-0.064)/p_box;
  vec3 paint = c1*(0.36+0.45*smoothstep(0.014,0.046,legs));
  if (p_cast>0.5) {
    float farEnd = clamp(length(q)*0.32,0.0,1.0);
    paint = mix(c0,c1,0.12+0.35*farEnd)*p_tone;
    float shade = fillw(d,0.055+0.18*farEnd);
    return vec4(paint,shade);
  }
  if (cloth<0.0) paint = back<seat ? c0 : mix(c0,c2,0.34);
  if (frame<0.053) paint = mix(c1*0.52,c2,0.94-0.88*smoothstep(0.014,0.043,frame));
  if (pins<0.064) paint = pins<0.031 ? c2 : c1;
  return vec4(inked(paint,d*6.0),fillw(d,0.05));
}`,
});

export const poolPaving = defineShape({
  name: 'pool-paving',
  about: 'Sunlit paving stones with a narrow coping at the edge of moving water.',
  params: { tiles: 5, phase: 0, water: 0, dusk: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = abs(uv)-vec2(0.80,0.80);
  float d = length(max(b,vec2(0.0)))+min(max(b.x,b.y),0.0)-0.087;
  vec2 grid = vec2(uv.x+0.2*uv.y,uv.y)*0.5*p_tiles;
  vec2 seams = (0.5-abs(fract(grid)-0.5))*2.0/p_tiles;
  float gap = min(seams.x,seams.y);
  vec3 tile = mix(c0,c2,0.32+0.15*uv.y+0.085*hash21(floor(grid)));
  tile = mix(tile,c1,0.20*p_dusk+0.11*(1.0+uv.x));
  float grout = fillw(gap-max(0.009,0.49*PIXEL),0.025);
  tile = mix(tile,c1,0.32*grout);
  if (p_water>0.5) {
    float x = uv.x*14.0;
    float y = uv.y*5.0+0.38*sin(x+p_phase)+0.25*sin(1.8*x-p_phase);
    float line = abs(fract(y*0.45)-0.5);
    float glint = smoothstep(0.0,0.7,sin(0.66*x+1.2*y+p_phase));
    tile = mix(c1,c0,0.50+0.25*sin(y+0.5*x));
    tile = mix(tile,c2,glint*(1.0-smoothstep(0.085,0.17,line)));
    if (uv.y>0.53) tile = mix(c2,c0,0.25+0.5*step(seams.x,0.012));
  }
  return vec4(inked(tile,d*3.0),fillw(d,0.085));
}`,
});
