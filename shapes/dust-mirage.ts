import { defineShape } from '../core/define.ts';

// The same travelling fold lifts the skyline, shears the foot of the sun and
// carries the luminous dust just above the land. Both ends stay on the level.
const fold = `
float skyline(float x) {
  float t = p_phase;
  float saddle = sin(4.7*x - t) + 0.27*sin(9.4*x - 2.0*t + 0.7);
  float heat = sin(28.0*x - 3.0*t + 1.4*sin(10.0*x + t));
  return (1.0 - smoothstep(0.38,0.95,abs(x))) * p_bend *
         (0.45 + p_motion*(0.8*saddle + 0.055*heat) + (1.0-p_motion)*sin(4.7*x));
}`;

export const mirageSun = defineShape({
  name: 'mirage-sun', about: 'Sun pinched into detached slivers by dust near the horizon.',
  params: { phase: 0, bend: 0.15, motion: 1, radius: 0.16, azimuth: -0.28 },
  glsl: `${fold}
vec4 shape(vec2 uv) {
  float h = skyline(uv.x);
  float y = uv.y - 0.24*h;
  float shear = (1.0-smoothstep(0.08,0.48,y)) * sin(72.0*y + p_phase*2.0);
  vec2 q = vec2(uv.x-p_azimuth + 0.027*shear*p_motion, y-0.31);
  float d = length(q) - p_radius;
  float notch = abs(y - 0.218 - 0.013*sin(8.0*uv.x+p_phase)*p_motion) - 0.009;
  float edge = max(d, -notch);
  vec3 light = mix(c0, c1, smoothstep(-p_radius,0.06,q.y));
  float haze = EDGE*0.44*halo(max(d,0.0),0.13);
  return vec4(inked(light,edge*3.5), max(fillw(edge,0.16),haze));
}`,
});

export const mirageLand = defineShape({
  name: 'mirage-land', about: 'Twin sandstone mesas and a sloping shelf reflected in a thin mirage.',
  params: { phase: 0, bend: 0.15, motion: 1, relief: 1 },
  glsl: `${fold}
float butte(float x, float w) {
  return 1.0-smoothstep(w,w+0.022,x) + 0.36*(1.0-smoothstep(w,w+0.10,x));
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y - skyline(x);
  float grain = vnoise(vec2(x*32.0,PLAY*9.0));
  float crags = 0.107*butte(abs(x-0.49),0.088) + 0.066*butte(abs(x-0.66),0.024)
              + 0.057*butte(abs(x+0.61),0.072);
  float top = p_relief*(crags + 0.016*grain + 0.018*cos(11.0*x));
  float skirt = (0.34 + 0.7*skyline(x))*(1.0-smoothstep(0.12,0.94,abs(x))) + 0.025*grain;
  float d = max(max(y-top,-skirt-y),abs(x)-0.94);
  float ledge = smoothstep(-0.11,0.0,y+0.033*sin(12.0*x+1.0));
  float strata = vnoise(vec2(12.0*x, y*46.0+PLAY));
  vec3 clay = mix(c0*0.52,c1,0.14+0.42*ledge+0.13*strata);
  clay = mix(clay, c0*(0.48+0.45*grain),smoothstep(-0.008,0.012,y));
  clay = mix(clay,c2,0.22*smoothstep(-0.05,0.0,y)*(1.0-smoothstep(0.0,0.012,y)));
  return vec4(inked(clay,d*2.8),fillw(d,0.16));
}`,
});

// A displaced copy of the skyline survives even without a scene texture.
export const mirageEcho = defineShape({
  name: 'mirage-echo', about: 'A split reflection shimmering just below the skyline.',
  params: { phase: 0, bend: 0.15, motion: 1 },
  glsl: `${fold}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y - skyline(x);
  float breakUp = vnoise(vec2(11.0*x,PLAY+sin(p_phase)*p_motion));
  float rim = stroke(y+0.018,0.024)*(1.0-smoothstep(0.78,0.92,abs(x)));
  float echo = stroke(y+0.074+0.012*sin(14.0*x-p_phase)*p_motion,0.014);
  echo *= smoothstep(0.28,0.58,breakUp)*(1.0-smoothstep(0.46,0.7,abs(x)));
  return vec4(mix(c0,c1,rim),max(rim,echo));
}`,
});

export const mirageDust = defineShape({
  name: 'mirage-dust', about: 'Rolling windward dust bank with sand streaming off the lip.',
  params: { phase: 0, bend: 0.15, motion: 1, height: 0.4, veil: 0.7 },
  glsl: `${fold}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y - 0.72*skyline(x);
  float a = 5.0*x - p_phase + 0.7*y;
  vec2 flow = vec2(2.1*cos(a),1.7*sin(a)) * p_motion + vec2(2.0*x,5.5*y+PLAY*5.0);
  float cloud = fbm(flow);
  float grit = vnoise(vec2(9.0*x,36.0*y)+flow*1.7);
  float reach = 1.0-smoothstep(0.57,0.98,abs(x));
  float lee = smoothstep(0.06,0.48,x);
  float crest = p_height*(0.26+0.75*cloud+0.10*grit)*(0.78-0.36*x)*reach*(1.0-0.65*lee);
  float hollow = 0.012 + 0.065*x + 0.036*sin(4.0*x+0.9) + 0.08*(grit-0.5);
  float d = max(max(y-crest,hollow-y),abs(x)-0.96);
  float lit = smoothstep(0.21,0.73,0.7*cloud+0.3*grit);
  vec3 sand = mix(c0,c1,lit);
  sand = mix(sand,c2,0.65*smoothstep(-0.10,0.01,y-crest));
  float haze = fillw(d,0.34);
  if (EDGE>0.2) haze = max(haze,0.72*halo(max(d,0.0),0.07*reach+0.001))*p_veil*(0.55+0.45*lit);
  else haze = fillw(d+(1.0-p_veil)*0.09,0.15);
  return vec4(inked(sand,d*2.8),haze);
}`,
});

export const mirageLens = defineShape({
  name: 'mirage-lens', about: 'Bend a strip of the scene across the distant skyline.', warp: true,
  params: { phase: 0, bend: 0.15, motion: 1 },
  glsl: `${fold}
vec2 warp(vec2 uv) {
  vec2 q = (uv-ANCHOR)*vec2(ASPECT,1.0);
  float lift = skyline(q.x);
  float mask = 1.0-smoothstep(0.02,0.38,abs(q.y-0.3*lift));
  return vec2(0.0,-0.24*lift*mask);
}`,
});
