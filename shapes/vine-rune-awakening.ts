import { defineShape } from '../core/define.ts';

// Use the same cut for the recessed groove and for the rising line of sap.
export const vineStone = defineShape({
  name: 'vine-stone',
  about: 'A clipped stone, a forked incision and its luminous inlay, fed from the foot.',
  params: { rune: 0, charge: 0, layer: 0, cut: 0.07 },
  glsl: `float incision(vec2 q, vec2 a, vec2 b) {
  vec2 v = b-a;
  return length(q-a-v*clamp(dot(q-a,v)/dot(v,v),0.0,1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x),uv.y);
  float grain = vnoise(uv*6.0 + SEED*7.0);
  float rim = max(max(q.x-0.69, abs(q.y)-0.88), (q.x+abs(q.y)-1.21)*0.707);
  rim += 0.045*(grain-0.5) + uv.x*0.036 - uv.y*0.04;
  float d = incision(q, vec2(0,-0.71), vec2(0,0.05));
  if (p_rune < 0.5) {
    d = min(d,incision(q,vec2(0,0.05),vec2(0,0.58)));
    d = min(d,incision(q,vec2(0,-0.12),vec2(0.36,0.27)));
    d = min(d,incision(q,vec2(0.36,0.27),vec2(0.36,0.51)));
  } else if (p_rune < 1.5) {
    d = min(d,incision(q,vec2(0,0.04),vec2(0.37,0.31)));
    d = min(d,incision(q,vec2(0.37,0.31),vec2(0,0.64)));
    d = min(d,incision(q,vec2(0,-0.18),vec2(0.29,-0.41)));
  } else {
    d = min(d,incision(q,vec2(0,0.05),vec2(0,0.57)));
    d = min(d,incision(q,vec2(0,0.57),vec2(0.36,0.19)));
    d = min(d,incision(q,vec2(0,0.1),vec2(0.32,-0.25)));
  }
  float w = max(p_cut, PIXEL*0.61);
  if (p_layer < 0.5) {
    float facet = smoothstep(-0.16,-0.12,rim);
    float key = 0.5 + 0.38*uv.y - 0.18*uv.x;
    vec3 stone = mix(c1, c0, 0.19+grain*0.31);
    stone *= 0.49 + 0.23*key + 0.12*grain;
    stone = mix(stone, mix(c1*0.26,c2*0.85,clamp(key,0.0,1.0)),facet);
    stone = mix(stone,c0*0.85,fillw(d-w*1.64,0.10));
    stone = mix(stone,c1*0.15,fillw(d-w*1.27,0.10));
    return vec4(inked(stone,rim),fill(rim));
  }
  float front = -0.88+1.82*p_charge;
  float lit = 1.0-smoothstep(front-0.1,front+0.04,uv.y);
  float line = fillw(d-w,0.1);
  float aura = halo(max(0.0,d-w),0.19)*EDGE;
  vec3 sap = mix(c0,c1,smoothstep(-0.6,0.55,uv.y));
  sap = mix(sap,c2,0.68*line + 0.3*halo(abs(uv.y-front),0.15));
  return vec4(sap,lit*max(line,aura*0.66));
}`,
});

export const vineBlade = defineShape({
  name: 'vine-blade',
  about: 'A pair of folded leaves sharing one node, with a vein down each blade.',
  params: { bend: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float side = uv.x < 0.0 ? 0.85 : 0.71;
  float t = clamp(abs(uv.x)/side,0.0,1.0);
  float y = uv.y-p_bend*t*(1.0-t)*2.0-0.15*t;
  float d = max(abs(uv.x)-side*0.98,abs(y)-0.24*side*sin(3.141593*t)*(1.34-0.61*t));
  vec3 blade = mix(c1,c0,smoothstep(-0.02,0.02,y));
  blade = mix(blade,c2,fillw(abs(y)-0.025*(1.0-t),0.045));
  return vec4(inked(blade,d*1.6),fillw(d,0.18));
}`,
});
