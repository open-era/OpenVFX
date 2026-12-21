import { defineShape } from '../core/define.ts';

export const paddler = defineShape({
  name: 'surfacing-turtle',
  about: 'A terrapin seen through the surface, with paired paddles and a domed shell of interlocking scutes.',
  params: { strokePhase: 0, lift: 0, neck: 0.1, breadth: 1, bob: 0 },
  glsl: `float oval(vec2 q, vec2 r) {
  return (length(q/r)-1.0)*min(r.x,r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x),uv.y);
  float swing = p_strokePhase;
  // The tips trail the shoulders through the power stroke.
  vec2 blade = q - vec2(0.32*p_breadth,0.23);
  blade.y -= blade.x*(0.64*swing-0.09)-0.65*blade.x*blade.x;
  float fore = oval(blade-vec2(0.177,0.0),vec2(0.287,0.145-0.054*blade.x));
  vec2 hind = q - vec2(0.306*p_breadth,-0.399);
  hind.x += hind.y*(0.72-0.35*swing);
  float back = oval(hind,vec2(0.109,0.202));
  float tail = oval(q-vec2(0.0,-0.52),vec2(0.047,0.143));
  vec2 head = q - vec2(0.0,0.57+p_neck);
  float face = oval(head,vec2(0.164,0.186));
  float throat = oval(q-vec2(0.0,0.474+0.48*p_neck),vec2(0.104,0.22));
  float skin = min(min(min(fore,back),tail),min(face,throat));
  vec3 flesh = mix(c1,c2,0.44+0.5*smoothstep(0.13,0.74,q.y));
  float eye = length(head-vec2(0.102,0.047));
  flesh = mix(flesh,0.09*c1,fillw(eye-max(0.034,0.56*PIXEL),0.045));
  // Shell height and light are evaluated on the upper half of an ellipsoid.
  vec2 b = (uv+vec2(0.0,0.035))/vec2(0.428*p_breadth,0.539);
  b.x *= 1.0-0.09*b.y;
  float radius = length(b);
  float z = sqrt(max(0.0,1.0-dot(b,b)));
  float shell = (radius-1.0)*0.43;
  vec3 normal = normalize(vec3(b.x,b.y,1.45*z));
  float sun = clamp(dot(normal,vec3(-0.48,0.52,0.70)),0.0,1.0);
  // A central row of hexagons meets a staggered pair of side rows.
  vec2 tile = vec2(abs(b.x),b.y)*vec2(1.53,1.96);
  vec2 a = vec2(tile.x,fract(tile.y+0.5)-0.5);
  vec2 h = vec2(tile.x-0.866,fract(tile.y)-0.5);
  vec2 cell = abs(dot(a,a)<dot(h,h) ? a : h);
  float edge = max(cell.y,dot(cell,vec2(0.866,0.5)));
  vec3 scute = dot(a,a)<dot(h,h) ? c0 : mix(c1,c0,0.18);
  vec3 plate = mix(c1*0.52,scute,0.55+0.45*sun);
  plate = mix(plate,c2,0.45*sun*(1.0-smoothstep(0.20,0.39,edge)));
  plate = mix(plate,c1*0.30,smoothstep(0.398,0.484,edge));
  plate = mix(plate,c1*0.29,smoothstep(0.73,0.80,radius));
  plate = mix(plate,mix(c0,c2,0.56),smoothstep(0.81,0.87,radius));
  vec3 body = mix(flesh,plate,fillw(shell,0.22));
  float level = mix(0.15+0.68*fillw(face,0.12),z,fillw(shell,0.18));
  float water = level+p_lift-1.09+0.027*sin(19.0*uv.y+5.0*uv.x+p_bob);
  vec3 under = mix(0.42*c1,body,0.36+0.20*p_lift);
  body = mix(under,body,smoothstep(-0.10,0.04,water));
  body = mix(body,c2,0.76*stroke(water,0.057));
  float d = min(skin,shell);
  return vec4(inked(body,d*1.6),fillw(d,0.25));
}`,
});
