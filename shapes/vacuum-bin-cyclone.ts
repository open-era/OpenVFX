import { defineShape } from '../core/define.ts';

// All passes share the same origin so the chamber, intake and trapped flow close together.
export const vacuumCase = defineShape({
  name: 'vacuum-cyclone-case',
  about: 'Cutaway of a wheeled bagless vacuum with a ribbed hose, filter and transparent collector.',
  params: { plane: 0, span: 0.46, hose: 0.062, filter: 0.29 },
  glsl: `float casingBox(vec2 pt, vec2 halfSize, float corner) {
    vec2 q = abs(pt) - halfSize + corner;
    return min(max(q.x,q.y),0.0) + length(max(q,0.0)) - corner;
  }
  vec4 shape(vec2 uv) {
    float w = p_span;
    float x = uv.x;
    float y = uv.y;
    float ax = abs(x);
    float d;
    vec3 col;
    if (p_plane < 0.5) {
      // Continuously ribbed bend: distance and travel along the straight leg and semicircle.
      vec2 q = uv - vec2(-w-0.153,0.294);
      float bend = length(q) - 0.194;
      float leg = q.x+0.194;
      float along = q.y > 0.0 ? atan(q.y,q.x) * 0.194 : 0.60947-q.y;
      float rib = smoothstep(-0.32,0.36,cos(along*112.0));
      float tube = q.y > 0.0 ? bend : leg;
      float pipe = max(abs(tube)-p_hose*(0.9+0.1*rib),-y-0.09);
      float socket = casingBox(uv-vec2(-w-0.018,0.342),vec2(0.112,0.123),0.038);
      float wand = casingBox(vec2(leg,y+0.33),vec2(p_hose*0.66,0.35),0.016);
      float head = casingBox(vec2(leg,y+0.703),vec2(0.126-0.48*(y+0.703),0.075),0.026);
      d = min(min(pipe,socket),min(wand,head));
      col = mix(c1,c0,0.19+0.58*rib-0.12*tube/p_hose);
      if (wand < 0.0 && pipe > 0.0) col = mix(c0,c2,step(abs(leg+0.012),0.01));
      if (min(head,socket)<0.0) col = mix(c1,c0,step(-0.717,y)*0.74);
    } else if (p_plane < 1.5 || p_plane > 3.5) {
      float bowl = casingBox(uv+vec2(0.0,0.04),vec2(w,0.56),0.106);
      float cone = casingBox(vec2(x,y-0.48+p_filter*0.5),vec2(0.156+0.24*(y-0.48),p_filter*0.5),0.026);
      d = p_plane > 3.5 ? cone : bowl;
      col = c1*(0.28+0.32*pow(ax/w,3.0)+0.11*(y+0.5));
      if (p_plane > 3.5) {
        float pleat = smoothstep(0.1,0.6,cos(x*148.0));
        col = mix(c0,c2,pleat*0.56)*(0.86-1.8*ax);
        if (y < 0.53-p_filter) col = c1;
      }
    } else if (p_plane < 2.5) {
      float motor = casingBox(uv-vec2(0.0,0.598),vec2(w+0.04,0.152),0.092);
      float handle = abs(casingBox(uv-vec2(0.0,0.743),vec2(0.236,0.124),0.077))-0.044;
      float base = casingBox(uv+vec2(0.0,0.632),vec2(w+0.067,0.122),0.083);
      float wheel = length(vec2(ax-w*0.71,y+0.726))-0.139;
      d = min(min(motor,handle),min(base,wheel));
      col = mix(c1,c0,0.26+0.58*step(0.808,y));
      if (motor<0.0 || base<0.0) {
        col = mix(c0,c1,smoothstep(-w,w,x)*0.56+0.39*step(y,-0.602));
        if (abs(y-0.502)<0.023 || abs(y+0.552)<0.017) col = c2;
        float vent = casingBox(vec2(mod(x+0.039,0.078)-0.039,y-0.624),vec2(0.018,0.06),0.016);
        if (vent<0.0 && ax < 0.22) col = c1*0.32;
        float button = length(vec2(x-w*0.73,y-0.61));
        if (button<0.062) col = button<0.043 ? c2 : c1;
      }
      if (wheel<0.0) {
        col = c1*0.45;
        if (wheel < -0.039) col = mix(c0,c1,0.32);
        if (wheel < -0.092) col = c2;
      }
    } else {
      float wall = abs(casingBox(uv+vec2(0.0,0.04),vec2(w,0.56),0.106))-0.019;
      float shine = casingBox(vec2(x+w-0.064,y-0.175),vec2(0.014,0.211),0.013);
      float tick = max(abs(mod(y+0.05,0.1)-0.05)-0.009,abs(x-w+0.073)-0.039);
      tick = max(tick,abs(y+0.16)-0.25);
      d = min(min(wall,shine),tick);
      col = wall < 0.0 ? mix(c0,c1,0.3+0.28*x/w) : c2;
    }
    return vec4(inked(col,d*3.2),fillw(d,0.045));
  }`,
});

// Unwrap each side of the funnel into angle and height. The ridges follow a helix;
// jets of powder travel along it rather than rotating the entire silhouette like a wheel.
export const vacuumSpiral = defineShape({
  name: 'vacuum-dust-spiral',
  about: 'Broken helical dust bands tapering down to the throat of the cyclone.',
  params: { span: 0.46, throat: 0.3, pitch: 2.6, phase: 0, travel: 0, plume: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
    float h = clamp((uv.y+0.5)/0.94,0.0,1.0);
    float r = (p_span-0.058)*mix(p_throat,1.0,h*(1.55-0.55*h));
    float lean = 0.031*sin(6.283185*(h+p_phase))*sin(h*3.141593);
    float a = (uv.x-lean)/r;
    float angle = asin(clamp(a,-1.0,1.0))/6.283185;
    float spin = h*p_pitch+p_phase+0.046*sin(15.0*h+p_travel*6.283185);
    float front = abs(fract(spin+angle)-0.5);
    float back = abs(fract(spin-angle+0.5)-0.5);
    vec2 coord = vec2(6.283185*(p_travel-angle),h*13.0);
    float fleck = vnoise(vec2(cos(coord.x),sin(coord.x))*4.0+coord.y);
    float wisp = vnoise(vec2(uv.x*26.0+cos(coord.x)*1.7,coord.y*2.6+sin(coord.x)*2.0));
    float fringe = p_plume*(0.09+fleck*0.85+wisp*0.96)*smoothstep(0.0,0.12,h);
    float limit = max(abs(uv.x-lean)-r,abs(uv.y+0.03)-0.465);
    float ridge = min(front-fringe,back-fringe*0.58);
    float d = max(limit,max(ridge/p_pitch,(0.29-wisp)*0.063));
    vec3 col = mix(c1,c0,0.56+0.26*a);
    if (front < fringe) col = mix(c0,c2,0.19+fleck*0.72);
    float dust = halo(max(d,0.0),0.054)*EDGE*0.4;
    return vec4(inked(col,d*5.0),max(fillw(d,0.06),dust));
  }`,
});

export const vacuumGrit = defineShape({
  name: 'vacuum-cyclone-grit',
  about: 'Foreshortened lint clumps circulating inside the dust cup.',
  params: { span: 0.46, throat: 0.3, pitch: 2.6, phase: 0, travel: 0, count: 8, grain: 0.023, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float best = 2.0;
    vec3 col = c0;
    for (int i=0; i<8; ++i) {
      if (float(i) < p_count) {
        vec2 key = vec2(float(i)+2.1,p_salt);
        float t = hash21(key);
        float v = hash21(key+4.6);
        float h = fract(t-p_travel);
        float angle = 6.283185*(0.5-h*p_pitch-p_phase+(v-0.5)*0.85);
        float z = cos(angle);
        float r = (p_span-0.06)*mix(p_throat,1.0,h*(1.55-0.55*h));
        float lean = 0.031*sin(6.283185*(h+p_phase))*sin(h*3.141593);
        vec2 center = vec2(lean+r*sin(angle)*(0.56+0.44*hash21(key+8.2)),h*0.94-0.5);
        vec2 q = uv-center;
        q.y += q.x*z*0.25;
        q.x /= 0.83+0.97*abs(z);
        float size = p_grain*(0.61+v*0.64+0.19*z)*smoothstep(0.0,0.094,min(h,1.0-h));
        float d = length(q)-size;
        if (d<best) {
          best = d;
          col = mix(c1,mix(c0,c2,t),0.67+0.33*z);
        }
      }
    }
    float wall = max(abs(uv.x)-p_span+0.025,abs(uv.y+0.03)-0.465);
    return vec4(inked(col,best*7.0),fillw(max(best,wall),0.029));
  }`,
});
