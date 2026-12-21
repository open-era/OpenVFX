import { defineShape } from '../core/define.ts';

export const puddleWalker = defineShape({
  name: 'puddle-walker',
  about: 'A side-on walk cycle seen directly and in the rippled surface underfoot.',
  params: { pass: 0, phase: 0, height: 0.86, travel: 0.55, steps: 4, lag: 0.14, depth: 0.78, bend: 0.018, wake: 1, clock: 0 },
  glsl: `float segmentDist(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float t = clamp(dot(q-a,v) / max(dot(v,v),0.00001),0.0,1.0);
  return length(q-a-v*t) - mix(ra,rb,t);
}

vec4 walker(vec2 point, float age) {
  float t = clamp(age,0.0,1.0);
  vec2 q = (point - vec2((2.0*t-1.0)*p_travel,0.0))/p_height;
  float stepTime = t*p_steps;
  float stride = p_travel/(p_steps*p_height);
  float rise = 0.032*sin(3.14159*fract(stepTime));
  vec2 hip = vec2(0.0,0.45+rise);
  vec2 shoulder = hip + vec2(0.023,0.267);
  vec2 head = shoulder + vec2(0.035,0.15);
  float coat = segmentDist(q,hip-vec2(0.012,0.01),shoulder,0.104,0.084);
  float hood = length((q-head)*vec2(1.1,1.0))-0.096;
  float face = length((q-head-vec2(0.044,-0.014))*vec2(1.15,1.0))-0.063;
  float neck = segmentDist(q,shoulder,head,0.048,0.044);
  float scarf = segmentDist(q,shoulder+vec2(-0.067,0.047),shoulder+vec2(0.066,0.022),0.029,0.037);
  float body = min(min(coat,neck),min(hood,face));
  float farSide = 1.0;
  float nearLeg = 1.0;
  float sleeve = 1.0;
  float shoes = 1.0;
  for (int i=0; i<2; i++) {
    // During stance the shoe exactly cancels the forward motion of the hips.
    float cycle = mod(stepTime + float(i),2.0);
    float swing = max(0.0,cycle-1.0);
    float lift = sin(3.14159*swing);
    float forward = 1.0 - 2.0*cycle + 4.0*smoothstep(0.0,1.0,swing);
    vec2 ankle = vec2(stride*forward,0.032+0.105*lift);
    vec2 knee = mix(hip,ankle,0.51) + vec2(0.028+0.094*lift,0.016);
    float leg = min(segmentDist(q,hip,knee,0.068,0.046),segmentDist(q,knee,ankle,0.047,0.031));
    float boot = segmentDist(q,ankle,ankle+vec2(0.079,-0.01),0.033,0.023);
    vec2 elbow = shoulder + vec2(-0.036-0.105*forward,-0.164);
    vec2 hand = elbow + vec2(0.072-0.084*forward,-0.122-0.04*forward);
    float arm = min(segmentDist(q,shoulder,elbow,0.053,0.046),segmentDist(q,elbow,hand,0.046,0.031));
    if (i==0) { farSide = min(arm,leg); } else { nearLeg=leg; sleeve=arm; }
    shoes = min(shoes,boot);
  }
  float d = min(min(farSide,nearLeg),min(min(body,scarf),min(shoes,sleeve)));
  vec3 col = mix(c1,c0,0.24);
  col = mix(col,mix(c1,c0,0.68),fillw(nearLeg,0.06));
  col = mix(col,c0,fillw(body,0.1));
  col = mix(col,c2,fillw(min(face,min(shoes,scarf)),0.06));
  col = mix(col,mix(c1,c0,0.43),fillw(sleeve,0.075));
  return vec4(inked(col,d*3.3),fillw(d,0.095));
}

vec4 shape(vec2 uv) {
  if (p_pass>2.5) return walker(uv,p_clock);
  float t = p_clock;
  float z = -uv.y/p_depth;
  float wave = sin(z*42.0-t*9.0+p_phase+uv.x*4.0) + 0.47*sin(z*83.0+t*12.0+p_phase);
  vec2 a = abs(vec2((uv.x+0.035*sin(z*5.0+p_phase))/0.9,(z-0.38)/0.55));
  float bank = (pow(a.x,2.65)+pow(a.y,2.65)-1.0)*0.19;
  bank += 0.014*sin(uv.x*15.0+p_phase+z*3.0) + 0.013*sin(z*16.0+uv.x*6.0) + 0.004*wave;
  float wet = fillw(bank,0.18);
  if (p_pass<0.5) {
    float glint = smoothstep(0.7,1.4,wave+0.22*sin(uv.x*13.0+z*6.0));
    vec3 water = mix(c0,c1,0.09+0.24*z+0.29*glint);
    water *= 0.37 + 0.39*smoothstep(-0.09,0.95,z);
    float shallows = smoothstep(-0.15,-0.015,bank);
    water = mix(water,c2,0.47*shallows+0.16*glint);
    water = mix(water,c1,fillw(abs(bank+0.021)-0.008,0.04));
    return vec4(inked(water,bank*4.0),wet);
  }
  if (p_pass<1.5) {
    float perspective = 1.1+0.17*smoothstep(0.26,0.7,abs(uv.x));
    vec2 mirror = vec2(uv.x+p_bend*wave*(0.34+0.65*z),z*perspective);
    vec4 image = walker(mirror,t-p_lag);
    image.rgb = mix(image.rgb,c2,0.12+0.25*smoothstep(0.0,1.3,wave));
    image.a *= wet*smoothstep(-0.012,0.0,z);
    return image;
  }
  float rings = 0.0;
  for (int i=0; i<6; i++) {
    float since = t*p_steps-float(i);
    if (float(i)<p_steps && since>=0.0 && since<1.75) {
      float u = since/1.75;
      float x = ((2.0*float(i)+1.0)/p_steps-1.0)*p_travel;
      vec2 v = vec2(uv.x-x,(z-0.01)*2.7);
      float r = (0.055+0.33*u*(2.0-u))*p_wake;
      float crest = abs(length(v)-r);
      float line = fillw(crest-(0.036-0.023*u)*(1.0-0.26*v.y/max(r,0.01)),0.045);
      rings = max(rings,line*smoothstep(u-0.06,u+0.01,0.77+0.22*sin(atan(v.y,v.x)*3.0+p_phase)));
    }
  }
  float streak = smoothstep(1.29,1.43,wave)*smoothstep(0.1,0.65,sin(uv.x*15.0+z*16.0+p_phase));
  return vec4(mix(c0,c1,0.36+0.64*rings),wet*max(rings,streak));
}`,
});
