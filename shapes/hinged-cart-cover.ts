import { defineShape } from '../core/define.ts';

export const cartBin = defineShape({
  name: 'cart-bin',
  about: 'Tapered pushcart with a bent handle, pressed flutes and a rolled lip.',
  params: { ribs: 5, depth: 0.78 },
  glsl: `float boxCart(vec2 q, vec2 b, float r) {
    vec2 k = abs(q) - b + r;
    return length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - r;
  }
  vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.5, 0.75) + vec2(-0.2, -0.39);
    float h = p_depth;
    vec2 v = vec2(q.x / (1.0 + 0.16*q.y), q.y + h*0.5 + 0.055);
    float tub = boxCart(v, vec2(1.0,h*0.5),0.095);
    float lip = boxCart(q+vec2(0.0,0.072),vec2(1.085,0.073),0.049);
    float rail = boxCart(q+vec2(0.0,h+0.065),vec2(0.96,0.062),0.04);
    vec2 arm = q - vec2(-1.3,0.06);
    float bar = length(arm - vec2(0.45,-0.47)*clamp(dot(arm,vec2(0.45,-0.47))/0.4234,0.0,1.0))-0.05;
    float grip = boxCart(q-vec2(-1.45,0.055),vec2(0.21,0.077),0.065);
    float d = min(min(tub,min(rail,lip)),min(bar,grip));
    float pitch = 1.68 / p_ribs;
    float x = mod(v.x + 0.84,pitch) - 0.5*pitch;
    float groove = max(abs(v.x)-0.84,boxCart(vec2(x,v.y+0.02),vec2(pitch*0.39,h*0.30),0.048));
    vec3 rgb = mix(c1,c0,0.22+0.38*smoothstep(-h,0.0,q.y));
    rgb = mix(rgb,c0,fillw(groove,0.14));
    rgb = mix(rgb,c1,fillw(min(bar,rail),0.08));
    rgb = mix(rgb,c2,fillw(min(grip,lip),0.09));
    rgb = mix(rgb,c1,fillw(abs(q.y+0.126)-0.02,0.05)*fillw(lip,0.09));
    return vec4(inked(rgb,d*2.3),fillw(d,0.16));
  }`,
});

export const cartWheel = defineShape({
  name: 'cart-spoked-wheel',
  about: 'Open wheel with a broad tyre, bright spokes and a capped hub.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float spokes = abs(sin(3.0*(atan(uv.y,uv.x+0.00001)+p_phase)))*r/3.0-0.058;
    float rim = abs(r-0.78)-0.16;
    float d = min(min(rim,r-0.285),max(spokes,r-0.72));
    vec3 rgb = mix(c0,c1,fillw(rim,0.3));
    rgb = mix(rgb,c2,fillw(min(abs(r-0.69)-0.039,r-0.21),0.12));
    return vec4(inked(rgb,d*1.5),fillw(d,0.25));
  }`,
});

export const cartLid = defineShape({
  name: 'cart-hinged-lid',
  about: 'A rigid beveled cover with a raised pull and a gliding enamel reflection.',
  params: { shine: 0, handle: 0.27 },
  glsl: `float lidBox(vec2 q, vec2 b, float r) {
    vec2 k = abs(q) - b + r;
    return length(max(k, 0.0)) + min(max(k.x,k.y),0.0) - r;
  }
  vec4 shape(vec2 uv) {
    vec2 q = uv*vec2(1.17,0.43);
    float slab = lidBox(q-vec2(0.0,0.04),vec2(1.105,0.091),0.055);
    vec2 a = q-vec2(0.42,0.13);
    float pull = max(abs(lidBox(a,vec2(p_handle,0.18),0.08))-0.06,-a.y);
    float d = min(slab,pull);
    vec3 rgb = mix(c1,c0,smoothstep(-0.01,0.065,q.y));
    rgb = mix(rgb,mix(c1,c2,0.32*fillw(pull+0.034,0.03)),fillw(pull,0.08));
    float shine = abs(q.x - q.y*0.7 - p_shine);
    rgb = mix(rgb,c2,fillw(slab,0.12)*0.8*(1.0-smoothstep(0.065,0.14,shine)));
    return vec4(inked(rgb,d*2.5),fillw(d,0.12));
  }`,
});
