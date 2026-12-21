import { defineShape } from '../core/define.ts';

// The rock, the snow and its wet lip share one crest and one moving boundary.
export const ridgeThaw = defineShape({
  name: 'ridge-thaw',
  about: 'A fractured ledge with a receding cornice and rounded tongues of wet snow.',
  params: { layer: 0, count: 6, phase: 0, depth: 0.2, bank: 0.25, slope: 0.12, melt: 0, rim: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y;
    float crest = 0.34 - 0.36*abs(x+0.19) + p_slope*x + 0.042*sin(8.0*x+p_phase);
    float cell = (x+0.91)*p_count/1.82;
    float local = fract(cell)*2.0-1.0;
    float index = floor(cell);
    float bowl = sqrt(max(0.0, 1.0-local*local));
    float weight = 0.86 + 0.14*sin(index*4.1+p_phase);
    float thaw = clamp(p_melt + 0.13*x*sin(p_melt*3.14159), 0.0, 1.0);
    float lip = crest - p_bank*(1.0-0.92*thaw) - p_depth*bowl*weight*(1.0-thaw*thaw);
    float cap = crest + (0.09+0.022*cos(13.0*x+p_phase))*(1.0-thaw);
    float edge = abs(x)-0.91;
    float top = y-cap;
    float base = lip-y;
    float snow = max(max(top,base),edge+0.027*thaw);
    if (p_layer < 0.5) {
      float v = y-crest;
      float fault = x - 0.31*v + 0.05*sin(8.0*x+p_phase);
      float level = fract(5.7*fault+0.14*sin(fault*21.0));
      float chip = abs(fract(3.5*fault+0.3)*2.0-1.0);
      float foot = -0.61+0.33*abs(x)+0.13*chip+0.04*sin(15.0*x+p_phase);
      float rock = max(max(v,foot-y),edge+0.03-0.18*v+0.035*chip);
      float plane = level + 0.52*v - 0.31*chip;
      float seam = 0.48*x + 0.17*abs(sin(9.0*x+p_phase)) - y;
      float face = 0.08+0.28*step(0.34,plane)+0.18*chip+0.13*step(0.23,seam);
      vec3 stone = mix(c0,c1,face);
      stone = mix(stone,c2,0.39*step(0.66,plane)*smoothstep(-0.55,-0.13,v));
      stone *= (0.46+0.35*smoothstep(-0.6,0.0,v))*(1.0-0.31*step(0.4,seam+0.32*level));
      stone *= 1.0-0.46*fillw(y-lip-0.02,0.1)*smoothstep(-0.12,0.0,y-lip)*(1.0-thaw);
      return vec4(inked(stone,rock),fillw(rock,0.12));
    }
    if (p_layer < 1.5) {
      float face = (y-lip)/max(0.01,cap-lip);
      float drift = 0.46+0.08*sin(9.0*x+p_phase)+0.1*local*bowl;
      vec3 powder = mix(c1,c0,smoothstep(drift-0.08,drift+0.09,face));
      powder = mix(powder,c2,0.85*(1.0-smoothstep(0.14,0.31,face)));
      powder = mix(powder,c0,0.65*fillw(abs(top+0.041)-0.013,0.025));
      return vec4(inked(powder,1.8*snow),fillw(snow,0.08));
    }
    float width = p_rim*(1.0-0.79*thaw)*(0.7+0.3*bowl);
    float wet = max(max(abs(base)-width*0.5,top),edge+0.028*thaw);
    vec3 water = mix(c1,c0,smoothstep(-width*0.35,width*0.42,base));
    float shine = fillw(abs(local+0.38-0.14*sin(10.0*thaw+index))-0.16,0.25);
    water = mix(water,c2,shine*0.9);
    return vec4(water,fillw(wet,0.045));
  }`,
});
