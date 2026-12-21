import { defineShape } from '../core/define.ts';

export const catchBottle = defineShape({
  name: 'catch-bottle', about: 'Capped bottle with rolled shoulders, a liquid line and a foil label.',
  params: { level: 0.13, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x * 0.46, uv.y);
    float x = abs(q.x);
    float shoulder = smoothstep(0.19, 0.52, q.y);
    float side = x - mix(0.334, 0.135, shoulder);
    vec2 corner = vec2(side + 0.085, abs(q.y + 0.055) - 0.69);
    float glass = min(max(corner.x,corner.y),0.0) + length(max(corner,0.0)) - 0.085;
    float lip = max(x - 0.163, abs(q.y - 0.63) - 0.043);
    float cap = max(x - 0.184, abs(q.y - 0.757) - 0.091);
    float d = min(min(glass,lip),cap);
    float fluid = max(glass + 0.042, q.y - p_level - p_lean * q.x);
    vec3 col = mix(c1,c0,0.36 + 0.32 * shoulder);
    col = mix(col,c0,fillw(fluid,0.14));
    col = mix(col,c1,fillw(abs(q.y + 0.705) - 0.032,0.05) * 0.7);
    float ribbon = abs(q.y + 0.24 - 0.17*q.x) - 0.158;
    col = mix(col,c2,fillw(ribbon,0.12));
    col = mix(col,c1,fillw(x + abs(q.y + 0.24) - 0.115,0.08));
    float shine = max(abs(q.x + 0.247) - 0.029, abs(q.y + 0.175) - 0.405);
    shine = min(shine,max(abs(q.x + 0.078) - 0.02, abs(q.y - 0.506) - 0.075));
    col = mix(col,c2,fillw(shine,0.08) * 0.87);
    col = mix(col,mix(c2,c1,0.23 + 0.16*cos(87.0*q.x)),fillw(cap,0.12));
    col = mix(col,c0,fillw(abs(q.y - 0.692) - 0.024,0.04));
    return vec4(inked(col,d*1.65),fillw(d,0.18));
  }`,
});

export const catchLink = defineShape({
  name: 'catch-link', about: 'Chamfered actuator with an inset slider, polished upper edge and vent slots.',
  params: { slots: 3 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 a = abs(uv);
    float d = max(max(a.x-0.93,a.y-0.76), a.x + 0.26*a.y - 1.01);
    vec3 col = mix(c1,c0,smoothstep(-0.51,-0.45,uv.y));
    col = mix(col,c2,0.66*fillw(abs(uv.y-0.56)-0.068,0.12));
    float rail = max(abs(uv.x-0.23)-0.39,abs(uv.y+0.015)-0.21);
    col = mix(col,c1,fillw(rail,0.12));
    float piston = max(abs(uv.x-0.38)-0.24,abs(uv.y+0.015)-0.088);
    col = mix(col,c2,fillw(piston,0.12));
    float bay = uv.x + 0.045*uv.y + 0.71;
    float vent = max(abs(fract(bay*p_slots/0.46)-0.5)-0.25,abs(uv.y)-0.32);
    col = mix(col,c1,fillw(max(vent,abs(bay-0.23)-0.23),0.09));
    return vec4(inked(col,d),fillw(d,0.26));
  }`,
});

export const catchPin = defineShape({
  name: 'catch-pin', about: 'Recessed rotary bearing with a keyed centre and a short index stripe.', params: {},
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float d = r - 0.84;
    vec3 col = mix(c1,c0,fillw(r-0.71,0.22));
    col = mix(col,c1,fillw(r-0.49,0.2));
    col = mix(col,c2,fillw(max(abs(uv.y)-0.083,abs(uv.x-0.6)-0.21),0.11));
    float bolt = max(abs(uv.y),dot(abs(uv),vec2(0.866,0.5)))-0.235;
    col = mix(col,c2,fillw(bolt,0.18));
    return vec4(inked(col,d),fillw(d,0.32));
  }`,
});

export const catchJaw = defineShape({
  name: 'catch-jaw', about: 'Bent clamping finger with a serrated inner pad.', params: { side: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x*p_side,uv.y);
    float shaft = max(abs(q.x-0.27)-0.44,abs(q.y-0.12)-0.72);
    float toe = max(abs(q.x-0.045)-0.665,abs(q.y+0.46)-0.33);
    float d = max(min(shaft,toe),q.x-0.48*q.y-0.93);
    vec3 col = mix(c0,c1,fillw(q.x+0.18,0.16));
    col = mix(col,c2,fillw(max(abs(q.y-0.49)-0.102,abs(q.x-0.2)-0.245),0.12));
    col = mix(col,c2,0.55*fillw(max(q.x+0.32,abs(fract(q.y*5.0)-0.5)-0.19),0.1));
    return vec4(inked(col,d),fillw(d,0.27));
  }`,
});
