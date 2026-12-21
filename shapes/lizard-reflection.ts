import { defineShape } from '../core/define.ts';

export const bankLizard = defineShape({
  name: 'bank-lizard',
  about: 'A curled tail, arched back and gripping toes, sampled again through moving facets of water.',
  params: { mirror: 0, depth: 1, bands: 9, slip: 0.08, phase: 0, breath: 0, gap: 0.18 },
  glsl: `float lizLine(vec2 p, vec2 a, vec2 b, float r, float s) {
  vec2 ab = b-a;
  float t = clamp(dot(p-a,ab)/dot(ab,ab),0.0,1.0);
  return length(p-a-t*ab)-mix(r,s,t);
}
float lizOval(vec2 p, vec2 center, vec2 axes) {
  return (length((p-center)/axes)-1.0)*min(axes.x,axes.y);
}
float lizFoot(vec2 p, vec2 hip, vec2 knee, vec2 ankle) {
  float leg = min(lizLine(p,hip,knee,0.072,0.049),lizLine(p,knee,ankle,0.049,0.028));
  vec2 f = p-ankle;
  float toes = lizLine(f,vec2(0.0),vec2(0.108,-0.018),0.031,0.016);
  toes = min(toes,lizLine(f,vec2(0.0),vec2(0.067,-0.052),0.024,0.013));
  return min(leg,min(toes,lizLine(f,vec2(0.0),vec2(-0.058,-0.037),0.027,0.014)));
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float water = 1.0;
  float sheen = 0.0;
  if (p_mirror > 0.5) {
    float h = -uv.y/p_depth;
    float band = h*p_bands + 0.085*sin(uv.x*8.0+p_phase) + 0.055*sin(uv.x*16.0-p_phase)
      + 0.38*sin(1.3*uv.x-p_phase)*smoothstep(0.0,0.22,h);
    float row = floor(band);
    float wave = sin(row*2.41-p_phase+uv.x*1.6);
    float gust = 0.55+0.45*sin(p_phase+0.3);
    float amp = smoothstep(0.0,0.42,h)*(0.25+gust*0.75);
    p.x += p_slip*amp*(wave+0.32*cos(row*4.1+p_phase*2.0));
    p.y = h+0.016*amp*sin(uv.x*8.0-p_phase+row);
    float gap = p_gap*(0.28+amp*1.45)*(0.8+0.3*wave);
    float edge = min(fract(band),1.0-fract(band));
    water = smoothstep(0.5*gap,0.5*gap+0.035,edge)*step(0.0,h);
    sheen = 0.5+0.5*wave;
  }
  // Breathe from the belly up, keeping every toe on the waterline.
  p.y -= p_breath*smoothstep(0.09,0.48,p.y);
  vec2 q = p-vec2(-0.575,0.338);
  float a = mod(atan(-q.y,q.x)+6.283185,6.283185);
  float r = length(q);
  float tail = abs(r-(0.287-0.031*a))-(0.076-0.0067*a);
  float hook = abs(r-(0.0922-0.031*a))-(0.034-0.011*a);
  tail = min(tail,max(hook,-q.x));
  tail = min(tail,length(q-vec2(0.0,-0.0435))-0.017);
  tail = min(tail,lizLine(p,vec2(-0.292,0.338),vec2(-0.165,0.316),0.079,0.092));
  float body = lizOval(p,vec2(0.077,0.345),vec2(0.388,0.184));
  body = min(body,lizLine(p,vec2(0.273,0.338),vec2(0.521,0.44),0.126,0.114));
  float head = lizLine(p,vec2(0.515,0.463),vec2(0.759,0.422),0.159,0.075);
  head = min(head,lizLine(p,vec2(0.425,0.59),vec2(0.543,0.428),0.045,0.124));
  float hind = lizFoot(p,vec2(-0.115,0.31),vec2(0.012,0.209),vec2(-0.163,0.076));
  float fore = lizFoot(p,vec2(0.365,0.354),vec2(0.266,0.182),vec2(0.45,0.071));
  float legs = min(hind,fore);
  float d = min(min(body,head),min(legs,tail));
  float belly = 1.0-smoothstep(0.243,0.27,p.y-0.12*p.x);
  vec3 col = mix(c0,c1,0.16+0.67*belly);
  if (tail < 0.0 && body > 0.0) col = mix(c0,c1,0.35+0.33*cos(7.0*a));
  if (legs < 0.0) col = mix(c0,c1,smoothstep(0.04,0.25,p.y)*0.78);
  float spots = min(length(p-vec2(-0.128,0.377))-0.043,length(p-vec2(0.048,0.42))-0.056);
  spots = min(spots,length(p-vec2(0.215,0.392))-0.036);
  col = mix(col,c2,fillw(spots,0.06));
  vec2 eye = p-vec2(0.565,0.494);
  col = mix(col,c2,fillw(length(eye)-0.077,0.08));
  col = mix(col,c1,fillw(length(eye-vec2(0.015,-0.004))-0.047,0.045));
  col = mix(col,c2,fillw(length(eye-vec2(0.03,0.01))-0.015,0.018));
  float mouth = lizLine(p,vec2(0.55,0.394),vec2(0.81,0.4),0.011,0.006);
  col = mix(col,c1,fillw(mouth,0.015));
  col = mix(col,c2,sheen*0.23);
  return vec4(inked(col,d*3.1),fillw(d,0.115)*water);
}`,
});

export const pondCrests = defineShape({
  name: 'lizard-pond-crests',
  about: 'Foreshortened expanding rings with broken highlights on the near lip.',
  params: { age: 0.5, width: 0.014, origin: 0, reach: 0.88, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv-vec2(p_origin*(1.0-p_age),-0.045-p_age*0.245);
  p.y *= 3.65;
  float r = mix(0.065,p_reach,p_age);
  float w = p_width*sin(3.141593*p_age);
  float glint = sin(12.0*p.x+5.0*p.y+p_phase)+0.6*cos(21.0*p.x-p_phase);
  float d = abs(length(p)-r)*0.48;
  float lip = smoothstep(-0.69,-0.38,glint);
  float opacity = stroke(d,w*(1.1+0.46*glint))*lip;
  return vec4(mix(c0,c1,smoothstep(-0.2,1.0,glint)),opacity*smoothstep(0.0,0.12,min(p_age,1.0-p_age)));
}`,
});
