import { defineShape } from '../core/define.ts';

export const lanternStem = defineShape({
  name: 'lantern-stem',
  about: 'A curved stalk with a bulbous foot and a pleated collar beneath the cap.',
  params: { bow: 0.2, girth: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  float t = uv.y * 1.06 + 1.0;
  float x = uv.x - p_bow * sin(3.14159 * t);
  float width = p_girth * (1.0 - 0.34 * t + 0.47 * exp(-55.0 * (t-0.13)*(t-0.13)));
  float foot = length(vec2(x / (1.4*p_girth), (t-0.12)/0.12)) - 1.0;
  float stalk = max(abs(x)-width, max(0.12-t, t-1.0)*2.0);
  float d = min(stalk, foot*0.28);
  float skirt = t - 0.57 - 0.18*abs(x) - 0.017*cos(21.0*x);
  float collar = max(abs(x) - p_girth*(1.65 - 3.4*(t-0.57)), max(-skirt, t-0.86)*2.0);
  d = min(d, collar);
  float h = 1.0-smoothstep(0.35,0.9,t);
  float strip = 1.0-smoothstep(0.08,1.3,abs(x/width+0.33));
  vec3 col = mix(c1, c0, 0.16 + 0.72*h*strip);
  col = mix(col,c2,0.45*strip*h);
  col *= 1.0-0.39*exp(-26.0*abs(skirt));
  col = mix(col, mix(c0,c2,0.53+0.24*cos(23.0*x))*(1.0-0.7*smoothstep(0.62,0.86,t)), fillw(collar,0.2));
  return vec4(inked(col,d),fillw(d,0.42));
}`,
});

export const lanternCap = defineShape({
  name: 'lantern-cap',
  about: 'Satin bell with a rolled lip and radial gills catching the light of the spots.',
  params: { lean: 0.1, phase: 0, side: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (uv.x * p_side < 0.0) return vec4(0.0);
  float x = uv.x*1.12;
  float y = uv.y*1.1 - p_lean*x;
  float lip = 0.13 - 0.1*x*x + 0.021*sin(8.0*x+0.5);
  float dome = length(vec2(x, max(y-0.04,0.0)/0.9))-1.0;
  float under = length(vec2(x,(y-0.04)/0.25))-1.0;
  float d = min(max(dome,0.04-y),under*0.31);
  float sheen = clamp(0.57*y-0.28*x,0.0,1.0);
  vec3 col = mix(c1,c0,sheen)* (0.38+0.46*sheen);
  col += c0*0.43*(1.0-smoothstep(0.012,0.055,abs(dome+0.073)))*smoothstep(0.34,0.74,y);
  float rib = pow(0.5+0.5*cos(17.0*atan(x,0.49+y)),3.0);
  float wave = 0.5+0.5*cos(6.283185*(p_phase-0.39*x));
  vec3 gills = mix(c1,c2,0.25+0.54*wave)*(0.48+0.39*rib+0.19*abs(x));
  col = mix(col,gills,fillw(y-lip,0.17));
  col = mix(col,mix(c0,c2,wave),stroke(y-lip,0.042));
  return vec4(inked(col,d),fillw(d,0.55));
}`,
});

export const lanternSpots = defineShape({
  name: 'lantern-spots',
  about: 'A travelling colour cycle across foreshortened luminous spots with individual halos.',
  params: { lean: 0.1, phase: 0, wave: 0.45, radius: 1, count: 7, light: 1, side: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (uv.x * p_side < 0.0) return vec4(0.0);
  vec2 q = vec2(uv.x*1.12, uv.y*1.1-p_lean*uv.x*1.12);
  vec3 col = c0;
  float alpha = 0.0;
  for (int i=0; i<7; ++i) {
    vec2 dotPos = vec2(-0.13,0.38);
    float radius = 0.186;
    if (i==1) { dotPos=vec2(0.39,0.46); radius=0.158; }
    if (i==2) { dotPos=vec2(-0.63,0.35); radius=0.131; }
    if (i==3) { dotPos=vec2(-0.38,0.69); radius=0.124; }
    if (i==4) { dotPos=vec2(0.09,0.762); radius=0.135; }
    if (i==5) { dotPos=vec2(0.785,0.275); radius=0.113; }
    if (i==6) { dotPos=vec2(0.59,0.635); radius=0.078; }
    vec2 local = q-dotPos;
    local.y += local.x*dotPos.x*0.61;
    local /= vec2(1.0-0.38*dotPos.x*dotPos.x,1.0-0.44*dotPos.y);
    float phase = fract(p_phase - p_wave*(dotPos.x+0.48*dotPos.y));
    float cycle = 3.0*phase;
    float f = smoothstep(0.06,0.94,fract(cycle));
    vec3 dye = cycle<1.0 ? mix(c0,c1,f) : (cycle<2.0 ? mix(c1,c2,f) : mix(c2,c0,f));
    float r = max(radius*p_radius,min(0.112,1.12*PIXEL));
    float d = length(local)-r;
    float disk = fillw(d,r);
    float aura = EDGE*0.61*halo(max(0.0,d),r*p_light);
    float a = max(disk,aura)*step(float(i)+0.5,p_count);
    float glint = fillw(length(local+vec2(0.31,-0.36)*r)-0.24*r,r*0.25);
    float bevel = smoothstep(-0.56*r,0.0,d);
    vec3 pigment = dye*(1.04+0.21*disk-0.39*bevel*disk);
    pigment = mix(pigment, max(dye,max(c0,c1)),0.84*glint);
    pigment *= 1.0-0.46*stroke(d+0.006,0.019);
    if (a>alpha) {
      col = pigment;
      alpha = a;
    }
  }
  return vec4(col,alpha);
}`,
});
