import { defineShape } from '../core/define.ts';

// All three cuts share the same frame, so a wrist string stays tied to its cuff.
export const puppetRig = defineShape({
  name: 'puppet-robe-rig',
  about: 'Tilted control bar, three fine threads, beaded wrists and dangling slippers.',
  params: { pull: 0, tilt: 0 },
  glsl: `float cordDist(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  float side = uv.x < 0.0 ? -1.0 : 1.0;
  vec2 q = vec2(abs(uv.x), uv.y);
  float slope = side * (p_tilt + 0.14*p_pull);
  vec2 peg = vec2(0.36, 0.84 + 0.36*slope);
  vec2 hand = vec2(0.46 + 0.064*p_pull, -0.024 + 0.24*p_pull);
  float string = min(cordDist(q, peg, hand), cordDist(q, vec2(0.0,0.5), vec2(0.0,0.84)));
  float thread = stroke(string, 0.028);
  float bar = min(cordDist(q, vec2(0.0,0.84), peg) - 0.035, length(q-peg)-0.051);
  float foot = length((q-vec2(0.133,-0.838+0.06*p_pull*side))*vec2(0.69,1.0))-0.058;
  float shin = cordDist(q,vec2(0.105,-0.83+0.06*p_pull*side),vec2(0.086,-0.41))-0.035;
  float doll = min(min(foot,shin),length(q-hand)-0.056);
  float d = min(bar,doll);
  vec3 paint = mix(c1,c0,step(min(foot,shin),min(bar,length(q-hand)-0.056)));
  return vec4(mix(c2,inked(paint,d*2.8),fillw(d,0.15)),max(thread,fillw(d,0.15)));
}`,
});

export const puppetMask = defineShape({
  name: 'puppet-robe-mask',
  about: 'A lacquered cap with a finial, a pale mask and inset button eyes.',
  params: { nod: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0,0.377);
  q = vec2(q.x + q.y*p_nod,q.y - q.x*p_nod);
  float face = length(q*vec2(1.08,1.0))-0.195;
  float hat = max(length((q-vec2(0.0,0.068))*vec2(0.86,1.0))-0.182,0.088-q.y);
  float bead = length(q-vec2(0.0,0.267))-0.058;
  float d = min(face,min(hat,bead));
  float brim = q.y - 0.075 - 0.46*q.x*q.x;
  vec3 paint = mix(c0,c1,step(0.0,brim));
  paint = mix(paint,c2,max(stroke(brim,0.036),fillw(bead,0.12)));
  vec2 mirror = vec2(abs(q.x),q.y);
  float eye = length((mirror-vec2(0.073,-0.018))*vec2(1.0,0.69))-0.031;
  float cheek = length((mirror-vec2(0.118,-0.078))*vec2(0.85,1.3))-0.03;
  float lip = max(abs(q.x)-0.054,abs(q.y+0.112-4.0*q.x*q.x)-0.011);
  paint = mix(paint,c2,fillw(cheek,0.13));
  paint = mix(paint,c1*0.28,fillw(min(eye,lip),0.09));
  return vec4(inked(paint,d*1.75),fillw(d,0.35));
}`,
});

export const puppetRobe = defineShape({
  name: 'puppet-robe-silk',
  about: 'Wide sleeves, a crossed collar and pleated silk that lifts from waist to scalloped braid.',
  params: { pull: 0, swell: 0, curl: 0, length: 1, folds: 5, breadth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((0.208-uv.y)/(0.97*p_length),0.0,1.0);
  float bow = sin(h*3.14159);
  float drift = h*h*(0.105*p_swell+0.043*p_curl);
  float radius = p_breadth*(0.155 + 0.15*h*h + 0.235*p_swell*h + 0.155*p_swell*bow);
  float x = (uv.x-drift)/radius;
  float phase = (x+1.0)*3.14159*p_folds + 1.3*p_curl*h;
  float flute = cos(phase);
  float hem = uv.y - 0.208 + 0.97*p_length - 0.156*p_swell - 0.064*x*x
    + 0.023*flute - 0.083*p_curl*x;
  float silk = max(max(abs(uv.x-drift)-radius,-hem),uv.y-0.216+0.31*abs(uv.x));
  vec2 cuff = vec2(0.46+0.064*p_pull,-0.024+0.24*p_pull);
  vec2 axis = cuff-vec2(0.105,0.1);
  vec2 arm = vec2(abs(uv.x)-0.105,uv.y-0.1);
  float t = clamp(dot(arm,axis)/dot(axis,axis),0.0,1.0);
  float across = dot(arm,normalize(vec2(-axis.y,axis.x)));
  float sleeve = max(max(0.104-abs(uv.x),abs(uv.x)-cuff.x+0.037),
    max(across-0.087, -across-0.108-t*t*0.17));
  float d = min(silk,sleeve);
  float ridge = smoothstep(-0.84,0.94,flute + 0.37*x);
  vec3 cloth = mix(c1,c0,0.16+0.76*ridge);
  float lapel = abs(uv.x)-0.047-0.68*uv.y;
  float trim = max(stroke(hem-0.065,0.056),stroke(hem-0.122,0.014));
  trim = max(trim,max(stroke(uv.y+0.064,0.068),stroke(lapel,0.043)*step(-0.056,uv.y)));
  cloth = mix(cloth,c2,trim);
  vec3 armPaint = mix(c1,c0,smoothstep(-0.16,0.073,across));
  armPaint = mix(armPaint,c2,stroke(abs(uv.x)-cuff.x+0.09,0.048));
  vec3 paint = mix(armPaint,cloth,fillw(silk,0.23));
  return vec4(inked(paint,d*1.8),fillw(d,0.35));
}`,
});
