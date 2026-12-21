import { defineShape } from '../core/define.ts';

// The foot and neck share a horizontal coordinate. Solve for the nearest
// string there so that both ends stay pinned as the sounding board narrows.
export const lagoonHarp = defineShape({
  name: 'lagoon-harp',
  about: 'A scroll-headed harp rising through a fixed waterline, with a travelling pluck.',
  params: { lift: 1, strings: 8, weight: 1, pluck: 0, phase: 0 },
  glsl: `float neckY(float x) {
  float t = clamp((x + 0.56) / 1.24, 0.0, 1.0);
  return 1.67 - 0.38*t + 0.105*sin(6.28318*t + 0.28);
}
float boardY(float x) {
  float t = (x + 0.53) / 1.21;
  return 0.12 + 1.17*t - 0.19*t*(1.0-t);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y + 1.0);
  float water = q.y - 0.045 - 0.018*sin(14.0*q.x + p_phase);
  q.y += 1.94*(1.0-p_lift);
  float w = p_weight;
  float post = abs(q.x+0.56+0.056*sin(1.9*q.y));
  float column = max(post - 0.069*w, abs(q.y-0.9)-0.79);
  float neck = max(abs(q.y-neckY(q.x))*0.86-0.083*w, abs(q.x-0.06)-0.65);
  float side = (q.y-boardY(q.x))*0.71;
  float board = max(abs(side)-(0.112-0.063*q.x)*w, abs(q.x-0.06)-0.66);
  float base = max(abs(q.x+0.45)-0.33, abs(q.y-0.11)-0.085*w);
  vec2 scroll = q-vec2(-0.56,1.69);
  float crown = length(scroll)-0.16*w;
  float tip = length(q-vec2(0.665,1.31))-0.099*w;
  float body = min(min(column,neck),min(min(board,base),min(crown,tip)));
  float pitch = 0.89/(p_strings-1.0);
  float id = clamp(floor((q.x+0.427)/pitch+0.5),0.0,p_strings-1.0);
  float x = id*pitch-0.427;
  float a = boardY(x);
  float b = neckY(x);
  float along = clamp((q.y-a)/(b-a),0.0,1.0);
  float note = exp(-55.0*pow(abs(p_pluck-id/(p_strings-1.0)),2.0));
  float bend = note*0.022*sin(3.14159*along)*sin(p_phase*3.0);
  float wire = max(abs(q.x-x-bend)-max(0.023*w+0.009*note,0.51*PIXEL),max(a-q.y,q.y-b));
  float peg = length(q-vec2(x,b))-0.026*w;
  float inset = abs(length(scroll)-0.092*w)-0.021*w;
  float inlay = min(min(peg,inset),max(abs(side-0.028)-0.014,abs(q.x-0.04)-0.5));
  float ridge = max(abs(post-0.025)-0.012,abs(q.y-0.89)-0.56);
  float collar = max(abs(q.x+0.59)-0.11*w,abs(abs(q.y-0.87)-0.58)-0.034);
  float edge = min(body,collar);
  vec3 frame = mix(c1,c0,smoothstep(-0.035,0.025,side)*0.46+0.43);
  frame = mix(frame,c1,fillw(min(collar,inset),0.1));
  frame = mix(frame,c2,fillw(min(ridge,inlay),0.05));
  vec3 col = mix(mix(c1,c2,0.55+0.45*note),inked(frame,edge*2.8),fillw(edge,0.12));
  float d = max(min(edge,wire),-water);
  return vec4(col,fillw(d,0.055));
}`,
});

export const lagoonMoon = defineShape({
  name: 'lagoon-moon',
  about: 'A sliver of moonlight with two pointed horns and a luminous inner lip.',
  params: { phase: 0.45 },
  glsl: `vec4 shape(vec2 uv) {
  float rim = length(uv)-0.82;
  float cut = length(uv-vec2(p_phase,0.32))-0.76;
  float d = max(rim,-cut);
  vec3 col = mix(c0,c1,smoothstep(-0.31,-0.015,d));
  return vec4(inked(col,d),fillw(d,0.36));
}`,
});

export const lagoonSurface = defineShape({
  name: 'lagoon-surface',
  about: 'Broken elliptical waves around a fluted path of reflected moonlight.',
  params: { phase: 0, reach: 1, chop: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float wave = sin(uv.x*12.0+p_phase+uv.y*4.0);
  vec2 q = vec2(uv.x,uv.y+p_chop*(0.43*wave+0.28*sin(uv.x*23.0-p_phase)));
  float r = length(q);
  float pool = r - 0.64*p_reach;
  float crest = 1.0;
  for (int i=0; i<3; i++) {
    float t = fract(p_phase*0.068+float(i)/3.0);
    float radius = (0.13+0.79*t)*p_reach;
    float gate = sin(q.x*9.0-q.y*4.0+float(i)*4.0+p_phase*0.4);
    float width = (0.035+0.045*(1.0-t))*sin(3.14159*t);
    crest = min(crest,max(abs(r-radius)-width,0.21*(-0.52-gate)));
  }
  float row = floor(q.y*5.0+0.5);
  float line = abs(q.y*5.0-row)*0.2;
  float dx = q.x-0.39-0.08*sin(4.3*row+p_phase);
  float ray = max(line-0.035,abs(dx)-(0.16+0.075*sin(7.0*row-p_phase)));
  float sheen = max(ray,pool+0.02);
  vec3 lake = mix(c0,c1,0.17+0.32*smoothstep(-0.7,0.7,q.y)+0.12*wave);
  vec3 col = mix(inked(lake,pool*3.0),c1,fillw(crest,0.1));
  col = mix(col,c2,fillw(min(sheen,crest+0.022),0.07));
  return vec4(col,fillw(min(pool,crest),0.1));
}`,
});
