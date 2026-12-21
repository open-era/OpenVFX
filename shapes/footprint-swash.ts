import { defineShape } from '../core/define.ts';

// Shared shoreline coordinates keep the fill inside each depression attached to the swash.
const shore = `
float beachEdge(vec2 q) {
  vec2 a = q * vec2(1.10, 1.04);
  return length(a) - 0.882 - 0.042*sin(7.0*q.x + 4.0*q.y + p_phase)
    - 0.025*sin(14.0*q.y - 2.0*q.x) - 0.055*(vnoise(15.0*q + p_phase)-0.5);
}
float runup(float x) {
  float t = p_clock;
  return p_front + 0.16*x - 0.19*x*x + p_chop*(0.057*sin(8.0*x + p_phase + t)
    + 0.025*sin(19.0*x - t*1.5) + 0.012*sin(41.0*x + t*1.7));
}`;
const tide = { phase: 0, clock: 0, front: -0.7, chop: 1 };

export const swashSand = defineShape({
  name: 'swash-sand', about: 'Granular beach with a dark glossy water mark that dries behind the ebb.',
  params: { ...tide, wet: 0, erosion: 0 },
  glsl: `${shore}
vec4 shape(vec2 uv) {
  float grain = hash21(floor(uv*124.0) + p_phase);
  float bank = beachEdge(uv);
  float retreat = uv.y - 1.12 + 2.35*p_erosion + 0.16*(vnoise(uv*7.0)-0.5) - 0.12*uv.x;
  bank = max(bank,retreat);
  float damp = p_wet * (1.0-smoothstep(0.64, 0.81, uv.y - 0.16*uv.x));
  grain = mix(grain,0.48,0.88*damp);
  float glint = 1.0-smoothstep(0.0,0.14,abs(uv.y-runup(uv.x)-0.075));
  vec3 sand = mix(c0,c1,0.21 + 0.18*uv.y + 0.12*grain);
  sand = mix(sand,c2,damp*0.29) * (0.87 + 0.13*grain - 0.19*damp);
  sand = mix(sand,c1,0.28*glint + 0.29*step(0.975,grain)*(1.0-damp));
  return vec4(inked(sand,bank*2.0),fillw(bank,0.35));
}`,
});

export const swashFoot = defineShape({
  name: 'swash-foot', about: 'Mirrored heel, outer arch, ball and five separate toes with a raised lip of sand.',
  params: { ...tide, cx: 0, cy: 0, span: 0.25, side: 1, angle: 0 },
  glsl: `${shore}
float pad(vec2 q, vec2 r) {
  return (length(q/r)-1.0)*min(r.x,r.y);
}
vec4 shape(vec2 uv) {
  vec2 world = vec2(p_cx,p_cy) + uv*p_span;
  vec2 q = rot2(p_angle)*uv;
  q.x *= p_side;
  float heel = pad(q-vec2(0.026,-0.53),vec2(0.238,0.285));
  float arch = pad(q-vec2(0.142,-0.159),vec2(0.154,0.384));
  float ball = pad(vec2(q.x,q.y+0.23*q.x-0.265),vec2(0.368,0.288));
  float d = min(heel,min(arch,ball));
  d = min(d, length(q-vec2(-0.275,0.735))-0.135);
  d = min(d, length(q-vec2(0.012,0.722))-0.103);
  d = min(d, length(q-vec2(0.24,0.634))-0.089);
  d = min(d, length(q-vec2(0.393,0.483))-0.072);
  d = min(d, length(q-vec2(0.478,0.317))-0.06);
  float level = (world.y-runup(world.x))/p_span;
  float rim = 0.035 + 0.016*vnoise(uv*29.0);
  vec3 pit = c0*(0.29+0.32*smoothstep(-0.18,0.0,d)+0.09*q.y);
  pit = mix(pit,c1,smoothstep(-0.024,0.021,d));
  pit = mix(pit,c2,0.9*(1.0-smoothstep(0.0,0.35,level)));
  return vec4(pit,fillw(max(d-rim,-level),0.12));
}`,
});

export const swashWater = defineShape({
  name: 'swash-water', about: 'Shallow tongues of surf with two banks of broken foam and moving deep-water streaks.',
  params: { ...tide, foam: 0.12, ebb: 0 },
  glsl: `${shore}
vec4 shape(vec2 uv) {
  float t = p_clock;
  float depth = runup(uv.x)-uv.y;
  vec2 flow = vec2(uv.x*9.0,depth*17.0-t);
  float swell = vnoise(flow + p_phase);
  float lace = vnoise(flow*2.8 + vec2(t,0.0));
  float lip = depth + 0.025*(lace-0.5)*p_chop;
  float d = max(beachEdge(uv),-lip);
  float film = lip / p_foam;
  float froth = 1.0-smoothstep(0.0,0.11,film-0.15-1.12*lace*lace-0.34*swell);
  float echo = abs(depth-0.24-0.09*swell-0.022*sin(14.0*uv.x+t));
  float fleck = (1.0-smoothstep(0.004,0.024,echo))*smoothstep(0.36,0.66,lace);
  float band = 0.5+0.5*sin(depth*29.0+3.0*swell-t);
  vec3 water = mix(c0,c1,clamp(0.10+0.55*depth+0.24*band-0.21*p_ebb,0.0,0.94));
  water = mix(water,c2,0.17*smoothstep(0.56,0.89,swell)+0.72*fleck);
  return vec4(inked(mix(water,c2,froth),d*4.0),fillw(d,0.12));
}`,
});
