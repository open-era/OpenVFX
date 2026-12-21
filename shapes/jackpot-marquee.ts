import { defineShape } from '../core/define.ts';

export const prizeCase = defineShape({
  name: 'jackpot-case',
  about: 'A stepped chrome lip and a recessed, fluted reel window.',
  params: { height: 0.45, rim: 0.1, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv) - vec2(0.82, p_height) + 0.055;
    float d = length(max(q, 0.0)) + min(max(q.x,q.y), 0.0) - 0.055;
    float edge = d - p_rim;
    float ridge = d / p_rim;
    float beam = halo(uv.x - 0.4*uv.y - p_shine, 0.28);
    vec3 trim = mix(c0,c2,0.27 + 0.23*uv.y + 0.48*beam);
    vec3 bed = c1 * (0.24 + 0.14*uv.y);
    vec3 col = mix(bed,trim,stroke(ridge - 0.72,0.27));
    col = mix(col,trim,stroke(ridge + 0.83,0.18));
    float pane = fillw(d + p_rim*1.07,0.2);
    float flute = abs(fract(uv.x * 2.0 + 0.5) - 0.5);
    vec3 panel = mix(c1*0.55,c0*0.36, 0.4 + uv.y * 0.78 + beam*0.18);
    col = mix(col, mix(panel,bed,smoothstep(0.46,0.49,flute)), pane);
    return vec4(inked(col,edge*2.5),fillw(edge,0.12));
  }`,
});

export const prizeLights = defineShape({
  name: 'jackpot-lamps',
  about: 'Glass bulbs on four connected runs with a pair of hot fronts and cooling tails.',
  params: { height: 0.45, across: 10, down: 5, radius: 0.06, phase: 0, tail: 0.29, win: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 span = vec2(0.82,p_height);
    vec2 n = vec2(p_across,p_down);
    vec2 stepSize = 2.0*span/n;
    vec2 cell = clamp(floor((uv+span)/stepSize+0.5),vec2(0.0),n);
    vec2 center = cell*stepSize-span;
    bool top = uv.y > 0.0;
    bool right = uv.x > 0.0;
    float halfRun = p_across + p_down;
    float index;
    if (abs(abs(uv.y)-p_height) < abs(abs(uv.x)-0.82)) {
      center.y = top ? p_height : -p_height;
      index = top ? cell.x : halfRun + p_across-cell.x;
    } else {
      center.x = right ? 0.82 : -0.82;
      index = right ? halfRun-cell.y : halfRun+p_across+cell.y;
    }
    float lag = fract(p_phase-index/halfRun+0.12)-0.12;
    float current = smoothstep(-0.072,0.0,lag)*(1.0-smoothstep(0.018,p_tail,lag));
    float heat = mix(mix(current,p_calm,step(0.001,p_calm)),1.0,p_win);
    vec2 dp = uv-center;
    float r = p_radius * (0.72+0.28*heat);
    float dist = length(dp);
    float bulb = dist-r;
    float reflection = fillw(length(dp-vec2(-0.28,0.32)*r)-r*0.24,r*0.3);
    float darkCore = 1.0-smoothstep(0.4,1.0,length(c2));
    vec3 lit = mix(c1,c1*1.65,darkCore);
    vec3 glass = mix(c0*0.50,lit,heat);
    vec3 filament = mix(c2,lit,darkCore);
    glass = mix(glass,filament,heat*fillw(dist-r*(0.47+0.29*heat),r));
    glass = mix(glass,mix(c2,c0,darkCore),reflection*0.88);
    float soft = smoothstep(0.2,0.5,EDGE);
    float aura = heat*halo(max(0.0,bulb),1.32*r)*soft;
    float body = fillw(bulb,r);
    vec3 col = mix(c1,inked(glass,bulb*5.0),body);
    return vec4(col,max(body,0.64*aura));
  }`,
});

export const prizeSeven = defineShape({
  name: 'jackpot-seven',
  about: 'A forward-cut lucky seven with a bevel, a notch and a reflected stripe.',
  params: { shine: 0, charge: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv;
    p.x -= 0.12*p.y;
    float bar = max(abs(p.x)-0.71,abs(p.y-0.565)-0.21);
    float tip = max(abs(p.x+0.56)-0.15,abs(p.y-0.34)-0.19);
    float stem = max(abs(p.x-0.51*p.y-0.14)-0.265,abs(p.y+0.13)-0.67);
    float d = min(bar,min(tip,stem));
    float shine = halo(p.x-0.36*p.y-p_shine,0.24);
    vec3 face = mix(c0,c1,clamp(0.34+0.42*p.y+0.22*p_charge+0.4*shine,0.0,1.0));
    vec3 col = mix(c2,face,fillw(d+0.078,0.16));
    return vec4(inked(col,d),fillw(d,0.24));
  }`,
});
