import { defineShape } from '../core/define.ts';

export const stalledCab = defineShape({
  name: 'stalled-cab',
  about: 'Foreshortened freight truck with a ribbed box, fractured windscreen, grille and hazard lamps.',
  params: { lamp: 1, side: 1, dent: 0.25 },
  glsl: `float panel(vec2 v, vec2 b) {
  vec2 d = abs(v)-b;
  return length(max(d,0.0))+min(max(d.x,d.y),0.0);
}
float scratch(vec2 v, vec2 a, vec2 b) {
  vec2 e = b-a;
  return length(v-a-e*clamp(dot(v-a,e)/dot(e,e),0.0,1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*p_side,uv.y)*1.085;
  q.x -= 0.14*max(0.0,q.y+0.22);
  vec2 a = vec2(abs(q.x),q.y);
  float tyres = panel(a-vec2(0.60,-0.77),vec2(0.155,0.16))-0.04;
  float box = panel(q-vec2(0.0,0.52),vec2(0.73,0.40))-0.03;
  float cab = panel(q+vec2(0.0,0.295),vec2(0.70,0.44))-0.085;
  float mirrors = panel(a-vec2(0.82,-0.095),vec2(0.108,0.105))-0.02;
  float bumper = panel(q+vec2(0.0,0.763),vec2(0.793,0.057))-0.024;
  float d = min(min(tyres,box),min(cab,min(mirrors,bumper)));
  vec3 shade = c1*0.17;
  vec3 paint = shade;
  float rib = fillw(abs(fract(q.y*8.0)-0.5)-0.09,0.18);
  vec3 steel = mix(c1,c0,0.24)*(0.60+0.15*rib+0.18*q.x);
  steel = mix(steel,c2*0.78,fillw(abs(a.x-0.68)-0.025,0.1));
  paint = mix(paint,steel,fillw(box,0.2));
  paint = mix(paint,c0*(0.72+0.26*q.x),fillw(cab,0.2));
  float glass = panel(vec2(q.x*(1.0+0.24*q.y),q.y+0.083),vec2(0.625,0.152))-0.038;
  vec3 windowPaint = mix(shade,c1,0.17+0.32*step(0.34,fract(q.x*1.3-q.y*0.8)));
  vec2 hit = vec2(p_dent,-0.11);
  float crack = min(scratch(q,hit,hit+vec2(-0.16,0.18)),scratch(q,hit,hit+vec2(0.21,0.07)));
  crack = min(crack,scratch(q,hit,hit+vec2(-0.08,-0.15)));
  windowPaint = mix(windowPaint,c2,0.8*fillw(crack-0.012,0.05));
  paint = mix(paint,windowPaint,fillw(glass,0.16));
  paint = mix(paint,c0,fillw(panel(q+vec2(0.0,0.08),vec2(0.022,0.20)),0.08));
  float grille = panel(q+vec2(0.0,0.531),vec2(0.35,0.13))-0.024;
  vec3 bars = mix(shade,c2*0.69,fillw(abs(fract((q.y+0.53)*12.0)-0.5)-0.14,0.1));
  paint = mix(paint,bars,fillw(grille,0.1));
  float lamp = panel(a-vec2(0.57,-0.54),vec2(0.10,0.048))-0.023;
  float beacon = panel(a-vec2(0.53,0.153),vec2(0.08,0.028));
  paint = mix(paint,shade,fillw(lamp-0.025,0.1));
  paint = mix(paint,c2*(0.4+0.6*p_lamp),fillw(min(lamp,beacon),0.08));
  paint = mix(paint,mix(c1,c2,0.43),fillw(bumper,0.12));
  float contact = length((q+vec2(0.0,0.85))*vec2(1.0,5.5))-0.88;
  return vec4(mix(c1*0.31,inked(paint,1.9*d),fillw(d,0.18)),fillw(min(d,contact),0.18));
}`,
});

export const lurcher = defineShape({
  name: 'truck-gap-lurcher',
  about: 'Bent knees, torn shirt and a slack jaw, with one grasping hand leading as the shoulders turn.',
  params: { gait: 0, pinch: 0, lean: 0, reach: 1, lead: 1 },
  glsl: `float limb(vec2 v, vec2 a, vec2 b) {
  vec2 e = b-a;
  return length(v-a-e*clamp(dot(v-a,e)/max(dot(e,e),0.0001),0.0,1.0));
}
vec4 shape(vec2 uv) {
  vec2 v = vec2(uv.x*p_lead,uv.y)*1.17;
  float turn = p_pinch;
  float stepSize = p_gait*0.12;
  vec2 hip = vec2(-0.07*turn,-0.16);
  vec2 chest = vec2(0.06+p_lean,0.22);
  float legs = 2.0;
  float arms = 2.0;
  float hands = 2.0;
  for (int i=0; i<2; i++) {
    float s = float(i)*2.0-1.0;
    vec2 knee = hip+vec2(s*(0.19-0.07*turn)+stepSize,-0.26+s*stepSize);
    vec2 foot = vec2(s*(0.26-0.14*turn)-stepSize,-0.74+s*stepSize);
    legs = min(legs,min(limb(v,hip,knee)-0.115,limb(v,knee,foot)-0.083));
    legs = min(legs,limb(v,foot,foot+vec2(0.107*s,-0.024))-0.075);
    vec2 shoulder = chest+vec2(s*(0.30-0.17*turn),-0.09*s*turn);
    vec2 elbow = shoulder+vec2(s*(0.22-0.14*turn),-0.10+s*(0.11+stepSize));
    vec2 wrist = elbow+vec2(s*(0.13-0.09*turn),p_reach*(0.26*s+0.035)-0.08*turn);
    arms = min(arms,min(limb(v,chest,shoulder)-0.14,limb(v,shoulder,elbow)-0.093));
    hands = min(hands,limb(v,elbow,wrist)-0.073);
    hands = min(hands,limb(v,wrist,wrist+vec2(0.078*s,-0.112))-0.065);
    hands = min(hands,limb(v,wrist,wrist+vec2(-0.036*s,-0.14))-0.031);
  }
  float rag = 0.09*abs(fract(v.x*7.5)-0.5);
  float shirt = max(limb(v,hip,chest)-0.27+turn*0.076,-v.y-0.32+rag*2.0);
  float coat = min(shirt,arms);
  vec2 h = v-chest-vec2(0.08+0.05*turn,0.32-0.46*stepSize);
  h.y += h.x*(0.24+0.92*p_lean);
  float skull = length(h*vec2(1.0,0.94))-0.297;
  float jaw = length((h+vec2(0.035,0.202))*vec2(1.0,1.14))-0.185;
  float face = min(skull,jaw);
  float d = min(min(legs,coat),min(hands,face));
  vec3 shade = c1*0.24;
  vec3 paint = c1*0.66;
  paint = mix(paint,c1,fillw(coat,0.12));
  paint = mix(paint,c0,fillw(hands,0.12));
  paint = mix(paint,shade,fillw(face-0.045,0.12));
  paint = mix(paint,c0*(0.87+0.4*h.y),fillw(face,0.14));
  vec2 eye = vec2(abs(h.x)-0.124,h.y-0.034);
  float socket = length(eye)-0.109;
  float mouth = length((h+vec2(0.025,0.174))*vec2(0.82,1.08))-0.114;
  paint = mix(paint,shade,fillw(min(socket,mouth),0.07));
  paint = mix(paint,c2,fillw(length(eye)-max(0.044,PIXEL*0.42),0.045));
  float contact = length((v+vec2(0.0,0.775))*vec2(1.0,4.4))-0.57;
  return vec4(mix(c1*0.4,inked(paint,d*1.75),fillw(d,0.14)),fillw(min(d,contact),0.14));
}`,
});
