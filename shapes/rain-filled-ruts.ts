import { defineShape } from '../core/define.ts';

// Both passes use the same wheel coordinates, so the water stops at the raised shoulders.
export const rainFilledRut = defineShape({
  name: 'rain-filled-rut',
  about: 'A foreshortened tire print with staggered tread blocks, or the water caught in its hollows.',
  params: { side: 1, span: 0.45, tread: 11, drift: 0.28, grain: 1, water: 0, level: 0, time: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float axis = p_drift*y - p_side*0.125*y + 0.065*(y*y-0.4);
  float scaleX = p_span*(1.0-0.19*y);
  float x = (uv.x-axis)/scaleX;
  float ax = abs(x);
  float road = (y+0.045*y*y)*p_tread*0.5 + p_grain;
  float lug = abs(fract(road-0.43*ax+0.14*step(0.0,x))-0.5);
  float grit = vnoise(vec2(x*4.0,road*3.3)+p_grain)-0.5;
  float bank = vnoise(vec2(sign(x)*3.0+p_grain,road*1.4))-0.5;
  float edge = ax + 0.13*bank + 0.065*grit;
  float endD = abs(y)-0.91 + 0.035*x*x + 0.029*grit + 0.018*bank;
  float shoulder = smoothstep(0.23,0.36,lug);
  if (p_water < 0.5) {
    float d = max((edge-1.0+0.15*shoulder)*scaleX,endD);
    float block = smoothstep(0.13,0.21,lug)*(1.0-smoothstep(0.73,0.84,ax));
    float cut = smoothstep(0.71,0.77,ax)*(1.0-shoulder);
    float seam = 1.0-smoothstep(0.034,0.09,ax);
    vec3 soil = mix(c0,c1,0.28*block+0.14*cut)*(0.25+0.29*block+0.18*cut+0.13*grit-0.1*seam);
    float lip = smoothstep(0.82,0.91,edge)*(1.0-shoulder)*smoothstep(-0.8,0.5,x);
    soil = mix(soil,c2,lip*0.46);
    return vec4(inked(soil,2.4*d),fillw(d,0.16));
  }
  // The deepest pockets flood separately, joining first along the wheel centre.
  float basin = vnoise(vec2(0.8*x+p_grain,road*0.55));
  float depth = 0.76*ax + 0.43*basin + 0.075*grit + 0.15*shoulder;
  float shore = max(depth-p_level,edge-0.76+0.14*shoulder);
  float d = max(shore*scaleX,endD+0.042);
  float wave = 0.5+0.5*sin(36.0*y+1.7*x+9.0*basin+1.2*bank+p_time*3.0);
  float sky = smoothstep(-0.46,0.75,x+0.43*wave+0.53*bank);
  vec3 pool = mix(c1*0.32,c2,0.39+0.53*sky);
  float shine = smoothstep(0.82,0.98,wave)*smoothstep(0.15,0.8,sky);
  float rim = smoothstep(-0.09,-0.025,shore)*(1.0-smoothstep(-0.02,0.0,shore));
  pool = mix(pool,c0,0.68*max(shine,rim));
  return vec4(pool,fillw(d,0.08));
}`,
});
