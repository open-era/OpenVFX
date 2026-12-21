import { defineShape } from '../core/define.ts';

// A horizontal cut through the carving is an ellipse. Solve its near intersection
// with the view ray, returning depth, signed distance to the outline and local x,z.
export const stonePortrait = defineShape({
  name: 'stone-portrait',
  about: 'A turning carved head with recessed lids, a projecting nose and a fluted stone headdress.',
  params: { yaw: 0, breadth: 1, relief: 1, cuts: 14, grain: 0.5, vein: 0, mineral: 1, crown: 0 },
  glsl: `vec4 sectionHit(float x, vec2 centre, vec2 radii, vec2 axis) {
  vec2 ray = vec2(-axis.y, axis.x);
  vec2 a = radii * axis;
  float span = length(a);
  float side = x - dot(centre,axis);
  float u = clamp(side / span,-1.0,1.0);
  vec2 circle = (a*u + vec2(-a.y,a.x)*sqrt(max(0.0,1.0-u*u))) / span;
  vec2 point = centre + radii*circle;
  return vec4(dot(point,ray),abs(side)-span,point);
}
vec4 shape(vec2 uv) {
  float y = uv.y;
  if (p_crown > 0.5 && y < 0.405) return vec4(c0,0.0);
  vec2 axis = vec2(cos(p_yaw),sin(p_yaw));
  float jaw = smoothstep(-0.58,-0.06,y);
  float skull = sqrt(max(0.001,1.0-pow(max(0.0,y-0.33)/0.55,2.0)));
  float cap = smoothstep(0.46,0.50,y);
  float temple = 0.022*smoothstep(0.08,0.22,y)*(1.0-smoothstep(0.22,0.37,y));
  float brow = 0.043*(1.0-smoothstep(0.02,0.095,abs(y-0.24)));
  float chin = 0.045*(1.0-smoothstep(0.0,0.11,abs(y+0.49)));
  float lip = 0.035*(1.0-smoothstep(0.0,0.08,abs(y+0.29)));
  float band = p_crown*0.04*(1.0-smoothstep(0.055,0.07,abs(y-0.48)));
  float width = (0.255+0.214*jaw-temple+band+0.035*cap)*p_breadth;
  float depth = 0.265+0.285*jaw+band+0.03*cap;
  float shift = 0.256*(1.0-jaw)-0.018+(brow+chin+lip)*p_relief;
  vec2 radii = vec2(width,depth)*skull;
  vec4 h = sectionHit(uv.x,vec2(0.0,shift),radii,axis);
  float edge = max(h.y,max(-0.58-y,y-0.88));
  vec2 local = (h.zw-vec2(0.0,shift))/radii;
  float a = atan(local.x,local.y);
  float f = abs(a);
  float s = sin(a+p_yaw);
  float tilt = smoothstep(0.37,0.88,y) - 0.55*(1.0-jaw);
  float light = 0.53-0.42*s+0.32*tilt;
  float occlusion = 1.0;
  float ridge = 0.0;
  // A flat brow and chiseled cheek planes frame blank, almond-shaped stone eyes.
  float eye = (f-0.455)/0.327;
  float lid = y-0.115-0.018*eye;
  float socket = abs(lid)/0.118+eye*eye;
  float rim = abs(lid)/0.054+eye*eye;
  float arch = y-0.24-0.042*(1.0-eye*eye);
  float bridge = 1.0-smoothstep(0.09,0.23,f);
  float cheek = 1.0-smoothstep(0.0,0.14,abs(y+0.045+0.16*abs(f-0.58)));
  occlusion *= 0.36+0.64*smoothstep(0.58,1.52,socket);
  occlusion *= 0.55+0.45*smoothstep(-0.055,0.006,arch)+0.45*smoothstep(0.0,0.12,-arch);
  occlusion = min(1.0,occlusion);
  ridge += 0.25*cheek*(1.0-smoothstep(0.27,0.54,abs(f-0.58)));
  ridge += 0.34*(1.0-smoothstep(0.005,0.046,abs(arch)))*(1.0-smoothstep(0.88,1.43,abs(eye)));
  occlusion = mix(occlusion,1.0,bridge);
  if (rim < 1.0) {
    occlusion = 0.94;
    light = 0.79-0.15*eye-0.2*s;
  }
  occlusion *= 0.30+0.70*smoothstep(0.08,0.38,abs(rim-1.0));
  float mouth = y+0.292+0.025*smoothstep(0.12,0.43,f)-0.012*sin(13.0*f);
  float lips = 1.0-smoothstep(0.29,0.46,f);
  occlusion *= 1.0-lips*(1.0-smoothstep(0.008,0.024,abs(mouth)))*0.92;
  occlusion *= 1.0-lips*(1.0-smoothstep(0.012,0.044,abs(mouth-0.039)))*0.41;
  ridge += 0.35*lips*(1.0-smoothstep(0.01,0.039,abs(mouth+0.038)));
  occlusion *= 1.0-0.38*(1.0-smoothstep(0.01,0.067,abs(y+0.392)))*lips;
  // The grooves continue down the back to the nape. Two narrow fillets cross them.
  float hairline = 0.425-0.68*smoothstep(0.99,2.33,f);
  if (y > hairline) {
    float groove = cos(a*p_cuts+2.8*y);
    light = 0.31-0.21*s+0.29*tilt+0.16*groove;
    occlusion = 0.48+0.52*smoothstep(-0.97,-0.43,groove);
    ridge = 0.0;
    if (abs(y-0.48)<0.065) {
      light = 0.61-0.32*s;
      occlusion = 0.45+0.55*smoothstep(0.002,0.014,abs(abs(y-0.48)-0.042));
      ridge = 0.23*step(0.046,y-0.48);
    }
  }
  // Compare depths instead of sliding features across the outline at profile.
  float earY = clamp((y-0.025)/0.185,-1.0,1.0);
  float earRadius = sqrt(max(0.001,1.0-earY*earY));
  for (int i=0;i<2;i++) {
    float side = i==0 ? -1.0 : 1.0;
    vec4 ear = sectionHit(uv.x,vec2(0.467*side*p_breadth,-0.03),vec2(0.096,0.105)*earRadius,axis);
    ear.y = max(ear.y,abs(y-0.025)-0.185);
    if (ear.y<0.0 && (ear.x>h.x || edge>0.0)) {
      float bowl = length(vec2((ear.w+0.03)/0.088,(y-0.025)/0.16));
      light = 0.58-0.2*side*axis.x;
      occlusion = 0.35+0.65*smoothstep(0.47,0.77,bowl);
      ridge = 0.13;
      h = ear;
    }
    edge = min(edge,ear.y);
  }
  float flare = 1.0-smoothstep(0.01,0.068,abs(y+0.112));
  float tip = smoothstep(0.0,0.38,0.275-y)*smoothstep(-0.18,-0.085,y);
  float noseWidth = 0.052+0.025*tip+0.046*flare;
  vec4 nose = sectionHit(uv.x,vec2(0.0,0.476+0.064*tip*p_relief),vec2(noseWidth,0.087+0.072*tip*p_relief),axis);
  nose.y = max(nose.y,max(-0.175-y,y-0.265));
  if (nose.y<0.0 && (nose.x>h.x || edge>0.0)) {
    light = 0.62-0.27*nose.z/noseWidth-0.37*axis.y;
    occlusion = 0.29+0.71*smoothstep(-0.16,-0.072,y);
    occlusion *= 0.18+0.82*smoothstep(0.012,0.037,length(vec2(abs(nose.z)-0.081,y+0.13)));
    ridge = 0.12;
    h = nose;
  }
  edge = min(edge,nose.y);
  vec2 rock = h.zw*vec2(1.4,0.7)+vec2(y*0.48,y*1.52)+p_vein;
  float chisel = vnoise(rock*9.0);
  float chips = vnoise(rock*46.0);
  float crack = abs(rock.x+0.26*rock.y+0.16*chisel+0.03*chips-0.61);
  float weather = (chisel-0.5)*0.17+(chips-0.5)*0.21-0.48*(1.0-smoothstep(0.002,0.016,crack));
  light = clamp(floor((light+ridge)*7.0+0.5)/7.0+p_grain*weather,0.0,1.0);
  vec3 stone = mix(c1*0.62,c0,smoothstep(0.12,0.76,light));
  stone = mix(stone,c2,smoothstep(0.58,1.0,light));
  float grey = (stone.r+stone.g+stone.b)/3.0;
  stone = mix(stone,vec3(grey),p_mineral*0.63) * (0.57+0.43*light);
  return vec4(inked(stone*occlusion,edge*2.5),fillw(edge,0.15));
}`,
});

export const stonePlinth = defineShape({
  name: 'stone-portrait-plinth',
  about: 'A tapered neck set into a stepped round pedestal with a bevelled foot.',
  params: { spread: 1, yaw: 0, grain: 0.5, mineral: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = abs(uv.x);
  float neck = 0.265+0.095*smoothstep(0.52,0.74,-y);
  float d = max(x-neck,max(y+0.23,-0.78-y));
  float w = 0.56*p_spread;
  float top = max(x-w,abs(y+0.737)-0.039);
  float foot = max(x-w-0.034,abs(y+0.90)-0.042);
  float stem = max(x-w*0.89,abs(y+0.813)-0.078);
  float base = min(min(top,foot),stem);
  float value = 0.48-0.32*uv.x/neck+0.09*cos(uv.x*20.0+p_yaw);
  value *= 0.43+0.57*smoothstep(0.45,0.68,-y);
  if (base<d) {
    value = 0.56-0.34*uv.x/w;
    if (stem<min(top,foot)) value *= 0.54+0.19*cos(21.0*asin(clamp(uv.x/w,-1.0,1.0))+p_yaw);
    if (y > -0.724 || abs(y+0.876)<0.014) value += 0.33;
  }
  d = min(d,base);
  vec2 quarry = uv*vec2(35.0,48.0)+vec2(sin(p_yaw),cos(p_yaw))*3.0;
  value += p_grain*(vnoise(quarry)-0.5)*0.16;
  vec3 slab = mix(c1*0.28,c0,smoothstep(0.0,0.72,value));
  slab = mix(slab,c2,smoothstep(0.64,1.05,value));
  slab = mix(slab,vec3((slab.r+slab.g+slab.b)/3.0),p_mineral*0.68);
  return vec4(inked(slab,d*3.0),fillw(d,0.1));
}`,
});
