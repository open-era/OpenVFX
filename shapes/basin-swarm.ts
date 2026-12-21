import { defineShape } from '../core/define.ts';

export const basinLip = defineShape({
  name: 'basin-lip',
  about: 'A scalloped stone lip with a bright inner bevel and a row of inset lozenges.',
  params: { rim: 0.11 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float r = length(uv);
  float outer = 0.93 + 0.014*cos(12.0*a);
  float inner = 0.93 - p_rim;
  float d = max(r-outer,inner-r);
  float f = (r-inner)/(outer-inner);
  float sun = 0.5 + dot(uv,vec2(-0.31,0.38));
  vec3 stone = mix(c1,c0,0.38 + 0.5*sun);
  stone = mix(stone,c2,(0.36+0.5*sun)*stroke(f-0.29,0.15));
  stone = mix(stone,c1,0.94*smoothstep(0.62,0.79,f));
  float gem = abs(sin(a*12.0))*0.95 + abs(f-0.58)*1.55;
  stone = mix(stone,c2,fillw(gem-0.27,0.1));
  return vec4(inked(stone,2.2*d),fillw(d,0.18));
}`,
});

export const basinPool = defineShape({
  name: 'basin-pool',
  about: 'Dark water with broken reflected arcs that follow a moving shoal.',
  params: { rim: 0.11, drift: 0, eddy: 0, ripple: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_drift,p_eddy);
  float r = length(uv);
  float d = r - (0.938-p_rim);
  float t = U*6.2831853;
  float wave = sin(14.0*uv.y+sin(8.0*uv.x+t)+t);
  float k = length(q) + 0.015*wave*p_ripple;
  float caustic = (0.5+0.5*sin(23.0*k-2.0*t))*smoothstep(0.35,0.89,abs(wave));
  vec3 pool = mix(c0,c1,0.10+0.28*caustic*p_ripple+0.18*max(0.0,1.0-r));
  pool = mix(pool,c2,0.28*p_ripple*caustic*smoothstep(0.24,0.58,r));
  pool *= 0.23 + 0.24*smoothstep(0.0,0.21,-d);
  float crescent = stroke(k-0.48,0.014)*smoothstep(0.19,0.46,abs(q.y+0.27*q.x));
  float bank = stroke(d+0.065+wave*0.009,0.015)*smoothstep(0.13,0.74,abs(uv.x-uv.y));
  pool = mix(pool,c2,min(0.8,p_ripple*(0.34*crescent+0.56*bank)));
  return vec4(inked(pool,d*3.0),fillw(d,0.18));
}`,
});
