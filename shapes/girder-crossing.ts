import { defineShape } from '../core/define.ts';

const tools = `
float steelBar(vec2 p, vec2 a, vec2 b, float r) {
  vec2 ab = b-a;
  return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.0,1.0))-r;
}
float steelBox(vec2 p, vec2 b) {
  vec2 q = abs(p)-b;
  return length(max(q,vec2(0.0)))+min(max(q.x,q.y),0.0);
}
`;

export const girderSky = defineShape({
  name: 'girder-sky', about: 'Sun cut off at deck level with narrow wind-sheared banks of backlight.',
  params: { aperture: 1, exposure: 1, sun: 0.54, horizon: 0.15, drift: 0, height: 0.56 },
  glsl: `${tools}
vec4 shape(vec2 uv) {
  vec2 p = uv-vec2(p_horizon,0.1);
  float sun = length(p)-p_sun;
  float bank = steelBox(uv-vec2(0.0,p_height*0.5-0.075),vec2(0.858,p_height*0.5-0.07))-0.085;
  float streak = steelBar(uv,vec2(-0.79+p_drift,p_height-0.02),vec2(-0.45+p_drift,p_height-0.02),0.012);
  float d = max(min(sun,bank),-uv.y-0.09);
  streak = min(streak,steelBar(uv,vec2(0.48-p_drift,0.32),vec2(0.84-p_drift,0.32),0.013));
  vec3 sky = mix(c0,c1,clamp(uv.y*2.5,0.0,0.85));
  vec3 light = mix(c2,c1,smoothstep(0.04,0.86,length(p)/p_sun)*0.67);
  vec3 col = mix(sky,light,fillw(sun,0.18));
  col = mix(col,c1,fillw(streak,0.04));
  d = min(streak,d);
  d = max(d,abs(uv.x)+0.04-1.05*p_aperture);
  return vec4(inked(col*p_exposure,d*4.0),fillw(d,0.12));
}`,
});

export const girderSteel = defineShape({
  name: 'girder-steel', about: 'Riveted I-beam deck with diagonal braces, gussets and a lower chord.',
  params: { aperture: 1, depth: 0.38, bays: 5, shade: 0.32 },
  glsl: `${tools}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x,-uv.y-0.08);
  float halfBay = 0.92/p_bays;
  float x = abs(mod(p.x+0.92,2.0*halfBay)-halfBay);
  float deck = steelBox(p-vec2(0.0,0.056),vec2(0.97,0.056));
  float rail = steelBox(p-vec2(0.0,p_depth),vec2(0.95,0.025));
  float brace = steelBar(vec2(x,p.y),vec2(0.0,p_depth),vec2(halfBay,0.09),0.023);
  float plate = steelBox(vec2(halfBay-x,p.y-0.067),vec2(0.047,0.063));
  float web = min(min(plate,brace),rail);
  web = max(web,abs(p.x)-0.94);
  float d = min(deck,web);
  float bolt = length(vec2(halfBay-x,abs(p.y-0.065)-0.023))-0.011;
  float flange = min(abs(p.y-0.012)-0.01,abs(p.y-0.104)-0.006);
  vec3 col = c0*p_shade;
  col = mix(col,c2*0.52,fillw(brace,0.07)*(1.0-fillw(deck,0.1)));
  col = mix(col,c0,fillw(plate,0.07));
  col = mix(col,c1,fillw(min(bolt,flange),0.03));
  d = max(d,abs(uv.x)+0.04-1.05*p_aperture);
  return vec4(inked(col,d*5.0),fillw(d,0.06));
}`,
});

export const girderWalkers = defineShape({
  name: 'girder-walkers', about: 'Profile ironworkers with brimmed helmets, swinging arms, planted boots and tool cases.',
  params: { aperture: 1, crew: 3, height: 0.56, stride: 0.78, phase: 0, travel: 0, shade: 0.095 },
  glsl: `${tools}
float bootLeg(vec2 p, float t, float hip) {
  float swing = max(0.0,2.0*t-1.0);
  float foot = (0.25-t+2.0*smoothstep(0.0,1.0,swing)*0.5)*p_stride;
  float lift = sin(3.14159265*swing);
  vec2 ankle = vec2(foot,0.054+0.086*lift);
  vec2 knee = mix(vec2(0.0,hip),ankle,0.51)+vec2(0.038+0.094*lift,0.0);
  float d = steelBar(p,vec2(0.0,hip),knee,0.052);
  d = min(d,steelBar(p,knee,ankle,0.039));
  return min(d,steelBox(p-ankle-vec2(0.027,-0.025),vec2(0.073,0.029)));
}
vec4 shape(vec2 uv) {
  float pitch = 2.48/p_crew;
  float lane = floor((uv.x+1.24-2.48*p_travel)/pitch+0.5);
  float index = mod(lane,p_crew);
  float x = lane*pitch-1.24+2.48*p_travel;
  float h = p_height*(0.97+0.05*sin(index*8.0+p_phase*6.28));
  vec2 p = (uv-vec2(x,-0.08))/h;
  float t = fract(x/(h*p_stride)+p_phase+0.39*index);
  float wave = cos(6.2831853*t);
  float hip = 0.47+0.028*(1.0-wave*wave);
  vec2 q = p-vec2(0.0,hip);
  float d = min(bootLeg(p,t,hip),bootLeg(p,fract(t+0.5),hip));
  vec2 shoulder = vec2(0.045,0.246);
  d = min(d,steelBar(q,vec2(0.0,0.016),shoulder,0.093));
  d = min(d,steelBox(q-vec2(0.0,0.037),vec2(0.108,0.045)));
  d = min(d,steelBar(q,shoulder,vec2(0.079,0.404),0.048));
  vec2 face = q-vec2(0.084,0.404);
  d = min(d,length(face*vec2(1.13,0.92))-0.086);
  d = min(d,steelBox(face-vec2(0.073,-0.012),vec2(0.015,0.019)));
  float hat = max(length(face-vec2(-0.01,0.02))-0.104,0.015-face.y);
  hat = min(hat,steelBox(face-vec2(0.016,0.022),vec2(0.143,0.016)));
  d = min(d,hat);
  vec2 elbow = shoulder+vec2(-0.04-0.13*wave,-0.156+0.032*wave*wave);
  vec2 hand = elbow+vec2(0.095-0.08*wave,-0.12-0.04*wave);
  d = min(d,steelBar(q,shoulder,elbow,0.043));
  d = min(d,steelBar(q,elbow,hand,0.033));
  vec2 grip = vec2(-0.152+0.066*wave,-0.027+0.012*wave);
  if (index == 1.0) grip = vec2(0.053+0.208*wave,-0.046+0.078*wave*wave);
  vec2 arm = mix(shoulder,grip,0.5)-vec2(0.053,0.0);
  d = min(d,steelBar(q,shoulder,arm,0.042));
  d = min(d,steelBar(q,arm,grip,0.032));
  vec2 bag = q-grip;
  float handle = abs(steelBox(bag+vec2(0.0,0.041),vec2(0.043,0.041)))-0.014;
  float box = steelBox(bag+vec2(0.0,0.131),vec2(0.119,0.062))-0.009;
  if (index != 1.0) d = min(d,min(handle,box));
  float rim = min(abs(face.y-0.035)-0.011,steelBox(q-vec2(0.01,0.064),vec2(0.087,0.009)));
  vec3 col = c0*p_shade;
  col = mix(col,c1,fillw(rim*h,0.02)*step(0.0,q.y));
  col = mix(col,c2,fillw((abs(hat+0.012)-0.009)*h,0.02)*step(0.06,face.y));
  d = max(d*h,abs(uv.x)-0.96);
  d = max(d,abs(uv.x)+0.04-1.05*p_aperture);
  return vec4(inked(col,d*6.0),fillw(d,0.045));
}`,
});
