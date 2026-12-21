import { defineShape } from '../core/define.ts';

export const roast = defineShape({
  name: 'coffee-roast',
  about: 'Espresso surface with a marbled collar of crema and a fine reflected lip.',
  params: { foam: 0.18, phase: 1, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 q = rot2(4.8*r + p_phase) * uv;
  float grain = vnoise(7.0*q) * 0.7 + vnoise(19.0*q) * 0.3;
  float edge = r - 0.86 + p_foam * (0.42 + grain);
  float crema = smoothstep(-0.035, 0.035, edge) * (1.0-smoothstep(0.81,0.854,r));
  float eddy = smoothstep(0.52,0.97,grain) * smoothstep(0.23,0.76,r);
  vec3 brew = mix(c0 * (0.24+0.36*p_tint), c1 * (0.45+0.3*p_tint), 0.24 + eddy);
  vec3 froth = mix(c1 * (0.53+0.35*p_tint), c2, (0.42+0.4*p_tint)*grain*grain);
  vec3 col = mix(brew, froth, max(crema,eddy));
  col = mix(col, mix(c1,c2,0.28+0.24*uv.y), smoothstep(0.847,0.865,r));
  return vec4(inked(col,(r-0.9)*2.5),fillw(r-0.9,0.22));
}`,
});

export const coffeeLight = defineShape({
  name: 'coffee-spreading-light',
  about: 'An off-centre bloom with a scalloped leading edge that stops at the coffee line.',
  params: { front: 0.6, spread: 0.2, offset: 0.2, heat: 1, phase: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 q = uv + vec2(p_offset, -0.09);
  float d = length(q) + 0.072*(vnoise(rot2(3.8*r+p_phase)*uv*6.0)-0.5);
  float w = p_spread;
  float f = d-p_front;
  float pool = 1.0-smoothstep(-w,w,f);
  float hot = halo(d,0.25+0.28*p_front);
  float ridge = halo(abs(f),0.42*w)*(0.52-0.35*uv.y);
  float brightness = p_heat*(0.54*pool + 0.34*hot + 0.38*ridge);
  vec3 col = mix(c0,c1,0.23+0.44*pool);
  col = mix(col,c2,0.45*hot+0.34*ridge);
  float collar = smoothstep(0.48,0.8,r);
  float mask = fillw(r-0.81,0.23);
  if (EDGE < 0.2) {
    mask *= fillw(f + w*(0.75-p_heat),0.35);
    float swirl = vnoise(8.0*rot2(4.8*r+p_phase)*uv);
    col *= (0.38+0.32*p_heat+0.24*ridge)*(1.0-0.42*collar+0.17*swirl);
    return vec4(col,mask*fillw(r-0.72-0.1*(swirl-0.5),0.16));
  }
  return vec4(col,mask*brightness*(1.0-0.48*collar));
}`,
});

export const milkFern = defineShape({
  name: 'coffee-milk-fern',
  about: 'A barista pour of paired milk leaves divided by a single fine pull-through.',
  params: { leaves: 5, curl: 0.2, phase: 0, heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y + 0.05;
  float x = abs(uv.x - p_curl*(y*y-0.08));
  float d = length(vec2(x*1.6,y+0.025))-0.039;
  d = min(d, max(x-0.018,abs(y+0.04)-0.53));
  for(int i=0;i<7;i++) {
    float t = (float(i)+0.5)/p_leaves;
    float reach = 0.14 + 0.27*sin(2.92*t+0.36);
    float s = x/reach;
    float arch = 0.055*s + 0.19*s*s;
    float h = y - (0.25-0.77*t) - arch;
    float band = 0.40/p_leaves * (0.72+0.32*sin(4.0*s));
    float leaf = length(vec2((s-0.51)*1.98, h/band))-1.0;
    if (float(i)<p_leaves) d = min(d, leaf*band);
  }
  vec2 heart = vec2(x-0.076, y-0.396-0.68*x);
  d = min(d,length(heart*vec2(1.12,0.9))-0.107);
  vec3 milk = mix(c0,c1,0.48+0.41*p_heat);
  milk = mix(milk,c2,0.28*vnoise(12.0*uv+p_phase));
  milk *= 1.0+0.65*(1.0-max(milk.r,max(milk.g,milk.b)));
  return vec4(milk,fillw(d,0.09));
}`,
});
