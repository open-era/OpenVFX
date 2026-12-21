import { defineShape } from '../core/define.ts';

// In profile the tail is one broad paddle, not the paired flukes of a whale.
export const seaCow = defineShape({
  name: 'gather-sea-cow',
  about: 'A diving manatee with a soft folded muzzle and a flexing paddle.',
  params: { facing: 1, beat: 0, fin: 0, sun: 1 },
  glsl: `float ovalCow(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float joinCow(float a, float b, float k) {
  float f = max(k - abs(a-b), 0.0);
  return min(a,b) - f*f*0.25/k;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_facing, uv.y * 0.56);
  q.y -= p_beat * smoothstep(0.18, 0.93, -q.x);
  float belly = ovalCow(q - vec2(0.055, 0.0), vec2(0.575,0.282));
  float rump = ovalCow(q - vec2(-0.34, 0.022), vec2(0.327,0.103));
  float back = joinCow(belly,rump,0.085);
  float paddle = ovalCow(q - vec2(-0.776,0.025), vec2(0.202,0.172));
  back = joinCow(back,paddle,0.035);
  float head = ovalCow(q - vec2(0.571,0.033),vec2(0.25,0.215));
  float nose = ovalCow(q - vec2(0.793,-0.022),vec2(0.142,0.14));
  float jaw = ovalCow(q - vec2(0.721,-0.119),vec2(0.136,0.084));
  float body = joinCow(joinCow(back,head,0.079),joinCow(nose,jaw,0.026),0.033);
  vec2 arm = q - vec2(0.261,-0.244);
  arm.x -= arm.y * (0.77 + p_fin);
  float fin = ovalCow(arm,vec2(0.103,0.193));
  float d = joinCow(body,fin,0.022);
  float top = smoothstep(-0.23,0.25,q.y);
  vec3 skin = mix(c0,c1,0.21*top) * (0.15 + top*0.29);
  float rim = smoothstep(-0.09,-0.02,body)*smoothstep(-0.02,0.11,q.y);
  skin = mix(skin,c2,rim*(0.54 + 0.31*p_sun));
  skin = mix(skin,c1*0.51,fillw(nose,0.09)*0.7);
  skin = mix(skin,c0*0.21,fillw(fin,0.13));
  float lip = abs(q.y+0.103 + 0.26*(q.x-0.801)) - 0.013;
  float crease = max(lip,abs(q.x-0.809)-0.085);
  float eye = length(q-vec2(0.645,0.072));
  float nostril = length(q-vec2(0.866,0.035))-0.017;
  skin = mix(skin,c2,fillw(eye-0.041,0.04));
  skin = mix(skin,c0*0.08,fillw(min(eye-0.026,min(crease,nostril)),0.026));
  return vec4(inked(skin,d*1.5), fillw(d,0.17));
}`,
});

export const sunlitInlet = defineShape({
  name: 'manatee-sunlit-inlet',
  about: 'A rippling waterline refracts bands of light into the deep water below.',
  params: { sun: 0, phase: 0, shafts: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float t = p_phase;
  float swell = 0.029*sin(11.0*x+t) + 0.017*sin(23.0*x-1.6*t);
  float crest = 0.717 - 0.17*x*x + swell;
  float depth = crest - uv.y;
  float bank = length(vec2(x, (uv.y-0.055)*1.13)) - 0.936;
  float d = max(bank + 0.022*sin(19.0*uv.y+t) + 0.018*sin(15.0*x-t), -depth);
  float beam = x - 0.24*uv.y + 0.04*sin(4.0*x+t);
  float lanes = 0.5 + 0.5*sin(16.0*beam+0.9*sin(29.0*beam-t));
  float shaft = pow(lanes,4.0)*p_shafts*max(0.0,1.0-depth*0.82);
  float focus = max(0.0,1.0-length(vec2(x*0.93,(uv.y-0.29)*0.84)));
  float sun = p_sun*(0.21+0.78*focus+0.39*shaft);
  float shelf = 0.14*sin(4.6*x+t*0.61) + 0.035*sin(13.0*x-t) - 0.23;
  float shallows = smoothstep(shelf-0.15,shelf+0.08,uv.y);
  vec3 sea = mix(c1,c0,0.12+0.78*shallows);
  sea *= 0.42+0.5*sun;
  sea = mix(sea,c2,clamp(sun*0.59 + shaft*0.23,0.0,0.93));
  float shoal = smoothstep(-0.12,0.12,shelf-uv.y);
  sea = mix(sea,c1*(0.56+0.38*p_sun),shoal*0.86);
  float ripple = depth + 0.025*sin(x*19.0+t) + 0.016*sin(35.0*x-0.6*t);
  float glint = fillw(abs(depth-0.025)-0.014,0.04);
  float flecks = fillw(abs(ripple-0.118)-0.013,0.032)*smoothstep(-0.3,0.4,sin(x*26.0+t));
  flecks += fillw(abs(ripple-0.188)-0.009,0.022)*smoothstep(0.2,0.8,cos(x*37.0-t));
  sea = mix(sea,c2,min(1.0,(glint+flecks)*(0.53 + 0.42*p_sun)));
  float a = fillw(d,0.16);
  if (EDGE > 0.2) a *= 1.0-smoothstep(-0.36,0.0,bank);
  return vec4(sea,a);
}`,
});
