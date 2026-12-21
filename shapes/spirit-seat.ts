import { defineShape } from '../core/define.ts';

export const spiritChair = defineShape({
  name: 'spirit-chair',
  about: 'A high arched chair with a pierced back, turned legs and a piped cushion.',
  params: { press: 0 },
  glsl: `float seatBox(vec2 v, vec2 halfSize, float corner) {
  vec2 d = abs(v) - halfSize + corner;
  return min(max(d.x,d.y),0.0) + length(max(d,0.0)) - corner;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y + 0.12);
  float x = q.x, y = q.y;
  float rail = seatBox(vec2(x-0.425,y-0.335),vec2(0.044,0.425),0.037);
  float arch = max(abs(length(vec2(x,y-0.40))-0.424)-0.054,0.41-y);
  float post = length(vec2(x-0.425,y-0.74))-0.067;
  float slat = max(abs(x-0.182-0.034*sin(7.0*y))-0.031,max(-y,y-0.766));
  float wood = min(min(rail,arch),min(post,slat));
  float footX = 0.386 + 0.065*y + 0.21*y*y;
  float leg = seatBox(vec2(x-footX,y+0.39),vec2(0.062+0.013*cos(10.0*y),0.298),0.03);
  float foot = length(vec2(x-0.44,y+0.677))-0.056;
  float apron = seatBox(vec2(x,y+0.139+0.062*x*x),vec2(0.49,0.056),0.045);
  wood = min(wood,min(min(leg,foot),apron));
  float cy = y + 0.036 + 0.18*x*x + p_press*max(0.0,1.0-4.0*x*x);
  float pad = seatBox(vec2(x,cy),vec2(0.552,0.083),0.077);
  float gem = (x + abs(y-0.815)*0.79 - 0.097)*0.76;
  vec3 timber = c0 * (0.58 + 0.42*smoothstep(-0.049,0.0,wood));
  timber = mix(timber,c2,fillw(min(post+0.028,gem+0.022),0.09));
  vec3 velvet = mix(c1,c2,0.64*smoothstep(-0.038,0.05,cy));
  velvet = mix(velvet,c0,fillw(abs(cy+0.028)-0.009,0.04));
  float d = min(min(wood,gem),pad);
  vec3 rgb = mix(timber,velvet,fillw(pad,0.14));
  return vec4(inked(rgb,2.6*d),fillw(d,0.18));
}`,
});

export const paleVisitor = defineShape({
  name: 'pale-visitor',
  about: 'A pearly apparition with a trailing scalloped robe and sleepy eyes.',
  params: { flutter: 0, sit: 0, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float loose = 1.0-smoothstep(-0.65,0.12,y);
  float x = uv.x + p_lean*loose + 0.038*sin(p_flutter+6.0*y)*loose;
  float side = abs(x);
  float head = length(vec2(x,y-0.221))-0.483;
  float hem = -0.54 + (0.078-0.051*p_sit)*cos(17.0*x+p_flutter) + 0.11*x*x;
  float robe = max(side-0.465+0.033*y-0.06*p_sit*loose, max(y-0.19,hem-y));
  float body = min(head,robe);
  vec2 hand = vec2(abs(uv.x)-0.483, y+0.106+0.164*p_sit);
  hand.y += hand.x*(1.25*p_sit-0.43);
  float arm = length(hand*vec2(0.61,1.0))-0.12;
  float d = min(body,arm);
  float shade = clamp(0.33-0.67*y+0.19*x,0.0,1.0);
  vec3 pearly = mix(c0,c1,shade*shade);
  pearly = mix(pearly,c1,0.64*smoothstep(-0.10,-0.018,body));
  pearly = mix(pearly,c2,1.0-smoothstep(0.11,0.24,y-hem));
  pearly = mix(pearly,c0,fillw(arm,0.14)*0.9);
  vec2 eye = vec2(abs(x-0.078*(1.0-p_sit))-0.166,y-0.238);
  float openEye = length(eye*vec2(1.0,0.54))-0.056;
  float asleep = max(abs(eye.y+0.029-5.2*eye.x*eye.x)-max(0.034,0.56*PIXEL),abs(eye.x)-0.092);
  float eyes = mix(openEye,asleep,p_sit);
  float mouth = max(abs(y-0.064-5.2*x*x)-0.024,side-0.08);
  float cheeks = length(vec2(eye.x-0.079,(y-0.109)*2.2))-0.068;
  pearly = mix(pearly,c1,0.8*fillw(cheeks,0.075));
  pearly = mix(pearly,0.24*c2,fillw(min(eyes,mouth),0.055));
  float aura = EDGE*0.35*halo(max(0.0,d),0.18);
  return vec4(inked(pearly,d*1.4),max(fillw(d,0.28),aura));
}`,
});
