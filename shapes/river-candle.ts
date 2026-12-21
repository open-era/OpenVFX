import { defineShape } from '../core/define.ts';

// All four drawings pivot on the waterline, including during the release.
export const riverWax = defineShape({
  name: 'river-wax',
  about: 'A squat floating wax pillar with a scalloped lip, running wax and a bent wick.',
  params: { height: 0.62, width: 0.41, glaze: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / p_width;
  float y = uv.y;
  float cap = length(vec2(x, (y-p_height)/0.105))-1.0;
  float foot = -0.015 - 0.128*sqrt(max(0.0,1.0-x*x));
  float body = max((abs(x)-1.0)*p_width, max(foot-y,y-p_height));
  float d = min(body,cap*0.105);
  float rim = p_height - 0.085*sqrt(max(0.0,1.0-x*x));
  float drips = max(0.19*exp(-75.0*(x+0.47)*(x+0.47)),0.11*exp(-43.0*(x-0.26)*(x-0.26)));
  vec3 wax = mix(c1,c0,0.32+0.58*smoothstep(-0.1,p_height,y)-0.24*x);
  wax = mix(wax,c2,0.52*exp(-59.0*(x+0.68)*(x+0.68)));
  wax = mix(wax,c2,0.82*fillw(rim-y-drips,0.12));
  wax = mix(wax,c0,0.85*fillw(cap*0.1+0.033,0.09));
  float wick = max(abs(uv.x+0.018*sin(15.0*(y-p_height)))-max(0.033,PIXEL*0.55),abs(y-p_height-0.069)-0.109);
  vec3 rgb = mix(wax,c1,fillw(wick,0.05));
  d = min(d,wick);
  float glaze = max(smoothstep(-0.16,p_height-0.11,y),0.66*exp(-59.0*(x+0.68)*(x+0.68)));
  glaze = max(glaze,0.48 + 0.36*smoothstep(0.0,0.95,x));
  return vec4(inked(rgb,d*1.65),fillw(d,0.23)*mix(1.0,glaze,p_glaze));
}`,
});

export const riverFlame = defineShape({
  name: 'river-flame',
  about: 'A curved taper of fire with a white-hot tongue licking up from the wick.',
  params: { base: 0.4, length: 0.35, lean: 0, width: 0.11 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (uv.y-p_base)/p_length;
  float s = clamp(t,0.0,1.0);
  float x = uv.x + 0.011 - p_lean*s*(1.6*s-0.6);
  float r = p_width*2.05*sqrt(s)*(1.0-s)*(1.32-0.41*s);
  float d = max(abs(x)-r, max(-t,t-1.0)*p_length);
  float heart = length(vec2((x+0.12*r)/(0.51*p_width), (t-0.285)/0.26))-1.0;
  vec3 hot = mix(c0,c1,smoothstep(0.1,1.0,s));
  hot = mix(hot,c2,fillw(heart*p_width,0.085));
  float aura = halo(length(vec2(uv.x,uv.y-p_base-0.35*p_length)),p_width*3.8);
  return vec4(inked(hot,d*2.5),max(fillw(d,0.12),0.44*EDGE*aura));
}`,
});

export const riverWake = defineShape({
  name: 'river-wake',
  about: 'Open elliptical wave fronts with longer crests on the downstream side.',
  params: { phase: 0, motion: 1, count: 3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,uv.y*3.55);
  float a = atan(q.y,q.x+0.00001);
  float r = length(q);
  float tick = p_phase + 6.2831853*U*2.0;
  float wave = r+0.027*sin(a*4.0+tick)*p_motion + 0.06*q.x;
  float n = (wave-0.30)*(p_count/0.64) - 0.31*sin(tick)*p_motion;
  float band = abs(fract(n+0.5)-0.5)*0.64/p_count;
  float shine = 0.5+0.5*sin(3.0*a+floor(n+0.5)*3.7+1.3*sin(tick)*p_motion);
  float thick = (0.021+0.043*shine)*(1.24-r*0.62);
  float d = max(max(0.20-r,r-0.94),band-max(PIXEL*1.3,thick));
  d = max(d,0.06*(0.32-shine));
  vec3 water = mix(c1,c0,shine*0.72);
  water = mix(water,c2,smoothstep(0.90,1.0,shine)*0.67);
  return vec4(water,fillw(d,0.052));
}`,
});

export const riverMirror = defineShape({
  name: 'river-mirror',
  about: 'An inverted candle cut into glints by moving bands of water.',
  params: { phase: 0, motion: 1, span: 0.78, lean: 0, width: 0.25, seam: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float t = -uv.y/p_span;
  float tick = p_phase + 6.2831853*U*2.0;
  float chop = sin(19.0*uv.x+5.7*t+1.6*sin(tick)*p_motion+p_phase);
  float row = t*9.0 + 0.34*sin(tick)*p_motion + 0.12*chop + 0.06*sin(37.0*uv.x+15.0*t);
  float j = floor(row);
  float ripple = sin(7.4*j+tick)*p_motion;
  float off = sin(j*41.0+0.7*ripple+p_phase);
  float flame = smoothstep(p_seam-0.09,p_seam+0.1,t);
  float shift = (0.036+0.065*t)*off + 0.05*ripple*t + p_lean*flame;
  float x = uv.x-shift;
  float w = p_width*(1.02+0.26*off-0.54*flame)*(1.0-smoothstep(0.80,1.04,t));
  float line = abs(fract(row)-0.5) - (0.39-0.13*t) + 0.18*pow(abs(x)/max(w,0.006),2.0);
  float d = max(line*p_span*0.11,abs(x)-w);
  float breakUp = sin(31.0*x+5.0*j+p_phase+0.75*ripple);
  d = max(d,0.045*(breakUp-0.73)-0.07*max(0.0,0.10-abs(x)));
  d = max(d,max(0.075-t,t-1.0)*p_span);
  vec3 col = mix(c1,c0,flame);
  col = mix(col,c2,(0.38+0.36*flame)*(1.0-smoothstep(0.0,0.7*p_width,abs(x))));
  return vec4(col,fillw(d,0.06));
}`,
});
