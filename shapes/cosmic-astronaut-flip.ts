import { defineShape } from '../core/define.ts';

// Each angular sector contains one distant star. All sectors share a single draw.
export const starField = defineShape({
  name: 'astronaut-star-field',
  about: 'Sparse four-point stars twinkling at different depths around a spacewalker.',
  params: { count: 9, phase: 0, shimmer: 1, layers: 1, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sector = 6.2831853 / p_count;
  float index = floor((atan(uv.y,uv.x) - p_phase) / sector + 0.5);
  float key = mod(index,p_count);
  if (abs(mod(key,p_layers) - p_layer) > 0.5) return vec4(0.0);
  float seed = hash21(vec2(key,PLAY*24.0));
  float angle = p_phase + sector*(index + 0.32*(seed-0.5));
  float radius = 0.69 + 0.205*hash21(vec2(1.7,key+PLAY));
  vec2 q = abs(uv - vec2(cos(angle),sin(angle))*radius);
  float shine = 0.79 + 0.21*p_shimmer*sin(8.0*U + 6.2831853*seed);
  float r = (0.054+0.052*seed)*shine*smoothstep(0.0,0.12+0.09*seed,min(U,1.0-U));
  float d = max(q.x,q.y) + 3.1*min(q.x,q.y) - r;
  return vec4(mix(c1,c0,smoothstep(0.0,0.045,length(q))), fillw(d,0.055));
}`,
});

// Coordinates are in the astronaut's local frame, with the waist just below the origin.
export const flightSuit = defineShape({
  name: 'astronaut-flight-suit',
  about: 'Jointed pressure suit, backpack, ribbed cuffs, mittens and helmet shell.',
  params: { reach: 0.6, bend: 0.5, rock: 0, part: -1 },
  glsl: `float panel(vec2 q, vec2 b, float r) {
  vec2 v = abs(q) - b + r;
  return length(max(v, 0.0)) + min(max(v.x, v.y), 0.0) - r;
}
float linkDist(vec2 p, vec2 a, vec2 b) {
  vec2 v = b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.0,1.0));
}
vec4 shape(vec2 uv) {
  float side = uv.x < 0.0 ? -1.0 : 1.0;
  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 shoulder = vec2(0.225, 0.109);
  vec2 elbow = vec2(0.36 + 0.105*p_reach, 0.022 + side*0.085 + 0.065*p_rock);
  vec2 hand = elbow + vec2(0.117 + p_reach*0.109, side*(0.134+0.072*p_rock) + 0.022);
  vec2 hip = vec2(0.113, -0.222);
  float curl = p_bend * (0.6 - side*0.39) + 0.062*p_rock;
  vec2 knee = vec2(0.144 + 0.196*curl, -0.466 + 0.086*curl);
  vec2 heel = knee + vec2(0.045 - 0.16*curl + 0.04*p_rock, -0.226 + 0.119*curl);
  vec2 boot = q-heel;
  float sole = panel(boot-vec2(0.037,-0.054), vec2(0.139,0.082),0.044);
  float leg = min(linkDist(q,hip,knee)-0.111,linkDist(q,knee,heel)-0.094);
  float arm = min(linkDist(q,shoulder,elbow)-0.102,linkDist(q,elbow,hand)-0.081);
  vec2 grip = q-hand;
  float glove = min(length(grip)-0.097,length(grip+vec2(0.05,-0.069))-0.047);
  float pack = panel(q-vec2(0.0,0.048),vec2(0.31,0.308),0.055);
  float torso = panel(q-vec2(0.0,-0.033),vec2(0.239,0.286),0.1);
  float head = length((q-vec2(0.0,0.49))*vec2(0.96,1.0))-0.338;
  float radio = panel(q-vec2(0.334,0.465),vec2(0.044,0.105),0.032);
  float body = min(min(min(leg,sole),min(arm,glove)),min(min(pack,torso),min(head,radio)));
  vec3 seam = c1*0.34;
  vec3 cloth = mix(c0,c2,0.82);
  vec3 paint = mix(cloth,c0,0.66*smoothstep(-0.12,0.3,uv.x));
  // A reinforced knee and two sealing bands on the raised sleeve.
  float bands = min(abs(length(q-knee)-0.052)-0.026,abs(length(grip)-0.136)-0.036);
  paint = mix(paint,c0,fillw(bands,0.08));
  paint = mix(paint,seam,fillw(abs(length(grip)-0.164)-0.022,0.05));
  if (leg < 0.0 && abs(boot.y-0.051) < 0.023) paint = mix(c1,c0,0.32);
  if (sole < 0.0) paint = boot.y < -0.073 ? seam : c0;
  if (glove < 0.0) paint = mix(cloth,c0,smoothstep(-0.04,0.05,grip.x));
  if (pack < 0.0 && arm > -0.012) paint = mix(seam,c1,0.48);
  if (torso < 0.0) {
    paint = mix(cloth,c0,smoothstep(0.08,0.235,q.x)*0.75);
    if (abs(q.y+0.182)<0.039) paint = seam;
    if (panel(q-vec2(0.0,-0.181),vec2(0.066,0.045),0.012)<0.0) paint = c0;
    if (panel(q-vec2(0.0,0.015),vec2(0.157,0.104),0.027)<0.0) paint = seam;
    if (panel(q-vec2(0.0,0.035),vec2(0.122,0.045),0.012)<0.0) paint = c0;
    if (length(q-vec2(0.086,-0.046))<0.021) paint = c2;
  }
  if (radio < 0.0) paint = c0;
  if (head < 0.0) {
    paint = mix(cloth,c0,smoothstep(0.08,0.44,uv.x-uv.y+0.48));
    if (head > -0.021) paint = seam;
  }
  // The suit is drawn as five depth slices of the same picture: backpack at the back, each pair of limbs
  // turned outward from the body, torso in the middle and helmet with its radio in front.
  float owner = head < 0.0 || radio < 0.0 ? 4.0 : torso < 0.0 ? 2.0
    : pack < 0.0 && arm > -0.012 ? 0.0 : side < 0.0 ? 1.0 : 3.0;
  if (p_part > -0.5 && abs(owner - p_part) > 0.5) return vec4(0.0);
  return vec4(inked(paint,body*2.2),fillw(body,0.13));
}`,
});

export const sunVisor = defineShape({
  name: 'astronaut-sun-visor',
  about: 'Dark bubble glass with a curved horizon, a passing reflection and a bright rim.',
  params: { sweep: 0, lens: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv-vec2(0.0,0.474))/vec2(0.29,0.235*p_lens);
  float d = length(q*vec2(0.95,1.0)) + 0.2*abs(q.x*q.y) - 1.0;
  float horizon = q.y+0.075-0.29*q.x*q.x+0.14*p_sweep*q.x;
  vec3 glass = mix(c1*0.13,c1*0.62,smoothstep(-0.42,0.92,q.y));
  glass = mix(glass,c0,0.86*(1.0-smoothstep(-0.04,0.0,horizon)));
  glass = mix(glass,c2,0.65*fillw(abs(horizon)-0.032,0.06));
  vec2 glint = q-vec2(-0.38+0.28*p_sweep,0.44);
  glint.y -= glint.x*0.48;
  float slit = length(glint*vec2(0.53,1.0))-0.119;
  glass = mix(glass,c2,fillw(min(slit,length(glint-vec2(0.36,0.0))-0.06),0.09));
  glass = mix(glass,c1*0.23,smoothstep(-0.122,-0.092,d));
  return vec4(inked(glass,d),fillw(d*0.235,0.09));
}`,
});
