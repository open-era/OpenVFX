import { defineShape } from '../core/define.ts';

// Project the axle toward the viewer. The grip stays parallel to it while the arm turns.
export const crank = defineShape({
  name: 'wooden-winding-crank',
  about: 'A bevelled wooden throw with a concentric drive boss and a turned spindle grip, or just its window reflection.',
  params: { angle: 0.69, breadth: 0.14, grip: 0.18, rings: 5, phase: 0, beam: 0.19, sweep: -2, shine: 0, stain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hub = uv + vec2(0.48, 0.37);
  vec2 axis = vec2(cos(p_angle), sin(p_angle));
  vec2 arm = vec2(dot(hub, axis), dot(hub, vec2(-axis.y, axis.x)));
  vec2 pin = hub - 1.04 * axis;
  vec2 hand = vec2(dot(pin, vec2(0.94, 0.342)), dot(pin, vec2(0.342, -0.94)));
  float r = length(hub);
  float rim = r - 0.325;
  float waist = p_breadth * (1.0 - 0.22 * sin(3.02 * arm.x));
  float edge = length(vec2(arm.x - clamp(arm.x, 0.0, 1.04), arm.y)) - waist;
  float join = length(pin) - 0.169;
  float wood = min(edge, join);
  float t = clamp((hand.y - 0.18) / 0.55, 0.0, 1.0);
  float swell = p_grip * (0.77 + 0.27 * sin(3.14*t) - 0.18 * sin(6.28*t));
  float shaft = length(vec2(hand.x, hand.y - clamp(hand.y, 0.0, 0.3))) - 0.081;
  float knob = length(vec2(hand.x, hand.y - clamp(hand.y, 0.225, 0.696))) - swell;
  float collar = max(abs(hand.x) - 0.84 * p_grip, abs(hand.y - 0.168) - 0.047);
  float d = min(min(rim, wood), min(min(shaft, knob), collar));

  // A knot bends the lengthwise fibres. Turned stock has a second, longitudinal grain.
  float bow = length(vec2((arm.x - 0.61)*0.48, arm.y + 0.042));
  float grain = arm.y + 0.022*sin(8.0*arm.x + p_phase) + 0.045*exp(-22.0*bow);
  float cut = sin(grain * 22.0 * p_rings + 0.6 * sin(15.0*arm.x + p_phase));
  float bevel = smoothstep(-0.045,-0.018,wood);
  float lightSide = smoothstep(-waist,waist,arm.y);
  float tone = 0.38 + 0.39*lightSide + 0.19*cut - 0.21*bevel;
  vec3 stock = mix(c0, c0*c0*c0, 0.72);
  float shade = mix(0.17,0.84,p_stain);
  vec3 col = mix(shade*c1, stock, clamp(tone,0.0,1.0));
  col = mix(col,c2,0.5*fillw(abs(arm.y-waist+0.032)-0.01,0.045));
  float along = arm.x;
  float catchLight = 0.62 + 0.38 * lightSide;
  if (rim < wood || r < 0.252) {
    float key = dot(hub, vec2(-0.6,0.8)) / max(r,0.001);
    float groove = abs(r-0.279) - 0.011;
    float lip = abs(r-0.217) - 0.015;
    col = mix(0.25*c1,c0,0.53 + 0.27*key + 0.09*sin(80.0*r+p_phase));
    col = mix(col, c1*0.18, fillw(groove,0.06));
    col = mix(col, mix(c0*0.48,c2,0.52+0.44*key), fillw(lip,0.08));
    if (r < 0.136) {
      float slot = max(abs(arm.x) - 0.077, abs(arm.y) - 0.015);
      col = mix(0.34*c1,c2,0.49 + 0.38*key);
      col = mix(col,0.19*c1,fillw(slot,0.06));
    }
    along = hub.x - 0.27*hub.y;
    catchLight = 0.78 + 0.21*key;
  }
  if (min(shaft, collar) < 0.0) {
    col = mix(0.35*c1,c2,0.5+0.44*cos(35.0*hand.x+0.84));
    along = 1.04 + hand.y;
  }
  if (knob < 0.0 && hand.y > 0.207) {
    float x = hand.x / swell;
    float fibre = x + 0.11*sin(10.0*hand.y+p_phase) + 0.06*sin(18.0*hand.y);
    float ray = sin(fibre * p_rings * 3.14 + p_phase);
    float roundness = 1.0 - smoothstep(0.0,1.22,abs(x+0.24));
    float lathe = min(abs(hand.y-0.264),abs(hand.y-0.67)) - 0.012;
    col = mix(c1*shade,stock,0.18 + 0.58*roundness + 0.21*ray);
    col = mix(col,c1*0.28,fillw(lathe,0.06));
    col = mix(col,c2,0.49 * fillw(abs(x+0.39+0.12*sin(5.0*hand.y))-0.075,0.11)*roundness);
    along = 1.04 + hand.y + 0.36*hand.x;
    catchLight = 0.32 + 0.68*roundness;
  }
  if (p_shine > 0.0) {
    float band = (along-p_sweep) / p_beam;
    float window = min(abs(band)-0.36, abs(band+0.75)-0.088);
    float mask = fillw(max(d+0.008,window*p_beam),0.065) * smoothstep(0.0,0.055,p_beam);
    vec3 shine = mix(c0,c1,0.54*catchLight);
    shine = mix(shine,c2,fillw(abs(band)*p_beam-0.026,0.055));
    return vec4(shine,mask*catchLight);
  }
  return vec4(inked(col, d*1.85),fillw(d,0.32));
}`,
});

export const varnishStar = defineShape({
  name: 'varnish-needle-star',
  about: 'Long convex points of reflected light with a tight central bead.',
  params: { point: 0.085 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) * vec2(1.25,1.0);
  float r = length(q);
  float rays = min(q.x,q.y) - p_point * (0.28 + 1.37 * pow(max(0.0,1.0-r),2.0));
  float d = min(max(rays, r-0.91),r-1.46*p_point);
  float a = max(fillw(d,0.12), EDGE*0.58*halo(max(0.0,r-0.06),0.41));
  return vec4(mix(c2,mix(c1,c0,smoothstep(0.23,0.74,r)),smoothstep(0.09,0.25,r)),a);
}`,
});
