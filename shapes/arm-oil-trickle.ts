import { defineShape } from '../core/define.ts';

// In elbow coordinates the tracks narrow with the arm, even when the arm is hidden.
const surface = `
float spanAt(float y) {
  return 0.154 + 0.112 * (1.0 - smoothstep(-0.53,0.28,y)) + 0.024 * smoothstep(0.26,0.46,y);
}
float axisAt(float y) { return 0.023 * sin(5.3*y) - 0.026 * smoothstep(0.37,0.65,y); }
`;

export const oiledArm = defineShape({
  name: 'oiled-arm', about: 'A tapered forearm, wrist tendons, thumb and relaxed fingers.', params: { phase: 0 },
  glsl: `${surface}
float digit(vec2 p, vec2 a, vec2 b, float r) {
  vec2 v = b-a;
  float h = clamp(dot(p-a,v)/dot(v,v),0.0,1.0);
  return length(p-a-v*h) - r*(1.0-0.24*h);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x*0.36,-uv.y);
  float y = p.y;
  float x = p.x-axisAt(y);
  float w = spanAt(y);
  float fore = length(vec2(x, min(0.0,y+0.67))) - w;
  fore = max(fore, y-0.45);
  float palm = length(vec2(x,(y-0.48)*0.81)) - 0.18;
  float d = min(fore,palm);
  float thumb = min(digit(p,vec2(-0.083,0.408),vec2(-0.213,0.55),0.078),
                    digit(p,vec2(-0.213,0.55),vec2(-0.252,0.676),0.061));
  d = min(d,thumb);
  d = min(d,digit(p,vec2(-0.128,0.57),vec2(-0.194,0.873),0.055));
  d = min(d,digit(p,vec2(-0.044,0.58),vec2(-0.075,0.919),0.055));
  d = min(d,digit(p,vec2(0.036,0.566),vec2(0.043,0.877),0.051));
  d = min(d,digit(p,vec2(0.104,0.537),vec2(0.149,0.798),0.046));
  float side = x/w;
  float lit = clamp(0.89 - 0.53*abs(side+0.24) - 0.17*smoothstep(0.3,0.96,y),0.0,1.0);
  float muscle = smoothstep(0.05,0.42,side) * (1.0-smoothstep(0.42,0.62,side)) * (1.0-smoothstep(-0.58,0.26,y));
  float fold = abs(y-0.313-0.038*side*side-0.012*side);
  lit += 0.13*muscle - 0.19*fillw(fold-0.005,0.01) - 0.23*smoothstep(-0.045,0.0,d);
  lit += 0.025*sin(p_phase+side*15.0+y*4.0);
  if (EDGE < 0.2) lit = floor(lit * 4.0 + 0.5)*0.25;
  vec3 skin = mix(c1,c0,clamp(lit,0.0,1.0));
  skin = mix(skin,c2,0.32*(1.0-smoothstep(0.008,0.05,abs(d+0.023))));
  return vec4(inked(skin,d*3.6),fillw(d,0.08));
}`,
});

const wet = { phase: 0, time: 0, gloss: 0.78, spread: 0.63, reach: 1.03, pull: 1, reverse: 1, flow: 1 };
const travel = `${surface}
float course(float y) { return (y+0.155)*p_reverse-0.155; }
float advanceOil(float offset) {
  float t = clamp((p_time*p_flow*p_pull-offset)*1.34,0.0,1.0);
  return t*t*(2.36-1.36*t);
}
`;

export const oilFilm = defineShape({
  name: 'arm-oil-film', about: 'A thin continuous slick with a broken reflection and flecks of surface oil.', params: wet,
  glsl: `${travel}
vec4 shape(vec2 uv) {
  float y = -uv.y;
  float h = course(y);
  float x = uv.x*0.36-axisAt(y);
  float w = spanAt(y);
  float head = -0.42 + 0.68*p_reach*advanceOil(0.0);
  float s = (h+0.68)/max(0.01,head+0.68);
  float edge = 0.86 + 0.093*sin(18.0*h+p_phase) + 0.05*sin(42.0*h);
  float radius = w*p_spread*edge*sqrt(max(0.0,4.0*s*(1.0-s)));
  float film = max(abs(x+0.027)-radius,max(-0.68-h,h-head));
  float gleam = sin(17.0*h+3.0*x-8.0*p_time+p_phase);
  float strip = abs(x+0.39*w+0.017*sin(h*12.0+p_phase))-0.009-0.008*gleam;
  vec3 rgb = mix(c0,c1,0.48+0.29*gleam);
  rgb = mix(rgb,c2,p_gloss*fillw(strip,0.022));
  float ribbon = abs(x+0.044+0.025*sin(12.0*h+p_phase))-(0.19+0.18*gleam)*radius;
  float alpha = fillw(max(film,ribbon),0.024)*(EDGE < 0.2 ? 1.0 : 0.29+0.29*p_gloss);
  for (int i=0;i<6;i++) {
    float f = float(i);
    float k = -0.565+0.148*f+0.024*sin(f+p_phase);
    float a = course(k);
    float b = spanAt(a)*(0.68+0.13*sin(3.1*f+p_phase))*(mod(f,2.0)*2.0-1.0);
    vec2 q = vec2(x-b,(h-k)*0.88);
    float r = 0.017+0.006*cos(4.0*f+p_phase);
    float bead = fillw(length(q)-r,0.025);
    float dotLight = fillw(length(q+vec2(0.32,0.34)*r)-0.43*r,0.01);
    rgb = mix(rgb,mix(c1,c2,dotLight*p_gloss),bead);
    alpha = max(alpha,bead);
  }
  return vec4(rgb,alpha);
}`,
});

export const oilRuns = defineShape({
  name: 'skin-oil-runs', about: 'Curved menisci gather in pear-shaped beads with travelling specular slivers.',
  params: { ...wet, drift: 0, bend: 0.018, width: 1, count: 4 }, thin: '',
  glsl: `${travel}
vec4 shape(vec2 uv) {
  float y = -uv.y;
  float h = course(y);
  float x = uv.x*0.36-axisAt(y);
  float nearest = 1.0;
  vec3 rgb = c0;
  for (int i=0;i<6;i++) {
    float f = float(i);
    if (f < p_count) {
      float lane = 2.0*f/(p_count-1.0)-1.0;
      float phase = p_phase+f*2.41;
      float top = -0.666+0.062*sin(phase);
      float t = advanceOil(0.065+0.062*cos(phase));
      float head = min(0.54,top + 0.118 + p_reach*(0.92-0.23*abs(lane)+0.08*sin(phase*2.0))*t);
      float tail = top + smoothstep(0.46,0.98,t)*(0.08+0.056*sin(phase));
      float k = clamp(h,tail,head);
      float wiggle = sin(k*11.0+phase)+0.34*sin(26.0*k+phase);
      float span = spanAt(course(k));
      float w = p_width*(0.015+0.003*cos(phase))*(1.0-0.09*max(0.0,p_count-4.0));
      float r = w*(2.1+0.68*t+0.18*sin(phase));
      float room = span - r - 0.009;
      float center = lane*span*p_spread + p_bend*wiggle + p_drift*(k-top);
      float dx = x-clamp(center,-room,room);
      float neck = 1.0-smoothstep(0.0,0.12,head-k);
      float body = w*(0.8+0.23*sin(k*27.0+phase)+0.43*cos(phase+14.0*k)) + (r-w)*neck*neck;
      float tube = length(vec2(dx,h-k))-body;
      vec2 q = vec2(dx,(h-head)*0.82);
      float bead = length(q)-r;
      float d = min(tube,bead);
      if (d < nearest) {
        nearest = d;
        float thick = max(body,sqrt(max(0.0,r*r-q.y*q.y)));
        float across = dx/max(thick,0.002);
        float reflection = 0.5+0.5*sin(19.0*k+phase-11.0*p_time);
        float line = fillw(abs(dx+0.38*thick)-0.3*w,0.012)*smoothstep(0.23,0.8,reflection);
        float lens = fillw(length((q+r*vec2(0.31,0.38))*vec2(1.2,0.85))-0.35*r,0.018);
        float rim = fillw(abs(length(q)-0.75*r)-0.1*r,0.009)*smoothstep(0.14*r,0.58*r,q.y);
        float shade = clamp(0.6-0.32*across+0.14*reflection,0.0,1.0);
        rgb = mix(c1*0.46,c0,shade*smoothstep(0.0,0.74,-d/w));
        rgb = mix(rgb,c2,min(1.0,1.34*p_gloss)*max(max(line,lens),rim));
      }
    }
  }
  return vec4(rgb,fillw(nearest,0.025));
}`,
});
