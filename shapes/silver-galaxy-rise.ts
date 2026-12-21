import { defineShape } from '../core/index.ts';

// The sky and the rock share a feathered oval footprint. The ridge is drawn
// last, so that the field of stars actually slips behind its broken skyline.
const windowFn = `
float skyWindow(vec2 q) {
  float r = length(q * vec2(1.02, 1.19));
  return EDGE > 0.2 ? 1.0-smoothstep(0.74,0.985,r) : fill( r-0.93 );
}`;

export const alpineNight = defineShape({
  name: 'alpine-night', about: 'Deep sky with a pale bank of light at the pass.',
  params: { horizon: 0.3, palette: 0 },
  glsl: `${windowFn}
vec4 shape(vec2 uv) {
  float dusk = 1.0-smoothstep(0.0,0.76,abs(uv.y+0.25));
  float afterglow = dusk*dusk*(1.0-0.65*abs(uv.x));
  vec3 sky = mix(c0*0.18,c1*0.32,dusk*dusk);
  vec3 twilight = mix(c0,c1,smoothstep(0.1,0.68,dusk));
  twilight = mix(twilight,c2,smoothstep(0.45,0.91,dusk)*(0.61+p_horizon));
  return vec4(mix(mix(sky,c2,afterglow*p_horizon),twilight,p_palette),skyWindow(uv));
}`,
});

export const silverCloud = defineShape({
  name: 'silver-cloud', about: 'A broken band of starlight divided by a meandering dust lane.',
  params: { altitude: 0, tilt: 0.4, breadth: 0.22, grain: 0.5, silver: 0 },
  glsl: `${windowFn}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,uv.y-p_altitude);
  float along = q.x + 0.22*q.y;
  float crossBand = q.y - p_tilt*q.x + 0.23*q.x*q.x;
  vec2 lane = vec2(along, crossBand) * vec2(3.7,7.4) + vec2(17.0*p_grain,2.0);
  float haze = fbm(lane);
  float cloud = fbm(lane*2.39 + vec2(2.0,7.0));
  float bulge = exp(-7.0*(along+0.12)*(along+0.12));
  float d = crossBand / (p_breadth*(0.68+0.42*bulge)) + (haze-0.5)*0.96;
  float split = abs(d + 0.13*sin(12.0*along) + (cloud-0.5)*0.73);
  float dust = smoothstep(0.045,0.32,split);
  float mist = exp(-1.65*d*d)*(0.36+0.64*dust);
  float radiance = mist*(0.44+0.75*bulge)*(0.38+1.45*cloud);
  vec3 body = mix(c0,c1,smoothstep(0.12,0.6,radiance));
  body = mix(body,c2,smoothstep(0.25,0.91,radiance));
  float a = clamp(radiance*1.25,0.0,1.0);
  if (EDGE < 0.2) {
    a = step(0.23,radiance)*step(0.085,split);
    body = mix(c0,mix(c1,c2,step(0.75,radiance)),step(0.42,radiance));
  }
  float lightness = 0.72*max(body.r,max(body.g,body.b))+0.28*min(body.r,min(body.g,body.b));
  body = mix(body,vec3(lightness),p_silver * smoothstep(0.08,0.46,radiance));
  return vec4(body,a*skyWindow(uv));
}`,
});

export const silverStars = defineShape({
  name: 'silver-stars', about: 'A moving swarm of clustered pinpricks and sparse diffraction stars.',
  params: { altitude: 0, tilt: 0.4, breadth: 0.22, count: 32, grain: 0.5, phase: 0 },
  glsl: `${windowFn}
vec4 shape(vec2 uv) {
  vec2 q = uv-vec2(0.0,p_altitude);
  float d = (q.y-p_tilt*q.x+0.23*q.x*q.x)/p_breadth;
  float band = exp(-1.55*d*d);
  float energy = 0.0;
  float spark = 0.0;
  for (int i=0; i<3; ++i) {
    float f = float(i);
    float grid = p_count*(0.38+0.54*f)/(1.0+0.93*PIXEL*p_count);
    vec2 cell = q*grid+vec2(15.0*p_grain+5.8*f,7.3*f);
    vec2 id = floor(cell);
    float rnd = hash21(id);
    vec2 dp = abs(fract(cell)-0.23-vec2(hash21(id+3.7),hash21(id+8.1))*0.54);
    float beat = 0.5+0.5*sin(39.0*rnd+p_phase*(0.65+rnd));
    float rad = (0.041+0.064*beat+0.03*rnd);
    float chance = i==0 ? 0.23+0.34*band : 0.027+0.87*band;
    float b = step(1.0-chance/(1.0+1.7*PIXEL*grid),rnd);
    float star = fillw((length(dp)-max(rad,0.44*PIXEL*grid))/grid,0.01);
    if (i==0 && rnd>0.89) {
      float ray = min(dp.x,dp.y)*4.0 + max(dp.x,dp.y);
      spark = fillw((ray-0.21-0.18*beat)/grid,0.012);
    }
    energy = max(energy,star*b*(0.65+0.35*beat));
  }
  vec3 colour = mix(c0,c1,0.45+0.55*band);
  return vec4(mix(colour,c2,spark),max(spark,energy)*skyWindow(uv));
}`,
});

export const silverPeaks = defineShape({
  name: 'silver-peaks', about: 'Overlapping sawtooth summits with broken, starlit snow faces.',
  params: { height: 0.4, grain: 0.5, palette: 0 },
  glsl: `${windowFn}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float rock = vnoise(vec2(39.0*x,11.0*p_grain))*0.075 + vnoise(vec2(93.0*x,7.0))*0.033;
  float left = 1.02-2.86*abs(x+0.49);
  float right = 1.13-3.26*abs(x-0.41);
  float middle = 0.65-2.6*abs(x+0.08);
  float outer = 0.89-3.2*abs(abs(x)-0.81);
  float ridge = max(max(left,right),max(middle,outer));
  float top = -0.49+p_height*ridge+rock;
  float depth = top-uv.y;
  float crags = vnoise(vec2(x*26.0-uv.y*16.0,uv.y*6.0));
  float snow = step(depth,0.025+0.13*crags*crags)*smoothstep(0.43,0.9,ridge);
  float face = step(0.45,crags+0.13*sin(x*19.0+depth*12.0));
  vec3 stone = mix(c0*(0.24+0.42*p_palette),c1*(0.34+0.48*p_palette),face);
  stone = mix(stone,mix(c1,c2,face),snow);
  float near = -0.59+abs(x)*0.34+rock+0.048*sin(12.0*x);
  stone = mix(stone,c0*0.115,fillw(uv.y-near,0.08));
  return vec4(stone,fillw(-depth,0.065)*skyWindow(uv));
}`,
});
