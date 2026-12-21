import { defineShape } from '../core/define.ts';

/** A curved flank, unwrapped into a staggered lattice of overlapping plate edges. */
export const cloudScales = defineShape({
  name: 'cloud-scales',
  about: 'Scalloped metallic plates rolling along a sinuous back.',
  params: { bend: 0.19, girth: 0.22, count: 12, slide: 0, turn: 0, shine: 0.5, phase: 0, side: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  if (x*p_side < 0.0) return vec4(0.0);
  float wave = 4.5*x + p_turn;
  float slope = 0.32 + 4.5*p_bend*cos(wave);
  float off = (uv.y-0.32*x-p_bend*sin(wave))/sqrt(1.0+slope*slope);
  float tuck = smoothstep(0.56,0.84,abs(x));
  float radius = p_girth*(1.0-0.24*x*x+0.06*cos(3.0*x+p_turn))*(1.0-0.96*tuck);
  float d = max(abs(off)-radius, abs(x)-0.84);
  float v = clamp(off/radius,-1.0,1.0);
  float row = asin(v)*1.64 + 0.23*sin(wave);
  float col = (x*0.56+0.014*sin(2.0*wave))*p_count-p_slide+0.23*v*v;
  float i = floor(col);
  float a = 2.0*abs(fract(row+0.5*i+0.5)-0.5);
  float b = 1.0-a;
  float lip = 0.72*(1.0-a*a);
  float nextLip = 0.72*(1.0-b*b);
  float q = fract(col);
  float behind = 1.0-step(lip,q);
  float edge = mix(1.0+nextLip-q,lip-q,behind);
  float span = mix(1.0+nextLip-lip,1.0+lip-nextLip,behind);
  float across = mix(b,a,behind);
  float f = edge/span;
  float face = clamp(0.78-0.56*f+0.24*v-0.42*across*across,0.0,1.0);
  float seam = smoothstep(0.01,0.095,edge)*(1.0-smoothstep(0.89,1.0,f));
  float bevel = 1.0-smoothstep(0.035,0.13,abs(edge-0.155));
  float sun = pow(max(0.0,cos(5.0*x-2.4*v-p_phase)),6.0);
  float stripe = 1.0-smoothstep(0.0,0.48,abs(v-0.35));
  vec3 paint = mix(c1*0.44,c0,face*seam);
  paint = mix(paint,c2,bevel*(0.25+0.55*stripe+0.18*v));
  paint = mix(paint,c2,clamp(p_shine*sun*(0.2+0.8*stripe)*(bevel+seam*(1.0-f)),0.0,1.0));
  paint *= 0.67+0.33*sqrt(max(0.0,1.0-v*v));
  return vec4(inked(paint,2.6*d),fillw(d,0.12));
}`,
});

/** Banks overlap the cut ends of the flank and trail off into thin streamers. */
export const highCloud = defineShape({
  name: 'high-cloud', about: 'A bank of wind-sheared cloud with a rolling silver lining.',
  params: { curl: 0, side: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*p_side,uv.y);
  q.x -= 0.14*q.y;
  float roll = 0.045*sin(p_curl);
  float d = length(q-vec2(0.08,0.04))-0.48;
  d = min(d,length(q-vec2(-0.33,0.01+roll))-0.31);
  d = min(d,length(q-vec2(0.46,-0.08-roll))-0.32);
  d = min(d,length((q-vec2(-0.05,-0.24))*vec2(0.63,1.6))-0.44);
  d = min(d,length((q-vec2(-0.37,-0.09))*vec2(0.56,2.25))-0.25);
  d = min(d,length((q-vec2(0.25,-0.57))*vec2(0.37,2.3))-0.18);
  float tuft = vnoise(q*7.0+vec2(roll,0.0)+PLAY*8.0);
  d += 0.055*(tuft-0.5);
  float lightness = smoothstep(-0.53,0.55,q.y+0.25*tuft);
  vec3 col = mix(c1,c0,lightness);
  col = mix(col,c2,0.41*lightness+0.24*smoothstep(-0.1,0.0,d));
  float mist = halo(max(0.0,d),0.095);
  return vec4(inked(col,1.8*d),mix(fillw(d,0.36),mist,0.58*EDGE));
}`,
});

export const scaleStar = defineShape({
  name: 'scale-star', about: 'Four tapered rays around a pin of reflected light.', params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = abs(uv)*vec2(1.36,1.0);
  float d = (sqrt(p.x)+sqrt(p.y)-0.91)*0.54;
  return vec4(mix(c0,c1,smoothstep(0.08,0.52,length(p))),max(fillw(d,0.32),EDGE*halo(length(p),0.5)));
}`,
});
