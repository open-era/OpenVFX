import { defineShape } from '../core/define.ts';

// The front generatrix of the cup projects lower than its sides by the depth
// of the circular section. Use the same curve for the drink line and the foot.
export const tumbler = defineShape({
  name: 'puncture-tumbler',
  about: 'Tapered drink cup with a rolled foot, ice-cold highlights and pearls at the bottom.',
  params: { surge: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y - 0.80;
  float radius = 0.86 + 0.15*y;
  float x = uv.x / max(radius,0.45);
  float z = sqrt(max(0.0,1.0-x*x));
  float h = y + z * radius * 0.32;
  float side = abs(uv.x)-radius;
  float d = max(side,max(h,-1.39-h));
  float level = h + 0.42 + p_surge*sin(5.0*x+p_phase);
  vec3 col = mix(c1,c0,0.18+0.78*z-0.14*x);
  col = mix(col,c2,0.75*smoothstep(-0.01,0.015,level));
  col = mix(col,c1,0.8*stroke(level,0.035));
  col = mix(col,c1,0.85*stroke(h+1.30,0.056));
  for(int i=0;i<6;i++) {
    float k = float(i);
    vec2 ball = vec2(uv.x-(k-2.5)*0.196,h+1.13-0.047*sin(k*4.0+p_phase));
    float b = length(ball)-0.094;
    col = mix(col,c1*0.56,fillw(b,0.11));
    col = mix(col,c2,fillw(length(ball-vec2(-0.028,0.036))-0.021,0.035));
  }
  float gloss = stroke(x+0.66,0.103)*fillw(abs(h+0.66)-0.39,0.15);
  gloss += stroke(x-0.85,0.036)*fillw(abs(h+0.78)-0.45,0.15);
  col = mix(col,c2,0.87*gloss);
  return vec4(inked(col,d),fillw(d,0.24));
}`,
});

export const tautLid = defineShape({
  name: 'puncture-lid',
  about: 'A heat-sealed rim around film that stretches down to a point then whips level again.',
  params: { dent: 0, phase: 0, wave: 0, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,uv.y*1.42);
  float r = length(q);
  float d = (r-0.925)*0.78;
  // Invert the centre displacement of a conical depression, pinning the rim.
  vec2 sheet = q + vec2(p_offset,p_dent) * (1.0-smoothstep(0.68,0.87,r));
  float rho = length(sheet);
  float a = atan(sheet.y,sheet.x+0.00001);
  float crease = cos(9.0*a+p_phase+0.6*sin(5.0*a));
  float wedge = 0.5+0.5*sin(2.0*a+0.6);
  vec3 col = mix(c0,c2,0.23+0.36*wedge+0.13*q.x);
  col = mix(col,c1,clamp(p_dent*1.7*(1.0-smoothstep(0.06,0.77,rho))*(1.08+0.5*crease),0.0,0.96));
  col = mix(col,c2,stroke(rho-p_wave,0.052)*smoothstep(0.0,0.18,p_wave)*(1.0-smoothstep(0.55,0.8,p_wave)));
  col = mix(col,c1,0.88*stroke(r-0.766,0.046));
  col = mix(col,c2,stroke(r-0.836,0.071));
  col = mix(col,c1,0.75*smoothstep(0.86,0.89,r));
  return vec4(inked(col,1.5*d),fillw(d,0.25));
}`,
});

export const drinkingTube = defineShape({
  name: 'puncture-drinking-tube',
  about: 'Open hollow straw with spiral bands, a bevelled point and a cut at the seal plane.',
  params: { radius: 0.09, slope: 0.24, tip: 0.3, foot: 0.3, length: 1.22, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y*1.04+0.71;
  float x = uv.x*0.72-p_slope*y;
  float w = p_radius;
  float z = sqrt(max(0.0,w*w-x*x));
  float cap = y-p_tip-p_length;
  float cut = max(p_tip+0.67*(x+w),p_foot-0.32*z);
  float wall = max(abs(x)-w,max(cap,cut-y));
  float mouth = (length(vec2(x,cap*2.8))-w)*0.56;
  float d = min(wall,mouth);
  float band = fract(4.1*(cap-0.62*x+0.19*z)+p_phase);
  vec3 col = mix(c0,c2,fillw(abs(band-0.5)-0.222,0.11));
  col *= 0.68+0.32*z/w;
  col = mix(col,c2,0.6*stroke(x+0.52*w,0.018));
  col = mix(col,c2,fillw(mouth,0.055));
  col = mix(col,c1*0.45,fillw(mouth+0.016,0.029));
  return vec4(inked(col,2.8*d),fillw(d,0.059));
}`,
});

export const splitFilm = defineShape({
  name: 'puncture-split-film',
  about: 'A star-shaped slit with alternating light and shadow on folded tabs of foil.',
  params: { phase: 0, lift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,uv.y*1.36);
  float a = atan(q.y,q.x+0.00001);
  float t = 7.0*a+p_phase+0.48*sin(3.0*a);
  float fold = pow(0.5+0.5*cos(t),3.0);
  float edge = 0.38+(0.31+0.17*p_lift)*fold;
  float d = length(q)-edge;
  vec3 tab = mix(c0,c2,smoothstep(-0.1,0.1,sin(t)));
  vec3 col = mix(c1*0.38,tab,smoothstep(0.28,0.35,length(q)));
  return vec4(inked(col,d*1.6),fillw(d,0.18));
}`,
});
