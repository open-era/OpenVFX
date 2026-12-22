import { defineShape } from '../core/index.ts';

export const porcelainCup = defineShape({
  name: 'porcelain-cup',
  about: 'A glazed cup with a rolled lip, a recessed drink and a hollow handle.',
  params: { handle: 0.24, height: 1, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x + 0.105, uv.y / p_height);
    vec2 h = (q - vec2(0.52, 0.015)) / vec2(p_handle, 0.26);
    float loopD = abs(length(h) - 0.78) * 0.24 - 0.061;
    vec2 b = abs(vec2(q.x, q.y + 0.02)) - vec2(0.31 + 0.075*q.y, 0.205);
    float bowl = length(max(b, 0.0)) + min(max(b.x,b.y),0.0) - 0.23;
    bowl = max(bowl,q.y-0.32);
    float lip = (length(vec2(q.x, (q.y-0.32)*3.6)) - 0.571)/3.6;
    float body = min(bowl,lip);
    float d = min(body,loopD);
    vec3 glaze = mix(c0,c1,max(0.0,p_tint));
    if (p_tint < 0.0) {
      float reflection = max(max(c0.r,c0.g),c0.b);
      glaze = mix(c0,vec3(reflection),0.94)/max(0.1,reflection);
    }
    float shade = smoothstep(0.13,0.58,abs(q.x+0.058)) + smoothstep(0.21,0.47,-q.y);
    float curve = 0.94 - 0.09*smoothstep(-0.29,0.56,q.x);
    vec3 wall = mix(glaze*curve,c2,0.29*shade);
    float foot = q.y + 0.338 - 0.25*q.x*q.x;
    wall = mix(wall,c2,0.85*fillw(foot,0.065));
    wall = mix(wall,glaze,0.78*stroke(foot+0.034,0.012));
    float shine = length((q-vec2(-0.44,0.093))*vec2(1.0,0.29))-0.025;
    wall = mix(wall,glaze,fillw(shine,0.09));
    vec3 ear = mix(glaze,c2,0.18+0.26*smoothstep(-0.1,0.8,-h.y));
    vec3 rgb = mix(ear,wall,fillw(body,0.15));
    rgb = mix(rgb,glaze,fillw(lip,0.12));
    float well = (length(vec2(q.x, (q.y-0.32)*4.75))-0.498)*0.21;
    vec3 tea = mix(c2,c1,0.16)*0.76;
    tea = mix(tea,c2,0.55*smoothstep(0.32,0.414,q.y));
    float glint = abs(length(vec2(q.x+0.07, (q.y-0.33)*5.0))-0.327)*0.2;
    tea = mix(tea,glaze,0.79*stroke(glint,0.014)*smoothstep(0.08,0.26,-q.x));
    rgb = mix(rgb,tea,fillw(well,0.08));
    rgb = mix(rgb,c2*0.25,0.86*fillw(-d-0.018,0.07));
    return vec4(inked(rgb,d),fillw(d,0.11));
  }`,
});

export const cupSmile = defineShape({
  name: 'cup-smile',
  about: 'Paired bright eyes squeeze into arches above a curved smile.',
  params: { blink: 0, smile: 1, part: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float mode = p_part;
    vec2 sUv = abs(mode) < 0.25 ? uv : uv * 0.16;
    vec2 q = abs(mode) < 0.25 ? vec2(abs(sUv.x+0.105),sUv.y) : abs(mode) < 1.5 ? sUv : vec2(abs(sUv.x),sUv.y);
    vec2 e = abs(mode) < 0.25 ? q-vec2(0.204,0.014) : q;
    float openEye = length(e*vec2(1.0,0.75))-0.047;
    float lid = length(vec2(max(abs(e.x)-0.043,0.0),e.y+9.0*e.x*e.x))-0.017;
    float eye = mix(openEye,lid,p_blink);
    float my = abs(mode) < 0.25 ? q.y+0.087 : q.y;
    float mouth = length(vec2(max(q.x-0.071,0.0),my-p_smile*6.8*q.x*q.x))-0.016;
    float d = abs(mode) < 0.25 ? min(eye,mouth) : mode > 1.5 ? mouth : eye;
    float catchLight = length(e-vec2(-0.011,0.022))-0.015;
    float blinkMask = mode > 1.5 ? 0.0 : (1.0-p_blink);
    vec3 rgb = mix(mix(c0,c2,0.3)*0.12,c1,fillw(catchLight,0.035)*blinkMask);
    return vec4(rgb,fillw(d,0.05));
  }`,
});

export const cupRouge = defineShape({
  name: 'cup-rouge',
  about: 'A pair of soft oval cheek spots with slanted porcelain glints.',
  params: { spread: 0.3, radius: 0.13, bloom: 1, tint: 0, side: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(p_side) < 0.25 ? vec2(abs(uv.x+0.105)-p_spread,uv.y+0.098) : vec2(uv.x*p_side,uv.y) * 0.32;
    float r = max(p_radius*p_bloom,0.0001);
    vec2 local = q / r;
    float x = length(local*vec2(1.0,1.65));
    float d = (x-1.0)*r*0.64;
    float line = length(vec2(abs(local.x-local.y*0.42)-0.19,max(abs(local.y)-0.17,0.0)))-0.066;
    vec3 silk = mix(c1,vec3(max(max(c0.r,c0.g),c0.b)),p_tint);
    vec3 rose = mix(c0,silk,0.23+0.4*smoothstep(0.16,1.03,x));
    rose = mix(rose,mix(c2,silk,p_tint),0.75*fillw(line*r,0.026));
    float cover = mix(fillw(d,0.16),1.0-smoothstep(0.38,1.17,x),smoothstep(0.1,0.5,EDGE));
    return vec4(rose,cover*smoothstep(0.0,0.07,p_bloom));
  }`,
});

export const cupHeart = defineShape({
  name: 'cup-heart',
  about: 'Heart-shaped puffs with two round lobes and a little reflected glint.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(abs(uv.x),uv.y);
    float lobe = length(q-vec2(0.33,0.25))-0.44;
    float point = max((q.x-q.y-0.78)*0.707,q.y+0.045);
    float d = min(lobe,point);
    float dotD = length(uv-vec2(-0.4,0.4))-0.104;
    vec3 rgb = mix(c1,c0,smoothstep(-0.72,0.19,q.y));
    rgb = mix(rgb,c2,fillw(dotD,0.22));
    return vec4(inked(rgb,d),fillw(d,0.45));
  }`,
});
