import { defineShape } from '../core/define.ts';

// The two rails of the frame sit at opposite ends of the same projected depth axis.
export const writingDesk = defineShape({
  name: 'writing-desk-frame',
  about: 'A mortised frame with turned feet, a shallow drawer and a figured plank top.',
  params: { span: 1.6, depth: 0.54, knot: 0.5 },
  glsl: `float joinery(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.012;
  }
  float spindle(vec2 p) {
    float w = 0.063 + 0.027*p.y + 0.044*exp(-80.0*(p.y-0.78)*(p.y-0.78));
    float leg = joinery(p-vec2(0.0,0.54),vec2(w,0.49));
    float toe = joinery(p-vec2(0.0,0.07),vec2(0.099,0.052));
    float band = joinery(p-vec2(0.0,0.92),vec2(0.123,0.058));
    return min(leg,min(toe,band));
  }
  vec4 shape(vec2 uv) {
    vec2 q = uv*vec2(2.25,1.13) + vec2(0.0,0.99);
    float z = p_depth;
    float l = p_span - 0.29;
    vec2 rear = q-vec2(0.11,0.88*z);
    vec2 fore = q+vec2(0.11,0.0);
    vec2 pin = vec2(abs(fore.x)-l,fore.y);
    float back = spindle(vec2(abs(rear.x)-l,rear.y));
    float front = spindle(pin);
    float rail = joinery(fore-vec2(0.0,1.055),vec2(l+0.11,0.175));
    float drawer = joinery(fore-vec2(0.0,1.04),vec2(l*0.74,0.112));
    float knob = length(vec2(abs(fore.x)-0.38*l,fore.y-1.04))-0.060;
    float lip = joinery(fore-vec2(0.0,1.256),vec2(p_span,0.074));
    float t = (q.y-1.33)/z;
    float x = fore.x-0.22*clamp(t,0.0,1.0);
    float board = joinery(vec2(x,q.y-1.33-z*0.5),vec2(p_span,z*0.5));
    float side = max(abs(q.x-(p_span-0.11)-0.22*clamp(t,0.0,1.0))-0.012,abs(q.y-1.33-z*0.5)-z*0.5);
    float d = min(min(back,front),min(rail,min(lip,min(board,side))));
    vec3 col = c1*0.32;
    float flute = smoothstep(0.01,0.07,abs(pin.x+0.026));
    col = mix(col,mix(c0,c1,0.68*flute)*0.78,fillw(front,0.12));
    col = mix(col,c1*0.54,fillw(rail,0.15));
    col = mix(col,mix(c2,c1,0.29+0.14*sin(130.0*q.y+3.0*sin(q.x*4.0))),fillw(drawer,0.09));
    col = mix(col,c1*0.42,fillw(knob,0.05));
    col = mix(col,mix(c1*0.6,c0,0.38+0.26*sin(35.0*(q.y-1.24))),fillw(lip,0.08));
    vec2 grain = vec2(x-p_knot,(t-0.43)*2.5);
    float swirl = t*46.0+2.0*sin(x*4.0+t*3.0)+5.5*exp(-3.4*dot(grain,grain));
    float seam = smoothstep(0.41,0.49,abs(fract(3.0*t+0.5)-0.5));
    vec3 wood = mix(c0,c1,0.19+0.10*sin(swirl)+0.12*cos(0.46*swirl)+0.39*seam);
    col = mix(col,wood,fillw(board,0.16));
    return vec4(inked(col,d*1.7),fillw(d,0.31));
  }`,
});

export const manuscript = defineShape({
  name: 'ink-desk-letter', about: 'A skewed sheet of paper with lines of handwriting and a folded corner.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x-0.13*uv.y,uv.y+0.12*uv.x);
    float fold = q.x-0.37*q.y;
    float d = max(max(abs(q.x)-0.79,abs(q.y)-0.78),fold-0.89);
    float rows = abs(fract((q.y+0.52)*3.1+0.05*sin(q.x*40.0))-0.5);
    float line = (1.0-smoothstep(0.06,0.15,rows))*(1.0-smoothstep(0.56,0.61,abs(q.x+0.06)));
    vec3 paper = mix(c0,c1,0.13+0.5*smoothstep(0.69,0.72,fold));
    return vec4(inked(mix(paper,c2,0.68*line),d),fillw(d,0.34));
  }`,
});

export const inkGlass = defineShape({
  name: 'ink-desk-glass', about: 'Faceted ink bottle with a broad foot, flared mouth and tilted meniscus.',
  params: { slosh: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = uv.y;
    float belly = max(max(x-0.78,abs(y+0.26)-0.54),x+max(y-0.02,0.0)*1.42-0.78);
    belly = max(belly,x-0.78+max(-0.66-y,0.0));
    float neck = max(x-0.41,abs(y-0.39)-0.27);
    float rim = max(x-0.55,abs(y-0.62)-0.125);
    float d = min(belly,min(neck,rim));
    float water = 0.05-y+uv.x*p_slosh+0.045*cos(6.0*uv.x+p_slosh*5.0);
    vec3 glass = mix(c0,c2,0.3+0.37*smoothstep(0.36,0.7,x));
    vec3 liquid = mix(c1*0.26,c1,0.46*x+0.5*exp(-15.0*abs(water)));
    vec3 col = mix(glass,liquid,smoothstep(-0.03,0.01,water));
    col = mix(col,c0,fillw(rim,0.21));
    col = mix(col,c1*0.25,fillw(length(vec2(uv.x,5.0*(y-0.68)))-0.44,0.19));
    float glint = max(abs(uv.x+0.55)-0.06,abs(y+0.24)-0.23);
    col = mix(col,c2,fillw(glint,0.12));
    return vec4(inked(col,d),fillw(d,0.45));
  }`,
});

export const deskQuill = defineShape({
  name: 'ink-desk-quill', about: 'A split feather on a curved pale shaft.', params: {},
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y;
    float x = uv.x-0.22*(y*y-0.5);
    float vane = length(vec2(x*1.48,(y-0.23)*1.43))-1.0;
    float split = abs(y-0.25*abs(x)+0.11)-0.036;
    vane = max(vane,min(-split,x-0.19));
    float shaft = max(abs(x)-max(0.115,PIXEL*0.54),abs(y+0.08)-0.88);
    float d = min(vane,shaft);
    vec3 col = mix(c0,c1,0.48+0.32*sign(x)+0.10*sin(56.0*(y-0.28*abs(x))));
    return vec4(inked(mix(col,c2,fillw(shaft,0.09)),d),fillw(d,0.23));
  }`,
});

export const inkBlot = defineShape({
  name: 'ink-desk-blot', about: 'A spreading ink pool with an uneven scalloped wet edge.', params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float a = atan(uv.y,uv.x+0.0001);
    float d = length(uv)-0.66-0.09*cos(5.0*a+p_phase)-0.07*sin(9.0*a+0.3);
    d = min(d,length(uv-vec2(0.71,0.49))-0.118);
    d = min(d,length(uv+vec2(0.59,0.58))-0.088);
    vec3 col = mix(c0*0.36,c1,0.38*exp(-14.0*abs(d+0.08)));
    return vec4(inked(col,d),fillw(d,0.24));
  }`,
});
