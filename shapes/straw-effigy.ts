import { defineShape } from '../core/define.ts';

// The same bundle distances drive both the standing doll and its cast silhouette.
export const strawEffigy = defineShape({
  name: 'straw-effigy',
  about: 'Tied sheaves with ragged ends, or their soft projection on the ground.',
  params: { cast: 0, blur: 0.12, span: 0.74, tuft: 0.12, lean: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv*1.1;
  if (p_cast > 0.5) v = vec2(uv.x*1.58+0.36,-uv.y*1.18);
  v.x -= p_lean * (v.y + 0.8);
  float side = sign(v.x);
  float x = abs(v.x);
  float y = v.y;
  float leg = x - (0.09 - 0.24*y);
  float arm = y - 0.214 + 0.17*x - side*0.04*x;
  float hand = smoothstep(p_span-0.19,p_span,x);
  float foot = 1.0-smoothstep(-0.79,-0.57,y);
  float crown = smoothstep(0.62,0.82,y);
  float a = arm/(1.0+hand*p_tuft*6.0);
  float b = leg/(1.0+foot*p_tuft*5.0);
  float h = v.x/(1.0+crown*p_tuft*6.0);
  float aw = sin(129.0*a+side*2.0+p_phase)+0.56*sin(208.0*a);
  float bw = sin(134.0*b+p_phase)+0.61*sin(222.0*b+side);
  float hw = sin(124.0*h+1.2)+0.7*cos(214.0*h+p_phase);
  if (p_cast > 0.5) {
    aw *= 0.14;
    bw *= 0.14;
    hw *= 0.14;
  }
  float arms = max(abs(a)-0.092-0.009*aw,max(0.06-x,x-p_span-0.39*p_tuft*aw));
  float legs = max(abs(b)-0.092-0.008*bw,max(y+0.105,-0.77-y-0.34*p_tuft*bw));
  float trunk = max(abs(y-0.032)-0.227,x-0.129-0.068*abs(sin(8.0*y+0.4)));
  float head = length(vec2(v.x, (y-0.501)*0.88))-0.189;
  float sprig = max(abs(h)-0.077-0.012*hw,max(0.61-y,y-0.802-0.35*p_tuft*hw));
  float neck = max(x-0.097,abs(y-0.318)-0.087);
  float d = min(min(arms,legs),min(min(trunk,neck),min(head,sprig)));
  if (p_cast > 0.5) {
    float r = p_blur*(0.72+0.34*y);
    float mist = vnoise(v*5.0+vec2(p_phase,U*1.5));
    float edge = d+r*(mist-0.5)*0.62;
    float haze = 1.0-smoothstep(-0.72*r,1.12*r,edge);
    float body = 1.0-smoothstep(-0.04,0.045,edge);
    float density = mix(0.14*body+0.83*haze,fillw(edge-0.22*r,0.2),1.0-smoothstep(0.12,0.3,EDGE));
    vec3 penumbra = mix(c1,c2,0.19+mist*0.32);
    return vec4(mix(c0,penumbra,0.12+0.88*smoothstep(-0.12,0.048,edge)),density);
  }
  // The fibres follow each sheaf; the transverse cord covers the cut ends.
  float along = v.x*(1.0+0.17*sin(y*9.0));
  if (d == arms) along = a+0.009*sin(8.0*x);
  if (d == legs) along = b;
  if (d == sprig) along = h;
  if (d == head) along = v.x*(1.0+7.0*(y-0.5)*(y-0.5));
  float reed = sin(125.0*along+0.45*sin(24.0*y)+p_phase);
  float sheen = smoothstep(-0.45,0.9,reed)*0.55+0.32*smoothstep(-0.04,0.055,-along);
  vec3 straw = mix(c1,c0,0.38+sheen*0.62);
  straw = mix(straw,c2,0.58*smoothstep(0.65,1.0,reed));
  float cord = min(abs(y+0.051)-0.047,abs(y-0.311)-0.029);
  cord = min(cord,abs(y-0.685)-0.021);
  if (y < -0.42) cord = min(cord,abs(y+0.578)-0.034);
  if (x > 0.3 && y > -0.12) cord = abs(x-p_span+0.17)-0.036;
  float lace = max(x-0.172,abs(abs(y-0.119)-0.64*x)-0.017);
  float tie = min(lace,cord);
  vec3 twine = mix(c1,c2,0.84-0.38*smoothstep(-0.02,0.0,tie));
  vec3 rgb = mix(straw,twine,fillw(tie,0.065));
  float eyes = length(vec2(x-0.079,y-0.506))-0.028;
  rgb = mix(rgb,c1*0.3,fillw(eyes,0.05));
  return vec4(inked(rgb,d*2.6),fillw(d,0.18));
}`,
});
