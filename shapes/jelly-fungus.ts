import { defineShape } from '../core/define.ts';

export const splitBark = defineShape({
  name: 'jelly-split-bark',
  about: 'A chipped strip of bark with long ridges splitting around a knot.',
  params: { grain: 7, phase: 0, knot: 0.36 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y -= 0.09*sin(4.3*q.x+p_phase) - 0.055*sin(8.0*q.x);
  vec2 k = (q-vec2(p_knot,0.43))*vec2(2.6,1.0);
  float r = length(k);
  float warp = vnoise(vec2(q.x*4.0,q.y*9.0)+p_phase)-0.5;
  float v = q.y - k.y*0.83*exp(-r*r*9.0) + 0.086*warp;
  float row = v*p_grain;
  float slice = floor(row);
  float h = hash21(vec2(slice+18.0,p_phase));
  float edge = abs(q.x+0.05*q.y) - 0.79 - 0.12*h + 0.07*warp;
  float d = max(edge,abs(q.y) - 0.79 + 0.17*q.x*q.x + 0.12*warp);
  float f = fract(row);
  float ridges = smoothstep(0.04,0.19,f)*(1.0-smoothstep(0.64,1.0,f));
  float plates = vnoise(vec2(q.x*6.0+3.0*h,12.0*slice+p_phase));
  float fiber = vnoise(vec2(q.x*15.0,132.0*v)+p_phase);
  float split = smoothstep(0.23,0.35,plates+0.22*abs(f-0.5));
  float cut = smoothstep(0.35,0.55,f)*(1.0-smoothstep(0.55,0.62,f));
  float face = ridges*(0.3+0.7*split)*(0.42+0.35*h+0.4*fiber);
  face *= 1.0-cut*(1.0-smoothstep(0.25,0.54,fiber))*0.82;
  float ring = 0.42+0.31*sin(69.0*r+warp*5.0);
  face = mix(face,ring*smoothstep(0.02,0.1,r),1.0-smoothstep(0.16,0.26,r));
  float lip = smoothstep(0.7,0.87,f)*ridges*split;
  // Let broad plates carry distinct pigments; keep the valleys in the darker role.
  float plate = smoothstep(0.34,0.66,0.56*h+0.44*plates);
  vec3 wood = mix(c0,c1,0.08+0.66*plate+0.19*face);
  wood = mix(wood,c2,0.09*face+0.57*lip);
  wood *= (0.18+0.63*face+0.27*lip)*(0.88+q.y*0.17);
  return vec4(inked(wood,d),fillw(d,0.13));
}`,
});

export const jellyRosette = defineShape({
  name: 'jelly-rosette',
  about: 'Overlapping cupped jelly lobes with a rolled translucent lip and curved wet reflections.',
  params: { phase: 0, curl: 0.5, open: 1, gloss: 1, lobes: 6 },
  glsl: `vec4 shape(vec2 uv) {
  float edge = 2.0;
  vec3 paint = c0;
  for (int i=0; i<6; ++i) {
    float j = float(i);
    float hidden = step(p_lobes,j);
    float a = j*2.4+p_phase;
    float width = 0.44+0.065*sin(a*4.3);
    float sprout = smoothstep(0.0,0.6,p_open+0.42-0.13*j);
    vec2 center = vec2(cos(a),sin(a))*(0.37+0.085*sin(7.0*a))*p_open;
    if (i==5) center *= 0.22;
    vec2 b = uv-center;
    float angle = a*0.4+sin(a)*0.41;
    vec2 z = vec2(b.x*cos(angle)-b.y*sin(angle),b.y*cos(angle)+b.x*sin(angle));
    float s = max(0.008,width*sprout);
    z /= s;
    z.y = z.y*1.38 + p_curl*(0.32*sin(3.6*z.x+a)+0.36*z.x*z.x);
    float rad = length(z);
    float d = (rad-0.89)*s + 2.0*hidden;
    float lit = clamp(0.55+(b.y-b.x)*1.25,0.0,1.0);
    float lip = smoothstep(0.38,0.78,rad)*(1.0-smoothstep(0.78,0.9,rad));
    float pit = 1.0-smoothstep(0.04,0.52,rad);
    float band = smoothstep(0.33,0.55,rad)*(1.0-smoothstep(0.56,0.7,rad));
    float glint = smoothstep(0.79,0.99,lit)*band;
    float bead = fillw(length(b-vec2(-0.17,0.3)*s)-s*0.105,0.028);
    vec3 flesh = mix(c1,c0,clamp(0.19+lit*0.37+lip*0.32-pit*0.18,0.0,1.0));
    flesh *= 0.59+0.39*lit+0.16*lip-0.12*pit;
    flesh = mix(flesh,c2,clamp((glint*0.92+bead*0.85+lip*0.14)*p_gloss,0.0,1.0));
    float cover = fillw(d,0.14);
    paint *= 1.0-0.42*(1.0-smoothstep(0.0,0.065,abs(d)));
    paint = mix(paint,flesh,cover);
    edge = min(edge,d);
  }
  return vec4(inked(paint,edge*1.8),fillw(edge,0.22));
}`,
});
