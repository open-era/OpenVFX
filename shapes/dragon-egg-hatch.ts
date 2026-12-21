import { defineShape } from '../core/define.ts';

// Use the same broken lip to cut the shell and to hide the hatchling's neck.
const fracture = `
float lip(vec2 q) {
  float x = q.x + p_shift;
  float teeth = abs(fract(x*4.3 + 0.17) - 0.5);
  return 0.035 + 0.32*teeth - 0.19*abs(q.x) + 0.038*sin(14.0*x);
}
float shell(vec2 q) {
  float y = (q.y + 0.07)/0.79;
  return (length(vec2(q.x/max(0.42,0.61 - 0.11*y), y))-1.0)*0.63;
}`;

export const hatchShell = defineShape({
  name: 'hatch-shell', about: 'A speckled egg with a lightning seam, a luminous inner lip and a lifting crown.',
  params: { shift: 0, crack: 0, open: 0, heat: 0 },
  glsl: fracture + `
vec4 shape(vec2 uv) {
  float edge = shell(uv);
  float line = uv.y - lip(uv);
  float cut = max(edge, line);
  float cap = max(0.04, 1.0-p_open*p_open);
  vec2 top = (uv-vec2(-0.75,0.48)*p_open)/cap;
  float turn = 1.25*p_open;
  top = vec2(top.x*cos(turn)+top.y*sin(turn),top.y*cos(turn)-top.x*sin(turn));
  float crown = max(shell(top),lip(top)-top.y)*cap + 0.12*smoothstep(0.90,1.0,p_open);
  float d = min(cut,crown);
  vec2 q = cut < crown ? uv : top;
  float rim = shell(q);
  float light = clamp(0.59 - q.x*0.7 + q.y*0.34 + 0.29*rim,0.0,1.0);
  vec3 body = mix(c1*0.38,c0,light);
  vec2 cell = q*vec2(7.0,6.0);
  cell.x += floor(cell.y)*0.5;
  float fleck = hash21(floor(cell)+p_shift);
  float scale = length((fract(cell)-0.5)*vec2(1.0,0.82));
  body = mix(body,c1*0.42,0.65*step(0.58,fleck)*fillw(scale-0.28*fleck,0.1));
  body = mix(body,c2,0.68*fillw(length((q-vec2(-0.31,0.34))*vec2(1.0,0.46))-0.052,0.06));
  float border = fillw(-rim-0.026,0.03);
  body = mix(body,c0,border);
  float vein = abs(q.y-lip(q));
  float branch = abs(abs(q.x+0.08) - 0.30 + 0.065*abs(fract(q.y*5.5)-0.5)*2.0 + 0.12*q.y);
  vein = min(vein,max(branch*1.45,abs(q.y+0.09)-0.23));
  float run = smoothstep(0.0,0.1,p_crack*0.84-abs(q.x));
  body = mix(body,c0,run*halo(vein,0.12)*p_heat);
  body = mix(body,c2,run*fillw(vein-0.016-0.018*p_heat,0.04));
  return vec4(inked(body,d*1.9),fillw(d,0.25));
}`,
});

export const hatchDragon = defineShape({
  name: 'hatch-dragon', about: 'A hatchling in profile with swept horns, a blinking slit pupil and a hinged lower jaw.',
  params: { shift: 0, rise: 0, reach: 1, horn: 1, blink: 1, jaw: 0, tilt: 0 },
  glsl: fracture + `
float oval(vec2 q, vec2 r) {
  return (length(q/r)-1.0)*min(r.x,r.y);
}
float spike(vec2 q, vec2 a, vec2 b, float w) {
  vec2 v = b-a;
  float h = clamp(dot(q-a,v)/dot(v,v),0.0,1.0);
  return length(q-a-v*h)-w*(1.0-h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(-0.18+0.14*p_rise,-0.40+0.82*p_rise);
  float ct = cos(p_tilt), st = sin(p_tilt);
  q = vec2(q.x*ct + q.y*st, q.y*ct - q.x*st);
  float neck = oval(q-vec2(-0.09,-0.34),vec2(0.225,0.42));
  float skull = oval(q,vec2(0.325,0.273));
  float fin = spike(q,vec2(-0.18,0.005),vec2(-0.59,0.12),0.14);
  fin = min(fin,spike(q,vec2(-0.22,-0.10),vec2(-0.50,-0.18),0.102));
  float horns = spike(q,vec2(-0.13,0.17),vec2(-0.16,0.18)+vec2(-0.34,0.22)*p_horn,0.092);
  horns = min(horns,spike(q,vec2(0.035,0.19),vec2(0.02,0.22)+vec2(-0.12,0.19)*p_horn,0.067));
  vec2 nose = vec2(q.x/p_reach,q.y);
  float bridge = spike(nose,vec2(0.18,-0.016),vec2(0.67,-0.10),0.176);
  float muzzle = min(bridge,oval(nose-vec2(0.465,-0.064),vec2(0.188,0.137)));
  float tooth = spike(nose,vec2(0.45,-0.15),vec2(0.44,-0.255),0.039);
  float chin = oval(nose-vec2(0.325,-0.196-p_jaw*nose.x),vec2(0.273,0.083));
  float mouth = oval(nose-vec2(0.29,-0.15-0.5*p_jaw*nose.x),vec2(0.215,0.052+0.24*p_jaw));
  float head = min(min(skull,neck),min(muzzle,min(mouth,chin)));
  float d = min(min(head,fin),min(horns,tooth));
  float throat = abs(q.x+0.002)-0.106;
  vec3 skin = mix(c1*0.46,c0,clamp(0.62+q.y*1.95+q.x*0.4,0.0,1.0));
  if (neck < skull && throat < 0.0) {
    skin = mix(c1,c2,0.48+0.16*sin(47.0*(q.y+2.0*q.x*q.x)));
  }
  if (fin < 0.0 && skull > -0.025) skin = mix(c1,c0,0.25+0.45*step(-0.045,fin));
  if (chin < 0.0 && skull > 0.0) skin = mix(c1,c2,0.52);
  if (muzzle < 0.0) skin = mix(c0,c1,clamp(-4.0*nose.y,0.0,0.8));
  vec3 deep = c1*0.106;
  if (mouth < 0.0 && chin > 0.0 && muzzle > 0.0 && nose.x > 0.17) skin = deep;
  float smile = abs(nose.y+0.157+0.14*(nose.x-0.30)*(nose.x-0.30));
  skin = mix(skin,deep,fillw(max(smile-0.014,abs(nose.x-0.39)-0.235),0.025));
  if (tooth < 0.0 && nose.y < -0.16) skin = c2;
  if (horns < 0.0 && skull > -0.036) skin = mix(c2,c1,0.40*step(-0.03,horns));
  vec2 eye = q-vec2(0.105,0.053);
  eye.y += eye.x*0.17;
  float socket = oval(eye,vec2(0.105,0.103*p_blink+0.009));
  skin = mix(skin,deep,fillw(socket,0.1));
  if (socket < -0.019) {
    skin = mix(c2,c0,0.43+eye.y*3.7);
    skin = mix(skin,deep,fillw(abs(eye.x-0.021)+0.29*abs(eye.y)-0.032,0.032));
    skin = mix(skin,c2,fillw(length(eye-vec2(-0.018,0.035))-0.025,0.025));
  }
  float nostril = oval(nose-vec2(0.548,-0.023),vec2(0.038,0.029));
  skin = mix(skin,deep,fillw(nostril,0.035));
  float cheek = length(q-vec2(-0.10,-0.064))-0.029;
  cheek = min(cheek,length(q-vec2(-0.17,-0.033))-0.022);
  skin = mix(skin,c1,fillw(cheek,0.03));
  skin = mix(skin,deep,fillw(-d-0.017,0.025));
  d = max(d,lip(uv)-uv.y);
  return vec4(inked(skin,d*2.3),fillw(d,0.12));
}`,
});

export const hatchRadiance = defineShape({
  name: 'hatch-radiance', about: 'A pool of egg light radiating through tapered shards of light.',
  params: { heat: 0.5, shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*1.19,uv.y+0.03);
  float r = length(q);
  float spokes = pow(0.5+0.5*cos(13.0*atan(q.y,q.x+0.0001)+p_shift),5.0);
  float d = r - (0.63 + p_heat*(0.08+0.19*spokes));
  float a = EDGE > 0.2 ? halo(max(0.0,d+0.23),0.31)*0.75 : fillw(d,0.1);
  return vec4(mix(c1,c0,clamp(1.4-r,0.0,1.0)),a);
}`,
});
