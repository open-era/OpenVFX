import { defineShape } from '../core/define.ts';

// In local coordinates the walking surface is at y = .86, above the hood.
export const pilgrim = defineShape({
  name: 'inverted-pilgrim',
  about: 'A cloaked ceiling walker with a recessed face, swinging bell sleeve and two stepping boots.',
  params: { phase: 0, stride: 0.24, lift: 0.16, flare: 0.38, hood: 1, flutter: 0.05, fold: 1 },
  glsl: `float pilgrimLine(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b-a;
  return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.0,1.0));
}
float pilgrimBoot(vec2 p, float reach, float rise) {
  vec2 ankle = vec2(reach,0.79-rise);
  vec2 knee = vec2(reach*0.60+rise*0.58,0.43-rise*0.38);
  float leg = pilgrimLine(p,knee,ankle)-0.079;
  float toe = pilgrimLine(p,ankle,ankle+vec2(0.142,0.008))-0.062;
  return min(leg,toe);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x*0.72,uv.y-0.86)/max(p_fold,0.001)+vec2(0.0,0.86);
  float swing = sin(p_phase);
  float stepUp = cos(p_phase);
  float reach = swing*p_stride;
  float nearBoot = pilgrimBoot(p,reach,max(stepUp,0.0)*p_lift);
  float farBoot = pilgrimBoot(p,-reach,max(-stepUp,0.0)*p_lift);
  float d = min(nearBoot,farBoot);
  vec3 paint = mix(c1*0.52,c1,fillw(nearBoot,0.12));

  // The cloth follows the ankle a little late. Fan the pleats out from the belt.
  p.y -= p_lift*0.25*stepUp*stepUp;
  float drop = clamp((p.y+0.34)/0.91,0.0,1.0);
  float trail = p_flutter*sin(5.3*drop-p_phase*2.0);
  float x = p.x-0.055+drop*drop*(0.15+trail);
  float breadth = mix(0.16,p_flare,drop*drop)+0.05*sin(3.14*drop);
  float pleat = x/breadth;
  float hem = 0.53-0.077*pleat+0.032*cos(8.7*pleat+stepUp);
  float cloth = max(abs(x)-breadth,max(-0.39-p.y,p.y-hem));
  float panel = smoothstep(-0.68,-0.59,pleat)-smoothstep(-0.21,-0.12,pleat);
  vec3 silk = mix(c1,c0,0.19+0.72*panel+0.09*cos(16.0*pleat));
  silk = mix(silk,c2,fillw(abs(p.y-hem+0.088)-0.052,0.065));
  silk = mix(silk,c2,fillw(abs(pleat-0.50)*breadth-0.061,0.10));
  silk = mix(silk,c2,fillw(abs(p.y-0.05+0.15*x)-0.038,0.065));
  paint = mix(paint,silk,fillw(cloth,0.25));
  d = min(d,cloth);

  vec2 shoulder = vec2(0.01,-0.254);
  vec2 elbow = vec2(-0.075-reach*0.39,-0.035);
  vec2 fist = vec2(0.237-reach*0.67,0.123-0.12*swing*swing);
  vec2 arm = fist-elbow;
  float along = clamp(dot(p-elbow,arm)/dot(arm,arm),0.0,1.0);
  float sleeve = min(pilgrimLine(p,shoulder,elbow)-0.098,
                     pilgrimLine(p,elbow,fist)-mix(0.097,0.153,along*along));
  vec3 fabric = mix(c0,c2,fillw(abs(along-0.76)*length(arm)-0.054,0.06));
  paint = mix(paint,inked(fabric,sleeve*1.8),fillw(sleeve,0.18));
  d = min(d,sleeve);

  // A sloping cowl folds over a dark eye socket. A scarf overlaps the shoulders.
  vec2 h = (p-vec2(0.09,-0.584))/p_hood;
  float cap = length(h*vec2(1.08,0.92))-0.25;
  float mantle = max(abs(h.x+0.05)-0.245-0.24*h.y,max(-h.y,h.y-0.31+0.48*abs(h.x)));
  float hood = min(cap,mantle);
  float opening = length((h-vec2(0.092,0.015))*vec2(1.3,1.0))-0.169;
  float rim = min(abs(opening-0.021)-0.023,abs(h.y-0.24+0.5*abs(h.x))-0.032);
  vec3 cowl = mix(c0,c2,fillw(rim,0.065));
  cowl = mix(cowl,c1*0.16,fillw(opening,0.13));
  float eye = length(vec2(abs(h.x-0.112)-0.057,h.y-0.012)*vec2(1.0,0.72))-0.029;
  cowl = mix(cowl,c2,fillw(eye,0.055));
  paint = mix(paint,inked(cowl,hood*1.6),fillw(hood,0.22));
  d = min(d,hood*p_hood);
  return vec4(inked(paint,d*1.65),fillw(d,0.25));
}`,
});

export const ceilingPath = defineShape({
  name: 'procession-ceiling',
  about: 'A narrow overhead seam with diamond-shaped notches along the walking surface.',
  params: { count: 10 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float tooth = abs(fract(uv.x*p_count*0.5+0.5)-0.5)*2.0;
  float cut = abs(uv.y)+tooth*1.7-0.86;
  float rail = max(abs(uv.y)-0.39,x-0.985);
  float d = max(min(rail,cut),x-0.985);
  vec3 paint = mix(c0,c1,fillw(cut,0.13));
  paint = mix(paint,c2,fillw(cut+0.35,0.11));
  return vec4(inked(paint,d*2.0),fillw(d,0.12));
}`,
});
