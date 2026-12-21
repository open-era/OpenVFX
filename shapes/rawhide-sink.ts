import { defineShape } from '../core/define.ts';

export const hideBath = defineShape({
  name: 'hide-bath',
  about: 'A shallow lens of silty water with milky eddies and a broken reflected rim.',
  params: { phase: 0, silt: 1, stir: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float t = p_phase + p_stir * U * 4.0;
    vec2 q = uv;
    q.y += 0.033*sin(9.0*q.x+t) + 0.025*sin(17.0*q.x-1.4*t);
    float r = length(q);
    float d = r - 0.9 + 0.018*sin(15.0*q.y+t);
    vec2 flow = vec2(2.6*q.x, 3.7*q.y) + vec2(0.42*sin(5.0*q.y+t),0.31*cos(6.0*q.x-t));
    float cloud = vnoise(flow + vec2(t*0.32, p_phase)) * 0.66 + 0.34*vnoise(flow*2.1-t*0.16);
    float foam = smoothstep(0.38,0.63,cloud+0.13*(p_silt-1.0));
    vec3 water = mix(c1,c0,0.14+0.68*foam+0.12*q.y);
    water = mix(water,c2,0.54*foam*p_silt*(1.0-smoothstep(0.48,0.91,r)));
    float rim = smoothstep(0.75,0.84,r)*(1.0-smoothstep(0.84,0.89,r));
    water = mix(water,c2,rim*(0.52+0.44*sin(8.0*q.x-3.0*q.y+t)));
    return vec4(inked(water,d),fillw(d,0.28));
  }`,
});

export const sinkingPelt = defineShape({
  name: 'sinking-pelt',
  about: 'A four-lobed stretched skin with a rolled edge, creased grain and a moving wet line.',
  params: { level: 0, phase: 0, fold: 1, depth: 0.3, lean: 0 },
  glsl: `float peltJoin(float a, float b) {
    float h = max(0.105-abs(a-b),0.0);
    return min(a,b)-h*h/0.42;
  }
  float peltLeg(vec2 q, vec2 a, vec2 b) {
    vec2 v = b-a;
    float s = clamp(dot(q-a,v)/dot(v,v),0.0,1.0);
    return length(q-a-s*v)-mix(0.207,0.087,s);
  }
  vec4 shape(vec2 uv) {
    float t = p_phase + U*4.0;
    float above = uv.y + p_level + 0.024*sin(13.0*uv.x+t);
    vec2 q = uv;
    q.x -= p_lean*q.y + 0.038*p_fold*sin(q.y*5.0+t);
    q.y += p_fold*(0.055*sin(5.0*q.x+t)+0.05*cos(8.0*q.x-0.5*t));
    float side = sign(q.x);
    vec2 a = vec2(abs(q.x),q.y);
    float body = length(q*vec2(1.45,0.95))-0.605;
    body = peltJoin(body,length((q-vec2(0.0,0.55))*vec2(1.0,0.84))-0.218);
    body = peltJoin(body,peltLeg(a,vec2(0.24,0.32),vec2(0.69,0.56+0.046*side)));
    body = peltJoin(body,peltLeg(a,vec2(0.235,-0.34),vec2(0.65,-0.71+0.055*side)));
    float grain = vnoise(q*vec2(13.0,19.0)+p_phase);
    body += (grain-0.5)*0.048;
    float wet = 1.0-smoothstep(-0.025,0.0,above);
    float soak = clamp(-above/p_depth,0.0,1.0);
    float d = max(body,-above-p_depth+0.042*sin(9.0*q.x-t));
    float ridge = sin(10.0*q.x+2.3*q.y+1.2*sin(4.0*q.y+t));
    float shade = 0.52+0.25*ridge*p_fold+0.17*q.y+0.24*(grain-0.5);
    vec3 skin = mix(c1,c0,clamp(shade,0.0,1.0));
    skin = mix(skin,c0,0.72*smoothstep(-0.095,-0.05,body));
    skin = mix(skin,c2,wet*(0.44+0.54*soak));
    skin = mix(skin,c0,0.85*(1.0-smoothstep(0.008,0.032,abs(above))));
    return vec4(inked(skin,d),fillw(d,0.22));
  }`,
});
