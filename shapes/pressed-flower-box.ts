import { defineShape } from '../core/define.ts';

const joinery = `
float panel(vec2 q, vec2 halfSize, float radius) {
  vec2 d = abs(q) - halfSize + radius;
  return length(max(d, vec2(0.0))) + min(max(d.x,d.y),0.0) - radius;
}`;

export const specimenTray = defineShape({
  name: 'specimen-tray',
  about: 'Bevelled keepsake case, inset mount and front escutcheon seen from above.',
  params: { depth: 0.18, rim: 0.08, shade: 0.0 },
  glsl: `${joinery}
vec4 shape(vec2 uv) {
  float h = uv.y + 0.27;
  float x = abs(uv.x);
  float side = 0.78 - 0.12 * clamp(h,-0.34,0.34);
  float face = panel(vec2(x,h),vec2(side,0.35),0.05);
  float body = panel(vec2(x,h + p_depth*0.5),vec2(side,0.35 + p_depth*0.5),0.05);
  vec3 rgb = c0 * (0.55 + 0.27 * smoothstep(-0.35-p_depth,-0.35,h));
  float bottom = h + 0.35 + p_depth;
  rgb = mix(rgb,c1,0.68 * stroke(bottom-0.04,0.015));
  rgb = mix(rgb,c1,fillw(x-0.78,0.06) * fillw(0.685-x,0.06) * 0.62);
  float lock = panel(vec2(x,h+0.35+0.42*p_depth),vec2(0.102,0.39*p_depth),0.023);
  rgb = mix(rgb,c1,fillw(lock,0.12));
  rgb = mix(rgb,c0*0.3,fillw(length(vec2(x,h+0.35+0.4*p_depth))-0.028,0.06));
  vec3 rail = mix(c1,c0,0.42 + 0.25*h);
  rail = mix(rail,c2,stroke(face+0.027,0.012)*0.78);
  rgb = mix(rgb,rail,fillw(face,0.15));
  rgb = mix(rgb,c0*0.36,fillw(face+p_rim*0.78,0.13));
  vec3 mount = mix(c2,c1,0.12 + 0.14*(h+0.35));
  mount *= 1.0 - 0.34*smoothstep(0.10,0.32,h) - 0.34*p_shade;
  rgb = mix(rgb,mount,fillw(face+p_rim,0.12));
  return vec4(inked(rgb,body),fillw(body,0.2));
}`,
});

export const botanicalLid = defineShape({
  name: 'botanical-lid',
  about: 'Foreshortened hinged lid with double inlay, compass stamp and folded latch.',
  params: { lift: 0, height: 0.68, stamp: 0.18 },
  glsl: `${joinery}
vec4 shape(vec2 uv) {
  float reach = mix(-0.715,p_height,p_lift);
  float y = uv.y - 0.078;
  float t = clamp(y*sign(reach)/max(0.001,abs(reach)),0.0,1.0);
  float x = abs(uv.x);
  float side = 0.753 + t*mix(0.085,-0.036,p_lift);
  float span = abs(reach)*0.5;
  float z = y-reach*0.5;
  float edge = panel(vec2(x,z),vec2(side,span+0.032),0.03);
  float front = panel(vec2(x,y-reach),vec2(0.113,0.075),0.022);
  float hinge = panel(vec2(abs(x-0.51),y),vec2(0.081,0.053),0.016);
  float d = min(edge,min(front,hinge));
  vec3 rgb = mix(c0,c1,0.22+0.56*t);
  rgb *= mix(1.0,0.58,step(0.0,reach));
  rgb = mix(rgb,c0*0.44,fillw(edge+0.074,0.12));
  rgb = mix(rgb,c1,stroke(edge+0.047,0.023));
  rgb = mix(rgb,c2,stroke(edge+0.101,0.011)*0.72);
  vec2 q = vec2(uv.x,z*0.35/max(span,0.01));
  float diamond = abs(q.x)*0.65+abs(q.y);
  float medallion = stroke(diamond-p_stamp,0.019);
  float star = fillw(sqrt(abs(q.x))+sqrt(abs(q.y))-sqrt(p_stamp*0.78),0.09);
  float pin = fillw(length(vec2(x-0.44,q.y))-0.025,0.04);
  rgb = mix(rgb,c1,max(max(medallion,star),pin)*smoothstep(0.07,0.19,span));
  rgb = mix(rgb,c2,fillw(front,0.09));
  rgb = mix(rgb,c0*0.5,fillw(length(vec2(x,y-reach))-0.034,0.06));
  rgb = mix(rgb,c1,fillw(hinge,0.08));
  return vec4(inked(rgb,d),fillw(d,0.16));
}`,
});

export const pressedSprig = defineShape({
  name: 'pressed-sprig',
  about: 'Pressed, veined petals, a pair of pointed leaves and a mounting strip on a stem.',
  params: { petals: 7, radius: 0.53, phase: 0, bend: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float stemX = uv.x - p_bend*(0.26-y);
  float stem = max(abs(stemX)-0.032,abs(y+0.29)-0.55);
  vec2 leaf = vec2(abs(stemX),y+0.56+0.1*sign(stemX));
  vec2 v = vec2(leaf.x+leaf.y,leaf.y-leaf.x)*0.7071;
  float blade = max(abs(v.y)-0.117*(1.0-pow(abs(v.x-0.29)/0.29,2.0)),abs(v.x-0.29)-0.29);
  float plant = min(stem,blade);
  vec3 rgb = c1 * (0.47+0.36*step(0.0,v.y));
  rgb = mix(rgb,c2,stroke(v.y,0.022)*fillw(blade,0.1)*0.6);
  float strip = max(abs(stemX)-0.21,abs(y+0.697+stemX*0.19)-0.052);
  rgb = mix(rgb,mix(c2,c0,0.24),fillw(strip,0.12));
  vec2 q = vec2(uv.x,(y-0.24)*1.13);
  float a = atan(q.y,q.x+0.00001)+p_phase;
  float slice = 6.2831853/p_petals;
  float angle = mod(a+0.5*slice,slice)-0.5*slice;
  float r = length(q)/p_radius;
  vec2 f = vec2(cos(angle)*r,sin(angle)*r);
  float rib = f.y/(0.255*slice+0.19*slice*f.x);
  float petal = (length(vec2((f.x-0.54)*2.12,rib))-1.0)*p_radius*0.37;
  petal += 0.018*sin(a*p_petals*3.0)*smoothstep(0.69,1.0,r);
  float heart = (r-0.274)*p_radius;
  vec3 pigment = mix(c0,c1,0.42*(1.0-smoothstep(0.16,0.88,r)) + 0.2*step(0.0,f.y));
  pigment = mix(pigment,c2,0.34*stroke(f.y,0.042)*fillw(r-0.81,0.15));
  pigment = mix(pigment,c1*0.48,0.76*smoothstep(-0.043,0.0,petal));
  rgb = mix(rgb,pigment,fillw(petal,0.16));
  rgb = mix(rgb,c1*0.55,fillw(heart,0.2));
  rgb = mix(rgb,c2,fillw(heart+0.044,0.11));
  float d = min(min(plant,strip),min(petal,heart));
  return vec4(inked(rgb,d*2.2),fillw(d,0.24));
}`,
});

export const shiftingSand = defineShape({
  name: 'parting-sand-banks',
  about: 'Granular ridges part from the middle, piling up along the edges of the find.',
  params: { gap: 0, cover: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,uv.y+0.26);
  float noise = vnoise(uv*9.0+PLAY*6.0);
  float ridge = abs(q.x) + 0.1*noise + 0.06*sin(10.0*q.y+PLAY*4.0);
  vec2 mound = abs(vec2(q.x,q.y+0.065)) - vec2(0.76,0.455);
  float bank = length(max(mound,vec2(0.0))) + min(max(mound.x,mound.y),0.0) - 0.171 - 0.035*noise;
  float channel = 1.23*p_gap - 0.19 - ridge + 0.86*(1.0-p_cover);
  float d = max(bank,channel);
  float grain = hash21(floor(uv*84.0)+PLAY);
  float wave = sin(31.0*q.y+6.0*noise+ridge*7.0);
  vec3 sand = mix(c0,c1,0.23+0.22*wave+0.20*grain);
  sand = mix(sand,c2,0.6*step(0.91,grain)+0.36*stroke(channel+0.052,0.041));
  return vec4(inked(sand,d),fillw(d,0.19));
}`,
});

// 3D-first splits: the tray and lid drawings are evaluated at art coordinates recovered from each layer's quad
// (its placement offset and uv scale), so the same art lands exactly where the original 2D drawing put it while the
// two layers can stand on different planes in space. Complementary alpha coverage keeps the flat 2D composite
// exactly the original single drawing.
// The engine's stroke, but the pixel theme's minimum line width is measured in art units: these shapes evaluate
// the original art through a scaled uv, so one art pixel corresponds to p_sy times PIXEL in uv.
const artStroke = `
float strokeS(float d, float w) {
  if (uStyle.x > 0.5) return step(abs(d), max(w, 0.5 * PIXEL * p_sy));
  float s = max(fwidth(d) * 0.75 + 0.0005, min(EDGE * 0.12, w * 0.5));
  return 1.0 - smoothstep(-2.0 * s, 0.0, abs(d) - w);
}`;

const trayCore = `${joinery}${artStroke}
vec4 trayCore(vec2 a) {
  float h = a.y + 0.27;
  float x = abs(a.x);
  float side = 0.78 - 0.12 * clamp(h,-0.34,0.34);
  float face = panel(vec2(x,h),vec2(side,0.35),0.05);
  float body = panel(vec2(x,h + p_depth*0.5),vec2(side,0.35 + p_depth*0.5),0.05);
  vec3 rgb = c0 * (0.55 + 0.27 * smoothstep(-0.35-p_depth,-0.35,h));
  float bottom = h + 0.35 + p_depth;
  rgb = mix(rgb,c1,0.68 * strokeS(bottom-0.04,0.015));
  rgb = mix(rgb,c1,fillw(x-0.78,0.06) * fillw(0.685-x,0.06) * 0.62);
  float lock = panel(vec2(x,h+0.35+0.42*p_depth),vec2(0.102,0.39*p_depth),0.023);
  rgb = mix(rgb,c1,fillw(lock,0.12));
  rgb = mix(rgb,c0*0.3,fillw(length(vec2(x,h+0.35+0.4*p_depth))-0.028,0.06));
  vec3 rail = mix(c1,c0,0.42 + 0.25*h);
  rail = mix(rail,c2,strokeS(face+0.027,0.012)*0.78);
  rgb = mix(rgb,rail,fillw(face,0.15));
  rgb = mix(rgb,c0*0.36,fillw(face+p_rim*0.78,0.13));
  vec3 mount = mix(c2,c1,0.12 + 0.14*(h+0.35));
  mount *= 1.0 - 0.34*smoothstep(0.10,0.32,h) - 0.34*p_shade;
  rgb = mix(rgb,mount,fillw(face+p_rim,0.12));
  return vec4(inked(rgb,body), fillw(body,0.2));
}
float trayMask(vec2 a) {
  // Split at the crease between the top face and the front wall (art row -0.62) with a soft seam.
  return smoothstep(-0.635, -0.605, a.y);
}`;

export const trayTop = defineShape({
  name: 'specimen-tray-top',
  about: 'Inset mount, bevel and rim of the keepsake case, for the horizontal top face of the box.',
  params: { depth: 0.18, rim: 0.08, shade: 0, ax: 0, ay: 0, sx: 1, sy: 1 },
  glsl: `${trayCore}
vec4 shape(vec2 uv) {
  vec2 a = vec2(p_ax + p_sx*uv.x, p_ay + p_sy*uv.y);
  vec4 core = trayCore(a);
  return vec4(core.rgb, core.a * trayMask(a));
}`,
});

export const trayFront = defineShape({
  name: 'specimen-tray-front',
  about: 'Front wall, side bands and lock plate of the keepsake case, for its vertical front face.',
  params: { depth: 0.18, rim: 0.08, shade: 0, ax: 0, ay: 0, sx: 1, sy: 1 },
  glsl: `${trayCore}
vec4 shape(vec2 uv) {
  vec2 a = vec2(p_ax + p_sx*uv.x, p_ay + p_sy*uv.y);
  vec4 core = trayCore(a);
  float w = trayMask(a);
  float denom = 1.0 - core.a * w;
  return vec4(core.rgb, denom > 1e-4 ? core.a * (1.0 - w) / denom : 0.0);
}`,
});

const lidCore = `${joinery}${artStroke}
vec4 lidCore(vec2 a) {
  float reach = mix(-0.715,p_height,p_lift);
  float y = a.y - 0.078;
  float t = clamp(y*sign(reach)/max(0.001,abs(reach)),0.0,1.0);
  float x = abs(a.x);
  float side = 0.753 + t*mix(0.085,-0.036,p_lift);
  float span = abs(reach)*0.5;
  float z = y-reach*0.5;
  float edge = panel(vec2(x,z),vec2(side,span+0.032),0.03);
  float front = panel(vec2(x,y-reach),vec2(0.113,0.075),0.022);
  float hinge = panel(vec2(abs(x-0.51),y),vec2(0.081,0.053),0.016);
  float d = min(edge,min(front,hinge));
  vec3 rgb = mix(c0,c1,0.22+0.56*t);
  rgb *= mix(1.0,0.58,step(0.0,reach));
  rgb = mix(rgb,c0*0.44,fillw(edge+0.074,0.12));
  rgb = mix(rgb,c1,strokeS(edge+0.047,0.023));
  rgb = mix(rgb,c2,strokeS(edge+0.101,0.011)*0.72);
  vec2 q = vec2(a.x,z*0.35/max(span,0.01));
  float diamond = abs(q.x)*0.65+abs(q.y);
  float medallion = strokeS(diamond-p_stamp,0.019);
  float star = fillw(sqrt(abs(q.x))+sqrt(abs(q.y))-sqrt(p_stamp*0.78),0.09);
  float pin = fillw(length(vec2(x-0.44,q.y))-0.025,0.04);
  rgb = mix(rgb,c1,max(max(medallion,star),pin)*smoothstep(0.07,0.19,span));
  rgb = mix(rgb,c2,fillw(front,0.09));
  rgb = mix(rgb,c0*0.5,fillw(length(vec2(x,y-reach))-0.034,0.06));
  rgb = mix(rgb,c1,fillw(hinge,0.08));
  return vec4(inked(rgb,d),fillw(d,0.16));
}`;

export const lidClosed = defineShape({
  name: 'botanical-lid-closed',
  about: 'Hinged lid inlay and latch, for the lid lying closed across the top of the case.',
  params: { lift: 0, height: 0.68, stamp: 0.18, ax: 0, ay: 0, split: 1, sx: 1, sy: 1 },
  glsl: `${lidCore}
vec4 shape(vec2 uv) {
  vec2 a = vec2(p_ax + p_sx*uv.x, p_ay + p_sy*uv.y);
  vec4 core = lidCore(a);
  return vec4(core.rgb, core.a * clamp(p_split, 0.0, 1.0));
}`,
});

export const lidOpen = defineShape({
  name: 'botanical-lid-open',
  about: 'Hinged lid inlay and latch, for the lid raised upright above the back of the case.',
  params: { lift: 0, height: 0.68, stamp: 0.18, ax: 0, ay: 0, split: 1, sx: 1, sy: 1 },
  glsl: `${lidCore}
vec4 shape(vec2 uv) {
  vec2 a = vec2(p_ax + p_sx*uv.x, p_ay + p_sy*uv.y);
  vec4 core = lidCore(a);
  float w = clamp(p_split, 0.0, 1.0);
  float denom = 1.0 - core.a * w;
  return vec4(core.rgb, denom > 1e-4 ? core.a * (1.0 - w) / denom : 0.0);
}`,
});

