import { defineShape } from '../core/define.ts';

// The two halves share the same curl. Only the lower half breaks into ripples.
export const fireMirror = defineShape({
  name: 'fire-road-mirror',
  about: 'A forked tongue of fire and its broken, upside-down twin.',
  params: { phase: 0, shimmer: 0.5, clock: 0 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= 1.28;
  float t = p_clock + p_phase;
  float under = 1.0 - step(0.0, uv.y);
  float h = abs(uv.y) * (1.0 + 0.17 * under);
  float wave = sin(55.0*h - t) + 0.45*sin(93.0*h + t*1.6);
  float x = uv.x + under * p_shimmer * wave * (0.1 + 0.24*h);
  x -= h * (0.26*sin(7.0*h-t) + 0.23*sin(t*0.6));
  float tip = 0.85 + 0.08*sin(t*1.3);
  float w = (tip-h) * (0.64 + 0.22*sin(9.0*h-t)) + 0.11*sin(6.0*h);
  float d = max(abs(x)-w, h-tip);
  float curl = abs(x+0.43-0.14*sin(8.0*h+t)) - (0.55-h)*0.48;
  d = min(d, max(curl, h-0.55));
  d = max(d, abs(uv.x)-0.94);
  float hot = 1.0-smoothstep(0.0,0.57,h+abs(x-0.05)*0.72);
  vec3 col = mix(c0,c1,smoothstep(0.0,0.24,-d));
  col = mix(col,c2,hot);
  float a = max(fillw(d,0.36),EDGE*0.44*halo(max(0.0,d),0.22));
  float gap = smoothstep(-0.85,-0.5,wave + 0.55-h);
  a *= mix(1.0,gap,under);
  return vec4(inked(col,d*2.6),a);
}`,
});

export const fireCauseway = defineShape({
  name: 'fire-road-causeway',
  about: 'Two banks of rippled light spreading from flame feet until their reflections meet.',
  params: { front: 0, perspective: 0.16, shimmer: 0.5, clock: 0, rows: 5, trim: 0 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= 1.12;
  float z = (1.0-uv.y)*0.5;
  float w = mix(p_perspective,1.0,z);
  float x = abs(uv.x)/w;
  float row = z*(p_rows-1.0);
  float along = fract(row+0.5)-0.5;
  float t = p_clock;
  float ripple = sin(94.0*z+5.0*uv.x+t) + 0.56*sin(169.0*z-5.0*uv.x-0.65*t);
  float glint = vnoise(vec2(uv.x*6.0+0.35*t,z*56.0-t*0.52));
  float wet = 0.36*ripple + glint;
  float age = p_front-z;
  float reach = smoothstep(-0.06,0.26,age+0.055*wet);
  float inner = 0.92 - 1.12*reach + 0.08*p_shimmer*ripple;
  float outer = 0.96 + 0.022*p_shimmer*ripple;
  float d = max(max(x-outer,inner-x)*w,max(-age-0.045+0.04*abs(along),abs(uv.y)-0.994));
  if (p_trim > 0.5) {
    float edge = abs(x-0.88)-0.026;
    float dash = max(x-0.038,abs(along)-0.24);
    float line = min(edge,dash)*w;
    float dist = max(d,line);
    return vec4(mix(c0,c1,smoothstep(0.12,1.1,wet)),fillw(dist,0.07));
  }
  float fold = abs(along - 0.24*(1.0-x) + 0.12*p_shimmer*ripple);
  float beam = (1.0-smoothstep(0.03,0.43,fold))*smoothstep(0.04,0.96,x);
  float heat = clamp(0.03 + 0.72*beam + 0.32*wet + 0.34*(1.0-reach),0.0,1.0);
  float shadow = smoothstep(0.15,0.52,glint+0.2*ripple);
  vec3 rgb = mix(c0*mix(0.31,1.0,shadow),c1,smoothstep(0.22,0.81,heat));
  rgb = mix(rgb,c2,0.85*smoothstep(0.62,1.04,heat+0.15*wet));
  return vec4(inked(rgb,d*4.0),fillw(d,0.13));
}`,
});
