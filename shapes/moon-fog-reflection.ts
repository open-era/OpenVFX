import { defineShape } from '../core/define.ts';

// The top of the image stays recognisable. Longer troughs split the near limb into rafts of light.
export const lunarMirror = defineShape({
  name: 'lunar-mirror',
  about: 'A reflected full moon with lunar seas distorted by passing wavelets.',
  params: { phase: 0, chop: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float nearSide = 1.0-smoothstep(-0.66,0.33,uv.y);
  float wave = 28.0*uv.y + p_phase + 0.75*sin(7.0*uv.x + 3.0*uv.y + p_phase);
  float swell = sin(wave) + 0.55*sin(53.0*uv.y - p_phase + 1.5*uv.x);
  vec2 q = uv;
  q.x += p_chop*(0.017+0.086*nearSide)*swell;
  q.y += p_chop*0.018*cos(wave);
  float d = length(q) - 0.675;
  float trough = (cos(wave)+1.24 - nearSide*p_chop*0.93)*0.11 + 0.12*(1.0-nearSide);
  float cut = max(d,-trough);
  float rock = vnoise(5.7*q + vec2(3.0,7.0)) + 0.32*vnoise(14.0*q);
  float sea = smoothstep(0.74,0.85,rock) * (1.0-smoothstep(0.46,0.65,length(q)));
  float rim = smoothstep(0.51,0.67,length(q));
  vec3 face = mix(c0,c1,0.42*sea + 0.32*rim + 0.14*nearSide);
  face = mix(face,c2,0.39*sea + 0.48*nearSide*smoothstep(0.52,0.97,-cos(wave)));
  float haze = 0.45*EDGE*halo(max(d,0.0),0.16);
  float body = fillw(cut,0.19);
  return vec4(mix(c1,inked(face,cut*2.6),body),max(body,haze));
}`,
});

export const lunarPath = defineShape({
  name: 'lunar-path',
  about: 'Broken horizontal glints forming a tapering path towards the viewer.',
  params: { phase: 0, bands: 13, chop: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 0.5-0.5*uv.y;
  float y = t*p_bands + 0.18*sin(5.0*uv.x + p_phase + 4.0*t);
  float row = floor(y);
  float h = hash21(vec2(row, PLAY*7.0));
  float centre = (h-0.5)*0.46 + 0.12*p_chop*sin(p_phase+row*4.7);
  float x = uv.x-centre;
  float span = (0.3+0.43*h)*(1.0-0.74*t)*(0.84+0.16*cos(row+p_phase));
  float crest = (fract(y)-0.5)*2.0;
  float w = 0.31+0.26*h+0.09*sin(row*2.2+p_phase);
  float d = (length(vec2(x/span,crest/w))-1.0)*w/p_bands;
  float split = smoothstep(0.18,0.32,vnoise(vec2(uv.x*8.0+sin(p_phase),row*7.0)));
  float mark = fillw(d,0.08)*mix(split,1.0,step(0.47,h));
  float shine = EDGE*0.33*halo(length(vec2(uv.x*1.65,uv.y*0.6+0.1)),0.57);
  vec3 glint = mix(c0,c1,h);
  float edge = max(abs(uv.x),abs(uv.y));
  return vec4(mix(c2,glint,mark),max(shine,mark)*(1.0-smoothstep(0.83,0.96,edge)));
}`,
});

export const lunarVeil = defineShape({
  name: 'lunar-veil',
  about: 'Thin layered tongues of illuminated fog, with gaps between their folds.',
  params: { phase: 0, weight: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(0.26*cos(p_phase),0.15*sin(p_phase));
  float n = vnoise(p*vec2(3.0,5.0)+PLAY*13.0);
  float curl = 0.18*sin(4.3*uv.x+p_phase) + 0.27*(n-0.5);
  float y = uv.y-curl;
  float fold = min(abs(y+0.31)-0.11,abs(y-0.17)-0.16);
  float d = fold + 0.29*uv.x*uv.x + 0.26*(n-0.57) - 0.12*(p_weight-1.0);
  float body = fillw(d,0.28);
  float mist = halo(max(0.0,d),0.29)*(1.0-smoothstep(0.6,0.99,abs(uv.x)));
  float a = EDGE > 0.2 ? mist*(0.33+0.35*n)*p_weight : body;
  return vec4(mix(c0,c1,smoothstep(-0.12,0.42,y+0.2*n)),a);
}`,
});
