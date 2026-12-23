import { defineShape } from '../core/define.ts';

export const depositBox = defineShape({
  name: 'deposit-box',
  about: 'A slotted carton with a folded front, a recessed side and a projecting lid.',
  params: { depth: 0.51, mouth: 0.42, warmth: 0.3, spark: 0 },
  glsl: `vec4 shape(vec2 uv) {
    // Straighten the long edges of the carton. The lid and the paper share this plane.
    float x = uv.x;
    float y = uv.y + 0.12*x;
    float v = y / 0.214;
    float a = x - 0.20*v;
    float lid = max(abs(a)-0.58, abs(y)-0.214);
    float side = clamp((x-0.55)/0.18, -1.0, 1.0);
    float h = 0.192*side-y;
    float wall = max(abs(x)-0.73, max(-h,h-p_depth));
    float seam = abs(x-0.37);
    float front = (x+0.18)/0.55;
    float down = h/p_depth;
    float fold = down-0.63+0.51*abs(front);
    float heat = max(0.0,1.0-length(vec2(front*0.77, (down-0.49)*1.45)));
    float paper = 0.25+0.14*down+0.17*step(0.0,fold);
    vec3 face = mix(c0,c1,clamp(paper,0.0,1.0));
    face = mix(face,c2,clamp(p_warmth*heat*(1.78-0.55*step(0.0,fold)),0.0,1.0));
    face = mix(face,c1*0.62,0.65*fillw(abs(fold)*p_depth-0.009,0.06));
    float edge = max(abs(side),abs(down*2.0-1.0));
    vec3 flank = mix(c1,c0,0.12+0.15*(1.0-side));
    flank = mix(flank,c2,p_warmth*0.73*max(0.0,1.0-edge));
    flank = mix(flank,c1,0.53*fillw(abs(down-0.48-0.38*side)*p_depth-0.008,0.07));
    vec3 rgb = mix(face,flank,step(0.37,x));
    rgb = mix(rgb,c2,0.48*fillw(seam-0.009,0.08));
    rgb = mix(rgb,c1,0.65*fillw(h-0.109,0.10));
    float lip = max(abs(x)-0.78, max(0.214*clamp((x-0.58)/0.20,-1.0,1.0)-y-0.059,y-0.214*clamp((x-0.58)/0.20,-1.0,1.0)));
    rgb = mix(rgb,mix(c1,c0,0.22),fillw(lip,0.22));
    vec3 top = mix(c0,c2,0.23+0.12*v+0.18*p_warmth);
    top = mix(top,c2,0.74*fillw(abs(y+0.196)-0.009,0.06));
    float slit = max(abs(a)-p_mouth,abs(y)-0.043);
    top = mix(top,c2,fillw(slit-0.014,0.12));
    vec3 inside = mix(c1,c2,0.55*p_spark)*0.35;
    inside = mix(inside,c2,smoothstep(0.31,0.6,p_warmth));
    top = mix(top,inside,fillw(slit,0.10));
    rgb = mix(rgb,top,fillw(lid,0.4));
    float d = min(wall,min(lid,lip));
    return vec4(inked(rgb,d),fillw(d,0.39));
  }`,
});

export const depositNote = defineShape({
  name: 'deposit-note',
  about: 'A ruled sheet with a turned corner, clipped along the near edge of the slit.',
  params: { half: 0.31, length: 0.63, bottom: 0.12, lean: 0, curl: 0.06, lines: 3 },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y+0.12*uv.x;
    float t = y-p_bottom;
    float x = uv.x-p_lean*y-p_curl*t*t;
    float right = p_half-x;
    float top = p_length-t;
    float tab = p_half*0.44;
    float corner = (tab-right-top)*0.707;
    float sheet = max(max(abs(x)-p_half,max(-t,-top)),corner);
    float d = max(sheet,-y-0.018);
    vec3 face = mix(c0,c1,0.07+0.17*pow(abs(abs(x)/p_half),2.0));
    float margin = x+p_half*0.75;
    float row = top/p_length;
    float heading = max(abs(row-0.18)*p_length-0.025,abs(margin-0.39*p_half)-0.40*p_half);
    float z = (row-0.38)*p_lines/0.49;
    float line = abs(fract(z+0.5)-0.5)*p_length*0.49/p_lines;
    float end = p_half*(1.43-0.48*step(p_lines-1.5,z));
    float ruling = max(max(line-0.011,max(-margin,margin-end)),max(0.33-row,row-0.86));
    face = mix(face,c1,0.83*fillw(ruling,0.065));
    face = mix(face,c2,fillw(heading,0.10));
    face = mix(face,c2,fillw(max(right,top)-tab,0.12));
    face = mix(face,c1,0.50*fillw(y-0.038,0.08));
    return vec4(inked(face,d),fillw(d,0.29));
  }`,
});

export const depositShine = defineShape({
  name: 'deposit-shine',
  about: 'A pair of small diamond glints following the two ends of the slot.',
  params: { mouth: 0.42, gleam: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x)-p_mouth-p_drift;
    float y = uv.y+0.12*uv.x-p_drift*(1.3+0.45*sign(uv.x));
    float r = p_gleam*(0.10+0.02*sign(uv.x));
    float star = abs(x)*1.35+abs(y)+sqrt(abs(x*y))*1.4-r;
    float bar = max(abs(uv.x)-p_mouth,abs(uv.y+0.12*uv.x+0.034)-0.017*p_gleam);
    float d = min(star,bar);
    return vec4(mix(c0,c1,fillw(star,0.12)),fillw(d,0.09));
  }`,
});
